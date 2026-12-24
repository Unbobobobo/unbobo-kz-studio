//go:build webview

package main

import (
	"archive/zip"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

var (
	objBase174      = regexp.MustCompile("^[a-zA-Z0-9_-]{1,45}$")
	objDevice174    = regexp.MustCompile("(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])$")
	objImage174     = regexp.MustCompile("^textures/tex_[a-zA-Z0-9_-]{1,75}[.]png$")
	errOBJFiles174  = errors.New("OBJ 和 MTL 文件不完整或贴图路径无效。")
	errOBJFolder174 = errors.New("无法创建 OBJ 导出文件夹，请选择可写的位置。")
	errOBJWrite174  = errors.New("无法写入 OBJ 文件，请检查磁盘空间与权限。")
)

func (s *webviewFiles167) beginOBJ174(req webviewSaveRequest167) (string, error) {
	if req.Project || req.As || req.Handle != "" || !objBase174.MatchString(req.Name) || objDevice174.MatchString(req.Name) {
		return "", errOBJFiles174
	}
	if req.Size < 1 || req.Size > webviewExportLimit167 {
		return "", errors.New("文件超过保存容量，请减小文件后再试。")
	}
	if s.pickOBJFolder == nil || !s.reservePrompt() {
		return "", errors.New("请先完成上一次本机文件操作。")
	}
	defer s.releasePrompt()
	dir, err := s.pickOBJFolder()
	if webviewDialogCanceled167(err) || err == nil && dir == "" {
		return "", nil
	}
	if err != nil {
		return "", errOBJFolder174
	}
	target, err := webviewPath167(filepath.Join(dir, req.Name))
	if err != nil {
		return "", err
	}
	root, err := target.openRoot()
	if err != nil {
		return "", errOBJFolder174
	}
	return s.stageSave(req, target, root, webviewFingerprint167{}, "")
}

func objEntries174(zipFile *zip.Reader, base string, size int64) ([]*zip.File, error) {
	if len(zipFile.File) < 2 || len(zipFile.File) > 32002 {
		return nil, errOBJFiles174
	}
	obj, mtl := base+".obj", base+".mtl"
	names := make(map[string]bool, len(zipFile.File))
	remaining := uint64(size)
	for _, entry := range zipFile.File {
		key := strings.ToLower(entry.Name)
		// Only the editor's stored ZIP format, the expected pair, and flat
		// PNG names are accepted. The selected folder cannot be escaped.
		if names[key] || !entry.Mode().IsRegular() || entry.Method != zip.Store ||
			entry.UncompressedSize64 == 0 || entry.UncompressedSize64 > remaining ||
			entry.CompressedSize64 != entry.UncompressedSize64 ||
			entry.Name != obj && entry.Name != mtl && !objImage174.MatchString(entry.Name) {
			return nil, errOBJFiles174
		}
		names[key] = true
		remaining -= entry.UncompressedSize64
	}
	if !names[strings.ToLower(obj)] || !names[strings.ToLower(mtl)] {
		return nil, errOBJFiles174
	}
	return zipFile.File, nil
}

func allocateOBJFolder174(root *os.Root, stem string) (string, error) {
	name := stem + "_OBJ"
	for i := 1; i <= 1000; i++ {
		candidate := name
		if i > 1 {
			candidate += "_" + strconv.Itoa(i)
		}
		err := root.Mkdir(candidate, 0755)
		if err == nil {
			return candidate, nil
		}
		if !os.IsExist(err) {
			break
		}
	}
	return "", errOBJFolder174
}

func sameOBJEntry174(root *os.Root, name string, expected os.FileInfo) bool {
	if expected == nil {
		return false
	}
	current, err := root.Lstat(name)
	return err == nil && os.SameFile(current, expected)
}

type objWritten174 struct {
	name string
	info os.FileInfo
}

func writeOBJEntry174(root *os.Root, entry *zip.File) (objWritten174, error) {
	name := filepath.FromSlash(entry.Name)
	in, err := entry.Open()
	if err != nil {
		return objWritten174{}, errOBJFiles174
	}
	defer in.Close()
	out, err := root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
	if err != nil {
		return objWritten174{}, errOBJWrite174
	}
	defer out.Close()
	info, err := out.Stat()
	if err != nil {
		return objWritten174{}, errOBJWrite174
	}
	written := objWritten174{name, info}
	// Reading to EOF also checks the entry CRC in archive/zip.
	n, err := io.Copy(out, in)
	if err != nil || uint64(n) != entry.UncompressedSize64 {
		return written, errOBJWrite174
	}
	if out.Sync() != nil || out.Close() != nil {
		return written, errOBJWrite174
	}
	return written, nil
}

func finishOBJ174(job *webviewSave167) (string, error) {
	if job.file.verifyRoot() != nil {
		return "", webviewConflict167
	}
	input, info, err := webviewReadFile167(job.root, job.draft, job.size)
	if err != nil {
		return "", errOBJFiles174
	}
	defer input.Close()
	if !os.SameFile(job.spoolInfo, info) || info.Size() != job.size {
		return "", errOBJFiles174
	}
	archive, err := zip.NewReader(input, job.size)
	if err != nil {
		return "", errOBJFiles174
	}
	entries, err := objEntries174(archive, job.file.name, job.size)
	if err != nil {
		return "", err
	}
	name, err := allocateOBJFolder174(job.root, job.file.name)
	if err != nil {
		return "", err
	}
	folderInfo, err := job.root.Lstat(name)
	if err != nil || !folderInfo.IsDir() {
		return "", errOBJFolder174
	}
	folder, err := job.root.OpenRoot(name)
	if err != nil {
		if sameOBJEntry174(job.root, name, folderInfo) {
			_ = job.root.Remove(name)
		}
		return "", errOBJFolder174
	}
	defer folder.Close()
	opened, err := folder.Stat(".")
	if err != nil || !os.SameFile(opened, folderInfo) {
		return "", errOBJFolder174
	}

	ok := false
	var written []objWritten174
	defer func() {
		if ok {
			return
		}
		// Roll back only files and directories that belong to this export.
		for i := len(written) - 1; i >= 0; i-- {
			entry := written[i]
			if sameOBJEntry174(folder, entry.name, entry.info) {
				_ = folder.Remove(entry.name)
			}
		}
		_ = folder.Close()
		if sameOBJEntry174(job.root, name, folderInfo) {
			_ = job.root.Remove(name)
		}
	}()
	hasImages := len(entries) > 2
	if hasImages {
		if err := folder.Mkdir("textures", 0755); err != nil {
			return "", errOBJFolder174
		}
		info, err := folder.Lstat("textures")
		if err != nil || !info.IsDir() {
			return "", errOBJFolder174
		}
		written = append(written, objWritten174{"textures", info})
	}
	for _, entry := range entries {
		saved, err := writeOBJEntry174(folder, entry)
		if saved.info != nil {
			written = append(written, saved)
		}
		if err != nil {
			return "", err
		}
	}
	if job.file.verifyRoot() != nil || !sameOBJEntry174(job.root, name, folderInfo) {
		return "", webviewConflict167
	}
	ok = true
	return name, nil
}
