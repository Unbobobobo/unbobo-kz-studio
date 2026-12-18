// Build-time packager. The runtime archive is verified before any entry is
// copied. Reuse upstream compressed streams for fast and reproducible builds.
package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	version  = "45.7.0"
	fileName = "electron-v" + version + "-win32-x64.zip"
	digest   = "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82"
)

func check(e error) {
	if e != nil {
		panic(e)
	}
}
func hash(r io.Reader) string {
	h := sha256.New()
	_, e := io.Copy(h, r)
	check(e)
	return hex.EncodeToString(h.Sum(nil))
}
func verified(p string) bool {
	f, e := os.Open(p)
	if e != nil {
		return false
	}
	defer f.Close()
	return hash(f) == digest
}
func runtimeFile() string {
	dst := filepath.Join("distcache", fileName)
	if verified(dst) {
		return dst
	}
	check(os.MkdirAll("distcache", 0755))
	client := &http.Client{Timeout: 15 * time.Minute}
	for _, base := range []string{"https://github.com/electron/electron/releases/download/v" + version + "/", "https://cdn.npmmirror.com/binaries/electron/" + version + "/"} {
		fmt.Println("Getting Electron", version, base)
		res, e := client.Get(base + fileName)
		if e != nil {
			continue
		}
		if res.StatusCode != 200 {
			res.Body.Close()
			continue
		}
		tmp, e := os.CreateTemp("distcache", "electron-*.part")
		check(e)
		_, e = io.Copy(tmp, io.LimitReader(res.Body, 200<<20))
		tmp.Close()
		res.Body.Close()
		if e == nil && verified(tmp.Name()) {
			check(os.Rename(tmp.Name(), dst))
			return dst
		}
		os.Remove(tmp.Name())
	}
	panic("Download " + fileName + " into distcache and verify SHA-256 " + digest)
}

// Private builds take exactly one local, unmodified upstream V34 archive.
// No public build ever reads the archive or scans a directory for tools.
func addPrivateVHLT(add func([]byte, string)) {
	raw, e := os.ReadFile(filepath.Join("distcache", "Vluzacn.s.ZHLT.v34.zip"))
	check(e)
	if hash(bytes.NewReader(raw)) != "d5c64a9203009f235fb287ee7e767e8c30b9d817033a1bcab96531c3064e7a31" {
		panic("VHLT V34 压缩包与上游原版不符，停止自用版构建")
	}
	open := func(b []byte) *zip.Reader {
		z, e := zip.NewReader(bytes.NewReader(b), int64(len(b)))
		check(e)
		return z
	}
	read := func(z *zip.Reader, name string) []byte {
		f, e := z.Open(name)
		check(e)
		defer f.Close()
		b, e := io.ReadAll(f)
		check(e)
		return b
	}
	z := open(raw)
	for _, name := range []string{"hlcsg_x64.exe", "hlbsp_x64.exe", "hlvis_x64.exe", "hlrad_x64.exe", "lights.rad", "settings.txt", "wad.cfg", "zhlt.fgd", "zhlt.wad"} {
		add(read(z, "tools/"+name), "resources/tools/"+name)
	}
	dir := filepath.Join("personal", "licenses")
	check(os.MkdirAll(dir, 0755))
	src := read(z, "src.zip")
	check(os.WriteFile(filepath.Join(dir, "VHLT-Source.zip"), src, 0644))
	check(os.WriteFile(filepath.Join(dir, "VHLT-Readme.txt"), read(z, "readme.txt"), 0644))
	check(os.WriteFile(filepath.Join(dir, "VHLT-Terms.txt"), read(open(src), "Terms of Use.txt"), 0644))
}
func main() {
	private := len(os.Args) == 2 && os.Args[1] == "--personal"
	if !private && len(os.Args) != 1 {
		panic("unknown build mode")
	}
	root := "."
	if private {
		root = "personal-build"
	}
	z, e := zip.OpenReader(runtimeFile())
	check(e)
	defer z.Close()
	out, e := os.Create(filepath.Join(root, "launcher", "runtime.zip"))
	check(e)
	w := zip.NewWriter(out)
	sums := map[string]string{}
	for _, f := range z.File {
		if f.FileInfo().IsDir() || f.Name == "resources/default_app.asar" || strings.HasPrefix(f.Name, "locales/") && f.Name != "locales/zh-CN.pak" && f.Name != "locales/en-US.pak" && f.Name != "locales/zh-TW.pak" {
			continue
		}
		if !filepath.IsLocal(f.Name) || strings.Contains(f.Name, "\\") {
			panic("invalid runtime entry")
		}
		stream, e := f.Open()
		check(e)
		name := f.Name
		if name == "electron.exe" {
			name = "UKS-Desktop.exe"
		}
		sums[name] = hash(stream)
		check(stream.Close())
		header := f.FileHeader
		header.Name = name
		dst, e := w.CreateRaw(&header)
		check(e)
		raw, e := f.OpenRaw()
		check(e)
		_, e = io.Copy(dst, raw)
		check(e)
	}
	addData := func(data []byte, name string) {
		if len(data) == 0 {
			panic(name)
		}
		checkname := sha256.Sum256(data)
		sums[name] = hex.EncodeToString(checkname[:])
		dest, e := w.Create(name)
		check(e)
		_, e = dest.Write(data)
		check(e)
	}
	add := func(src, name string) {
		data, e := os.ReadFile(src)
		check(e)
		addData(data, name)
	}
	for _, f := range []string{"package.json", "main.cjs", "bridge.cjs", "preload.cjs", "uks.png"} {
		add(filepath.Join("desktop", f), "resources/app/"+f)
	}
	add(filepath.Join(root, "uks-core.exe"), "resources/uks-core.exe")
	if private {
		addPrivateVHLT(addData)
	}
	check(w.Close())
	check(out.Close())
	raw, e := json.Marshal(sums)
	check(e)
	check(os.WriteFile(filepath.Join(root, "launcher", "manifest.json"), raw, 0644))
	fmt.Println(len(sums), "runtime files packed")
}
