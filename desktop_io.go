package main

// The desktop session speaks only to its parent over inherited anonymous pipes.
// Each request has a sequence ID so cancellation and job polling can pass a
// long compilation. Neither TCP nor an OS-wide named pipe is opened.
import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"unicode/utf8"
)

const frameMax = 130 << 20

func desktopHome() string {
	ex, _ := os.Executable()
	if os.Getenv("UKS_INTERNAL_MODE") == "desktop" {
		home := os.Getenv("UKS_PORTABLE_HOME")
		if filepath.IsAbs(home) && isdir(home) {
			return filepath.Clean(home)
		}
	}
	return filepath.Dir(ex)
}

// Keep comments, original line endings, any UTF-8 BOM and unrelated paths.
// Directory selection is delivered by the native parent over its private pipe.
func saveCompilerPath(path, dir string) error {
	data, err := os.ReadFile(path)
	if err != nil && !os.IsNotExist(err) {
		return err
	}
	if bytes.IndexByte(data, 0) >= 0 || !utf8.Valid(data) {
		return os.ErrInvalid
	}
	value := dir
	if strings.ContainsAny(dir, ";#") || strings.TrimSpace(dir) != dir {
		value = "\"" + dir + "\""
	}
	lines := strings.SplitAfter(string(data), "\n")
	found := false
	for i, line := range lines {
		raw := strings.TrimSuffix(strings.TrimSuffix(line, "\n"), "\r")
		key, old, ok := strings.Cut(raw, "=")
		if !ok || !strings.EqualFold(strings.TrimSpace(strings.TrimPrefix(key, "\ufeff")), "VHLT") {
			continue
		}
		_, comment := iniValue(old)
		if strings.HasPrefix(comment, "#") || strings.HasPrefix(comment, ";") {
			comment = " " + comment
		}
		lines[i] = key + "=" + value + comment + line[len(raw):]
		found = true
	}
	text := strings.Join(lines, "")
	if !found {
		nl := "\r\n"
		if strings.Contains(text, "\n") && !strings.Contains(text, "\r\n") {
			nl = "\n"
		}
		if text != "" && text != "\ufeff" && !strings.HasSuffix(text, "\n") {
			text += nl
		}
		text += "VHLT=" + value + nl
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".uks-paths-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.WriteString(text); err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), path)
}

func configureCompiler(w http.ResponseWriter, r *http.Request) {
	configureCompilerFor(w, r, compilerEdition, os.Executable)
}

func configureCompilerFor(w http.ResponseWriter, r *http.Request, edition string, executable func() (string, error)) {
	result := struct {
		compilerInfo
		OK bool
	}{}
	defer func() { reply(w, result) }()
	if !mu.TryLock() {
		result.Detail = "当前任务正在使用编译器，请稍后重试。"
		return
	}
	defer mu.Unlock()
	var req struct {
		Directory   string `json:"directory"`
		UseEmbedded bool   `json:"useEmbedded"`
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 256<<10))
	if err != nil || json.Unmarshal(data, &req) != nil {
		result.Detail = "无法读取编译器配置。"
		return
	}
	var value string
	if req.UseEmbedded {
		if edition != "personal" {
			result.Detail = "此版本没有内置 VHLT，请选择本机工具目录。"
			return
		}
		if req.Directory != "" {
			result.Detail = "恢复内置编译器时不能同时指定其他目录。"
			return
		}
		result.compilerInfo = inspectEmbeddedCompilers(executable)
	} else if !filepath.IsAbs(req.Directory) || strings.ContainsAny(req.Directory, "\"\x00\r\n") {
		result.Detail = "请选择解压后的本机 VHLT 目录。"
		return
	} else {
		result.compilerInfo = resolveCompilers(filepath.Clean(req.Directory), runtime.GOOS == "windows")
		value = result.Tools
	}
	if !result.Ready {
		return
	}
	// Store an empty value for the private default. The cache directory can
	// change on every update and must never be persisted in paths.ini.
	if err = saveCompilerPath(filepath.Join(desktopHome(), "paths.ini"), value); err != nil {
		result.Detail = "无法保存 paths.ini。请将 UKS 解压到可写目录，确认配置文件使用 UTF-8 编码，再重新选择编译器。"
		return
	}
	result.OK = true
	result.Detail = "已保存 VHLT 目录，四个编译程序已就绪。"
	if req.UseEmbedded {
		result.Detail = "已恢复内置 VHLT，四个编译程序已就绪。"
	}
}

func desktopIO(in io.Reader, out io.Writer) {
	var lock sync.Mutex
	var wg sync.WaitGroup
	slots := make(chan struct{}, 20)
	origin = "http://uks.internal"
	key = "pipe"
	for {
		var head [3]uint32
		if err := binary.Read(in, binary.LittleEndian, &head); err != nil {
			break
		}
		if head[0] == 0 || head[1] == 0 || head[1] > 512 || head[2] > frameMax {
			break
		}
		uri := make([]byte, head[1])
		data := make([]byte, head[2])
		if _, e := io.ReadFull(in, uri); e != nil {
			break
		}
		if _, e := io.ReadFull(in, data); e != nil {
			break
		}
		wg.Add(1)
		slots <- struct{}{}
		go func(id uint32, route string, payload []byte) {
			defer wg.Done()
			defer func() { <-slots }()
			rec := httptest.NewRecorder()
			func() {
				defer func() {
					if recover() != nil {
						rec = httptest.NewRecorder()
						http.Error(rec, "本机请求处理失败。", 500)
					}
				}()
				parts := strings.SplitN(route, " ", 2)
				if len(parts) != 2 || !strings.HasPrefix(parts[1], "/") || strings.ContainsAny(parts[1], "\\\n\r#") {
					http.Error(rec, "invalid", 400)
					return
				}
				req, err := http.NewRequest(parts[0], origin+"/pipe"+parts[1], bytes.NewReader(payload))
				if err != nil {
					http.Error(rec, "invalid", 400)
					return
				}
				req.Header.Set("Origin", origin)
				req.Header.Set("X-UKS", "local")
				req.Header.Set("Content-Type", "application/json")
				if route == "POST /compiler" {
					configureCompiler(rec, req)
					return
				}
				serve(rec, req)
			}()
			response := map[string]any{"status": rec.Code, "type": rec.Header().Get("Content-Type"), "policy": rec.Header().Get("Content-Security-Policy")}
			// The packager checks the file identity against the completed build.
			// Preserve that metadata across the pipe while keeping local paths private.
			if route == "GET /bsp" && rec.Code == http.StatusOK {
				response["disposition"] = rec.Header().Get("Content-Disposition")
			}
			meta, _ := json.Marshal(response)
			lock.Lock()
			defer lock.Unlock()
			binary.Write(out, binary.LittleEndian, [3]uint32{id, uint32(len(meta)), uint32(rec.Body.Len())})
			out.Write(meta)
			out.Write(rec.Body.Bytes())
		}(head[0], string(uri), data)
	}
	job.Lock()
	if job.cancel != nil {
		job.cancel()
	}
	job.Unlock()
	wg.Wait()
}
func legacyMain() {
	if len(os.Args) == 2 && os.Args[1] == "--pipe" {
		load()
		desktopIO(os.Stdin, os.Stdout)
		return
	}
	// Developer-only regression backend. Never linked into the Windows UI path.
	if runtime.GOOS != "windows" {
		developmentServer()
	}
}
