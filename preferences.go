// Per-copy, portable preferences. The local HTTP origin changes on every launch.
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
)

type preferences struct {
	Theme       string `json:"theme"`
	SkipWelcome bool   `json:"skipWelcome"`
}

var prefMu sync.Mutex
var prefFile = func() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	return filepath.Join(filepath.Dir(exe), "uks-preferences.json")
}()

func parsePrefs(data []byte) (preferences, bool) {
	var raw struct {
		Theme string `json:"theme"`
		Skip  *bool  `json:"skipWelcome"`
	}
	if json.Unmarshal(data, &raw) != nil || raw.Skip == nil || (raw.Theme != "dark" && raw.Theme != "light" && raw.Theme != "system") {
		return preferences{}, false
	}
	return preferences{raw.Theme, *raw.Skip}, true
}
func loadPage(path string) []byte {
	prefMu.Lock()
	defer prefMu.Unlock()
	f, err := os.Open(path)
	if err != nil {
		return ui
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, 1025))
	if err != nil || len(data) > 1024 {
		return ui
	}
	p, valid := parsePrefs(data)
	if !valid {
		return ui
	}
	// Only the fixed enum and boolean are ever interpolated into the page.
	data, _ = json.Marshal(p)
	return bytes.Replace(ui, []byte("/*UKS_PREFS*/null"), data, 1)
}
func savePrefs(path string, p preferences) error {
	prefMu.Lock()
	defer prefMu.Unlock()
	if path == "" {
		return os.ErrInvalid
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".uks-settings-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	err = json.NewEncoder(f).Encode(p)
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), path)
}
func handlePrefs(w http.ResponseWriter, r *http.Request) {
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1024))
	p, ok := parsePrefs(data)
	if err != nil || !ok {
		reply(w, result{Detail: "设置内容无效。"})
		return
	}
	if savePrefs(prefFile, p) != nil {
		reply(w, result{Detail: "无法保存设置，请把 UKS 解压到可写目录。"})
		return
	}
	reply(w, result{OK: true})
}
