package main

import (
	"bytes"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
)

var currentBSP string

func saveBSP(dir, name string, b []byte) (string, error) {
	if !regexp.MustCompile("^[a-zA-Z0-9_-]{1,45}$").MatchString(name) || regexp.MustCompile("(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])$").MatchString(name) {
		name = "untitled"
	}
	file := filepath.Join(dir, name+".bsp")
	if isfile(file) {
		file = filepath.Join(dir, name+"_export.bsp")
	}
	f, err := os.OpenFile(file, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
	if err != nil {
		return "", err
	}
	_, err = f.Write(b)
	cerr := f.Close()
	if err != nil {
		return "", err
	}
	if cerr != nil {
		return "", cerr
	}
	probe, err := os.ReadFile(file)
	if err != nil || !bytes.Equal(b, probe) {
		return "", fmt.Errorf("BSP 写入校验失败")
	}
	currentBSP = file
	return filepath.Base(file), nil
}
func download(w http.ResponseWriter, r *http.Request) {
	mu.Lock()
	file := currentBSP
	mu.Unlock()
	if file == "" || !isfile(file) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Disposition", "attachment; filename=\""+filepath.Base(file)+"\"")
	w.Header().Set("Content-Type", "application/octet-stream")
	http.ServeFile(w, r, file)
}
func reveal(w http.ResponseWriter) {
	if currentBSP == "" || !isfile(currentBSP) || runtime.GOOS != "windows" {
		reply(w, result{Detail: "请直接从 builds 子目录打开本次结果。"})
		return
	}
	cmd := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "explorer.exe"), filepath.Dir(currentBSP))
	cmd.Env = childEnvironment()
	if err := cmd.Start(); err != nil {
		reply(w, result{Detail: "请从 builds 文件夹打开本次输出。"})
		return
	}
	go cmd.Wait()
	reply(w, result{OK: true})
}
func autoGame() string {
	if runtime.GOOS != "windows" {
		return ""
	}
	roots := []string{}
	for _, folder := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles")} {
		if folder != "" {
			roots = append(roots, filepath.Join(folder, "Steam"))
		}
	}
	for _, disk := range []string{"C:", "D:", "E:", "F:"} {
		for _, f := range []string{"Steam", "SteamLibrary", "MySoftware\\Steam"} {
			roots = append(roots, disk+"\\"+f)
		}
	}
	for _, root := range roots {
		data, err := os.ReadFile(filepath.Join(root, "steamapps", "libraryfolders.vdf"))
		if err != nil || len(data) > 1<<20 {
			continue
		}
		for _, line := range strings.Split(string(data), "\n") {
			a := strings.Split(line, "\"")
			if len(a) > 3 && a[1] == "path" {
				p := strings.ReplaceAll(a[3], "\\\\", "\\")
				if filepath.IsAbs(p) && !strings.HasPrefix(p, "\\") {
					roots = append(roots, p)
				}
			}
		}
	}
	for _, root := range roots {
		p := filepath.Join(root, "steamapps", "common", "Half-Life")
		if isfile(filepath.Join(p, "hl.exe")) && isdir(filepath.Join(p, "cstrike", "maps")) {
			return p
		}
	}
	return ""
}
func embeddedTextures(b []byte) bool {
	if len(b) < 124 {
		return false
	}
	p, n := uint32at(b, 20), uint32at(b, 24)
	if p < 124 || n < 4 || p+n > len(b) {
		return false
	}
	t := b[p : p+n]
	count := uint32at(t, 0)
	if count < 1 || count > 65535 || 4+4*count > len(t) {
		return false
	}
	for i := 0; i < count; i++ {
		o := uint32at(t, 4+i*4)
		if o == 0xffffffff {
			continue
		}
		if o+40 > len(t) {
			return false
		}
		w, h := uint32at(t, o+16), uint32at(t, o+20)
		if w < 1 || h < 1 || w > 4096 || h > 4096 {
			return false
		}
		for j := 0; j < 4; j++ {
			at := uint32at(t, o+24+4*j)
			if at < 40 || o+at+(w*h>>(2*j)) > len(t) {
				return false
			}
		}
	}
	return true
}
