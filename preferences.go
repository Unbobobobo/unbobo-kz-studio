// Per-copy portable preferences. Never persist model keys or project content.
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
	Theme           string `json:"theme"`
	SkipWelcome     bool   `json:"skipWelcome"`
	KZEnhanced      bool   `json:"kzEnhanced"`
	LookSensitivity int    `json:"lookSensitivity"`
	FlightSpeed     int    `json:"flightSpeed"`
}

var prefMu sync.Mutex
var prefFile = filepath.Join(desktopHome(), "uks-preferences.json")

func parsePrefs(data []byte) (preferences, bool) {
	var raw struct {
		Theme           string `json:"theme"`
		Skip            *bool  `json:"skipWelcome"`
		KZEnhanced      *bool  `json:"kzEnhanced"`
		LookSensitivity *int   `json:"lookSensitivity"`
		FlightSpeed     *int   `json:"flightSpeed"`
	}
	if json.Unmarshal(data, &raw) != nil || raw.Skip == nil {
		return preferences{}, false
	}
	switch raw.Theme {
	case "dark", "light", "system", "red", "yellow", "green", "blue":
	default:
		return preferences{}, false
	}
	// Older installs use KZ by default. Missing and explicit false must stay distinct.
	p := preferences{Theme: raw.Theme, SkipWelcome: *raw.Skip, KZEnhanced: true, LookSensitivity: 100, FlightSpeed: 480}
	if raw.KZEnhanced != nil {
		p.KZEnhanced = *raw.KZEnhanced
	}
	if raw.LookSensitivity != nil {
		p.LookSensitivity = *raw.LookSensitivity
	}
	if raw.FlightSpeed != nil {
		p.FlightSpeed = *raw.FlightSpeed
	}
	if p.LookSensitivity < 25 || p.LookSensitivity > 300 || p.LookSensitivity%5 != 0 || p.FlightSpeed < 60 || p.FlightSpeed > 1920 || p.FlightSpeed%30 != 0 {
		return preferences{}, false
	}
	return p, true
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
	// Inject only validated enum, boolean and bounded integer settings.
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
