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
func internalTools() string {
	ex, _ := os.Executable()
	return filepath.Join(filepath.Dir(ex), "tools")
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
				serve(rec, req)
			}()
			meta, _ := json.Marshal(map[string]any{"status": rec.Code, "type": rec.Header().Get("Content-Type"), "policy": rec.Header().Get("Content-Security-Policy")})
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
func main() {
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
