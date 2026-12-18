// Unbobo KZ Studio: self-contained local UI and GoldSrc build runner. No shell commands from the browser.
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed UKS.html
var ui []byte
var base, tools, game, key, origin string
var exeNames []string
var mu sync.Mutex
var onlineJob sync.Mutex
var lastName string

func isfile(s string) bool { a, e := os.Stat(s); return e == nil && a.Mode().IsRegular() }
func isdir(s string) bool  { a, e := os.Stat(s); return e == nil && a.IsDir() }
func token(n int) string {
	b := make([]byte, n)
	if _, e := rand.Read(b); e != nil {
		panic(e)
	}
	return hex.EncodeToString(b)
}
func load() {
	base = desktopHome()
	game = ""
	tools = ""
	data, _ := os.ReadFile(filepath.Join(base, "paths.ini"))
	for _, line := range strings.Split(string(data), "\n") {
		a, b, ok := strings.Cut(strings.TrimSpace(strings.TrimPrefix(line, "\ufeff")), "=")
		if !ok {
			continue
		}
		b = strings.Trim(strings.TrimSpace(b), "\"")
		if b == "" {
			continue
		}
		if !filepath.IsAbs(b) {
			b = filepath.Join(base, b)
		}
		switch strings.TrimSpace(a) {
		case "VHLT":
			tools = filepath.Clean(b)
		case "HalfLife":
			game = filepath.Clean(b)
		}
	}
	if game == "" {
		game = autoGame()
	}
	exeNames = nil
	for _, dir := range []string{tools, filepath.Join(base, "tools"), internalTools()} {
		if dir == "" {
			continue
		}
		var found []string
		for _, name := range []string{"hlcsg", "hlbsp", "hlvis", "hlrad"} {
			suffixes := []string{""}
			if runtime.GOOS == "windows" {
				suffixes = []string{"_x64.exe", ".exe"}
			}
			for _, su := range suffixes {
				p := filepath.Join(dir, name+su)
				if isfile(p) {
					found = append(found, p)
					break
				}
			}
		}
		if len(found) == 4 {
			tools = dir
			exeNames = found
			break
		}
	}
}
func mapdir() string {
	if game == "" {
		return ""
	}
	return filepath.Join(game, "cstrike", "maps")
}
func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	json.NewEncoder(w).Encode(v)
}

type request struct {
	MapName   string
	Map       string
	Wad       []byte
	Full      bool
	Install   bool
	Options   *compileSettings
	KeepHulls bool
}
type result struct {
	File      string
	OK        bool
	Name      string
	Folder    string
	Detail    string
	Installed bool
	Log       string
	Ms        int64
}

// Only distribute a build after checking the baked artwork and its use by a real BSP face.
const stampHash = "f89e750af9358ad45bf8bf9bc24ae65f30bf4ab30831ac9a577a19e04936f231"

func validStamp(data []byte) bool {
	if len(data) < 134090 || !strings.EqualFold(string(bytes.TrimRight(data[:16], "\x00")), "UKS_UNBOBO") {
		return false
	}
	sum := sha256.Sum256(data[16:134090])
	return hex.EncodeToString(sum[:]) == stampHash
}
func uint32at(b []byte, i int) int { return int(binary.LittleEndian.Uint32(b[i:])) }
func validStampWad(b []byte) bool {
	if len(b) < 12 || string(b[:4]) != "WAD3" {
		return false
	}
	count, base := uint32at(b, 4), uint32at(b, 8)
	if count > 65535 || base+count*32 > len(b) {
		return false
	}
	found := 0
	for i := 0; i < count; i++ {
		rec := b[base+i*32 : base+(i+1)*32]
		if !strings.EqualFold(string(bytes.TrimRight(rec[16:32], "\x00")), "UKS_UNBOBO") {
			continue
		}
		off, n := uint32at(rec, 0), uint32at(rec, 4)
		if off+n > len(b) || !validStamp(b[off:off+n]) {
			return false
		}
		found++
	}
	return found == 1
}
func signedBSP(b []byte) bool {
	if len(b) < 124 || uint32at(b, 0) != 30 {
		return false
	}
	lump := func(i int) []byte {
		p := 4 + 8*i
		off, n := uint32at(b, p), uint32at(b, p+4)
		if off < 124 || off+n > len(b) {
			return nil
		}
		return b[off : off+n]
	}
	ent, tex, info, faces := lump(0), lump(2), lump(6), lump(7)
	if !bytes.Contains(ent, []byte(`"_uks_credit" "Unbobo KZ Studio (UKS) | by Unbobo"`)) || !bytes.Contains(ent, []byte(`"_uks_view"`)) || len(tex) < 4 {
		return false
	}
	count := uint32at(tex, 0)
	if count > 65535 || 4+count*4 > len(tex) {
		return false
	}
	idx := -1
	for i := 0; i < count; i++ {
		p := uint32at(tex, 4+i*4)
		if p <= len(tex) && validStamp(tex[p:]) {
			if idx >= 0 {
				return false
			}
			idx = i
		}
	}
	if idx < 0 {
		return false
	}
	planes := lump(1)
	signed := 0
	for p := 0; p+20 <= len(faces); p += 20 {
		q := int(binary.LittleEndian.Uint16(faces[p+10:])) * 40
		if q+40 > len(info) || uint32at(info, q+32) != idx {
			continue
		}
		pn := int(binary.LittleEndian.Uint16(faces[p:])) * 20
		if pn+20 > len(planes) {
			return false
		}
		sign := float32(1)
		if binary.LittleEndian.Uint16(faces[p+2:]) != 0 {
			sign = -1
		}
		normal := func(k int) float32 { return sign * math.Float32frombits(binary.LittleEndian.Uint32(planes[pn+k*4:])) }
		if normal(0) != 0 || normal(1) != 0 || normal(2) != -1 {
			return false
		}
		signed++
	}
	return signed > 0
}

func run(in request) (res result) {
	if len(exeNames) != 4 {
		res.Detail = "未找到完整的四个编译器，请重新启动 UKS，或在 paths.ini 指定 VHLT 工具目录。"
		return
	}
	if len(in.Map) < 300 || len(in.Map) > 8<<20 || len(in.Wad) < 12 || len(in.Wad) > 32<<20 || string(in.Wad[:4]) != "WAD3" || strings.Count(in.Map, "\"wad\"") != 1 || !strings.Contains(in.Map, "\"wad\" \"studio.wad;\"") || strings.ContainsAny(in.Map, "\x00\\") || strings.Contains(in.Map, "../") {
		res.Detail = "检查输入大小、WAD 引用与路径。MAP 限 8 MB，WAD 限 32 MB，资源请用相对路径和正斜杠。"
		return
	}
	if strings.Count(in.Map, " UKS_UNBOBO [") != 1 || !strings.Contains(in.Map, `"_uks_credit" "Unbobo KZ Studio (UKS) | by Unbobo"`) || !validStampWad(in.Wad) {
		res.Detail = "UKS 签名贴图缺失或不完整，请从当前版本重新导出。"
		return
	}
	start := time.Now()
	jobCtx, done := beginJob()
	defer done()
	root := filepath.Join(base, "builds")
	if e := os.MkdirAll(root, 0755); e != nil {
		res.Detail = e.Error()
		return
	}
	name := "uks_play_" + token(3)
	res.Name = name
	dir, e := os.MkdirTemp(root, time.Now().Format("20060102-150405")+"-")
	if e != nil {
		res.Detail = e.Error()
		return
	}
	res.Folder = dir
	for k, b := range map[string][]byte{name + ".map": []byte(in.Map), "studio.wad": in.Wad} {
		if e = os.WriteFile(filepath.Join(dir, k), b, 0644); e != nil {
			res.Detail = e.Error()
			return
		}
	}
	args, errOpts := compilerArgs(name, in.Full, in.Options)
	if errOpts != nil {
		res.Detail = errOpts.Error()
		return
	}
	job.Lock()
	job.dir = dir
	job.name = name
	job.Unlock()
	var out bytes.Buffer
	for i, exe := range exeNames {
		job.Lock()
		job.stage = []string{"CSG · 处理几何", "BSP · 空间分割", "VIS · 可见性", "RAD · 光照"}[i]
		job.Unlock()
		ctx, cancel := context.WithTimeout(jobCtx, 8*time.Minute)
		cmd := exec.CommandContext(ctx, exe, args[i]...)
		hideCompiler(cmd)
		cmd.Env = childEnvironment()
		cmd.Dir = dir
		cmd.Stdout = &out
		cmd.Stderr = &out
		err := cmd.Run()
		cancel()
		if jobCtx.Err() != nil {
			res.Detail = "编译已停止，未复制到游戏。"
			return
		}
		if i == 0 && err == nil && (in.KeepHulls || in.Options != nil && in.Options.KeepHulls) {
			preserveHulls(dir, name)
		}
		logfile, _ := os.ReadFile(filepath.Join(dir, name+".log"))
		ll := strings.ToLower(string(logfile))
		if err != nil || isfile(filepath.Join(dir, name+".err")) || strings.Contains(ll, "leak in hull") || strings.Contains(ll, "**** leaked") || i == 1 && !isfile(filepath.Join(dir, name+".prt")) {
			res.Detail = reason(ll+"\n"+out.String(), i) + " 阶段程序 " + filepath.Base(exe)
			if err != nil {
				if !strings.Contains(err.Error(), "exit status") {
					res.Detail += " 请确认完整解压到可写的英文路径。" + err.Error()
				}
			}
			s := out.String()
			if len(s) > 3600 {
				s = s[len(s)-3600:]
			}
			res.Log = s
			return
		}
	}
	b, e := os.ReadFile(filepath.Join(dir, name+".bsp"))
	if e != nil || len(b) < 124 || binary.LittleEndian.Uint32(b) != 30 {
		res.Detail = "编译结果没有有效的 BSP v30 文件头。"
		return
	}
	for _, i := range []int{0, 2, 4, 7, 8, 9, 14} {
		p := b[4+i*8:]
		off, size := int(binary.LittleEndian.Uint32(p)), int(binary.LittleEndian.Uint32(p[4:]))
		if size <= 0 || off < 124 || off+size > len(b) {
			res.Detail = fmt.Sprintf("BSP 数据段 %d 为空或越界。", i)
			return
		}
	}
	if !embeddedTextures(b) {
		res.Detail = "BSP 中存在没有内嵌图像数据的贴图，请检查配套 WAD。"
		return
	}
	if !signedBSP(b) {
		res.Detail = "没有在 BSP 中读回 UKS 签名面和原始纹理。请核对编译器日志，未复制到游戏。"
		return
	}
	if jobCtx.Err() != nil {
		res.Detail = "编译已停止，未复制到游戏。"
		return
	}
	res.File, e = saveBSP(dir, in.MapName, b)
	if e != nil {
		res.Detail = "成品 BSP 保存失败。" + e.Error()
		return
	}
	res.OK = true
	res.Ms = time.Since(start).Milliseconds()
	res.Detail = "已生成 BSP，贴图已内嵌，隐藏署名与 −Z 朝向已核验。"
	if jobCtx.Err() != nil {
		res.Detail = "BSP 已生成，已取消复制。"
		return
	}
	if !in.Install {
		return
	}
	if !isdir(mapdir()) {
		res.Detail += "未找到游戏 maps 目录，没有复制。"
		return
	}
	dst := filepath.Join(mapdir(), name+".bsp")
	f, err := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		res.Detail += "复制失败：" + err.Error()
		return
	}
	_, err = f.Write(b)
	closeErr := f.Close()
	check, readErr := os.ReadFile(dst)
	if err != nil || closeErr != nil || readErr != nil || sha256.Sum256(check) != sha256.Sum256(b) {
		res.Detail += "写入校验失败，请勿加载该副本。"
		return
	}
	lastName = name
	res.Installed = true
	res.Detail = "BSP 已生成，贴图和隐藏署名已核验。独立试跳副本已复制到 cstrike\\maps。"
	return
}
func serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("X-Frame-Options", "DENY")
	if "http://"+r.Host != origin || !strings.HasPrefix(r.URL.Path, "/"+key+"/") {
		http.NotFound(w, r)
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/"+key+"/")
	if path == "bsp" && r.Method == "GET" {
		download(w, r)
		return
	}
	if path == "" && r.Method == "GET" {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; img-src 'self' data: blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; worker-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
		w.Write(loadPage(prefFile))
		return
	}
	if r.Method != "POST" || r.Header.Get("Origin") != origin || r.Header.Get("X-UKS") != "local" {
		http.Error(w, "Invalid local request", 403)
		return
	}
	if path == "preferences" {
		handlePrefs(w, r)
		return
	}
	switch path {
	case "image", "plan":
		if !onlineJob.TryLock() {
			reply(w, result{Detail: "另一项在线请求正在处理，请等它完成后重试。"})
			return
		}
		defer onlineJob.Unlock()
		handleAI(w, r, path)
		return
	case "providers":
		serveProviders(w, r)
		return
	case "backup":
		serveBackup(w, r, filepath.Join(filepath.Dir(prefFile), "recovery"))
		return
	case "job", "stop":
		jobInfo(w, path == "stop")
		return
	case "debug":
		displayFile(w, r)
		return
	}
	if !mu.TryLock() {
		reply(w, result{Detail: "已有编译任务在运行。"})
		return
	}
	defer mu.Unlock()
	switch path {
	case "status":
		load()
		reply(w, map[string]any{"ai": hasAI(), "tools": tools, "maps": mapdir(), "ready": len(exeNames) == 4, "game": isdir(mapdir()), "launch": isfile(filepath.Join(game, "hl.exe")) && runtime.GOOS == "windows"})
	case "build":
		var req request
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 58<<20))
		if e := dec.Decode(&req); e != nil {
			reply(w, result{Detail: "无法读取构建数据。"})
			return
		}
		reply(w, run(req))
	case "match":
		matchWad(w, r)
	case "reveal":
		reveal(w)
	case "launch":
		var x struct{ Name string }
		json.NewDecoder(io.LimitReader(r.Body, 1000)).Decode(&x)
		if game == "" || runtime.GOOS != "windows" || x.Name != lastName || lastName == "" || !isfile(filepath.Join(mapdir(), lastName+".bsp")) || !isfile(filepath.Join(game, "hl.exe")) {
			reply(w, result{Detail: "请在游戏控制台输入试跳命令。"})
			return
		}
		cmd := exec.Command(filepath.Join(game, "hl.exe"), "-steam", "-game", "cstrike", "-console", "+map", lastName)
		cmd.Env = childEnvironment()
		cmd.Dir = game
		if e := cmd.Start(); e != nil {
			reply(w, result{Detail: e.Error()})
		} else {
			go cmd.Wait()
			reply(w, result{OK: true, Detail: "已向本地 hl.exe 传入试跳命令。若游戏已运行，请在控制台粘贴命令。"})
		}
	default:
		http.NotFound(w, r)
	}
}
func developmentServer() {
	load()
	key = token(20)
	ln, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		fmt.Println(e)
		return
	}
	origin = "http://" + ln.Addr().String()
	url := origin + "/" + key + "/"
	fmt.Println("Unbobo KZ Studio V1.0.1 (UKS) | 编辑器已启动，使用时请保留此窗口。关闭窗口即可停止服务。")
	fmt.Println(url)
	srv := http.Server{Handler: http.HandlerFunc(serve), ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 100 * time.Second, IdleTimeout: 60 * time.Second}
	fmt.Println(srv.Serve(ln))
}
