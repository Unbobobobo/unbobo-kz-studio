//go:build webview && (darwin || linux)

package main

import (
	"errors"
	"os"
	"syscall"
)

const webviewAssetOpenFlags167 = os.O_RDONLY | syscall.O_NONBLOCK

func webviewLinks167(file *os.File) (uint64, error) {
	info, err := file.Stat()
	if err != nil {
		return 0, err
	}
	stat, ok := info.Sys().(*syscall.Stat_t)
	if !ok {
		return 0, errors.New("file link count unavailable")
	}
	return uint64(stat.Nlink), nil
}
