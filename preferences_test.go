package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPreferences(t *testing.T) {
	file := filepath.Join(t.TempDir(), "uks-preferences.json")
	if !bytes.Equal(loadPage(file), ui) {
		t.Fatal("unexpected first-run preference")
	}
	if bytes.Count(ui, []byte("/*UKS_PREFS*/null")) != 1 {
		t.Fatal("missing bootstrap slot")
	}
	for _, mode := range []string{"light", "dark", "system", "red", "yellow", "green", "blue"} {
		for _, skip := range []bool{false, true} {
			p := preferences{Theme: mode, SkipWelcome: skip, KZEnhanced: !skip, LookSensitivity: 175, FlightSpeed: 840}
			if err := savePrefs(file, p); err != nil {
				t.Fatal(err)
			}
			data, err := os.ReadFile(file)
			if err != nil {
				t.Fatal(err)
			}
			value, ok := parsePrefs(data)
			if !ok || value != p {
				t.Fatal("roundtrip", value)
			}
			b, _ := json.Marshal(p)
			if !bytes.Equal(loadPage(file), bytes.Replace(ui, []byte("/*UKS_PREFS*/null"), b, 1)) {
				t.Fatal("boot settings")
			}
		}
	}
	for _, bad := range []string{`{"theme":"dark","skipWelcome":true,"kzEnhanced":"false"}`, `{"theme":"light","skipWelcome":true,"kzEnhanced":1}`, "{}", "[]", "null", `{"theme":"#ffee00","skipWelcome":true}`, `{"theme":"pink","skipWelcome":false}`, "{\"theme\":\"dark\",\"skipWelcome\":12}", "{\"theme\":\"</script>\",\"skipWelcome\":true}", strings.Repeat("x", 1200)} {
		if err := os.WriteFile(file, []byte(bad), 0600); err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(loadPage(file), ui) {
			t.Fatal("invalid preference affected page")
		}
	}
}
func TestPreferencesHTTP(t *testing.T) {
	old, key0, o := prefFile, key, origin
	defer func() { prefFile, key, origin = old, key0, o }()
	prefFile = filepath.Join(t.TempDir(), "uks-preferences.json")
	key, origin = "abc", "http://127.0.0.1:10101"
	post := func(from string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, origin+"/abc/preferences", strings.NewReader("{\"theme\":\"dark\",\"skipWelcome\":true}"))
		r.Header.Set("X-UKS", "local")
		r.Header.Set("Origin", from)
		w := httptest.NewRecorder()
		serve(w, r)
		return w
	}
	if post("http://127.0.0.1:1").Code != 403 || isfile(prefFile) {
		t.Fatal("unexpected origin accepted")
	}
	mu.Lock()
	defer mu.Unlock()
	if w := post(origin); w.Code != 200 || !isfile(prefFile) {
		t.Fatal("saving while busy", w.Body.String())
	}
}

func TestKZEnhancementCompatibility(t *testing.T) {
	// Existing light/dark/colored skins and flight preferences must survive migration.
	previous := `{"theme":"green","skipWelcome":true,"lookSensitivity":175,"flightSpeed":840`
	for _, tc := range []struct {
		suffix  string
		enabled bool
	}{
		{`}`, true}, {`,"kzEnhanced":false}`, false}, {`,"kzEnhanced":true}`, true},
	} {
		p, ok := parsePrefs([]byte(previous + tc.suffix))
		if !ok || p.KZEnhanced != tc.enabled || p.Theme != "green" || !p.SkipWelcome || p.LookSensitivity != 175 || p.FlightSpeed != 840 {
			t.Fatalf("unexpected settings after mode migration: %+v (expected KZ %t)", p, tc.enabled)
		}
	}
}

func TestFlightSettings(t *testing.T) {
	prior, ok := parsePrefs([]byte(`{"theme":"light","skipWelcome":true}`))
	if !ok || prior.Theme != "light" || !prior.SkipWelcome || !prior.KZEnhanced || prior.LookSensitivity != 100 || prior.FlightSpeed != 480 {
		t.Fatal("legacy preference migration", prior)
	}
	for _, test := range []struct {
		look, speed int
		ok          bool
	}{
		{25, 60, true}, {300, 1920, true}, {100, 480, true}, {24, 480, false}, {0, 480, false}, {301, 60, false}, {125, 30, false}, {125, 1950, false}, {99, 480, false}, {100, 481, false},
	} {
		data, _ := json.Marshal(preferences{Theme: "system", LookSensitivity: test.look, FlightSpeed: test.speed})
		got, ok := parsePrefs(data)
		if ok != test.ok || ok && (got.LookSensitivity != test.look || got.FlightSpeed != test.speed) {
			t.Fatalf("unexpected preferences %+v -> %+v", test, got)
		}
	}
}

func TestToolKeys(t *testing.T) {
	base := `{"theme":"green","skipWelcome":true,"kzEnhanced":false,"lookSensitivity":175,"flightSpeed":840`
	legacy, ok := parsePrefs([]byte(base + "}"))
	if !ok || legacy.ToolKeys != "" {
		t.Fatalf("missing keys should use defaults: %+v", legacy)
	}
	file := filepath.Join(t.TempDir(), "uks-preferences.json")
	for _, keys := range []string{"", "ntvbplexh", "trvbpcexh", "qwsdvbmko"} {
		p, ok := parsePrefs([]byte(base + `,"toolKeys":"` + keys + `"}`))
		want := legacy
		want.ToolKeys = keys
		if !ok || p != want {
			t.Fatalf("keys %q changed other settings: %+v", keys, p)
		}
		if err := savePrefs(file, p); err != nil {
			t.Fatal(err)
		}
		b, _ := json.Marshal(p)
		if !bytes.Equal(loadPage(file), bytes.Replace(ui, []byte("/*UKS_PREFS*/null"), b, 1)) {
			t.Fatal("key bindings not restored at launch", keys)
		}
	}
	for _, keys := range []string{"ttvbpcexh", "tvbpcexh", "nrtvbpcexh", "7tvbpcexh", "Ntvbpcexh", "atvbpcexh", "ftvbpcexh", "gtvbpcexh", "itvbpcexh", "ztvbpcexh", "字bpcexh", "</script>"} {
		if _, ok := parsePrefs([]byte(base + `,"toolKeys":"` + keys + `"}`)); ok {
			t.Fatalf("accepted invalid keys %q", keys)
		}
	}
}

func TestKeyProfile(t *testing.T) {
	file := filepath.Join(t.TempDir(), "uks-preferences.json")
	base := `{"theme":"green","skipWelcome":true,"kzEnhanced":false,"toolKeys":"trvbpcexh"`
	for _, tc := range []struct {
		field, profile string
		valid          bool
	}{
		{`}`, "", true},
		{`,"keyProfile":"uks"}`, "uks", true},
		{`,"keyProfile":"jack"}`, "jack", true},
		{`,"keyProfile":0}`, "", false},
		{`,"keyProfile":"unknown"}`, "", false},
	} {
		prefs, ok := parsePrefs([]byte(base + tc.field))
		if ok != tc.valid {
			t.Fatalf("%s: validity = %t", tc.field, ok)
		}
		if !ok {
			continue
		}
		if prefs.KeyProfile != tc.profile || prefs.ToolKeys != "trvbpcexh" || prefs.KZEnhanced || prefs.Theme != "green" {
			t.Fatalf("changed the keyboard preferences or existing settings: %+v", prefs)
		}
		if err := savePrefs(file, prefs); err != nil {
			t.Fatal(err)
		}
		saved, _ := json.Marshal(prefs)
		if !bytes.Equal(loadPage(file), bytes.Replace(ui, []byte("/*UKS_PREFS*/null"), saved, 1)) {
			t.Fatal("did not restore selected keyboard profile")
		}
	}
}

func TestLanguagePreference(t *testing.T) {
	for _, language := range []string{"zh-CN", "en", "ru"} {
		data := []byte(`{"theme":"green","skipWelcome":true,"language":"` + language + `"}`)
		p, ok := parsePrefs(data)
		if !ok || p.Language != language {
			t.Fatalf("language %q was not preserved: %+v", language, p)
		}
	}
	p, ok := parsePrefs([]byte(`{"theme":"green","skipWelcome":true}`))
	if !ok || p.Language != "" {
		t.Fatalf("legacy preference compatibility: %+v", p)
	}
	if _, ok := parsePrefs([]byte(`{"theme":"green","skipWelcome":true,"language":"fr"}`)); ok {
		t.Fatal("accepted unsupported language")
	}
}

func TestActionLibrary14(t *testing.T) {
	old := prefFile
	defer func() { prefFile = old }()
	prefFile = filepath.Join(t.TempDir(), "uks-preferences.json")
	prefs := preferences{Theme: "green", SkipWelcome: true, KZEnhanced: false, LookSensitivity: 150, FlightSpeed: 600}
	if err := savePrefs(prefFile, prefs); err != nil {
		t.Fatal(err)
	}
	before, _ := os.ReadFile(prefFile)
	post := func(s string) string {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(http.MethodPost, "/preferences", strings.NewReader(s))
		handlePrefs(w, r)
		return w.Body.String()
	}
	read := func() string { return post(`{"actions14":"read"}`) }
	if !strings.Contains(read(), `"entries":[]`) {
		t.Fatal("fresh library")
	}
	entry := `{"name":"工业平台","steps":[{"kind":"move","delta":[32,0,16],"lock":false},{"kind":"bevel","mode":"top","mat":"UKS_AMBER","amount":4},{"kind":"paint","scope":"walls","mat":"KB_TILE"},{"kind":"split","axis":0,"count":2,"mat":"KB_SIDE"}]}`
	ok := `{"actions14":"write","entries":[` + entry + `]}`
	if !strings.Contains(post(ok), `"OK":true`) {
		t.Fatal("library write")
	}
	saved := read()
	if !strings.Contains(saved, "工业平台") || !strings.Contains(saved, `"axis":0`) || !strings.Contains(saved, `"lock":false`) {
		t.Fatal(saved)
	}
	for _, bad := range []string{strings.Replace(ok, "move", "tool", 1), strings.Replace(ok, "delta", "unknown", 1), strings.Replace(ok, "32,0", "9999,0", 1), `{"actions14":"write"}`, `{"actions14":"write","entries":[` + entry + "," + entry + "]}"} {
		if strings.Contains(post(bad), `"OK":true`) || saved != read() {
			t.Fatal("invalid data changed library")
		}
	}
	after, _ := os.ReadFile(prefFile)
	if !bytes.Equal(before, after) {
		t.Fatal("library write changed settings")
	}
	if !strings.Contains(post(`{"theme":"light","skipWelcome":false}`), `"OK":true`) || read() != saved {
		t.Fatal("settings and action library must be independent")
	}
}
