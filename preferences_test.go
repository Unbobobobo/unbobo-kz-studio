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
