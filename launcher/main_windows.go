package main

import (
	_ "embed"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

//go:embed runtime.zip
var runtimeZIP string

//go:embed manifest.json
var fileManifest string

var releaseTitle = "Unbobo KZ Studio"

func alert(s string) {
	p, _ := syscall.UTF16PtrFromString(s)
	title, _ := syscall.UTF16PtrFromString(releaseTitle)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(title)), 0x10)
}
func start() error {
	local, e := os.UserCacheDir()
	if e != nil {
		return e
	}
	root, temporary, e := prepare(filepath.Join(local, "UnboboKZStudio"), runtimeZIP, fileManifest)
	if e != nil {
		return e
	}
	if temporary {
		defer os.RemoveAll(root)
	}
	me, e := os.Executable()
	if e != nil {
		return e
	}
	home := filepath.Dir(me)
	cmd := exec.Command(filepath.Join(root, "UKS-Desktop.exe"))
	cmd.Dir = root
	for _, v := range os.Environ() {
		name, _, _ := strings.Cut(v, "=")
		name = strings.ToUpper(name)
		if name != "UKS_PORTABLE_HOME" && name != "UKS_INTERNAL_MODE" && name != "NODE_OPTIONS" && name != "NODE_PATH" && !strings.HasPrefix(name, "ELECTRON_") {
			cmd.Env = append(cmd.Env, v)
		}
	}
	cmd.Env = append(cmd.Env, "UKS_PORTABLE_HOME="+home)
	if e = cmd.Run(); e != nil {
		return fmt.Errorf("无法运行桌面组件。%w", e)
	}
	return nil
}
func main() {
	if e := start(); e != nil {
		alert("启动失败，请确认已解压程序，系统盘有足够可用空间，且当前用户可写入本地缓存目录。\n\n" + e.Error())
	}
}
