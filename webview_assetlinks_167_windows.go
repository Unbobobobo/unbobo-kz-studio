//go:build webview && windows

package main

import (
	"os"
	"syscall"
)

const webviewAssetOpenFlags167 = os.O_RDONLY

func webviewLinks167(file *os.File) (uint64, error) {
	var info syscall.ByHandleFileInformation
	err := syscall.GetFileInformationByHandle(syscall.Handle(file.Fd()), &info)
	return uint64(info.NumberOfLinks), err
}
