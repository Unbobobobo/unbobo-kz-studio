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
		{"zh-CN", "保存文件", "退出 UKS"}, {"en", "Save file", "Exit UKS"}, {"ru", "Сохранить файл", "Выйти из UKS"},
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
