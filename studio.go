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
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

//go:embed UKS.html
var ui []byte
var base, tools, game, key, origin string
var exeNames []string
var mu sync.Mutex
var onlineJob sync.Mutex
var lastName string

// Only the private build sets this linker variable to "personal". A public
// installation never consults the launcher's extracted compiler directory.
var compilerEdition = "public"

func isfile(s string) bool { a, e := os.Stat(s); return e == nil && a.Mode().IsRegular() }
func isdir(s string) bool  { a, e := os.Stat(s); return e == nil && a.IsDir() }
func token(n int) string {
	b := make([]byte, n)
	if _, e := rand.Read(b); e != nil {
		panic(e)
	}
	return hex.EncodeToString(b)
}

// Inspect one installation at a time. Never assemble a toolchain from unrelated
// directories, and never start a compiler merely to populate a settings panel.
type compilerInfo struct {
	Tools     string   `json:"tools"`
	Source    string   `json:"source"`
	Ready     bool     `json:"ready"`
	Compilers []string `json:"compilers"`
	Missing   []string `json:"missing"`
	Detail    string
}

func inspectCompilers(dir string, windows bool) compilerInfo {
	suffixes := []string{""}
	if windows {
		suffixes = []string{"_x64.exe", ".exe"}
	}
	c := compilerInfo{Tools: dir, Source: "configured", Compilers: []string{}, Missing: []string{}}
	for _, name := range []string{"hlcsg", "hlbsp", "hlvis", "hlrad"} {
		found := false
		for _, suffix := range suffixes {
			file := name + suffix
			if st, err := os.Stat(filepath.Join(dir, file)); err == nil && st.Mode().IsRegular() && st.Size() > 0 && (windows || st.Mode().Perm()&0111 != 0) {
				c.Compilers = append(c.Compilers, file)
				found = true
				break
			}
		}
		if !found {
			c.Missing = append(c.Missing, name)
		}
	}
	c.Ready = len(c.Missing) == 0
	if c.Ready {
		c.Detail = "已找到四个 VHLT 编译程序。"
	} else if !isdir(dir) {
		c.Detail = "找不到所选目录，请先解压 VHLT，再选择工具目录。"
	} else {
		c.Detail = "以下编译程序缺失或不可用：" + strings.Join(c.Missing, "、") + "。请检查解压后的 tools 目录。"
	}
	return c
}

func resolveCompilers(dir string, windows bool) compilerInfo {
	c := inspectCompilers(dir, windows)
	if !c.Ready {
		if nested := inspectCompilers(filepath.Join(dir, "tools"), windows); len(nested.Compilers) > len(c.Compilers) {
			return nested
		}
	}
	return c
}

// Keep punctuation in quoted paths. A semicolon or # after whitespace starts
// a comment, except inside a quoted value.
func iniValue(raw string) (value, comment string) {
	quoted := false
	for i, ch := range raw {
		if ch == '"' {
			quoted = !quoted
		}
		if !quoted && (ch == ';' || ch == '#') && (i == 0 || raw[i-1] == ' ' || raw[i-1] == '\t') {
			value = strings.TrimRight(raw[:i], " \t")
			return strings.Trim(strings.TrimSpace(value), "\""), raw[len(value):]
		}
	}
	return strings.Trim(strings.TrimSpace(raw), "\""), ""
}

func inspectEmbeddedCompilers(executable func() (string, error)) compilerInfo {
	// The launcher verifies these files beside resources/uks-core.exe.
	// Never use the current directory or silently substitute another toolchain.
	exe, err := executable()
	if err != nil || !filepath.IsAbs(exe) {
		return compilerInfo{Source: "embedded", Compilers: []string{}, Missing: []string{"hlcsg", "hlbsp", "hlvis", "hlrad"}, Detail: "无法定位内置 VHLT，请重新启动开发版。"}
	}
	c := inspectCompilers(filepath.Join(filepath.Dir(exe), "tools"), runtime.GOOS == "windows")
	c.Source = "embedded"
	if c.Ready {
		c.Detail = "内置 VHLT 已就绪。"
	} else {
		c.Detail = "内置 VHLT 缺少可用程序（" + strings.Join(c.Missing, "、") + "）。请重启开发版或选择其他工具目录。"
	}
	return c
}

func readPaths(home string) (compilerInfo, string) {
	return readPathsFor(home, compilerEdition, os.Executable)
}

func readPathsFor(home, edition string, executable func() (string, error)) (compilerInfo, string) {
	var dir, gamePath string
	data, err := os.ReadFile(filepath.Join(home, "paths.ini"))
	if (err != nil && !os.IsNotExist(err)) || bytes.IndexByte(data, 0) >= 0 || !utf8.Valid(data) {
		c := compilerInfo{Source: "configured", Compilers: []string{}, Missing: []string{"hlcsg", "hlbsp", "hlvis", "hlrad"}, Detail: "无法读取 paths.ini，请检查文件权限并使用 UTF-8 编码。"}
		return c, autoGame()
	}
	for _, line := range strings.Split(string(data), "\n") {
		key, raw, ok := strings.Cut(strings.TrimSpace(strings.TrimPrefix(line, "\ufeff")), "=")
		if !ok {
			continue
		}
		value, _ := iniValue(raw)
		if value != "" {
			if !filepath.IsAbs(value) {
				value = filepath.Join(home, value)
			}
			value = filepath.Clean(value)
		}
		switch strings.ToLower(strings.TrimSpace(key)) {
		case "vhlt":
			dir = value
		case "halflife":
			gamePath = value
		}
	}
	if gamePath == "" {
		gamePath = autoGame()
	}
	if dir != "" {
		return resolveCompilers(dir, runtime.GOOS == "windows"), gamePath
	}
	if edition == "personal" {
		return inspectEmbeddedCompilers(executable), gamePath
	}
	// A public build may use a user-provided tools folder next to UKS.exe.
	dir = filepath.Join(home, "tools")
	c := inspectCompilers(dir, runtime.GOOS == "windows")
	c.Source = "portable"
	if !isdir(dir) {
		c.Source = "none"
		c.Tools = ""
		c.Detail = "尚未配置 VHLT。解压后请选择包含四个编译程序的目录。"
	}
	return c, gamePath
}

func load() compilerInfo {
	base = desktopHome()
	c, gamePath := readPaths(base)
	tools, game = c.Tools, gamePath
	exeNames = nil
	if c.Ready {
		for _, name := range c.Compilers {
			exeNames = append(exeNames, filepath.Join(c.Tools, name))
		}
	}
	return c
}

// Status is a fresh, read-only snapshot. An in-flight build owns its own
// previously selected paths until it finishes, even if paths.ini is edited.
func reportPaths(w http.ResponseWriter) {
	c, gamePath := readPaths(desktopHome())
	maps := ""
	if gamePath != "" {
		maps = filepath.Join(gamePath, "cstrike", "maps")
	}
	reply(w, struct {
		compilerInfo
		Personal bool   `json:"personal"`
		AI       bool   `json:"ai"`
		Maps     string `json:"maps"`
		Game     bool   `json:"game"`
		Launch   bool   `json:"launch"`
	}{c, compilerEdition == "personal", hasAI(), maps, isdir(maps), gamePath != "" && runtime.GOOS == "windows" && isfile(filepath.Join(gamePath, "hl.exe"))})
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
	SkyName   string
	SkyFaces  [][]byte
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

type skyAsset struct {
	name string
	data []byte
}

var skyBaseName = regexp.MustCompile(`^[a-zA-Z0-9_-]{1,31}$`)
var mapKeyValue = regexp.MustCompile(`^"([^"]+)"[ \t]+"([^"]*)"[ \t]*(?://.*)?$`)

// UKS emits one key per line before the first world brush. Never accept a
// skyname from another entity, a comment, or an ambiguous duplicate key.
func worldSky(text string) string {
	open, world, found := false, false, false
	var sky string
	for line := range strings.Lines(text) {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "//") {
			continue
		}
		if !open {
			if line != "{" {
				return ""
			}
			open = true
			continue
		}
		if line == "{" || line == "}" {
			if world && found {
				return sky
			}
			return ""
		}
		kv := mapKeyValue.FindStringSubmatch(line)
		if kv == nil {
			return ""
		}
		switch strings.ToLower(kv[1]) {
		case "classname":
			if world || !strings.EqualFold(kv[2], "worldspawn") {
				return ""
			}
			world = true
		case "skyname":
			if found {
				return ""
			}
			found, sky = true, kv[2]
		}
	}
	return ""
}

func buildSky(in request) ([]skyAsset, error) {
	if in.SkyName == "" && len(in.SkyFaces) == 0 {
		return nil, nil
	}
	if !skyBaseName.MatchString(in.SkyName) || len(in.SkyFaces) != 6 {
		return nil, fmt.Errorf("请检查天空名并提供完整的六张天空贴图。")
	}
	name := worldSky(in.Map)
	if !skyBaseName.MatchString(name) || !strings.EqualFold(name, in.SkyName) {
		return nil, fmt.Errorf("天空名与 MAP 的 worldspawn.skyname 不一致或重复，请重新选择天空。")
	}
	// sky16.js exports bottom-left, uncompressed BGR with no ID or colour map.
	header := [18]byte{2: 2, 13: 1, 15: 1, 16: 24}
	var faces []skyAsset
	for i, side := range []string{"rt", "lf", "bk", "ft", "up", "dn"} {
		data := in.SkyFaces[i]
		if len(data) != 18+256*256*3 || !bytes.Equal(data[:18], header[:]) {
			return nil, fmt.Errorf("天空贴图 %s%s.tga 格式错误，请重新生成 256 × 256 的 24 位无压缩 TGA。", name, side)
		}
		faces = append(faces, skyAsset{name + side + ".tga", data})
	}
	return faces, nil
}

func matchesBuildFile(dir *os.Root, name string, expected []byte) bool {
	info, err := dir.Lstat(name)
	if err != nil || !info.Mode().IsRegular() || info.Size() != int64(len(expected)) {
		return false
	}
	f, err := dir.Open(name)
	if err != nil {
		return false
	}
	defer f.Close()
	actual, err := f.Stat()
	if err != nil || !os.SameFile(info, actual) {
		return false
	}
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, int64(len(expected))+1))
	sum := sha256.Sum256(expected)
	return err == nil && n == int64(len(expected)) && bytes.Equal(h.Sum(nil), sum[:])
}

// For an isolated build, write only gfx/env under home. For a game install,
// validate cstrike/maps first and publish the independent BSP last. Each
// directory handle confines subsequent writes to its own subtree.
func writeBuildFiles(home string, faces []skyAsset, bspName string, bsp []byte) (err error) {
	info, err := os.Lstat(home)
	if err != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return fmt.Errorf("找不到有效的输出或游戏目录，请选择实际目录。")
	}
	root, err := os.OpenRoot(home)
	if err != nil {
		return err
	}
	defer root.Close()
	var cleanup []func()
	defer func() {
		for i := len(cleanup) - 1; i >= 0; i-- {
			cleanup[i]()
		}
	}()
	// Roll back only paths created here. Never remove a pre-existing file,
	// a replacement, or the contents of a directory that is no longer empty.
	track := func(dir *os.Root, name string, created os.FileInfo) {
		cleanup = append(cleanup, func() {
			if err != nil {
				if now, e := dir.Lstat(name); e == nil && os.SameFile(now, created) {
					if e := dir.Remove(name); e != nil {
						err = fmt.Errorf("%w 清理 %s 失败：%v", err, name, e)
					}
				}
			}
		})
	}
	child := func(dir *os.Root, name string, create bool) (*os.Root, error) {
		meta, e := dir.Lstat(name)
		if create && os.IsNotExist(e) {
			if e = dir.Mkdir(name, 0755); e != nil {
				return nil, e
			}
			meta, e = dir.Lstat(name)
			if e == nil && meta.IsDir() {
				track(dir, name, meta)
			}
		}
		if e != nil || !meta.IsDir() || meta.Mode()&os.ModeSymlink != 0 {
			return nil, fmt.Errorf("找不到有效的 %s 目录，请检查路径，勿使用链接。", name)
		}
		next, e := dir.OpenRoot(name)
		if e != nil {
			return nil, e
		}
		cleanup = append(cleanup, func() { next.Close() })
		return next, nil
	}
	write := func(dir *os.Root, name string, data []byte, reuse bool) error {
		f, e := dir.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
		if e != nil {
			if reuse && os.IsExist(e) {
				if matchesBuildFile(dir, name, data) {
					return nil
				}
				return fmt.Errorf("游戏中已有同名但内容不同或不可读取的天空贴图 %s，未覆盖。请换一个天空名再编译。", name)
			}
			return fmt.Errorf("无法新建 %s，未覆盖已有文件：%w", name, e)
		}
		meta, e := f.Stat()
		if e != nil {
			f.Close()
			return e
		}
		track(dir, name, meta)
		_, e = f.Write(data)
		closed := f.Close()
		if e != nil || closed != nil || !matchesBuildFile(dir, name, data) {
			return fmt.Errorf("%s 写入校验失败，请检查权限和磁盘空间。", name)
		}
		return nil
	}
	dir := root
	var maps *os.Root
	if bspName != "" {
		if dir, err = child(root, "cstrike", false); err != nil {
			return err
		}
		if maps, err = child(dir, "maps", false); err != nil {
			return err
		}
	}
	if len(faces) > 0 {
		gfx, e := child(dir, "gfx", true)
		if e != nil {
			return e
		}
		env, e := child(gfx, "env", true)
		if e != nil {
			return e
		}
		for _, face := range faces {
			if e = write(env, face.name, face.data, bspName != ""); e != nil {
				return e
			}
		}
	}
	if maps != nil {
		return write(maps, bspName+".bsp", bsp, false)
	}
	return nil
}

func run(in request) (res result) {
	lastName = ""
	if len(exeNames) != 4 {
		res.Detail = "未找到完整的四个 VHLT 编译器。请重新选择解压后的工具目录。"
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
	faces, e := buildSky(in)
	if e != nil {
		res.Detail = e.Error()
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
	if len(faces) > 0 {
		if e = writeBuildFiles(dir, faces, "", nil); e != nil {
			res.Detail = "无法保存本次构建的天空贴图。" + e.Error()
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
	if len(faces) > 0 {
		res.Detail += "六张天空贴图已保存到本次输出的 gfx/env。"
	}
	if jobCtx.Err() != nil {
		res.Detail = "BSP 已生成，已取消复制。"
		return
	}
	if !in.Install {
		return
	}
	if e = writeBuildFiles(game, faces, name, b); e != nil {
		res.Detail += "试跳副本未安装，已保留本次输出。" + e.Error()
		return
	}
	lastName = name
	res.Installed = true
	res.Detail = "BSP 已生成，贴图和隐藏署名已核验。独立测试副本已复制到 cstrike\\maps。"
	if len(faces) > 0 {
		res.Detail += "游戏与本次输出的 gfx/env 六张天空贴图已核验一致。"
	}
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
	case "status":
		reportPaths(w)
		return
	case "image", "plan", "lighting":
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
	case "build":
		if c := load(); !c.Ready {
			reply(w, result{Detail: c.Detail})
			return
		}
		var req request
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 58<<20))
		if e := dec.Decode(&req); e != nil {
			reply(w, result{Detail: "无法读取构建数据。"})
			return
		}
		reply(w, run(req))
	case "match":
		load()
		matchWad(w, r)
	case "reveal":
		reveal(w)
	case "launch":
		load()
		var x struct{ Name string }
		json.NewDecoder(io.LimitReader(r.Body, 1000)).Decode(&x)
		if game == "" || runtime.GOOS != "windows" || x.Name != lastName || lastName == "" || !isfile(filepath.Join(mapdir(), lastName+".bsp")) || !isfile(filepath.Join(game, "hl.exe")) {
			reply(w, result{Detail: "请在游戏控制台输入换图命令。"})
			return
		}
		cmd := exec.Command(filepath.Join(game, "hl.exe"), "-steam", "-game", "cstrike", "-console", "+map", lastName)
		cmd.Env = childEnvironment()
		cmd.Dir = game
		if e := cmd.Start(); e != nil {
			reply(w, result{Detail: e.Error()})
		} else {
			go cmd.Wait()
			reply(w, result{OK: true, Detail: "已向本地 hl.exe 传入换图命令。若游戏已运行，请在控制台粘贴命令。"})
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
	fmt.Println("Unbobo KZ Studio (UKS) | 编辑器已启动，使用时请保留此窗口。关闭窗口即可停止服务。")
	fmt.Println(url)
	srv := http.Server{Handler: http.HandlerFunc(serve), ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 100 * time.Second, IdleTimeout: 60 * time.Second}
	fmt.Println(srv.Serve(ln))
}
