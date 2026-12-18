package main

import (
	"archive/zip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

func checksum(r io.Reader) string {
	h := sha256.New()
	if _, e := io.Copy(h, r); e != nil {
		return ""
	}
	return hex.EncodeToString(h.Sum(nil))
}
func checkTree(root string, manifest map[string]string) bool {
	count := 0
	e := filepath.WalkDir(root, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.Type()&os.ModeSymlink != 0 {
			return fmt.Errorf("unexpected link")
		}
		if d.IsDir() {
			return nil
		}
		rel, err := filepath.Rel(root, p)
		if err != nil {
			return err
		}
		want, ok := manifest[filepath.ToSlash(rel)]
		if !ok || !d.Type().IsRegular() {
			return fmt.Errorf("unexpected file")
		}
		f, err := os.Open(p)
		if err != nil {
			return err
		}
		got := checksum(f)
		f.Close()
		if got != want {
			return fmt.Errorf("file mismatch")
		}
		count++
		return nil
	})
	return e == nil && count == len(manifest)
}
func prepare(cache, archive, manifest string) (string, bool, error) {
	var expected map[string]string
	if json.Unmarshal([]byte(manifest), &expected) != nil || len(expected) == 0 {
		return "", false, fmt.Errorf("运行库清单损坏")
	}
	for name, h := range expected {
		if !filepath.IsLocal(name) || strings.Contains(name, "\\") || len(h) != 64 {
			return "", false, fmt.Errorf("运行库路径无效")
		}
	}
	sum := sha256.Sum256([]byte(manifest))
	target := filepath.Join(cache, "desktop-"+hex.EncodeToString(sum[:10]))
	if checkTree(target, expected) {
		return target, false, nil
	}
	z, e := zip.NewReader(strings.NewReader(archive), int64(len(archive)))
	if e != nil {
		return "", false, e
	}
	if e = os.MkdirAll(cache, 0700); e != nil {
		return "", false, e
	}
	stage, e := os.MkdirTemp(cache, ".stage-")
	if e != nil {
		return "", false, e
	}
	keep := false
	defer func() {
		if !keep {
			os.RemoveAll(stage)
		}
	}()
	for _, f := range z.File {
		if _, ok := expected[f.Name]; !ok {
			return "", false, fmt.Errorf("找不到对应组件")
		}
		p := filepath.Join(stage, filepath.FromSlash(f.Name))
		if e = os.MkdirAll(filepath.Dir(p), 0700); e != nil {
			return "", false, e
		}
		src, e := f.Open()
		if e != nil {
			return "", false, e
		}
		dst, e := os.OpenFile(p, os.O_WRONLY|os.O_EXCL|os.O_CREATE, 0700)
		if e != nil {
			src.Close()
			return "", false, e
		}
		_, err := io.Copy(dst, src)
		src.Close()
		ce := dst.Close()
		if err != nil {
			return "", false, err
		}
		if ce != nil {
			return "", false, ce
		}
	}
	if !checkTree(stage, expected) {
		return "", false, fmt.Errorf("本地运行组件校验失败")
	}
	if e = os.Rename(stage, target); e == nil {
		return target, false, nil
	}
	if checkTree(target, expected) {
		return target, false, nil
	}
	// Leave modified or in-use caches alone. Use this verified copy for the session.
	keep = true
	return stage, true, nil
}
