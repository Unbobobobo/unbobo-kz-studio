package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLanguageRoundTripAndNativeCaptions(t *testing.T) {
	path := filepath.Join(t.TempDir(), "uks-preferences.json")
	if tr := dialogStrings(path); tr("保存文件") != "保存文件" {
		t.Fatal("first run must use Simplified Chinese")
	}
	for _, tc := range []struct{ lang, save, exit string }{
		{"zh-CN", "保存文件", "退出 UKS"}, {"en", "Save file", "Exit UKS"},
	} {
		prefs := preferences{Theme: "blue", SkipWelcome: true, KZEnhanced: false, Language: tc.lang, KeyProfile: "jack", LookSensitivity: 135, FlightSpeed: 690}
		if err := savePrefs(path, prefs); err != nil {
			t.Fatal(err)
		}
		raw, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		if round, ok := parsePrefs(raw); !ok || round != prefs {
			t.Fatalf("round-trip failed: %+v", round)
		}
		tr := dialogStrings(path)
		if tr("保存文件") != tc.save || tr("退出 UKS") != tc.exit || tr("map.uks.json") != "map.uks.json" {
			t.Fatalf("native dialog %q", tc.lang)
		}
		if !bytes.Contains(loadPage(path), []byte("const disk = "+strings.TrimSpace(string(raw))+";")) {
			t.Fatal("missing desktop startup language")
		}
	}
	for _, bad := range []string{"null", strings.Repeat(" ", 1030), "{\"theme\":\"light\",\"skipWelcome\":true,\"language\":\"not-supported\"}"} {
		if err := os.WriteFile(path, []byte(bad), 0600); err != nil {
			t.Fatal(err)
		}
		if dialogStrings(path)("保存文件") != "保存文件" {
			t.Fatal("invalid settings bypassed fallback")
		}
	}
}

func TestRetiredLocaleKeepsEditorPreferences169(t *testing.T) {
	path := filepath.Join(t.TempDir(), "uks-preferences.json")
	data := []byte(`{"theme":"dark","skipWelcome":true,"kzEnhanced":false,"keyProfile":"jack","toolKeys":"rtvbpcexh","lookSensitivity":145,"flightSpeed":660,"language":"ru"}`)
	got, ok := parsePrefs(data)
	want := preferences{Theme: "dark", SkipWelcome: true, KZEnhanced: false, KeyProfile: "jack", LookSensitivity: 145, FlightSpeed: 660, Language: "zh-CN", ToolKeys: "rtvbpcexh"}
	if !ok || got != want {
		t.Fatalf("legacy settings not preserved: %+v", got)
	}
	if err := os.WriteFile(path, data, 0600); err != nil {
		t.Fatal(err)
	}
	page := loadPage(path)
	if !bytes.Contains(page, []byte(`"language":"zh-CN"`)) || dialogStrings(path)("保存文件") != "保存文件" {
		t.Fatal("startup and native UI must agree")
	}
	if err := savePrefs(path, got); err != nil {
		t.Fatal(err)
	}
	saved, err := os.ReadFile(path)
	if err != nil || bytes.Contains(saved, []byte(`"ru"`)) {
		t.Fatal("retired locale was re-saved")
	}
}
