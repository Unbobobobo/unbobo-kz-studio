//go:build webview

package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWebviewBeforeCloseKeepsNativeDialogOpen167(t *testing.T) {
	host := &webviewContext167{origin: "http://wails.localhost", session: "session-secret"}
	host.files = newWebviewFiles167(nil, nil)
	host.dialog.Lock()
	defer host.dialog.Unlock()
	if !host.beforeClose(context.Background()) {
		t.Fatal("native dialog close must not quit the editor")
	}
	host.lifecycle.Lock()
	defer host.lifecycle.Unlock()
	if host.quitID != "" {
		t.Fatal("native dialog close started a quit handshake")
	}
}

func TestWebviewLocalRoute167(t *testing.T) {
	host := &webviewContext167{origin: "http://wails.localhost", session: "session-secret"}
	host.core = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != "uks.internal" || !strings.HasPrefix(r.URL.Path, "/"+internalPrefix167+"/") ||
			r.Header.Get("Origin") != internalOrigin167 || r.Header.Get("X-UKS") != "local" ||
			r.Header.Get(sessionHeader167) != "" {
			t.Fatalf("invalid core request %s, %s, %v", r.Host, r.RequestURI, r.Header)
		}
		w.WriteHeader(http.StatusNoContent)
	})
	for _, tc := range []struct {
		method   string
		url      string
		origin   string
		fetch    string
		secret   string
		expected int
	}{
		{"POST", "/status", "http://wails.localhost", "same-origin", host.session, 204},
		{"POST", "/debug?kind=p3", "", "", host.session, 204},
		{"GET", "/bsp", "", "same-origin", host.session, 204},
		{"GET", "/bsp", "", "", "", 403},
		{"POST", "/status", "", "", "incorrect", 403},
		{"POST", "/status", "https://evil.example", "", host.session, 403},
		{"POST", "/status", "", "cross-site", host.session, 403},
		{"POST", "/status", "", "", host.session + " ", 403},
		{"POST", "/%73tatus", "", "", host.session, 403},
		{"POST", "https://other.localhost/status", "", "", host.session, 403},
		{"POST", "https://wails.localhost/status", "", "", host.session, 403},
		{"POST", "/debug?kind=../foo", "", "", host.session, 404},
		{"POST", "/status?hidden=yes", "", "", host.session, 404},
		{"GET", "/status", "", "", host.session, 404},
		{"OPTIONS", "/status", "", "", host.session, 404},
		{"POST", "/compiler", "", "", host.session, 404},
		{"POST", "/desktop167/asset-read?path=foo", "", "", host.session, 404},
	} {
		target := tc.url
		if strings.HasPrefix(target, "/") {
			target = host.origin + target
		}
		request := httptest.NewRequest(tc.method, target, http.NoBody)
		if tc.secret != "" {
			request.Header.Set(sessionHeader167, tc.secret)
		}
		if tc.origin != "" {
			request.Header.Set("Origin", tc.origin)
		}
		if tc.fetch != "" {
			request.Header.Set("Sec-Fetch-Site", tc.fetch)
		}
		rec := httptest.NewRecorder()
		host.ServeHTTP(rec, request)
		if rec.Code != tc.expected {
			t.Errorf("%s %s => %d, want %d", tc.method, tc.url, rec.Code, tc.expected)
		}
	}

	request := httptest.NewRequest("GET", host.origin+"/", http.NoBody)
	rec := httptest.NewRecorder()
	host.ServeHTTP(rec, request)
	body, err := io.ReadAll(rec.Result().Body)
	meta := "<meta name=\"uks-webview-session\" content=\"" + host.session + "\">"
	if err != nil || rec.Code != 200 || !strings.Contains(rec.Header().Get("Content-Security-Policy"), "script-src 'self'") ||
		!strings.Contains(string(body), "<head>\n"+meta) {
		t.Fatalf("page is missing local host metadata or CSP, code %d, error %v", rec.Code, err)
	}
	request.Header.Set("Sec-Fetch-Site", "cross-site")
	rec = httptest.NewRecorder()
	host.ServeHTTP(rec, request)
	if rec.Code != 403 || strings.Contains(rec.Body.String(), host.session) {
		t.Fatalf("nonlocal navigation returned page or session")
	}
}

func TestWebviewExternalLinks167(t *testing.T) {
	for _, address := range []string{
		"https://github.com/twhl-community/VHLT-V34/releases/tag/V34",
		"https://aistudio.google.com/app/apikey",
		"https://uks-kz-textures.encouragingoasis8.chatgpt.site/",
		"https://uks-kz-textures.encouragingoasis8.chatgpt.site/models",
		"mailto:eezzcsgo@gmail.com",
	} {
		if _, ok := allowedExternal167(address); !ok {
			t.Errorf("valid link rejected: %s", address)
		}
	}
	for _, address := range []string{
		"https://github.com:443/", "https://github.com@other.example/", "https://other.example/github.com",
		"http://github.com", "file:///tmp/file", "https://github.com\\@other.example/",
		"mailto:eezzcsgo@gmail.com?subject=extra", "//github.com",
		"http://uks-kz-textures.encouragingoasis8.chatgpt.site/",
		"https://uks-kz-textures.encouragingoasis8.chatgpt.site.example.com/",
	} {
		if _, ok := allowedExternal167(address); ok {
			t.Errorf("external link should be rejected: %s", address)
		}
	}
}

func TestWebviewNativeTransfer167(t *testing.T) {
	directory := t.TempDir()
	target := filepath.Join(directory, "demo.uks.json")
	if err := os.WriteFile(target, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	host := &webviewContext167{origin: "http://wails.localhost", session: "session-secret"}
	host.files = newWebviewFiles167(func(mode string) ([]string, error) {
		if mode != "map" {
			t.Fatalf("unexpected selection mode %q", mode)
		}
		return []string{target}, nil
	}, func(string, bool) (string, error) { return "", nil })
	t.Cleanup(host.files.close)
	host.assets = newWebviewAssets167(filepath.Join(directory, "prefs.json"), func() (string, error) { return "", nil })
	route := func(method, path, data string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, host.origin+nativePrefix167+path, strings.NewReader(data))
		req.Header.Set(sessionHeader167, host.session)
		res := httptest.NewRecorder()
		host.ServeHTTP(res, req)
		return res
	}
	res := route("POST", "open", "{\"mode\":\"map\"}")
	var selection struct{ Files []struct{ Ticket string } }
	if res.Code != 200 || json.Unmarshal(res.Body.Bytes(), &selection) != nil ||
		len(selection.Files) != 1 || selection.Files[0].Ticket == "" {
		t.Fatalf("open response incorrect: %d %s", res.Code, res.Body.String())
	}
	ticket := selection.Files[0].Ticket
	res = route("GET", "read?ticket="+ticket+"&offset=0&length=2", "")
	if res.Code != 200 || res.Body.String() != "{}" ||
		res.Header().Get("Content-Type") != "application/octet-stream" {
		t.Fatalf("binary transfer not delivered: %d %s", res.Code, res.Body.String())
	}
	res = route("POST", "save-chunk?ticket=unissued&offset=0", "data")
	if !strings.HasPrefix(res.Header().Get("Content-Type"), "application/json") ||
		res.Code < 400 {
		t.Fatalf("save chunk not validated by native handler: %d %s", res.Code, res.Body.String())
	}
	res = route("GET", "asset-read?ticket=unissued&offset=0&length=5", "")
	if !strings.HasPrefix(res.Header().Get("Content-Type"), "application/json") ||
		res.Code != http.StatusBadRequest {
		t.Fatalf("asset read not validated by native handler: %d %s", res.Code, res.Body.String())
	}
	res = route("GET", "read?ticket="+ticket+"&offset=0&length=2&offset=1", "")
	if res.Code != http.StatusNotFound {
		t.Fatalf("duplicate offset accepted: %d", res.Code)
	}
}
