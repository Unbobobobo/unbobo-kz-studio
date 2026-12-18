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
	for _, mode := range []string{"light", "dark", "system"} {
		for _, skip := range []bool{false, true} {
			p := preferences{mode, skip}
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
	for _, bad := range []string{"{}", "[]", "null", "{\"theme\":\"dark\",\"skipWelcome\":12}", "{\"theme\":\"</script>\",\"skipWelcome\":true}", strings.Repeat("x", 1200)} {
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
