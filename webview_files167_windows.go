//go:build webview && windows

package main

import (
	"path/filepath"
	"syscall"
)

func init() {
	webviewPublishNew167 = moveNewWebviewFile167
}

func moveNewWebviewFile167(draft, target string) (bool, error) {
	// Both paths are validated absolute local files in the same folder.
	// An extended-length path also supports destination names beyond MAX_PATH.
	from, err := syscall.UTF16PtrFromString(`\\?\` + filepath.FromSlash(draft))
	if err != nil {
		return false, err
	}
	to, err := syscall.UTF16PtrFromString(`\\?\` + filepath.FromSlash(target))
	if err != nil {
		return false, err
	}
	// MoveFileW fails if the destination exists. Unlike a hardlink, a
	// same-volume move is supported on FAT and exFAT removable drives.
	return true, syscall.MoveFile(from, to)
}
