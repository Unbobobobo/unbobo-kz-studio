// Per-copy portable preferences. Never persist model keys or project content.
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"unicode/utf8"
)

type preferences struct {
	Theme           string `json:"theme"`
	SkipWelcome     bool   `json:"skipWelcome"`
	KZEnhanced      bool   `json:"kzEnhanced"`
	LookSensitivity int    `json:"lookSensitivity"`
	FlightSpeed     int    `json:"flightSpeed"`
	ToolKeys        string `json:"toolKeys,omitempty"`
	KeyProfile      string `json:"keyProfile,omitempty"`
	Language        string `json:"language,omitempty"`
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
		ToolKeys        string `json:"toolKeys"`
		KeyProfile      string `json:"keyProfile"`
		Language        string `json:"language"`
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
	// A retired V1.68 locale must not invalidate the other portable settings.
	if raw.Language == "ru" {
		raw.Language = "zh-CN"
	}
	if raw.Language != "" && raw.Language != "zh-CN" && raw.Language != "en" {
		return preferences{}, false
	}
	// New sessions default to Simplified Chinese in start.js. Preserve legacy files.
	language := raw.Language
	p := preferences{Theme: raw.Theme, SkipWelcome: *raw.Skip, KZEnhanced: true, LookSensitivity: 100, FlightSpeed: 480, Language: language}
	if raw.KZEnhanced != nil {
		p.KZEnhanced = *raw.KZEnhanced
	}
	if raw.LookSensitivity != nil {
		p.LookSensitivity = *raw.LookSensitivity
	}
	if raw.FlightSpeed != nil {
		p.FlightSpeed = *raw.FlightSpeed
	}
	switch raw.KeyProfile {
	case "", "uks", "jack":
		p.KeyProfile = raw.KeyProfile
	default:
		return preferences{}, false
	}
	// Empty means the original bindings. Only single, distinct, unreserved letters are accepted.
	if raw.ToolKeys != "" {
		if len(raw.ToolKeys) != 9 {
			return preferences{}, false
		}
		var seen [26]bool
		for _, k := range raw.ToolKeys {
			if k < 'a' || k > 'z' || seen[k-'a'] || k == 'a' || k == 'f' || k == 'g' || k == 'i' || k == 'z' {
				return preferences{}, false
			}
			seen[k-'a'] = true
		}
		p.ToolKeys = raw.ToolKeys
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
	// Inject only the validated preferences.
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
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxActionsBytes))
	var branch struct {
		Actions string `json:"actions14"`
	}
	if err == nil && json.Unmarshal(data, &branch) == nil && branch.Actions != "" {
		handleActions14(w, data)
		return
	}
	if len(data) > 1024 {
		reply(w, result{Detail: "设置内容无效。"})
		return
	}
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

// The action library has its own file, separate from editor preferences and
// backups. The path is always local to this copy of UKS. Steps are data only.
const maxActionsBytes = 256 << 10

type actionStep14 struct {
	Kind    string    `json:"kind"`
	Mode    string    `json:"mode,omitempty"`
	Scope   string    `json:"scope,omitempty"`
	Mat     string    `json:"mat,omitempty"`
	Axis    *int      `json:"axis,omitempty"`
	Amount  float64   `json:"amount,omitempty"`
	Count   int       `json:"count,omitempty"`
	Spacing float64   `json:"spacing,omitempty"`
	Lock    *bool     `json:"lock,omitempty"`
	Delta   []float64 `json:"delta,omitempty"`
	Pick    []int     `json:"pick,omitempty"`
}
type actionEntry14 struct {
	Name  string         `json:"name"`
	Steps []actionStep14 `json:"steps"`
}

func validActions14(entries []actionEntry14) bool {
	if entries == nil || len(entries) > 32 {
		return false
	}
	names := make(map[string]bool)
	for _, a := range entries {
		if strings.TrimSpace(a.Name) == "" || utf8.RuneCountInString(a.Name) > 40 || names[a.Name] || len(a.Steps) < 1 || len(a.Steps) > 32 {
			return false
		}
		names[a.Name] = true
		for _, s := range a.Steps {
			if len(s.Pick) > 512 || len(s.Mat) > 15 || len(s.Delta) > 3 || s.Axis != nil && (*s.Axis < 0 || *s.Axis > 2) {
				return false
			}
			used := make(map[int]bool)
			for _, idx := range s.Pick {
				if idx < 0 || idx > 511 || used[idx] {
					return false
				}
				used[idx] = true
			}
			for _, c := range s.Mat {
				if c < 33 || c > 126 || strings.ContainsRune("()[]\"\\", c) {
					return false
				}
			}
			switch s.Scope {
			case "", "all", "walls", "top", "bottom", "xp", "xm", "yp", "ym":
			default:
				return false
			}
			switch s.Mode {
			case "", "top", "vertical", "face", "min", "center", "max":
			default:
				return false
			}
			switch s.Kind {
			case "move":
				if len(s.Delta) != 3 || s.Delta[0] == 0 && s.Delta[1] == 0 && s.Delta[2] == 0 {
					return false
				}
				for _, n := range s.Delta {
					if n < -8190 || n > 8190 {
						return false
					}
				}
			case "resize":
				if s.Axis == nil || s.Amount < 1 || s.Amount > 8190 || (s.Mode != "min" && s.Mode != "center" && s.Mode != "max") {
					return false
				}
			case "rotate":
				if s.Axis == nil || s.Amount == 0 || s.Amount < -360000 || s.Amount > 360000 {
					return false
				}
			case "paint":
				if s.Scope == "" || s.Mat == "" {
					return false
				}
			case "split":
				if s.Axis == nil || s.Mat == "" || !((s.Count >= 2 && s.Count <= 64 && s.Spacing == 0) || (s.Spacing >= 1 && s.Spacing <= 8190 && s.Count == 0)) {
					return false
				}
			case "inset", "bevel", "push", "extrude":
				if s.Amount == 0 || s.Amount < -8190 || s.Amount > 8190 || s.Kind != "push" && (s.Amount < 1 || s.Mat == "") {
					return false
				}
				if s.Kind == "bevel" && s.Mode == "" {
					return false
				}
				if (s.Kind != "bevel" || s.Mode == "face") && (s.Scope == "" || s.Scope == "walls" || s.Scope == "all") {
					return false
				}
			default:
				return false
			}
		}
	}
	return true
}
func handleActions14(w http.ResponseWriter, data []byte) {
	var req struct {
		Action  string          `json:"actions14"`
		Entries []actionEntry14 `json:"entries"`
	}
	invalid := result{Detail: "操作库内容无效，请检查动作格式和数量。"}
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	if dec.Decode(&req) != nil || prefFile == "" {
		reply(w, invalid)
		return
	}
	prefMu.Lock()
	defer prefMu.Unlock()
	file := filepath.Join(filepath.Dir(prefFile), "uks-actions.json")
	if req.Action == "read" {
		entries := []actionEntry14{}
		f, err := os.Open(file)
		if err == nil {
			defer f.Close()
			raw, readErr := io.ReadAll(io.LimitReader(f, maxActionsBytes+1))
			d := json.NewDecoder(bytes.NewReader(raw))
			d.DisallowUnknownFields()
			if readErr != nil || len(raw) > maxActionsBytes || !json.Valid(raw) || d.Decode(&entries) != nil || !validActions14(entries) {
				reply(w, result{Detail: "本机动作库格式不正确，未覆盖原文件。"})
				return
			}
		} else if !os.IsNotExist(err) {
			reply(w, result{Detail: "无法打开本机动作库。"})
			return
		}
		reply(w, map[string]any{"OK": true, "entries": entries})
		return
	}
	if req.Action != "write" || !validActions14(req.Entries) {
		reply(w, invalid)
		return
	}
	raw, err := json.Marshal(req.Entries)
	if err != nil || len(raw) > maxActionsBytes {
		reply(w, invalid)
		return
	}
	temp, err := os.CreateTemp(filepath.Dir(file), ".uks-actions-*.tmp")
	if err == nil {
		defer os.Remove(temp.Name())
		_, err = temp.Write(raw)
		if cerr := temp.Close(); err == nil {
			err = cerr
		}
		if err == nil {
			err = os.Rename(temp.Name(), file)
		}
	}
	if err != nil {
		reply(w, result{Detail: "无法保存动作库，请检查程序目录的写入权限。"})
		return
	}
	reply(w, result{OK: true})
}
