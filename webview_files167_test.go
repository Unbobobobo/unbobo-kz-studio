//go:build webview

package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestPickerCancel172(t *testing.T) {
	dir := t.TempDir()
	for _, cancelErr := range []error{nil, context.Canceled, syscall.Errno(1223), syscall.Errno(0x800704c7), errors.New("cancelled by user")} {
		host := &webviewContext167{}
		host.files = newWebviewFiles167(func(mode string) ([]string, error) {
			if !host.files.busy() || !host.beforeClose(context.Background()) || host.quitID != "" {
				t.Fatal("file dialog must inhibit close requests")
			}
			return nil, cancelErr
		}, func(string, bool) (string, error) { return "", cancelErr })
		s := host.files
		for mode := range openSpecs172 {
			res, reply := filePost167(t, s, "open", map[string]string{"mode": mode})
			requireStatus167(t, res, 200)
			if files, ok := reply["files"].([]any); !ok || len(files) != 0 || s.busy() || len(s.grants) != 0 {
				t.Fatalf("cancelled %s: %#v", mode, reply)
			}
		}
		for _, req := range []webviewSaveRequest167{{Name: "map.uks.json", Project: true, As: true, Size: 1}, {Name: "tile.wad", Size: 42}} {
			res, reply := filePost167(t, s, "save-begin", req)
			requireStatus167(t, res, 200)
			if reply["ok"] != false || reply["ticket"] != nil || s.busy() || len(s.projects) > 0 {
				t.Fatalf("save cancellation: %#v", reply)
			}
		}
		assets := newWebviewAssets167(filepath.Join(dir, "prefs.json"), func() (string, error) { return "", cancelErr })
		for i := 0; i < 2; i++ {
			resp := callWebviewAsset167(assets, "POST", "assets-select", "", "{}")
			status := decodeWebviewAsset167[webviewAssetStatus167](t, resp)
			if !status.Canceled || status.Configured || assets.choosing {
				t.Fatalf("cancelled folder: %#v", status)
			}
		}
		s.close()
	}
	if webviewDialogCanceled167(errors.New("cancelled folder: disk read failed")) {
		t.Fatal("misclassified I/O failure")
	}
}

func TestPointAssetPicker(t *testing.T) {
	base := filepath.Join(t.TempDir(), "private-directory")
	var chosen string
	service := newWebviewFiles167(func(mode string) ([]string, error) {
		if mode != "pointAsset" {
			t.Fatal("unexpected picker scope")
		}
		return []string{chosen}, nil
	}, nil)
	defer service.close()

	// An empty selection leaves no ticket or pending dialog.
	if files, err := service.pickOpen("pointAsset"); err != nil || len(files) != 0 || service.busy() {
		t.Fatal("cancelled resource picker must be retriable", err)
	}
	for _, tc := range []struct{ selected, suggested string }{
		{"cstrike/Models/props/Lamp.MDL", "models/props/Lamp.MDL"},
		{"cstrike/sprites/Lights/Glow.spr", "sprites/Lights/Glow.spr"},
		{"loose/fx.spr", ""},
		{"models/not a game folder/fx.mdl", ""},
		{"sprites/con/name.spr", ""},
		{"models/other/wrong-kind.spr", ""},
		{"models/cache/cstrike/models/trees/pine.mdl", "models/trees/pine.mdl"},
	} {
		chosen = makeWebviewAssetFile167(t, base, tc.selected, []byte("sample"))
		result, err := service.pickOpen("pointAsset")
		if err != nil || len(result) != 1 || result[0].Name != filepath.Base(chosen) || result[0].AssetPath != tc.suggested {
			t.Fatalf("asset suggestion mismatch: %s %+v %v", tc.selected, result, err)
		}
		body, err := json.Marshal(result)
		if err != nil || bytes.Contains(body, []byte("private-directory")) {
			t.Fatal("renderer received a private folder")
		}
		data, err := service.read(result[0].Ticket, 0, 6)
		if err != nil || string(data) != "sample" {
			t.Fatal("chosen resource could not be read", err)
		}
	}

	ordinary, err := service.grantOpen([]string{chosen}, "map")
	if err != nil || len(ordinary) != 1 || ordinary[0].AssetPath != "" {
		t.Fatal("ordinary open scope must keep its original response", err)
	}
	if _, err := service.grantOpen([]string{chosen, chosen}, "pointAsset"); err == nil {
		t.Fatal("point resource picker accepted multiple files")
	}
	for _, name := range []string{"dummy.map", "bad.spr.exe", "bad.png", "empty.wad"} {
		if webviewOpenExtension167(name, "pointAsset") {
			t.Fatal("point resource picker accepted", name)
		}
	}
	if err := os.Truncate(chosen, (64<<20)+1); err != nil {
		t.Fatal(err)
	}
	if _, err := service.pickOpen("pointAsset"); err == nil {
		t.Fatal("point picker must enforce the single resource size cap")
	}
}

func TestImagePickerRetry172(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "试用.JPG")
	fileWrite167(t, file, []byte("picture"))
	count := 0
	s := newWebviewFiles167(func(string) ([]string, error) {
		count++
		switch count {
		case 1:
			return []string{""}, nil
		case 2:
			return nil, errors.New("unavailable")
		default:
			return []string{file}, nil
		}
	}, nil)
	defer s.close()
	if v, err := s.pickOpen("image"); err != nil || len(v) > 0 || s.busy() {
		t.Fatal("cancel", err)
	}
	if _, err := s.pickOpen("image"); err == nil || s.busy() {
		t.Fatal("real errors must be retriable")
	}
	images, err := s.pickOpen("image")
	if err != nil || len(images) != 1 || images[0].Name != "试用.JPG" {
		t.Fatal("retry", err)
	}
	buf, err := s.read(images[0].Ticket, 0, 7)
	if err != nil || string(buf) != "picture" {
		t.Fatal("ticket read", err)
	}
	for _, name := range []string{"test.txt", "foo.map", "foo.png.exe", "foo.wad", "foo.bmp", "sky.tga"} {
		if webviewOpenExtension167(name, "images") {
			t.Fatal("unexpected image type", name)
		}
	}
	if !webviewOpenExtension167("a.bmp", "backdrop") || !webviewOpenExtension167("a.tga", "skyFaces") || webviewOpenExtension167("a.png", "map") {
		t.Fatal("wrong picker scope")
	}
	if _, err := s.grantOpen([]string{file, file}, "image"); err == nil {
		t.Fatal("extra single selection")
	}
	if _, err := s.grantOpen([]string{file, file}, "images"); err != nil {
		t.Fatal("batch", err)
	}
	if _, err := s.pickOpen("unknown"); err == nil || count != 3 {
		t.Fatal("unknown picker invoked")
	}
	huge := filepath.Join(dir, "large.png")
	fileWrite167(t, huge, []byte("x"))
	if err := os.Truncate(huge, 24<<20+1); err != nil {
		t.Fatal(err)
	}
	if _, err := s.grantOpen([]string{huge}, "image"); err == nil {
		t.Fatal("image size guard")
	}
	if _, err := s.grantOpen([]string{huge}, "panorama"); err != nil {
		t.Fatal("panorama cap", err)
	}
}

func fileRequest167(s *webviewFiles167, action, method string, query url.Values, body []byte) *httptest.ResponseRecorder {
	target := "/files/" + action
	if len(query) > 0 {
		target += "?" + query.Encode()
	}
	recorder := httptest.NewRecorder()
	s.serve(recorder, httptest.NewRequest(method, target, bytes.NewReader(body)), action)
	return recorder
}

func filePost167(t *testing.T, s *webviewFiles167, action string, body any) (*httptest.ResponseRecorder, map[string]any) {
	t.Helper()
	data, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	reply := fileRequest167(s, action, http.MethodPost, nil, data)
	var result map[string]any
	if err := json.NewDecoder(reply.Body).Decode(&result); err != nil {
		t.Fatalf("%s returned invalid JSON (%d): %v", action, reply.Code, err)
	}
	return reply, result
}

func fileChunk167(s *webviewFiles167, ticket string, offset int, data []byte) *httptest.ResponseRecorder {
	return fileRequest167(s, "save-chunk", http.MethodPost, url.Values{
		"ticket": {ticket}, "offset": {strconv.Itoa(offset)},
	}, data)
}

func requireStatus167(t *testing.T, got *httptest.ResponseRecorder, status int) {
	t.Helper()
	if got.Code != status {
		t.Fatalf("HTTP status %d, expected %d: %s", got.Code, status, got.Body.String())
	}
}

func requireContents167(t *testing.T, path string, want []byte) {
	t.Helper()
	got, err := os.ReadFile(path)
	if err != nil || !bytes.Equal(got, want) {
		t.Fatalf("%s content differs: length %d, err %v (expected length %d)", filepath.Base(path), len(got), err, len(want))
	}
}

func fileProof167(data []byte) string {
	digest := sha256.Sum256(data)
	return hex.EncodeToString(digest[:])
}

func fileWrite167(t *testing.T, name string, body []byte) {
	t.Helper()
	if err := os.WriteFile(name, body, 0600); err != nil {
		t.Fatal(err)
	}
}

func fileNoSpools167(t *testing.T, dir string) {
	t.Helper()
	if temps, err := filepath.Glob(filepath.Join(dir, ".uks-*.tmp")); err != nil || len(temps) != 0 {
		t.Fatalf("temporary content left in save folder: %v, %v", temps, err)
	}
}

func TestWebviewFiles167OpenReadAndClaim(t *testing.T) {
	dir := t.TempDir()
	mapPath := filepath.Join(dir, "起点.uks.json")
	data := []byte("\xef\xbb\xbf" + `{"editor":"UKS","schemaVersion":2,"source":"map","meta":{}}`)
	fileWrite167(t, mapPath, data)
	var requests []string
	s := newWebviewFiles167(func(mode string) ([]string, error) {
		requests = append(requests, mode)
		return []string{mapPath}, nil
	}, nil)
	t.Cleanup(s.close)
	r, result := filePost167(t, s, "open", map[string]string{})
	requireStatus167(t, r, 200)
	files := result["files"].([]any)
	entry := files[0].(map[string]any)
	ticket := entry["ticket"].(string)
	if entry["name"] != filepath.Base(mapPath) || entry["size"] != float64(len(data)) ||
		len(entry) != 3 || len(ticket) != 48 || len(files) != 1 || requests[0] != "map" {
		t.Fatalf("unexpected file grant: %#v", entry)
	}
	read := func(ticket, start, end string) *httptest.ResponseRecorder {
		return fileRequest167(s, "read", http.MethodGet, url.Values{"ticket": {ticket}, "offset": {start}, "length": {end}}, nil)
	}
	r = read(ticket, "4", "8")
	requireStatus167(t, r, 200)
	if !bytes.Equal(r.Body.Bytes(), data[4:12]) || r.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("incorrect partial file read: %v", r.Body.String())
	}
	requireStatus167(t, read(ticket, "0", strconv.Itoa(webviewChunkLimit167+1)), 400)
	requireStatus167(t, read(ticket, strconv.Itoa(len(data)), "1"), 400)
	requireStatus167(t, read(ticket, "-1", "2"), 400)
	requireStatus167(t, read(mapPath, "0", "2"), 400)

	r, _ = filePost167(t, s, "claim", map[string]string{"ticket": ticket, "digest": strings.Repeat("0", 64)})
	requireStatus167(t, r, 400)
	r, result = filePost167(t, s, "claim", map[string]string{"ticket": ticket, "digest": fileProof167(data)})
	requireStatus167(t, r, 200)
	if len(result["handle"].(string)) != 48 || len(result) != 1 {
		t.Fatalf("unexpected project handle reply: %#v", result)
	}
	r, _ = filePost167(t, s, "open", map[string]string{"mode": "wad"})
	requireStatus167(t, r, 400)
	if len(requests) != 2 || requests[1] != "wad" {
		t.Fatalf("missing WAD picker filtering: %v", requests)
	}
	r, _ = filePost167(t, s, "open", map[string]string{"path": mapPath})
	requireStatus167(t, r, 400)
	fileWrite167(t, mapPath, []byte("changed"))
	requireStatus167(t, read(ticket, "0", "2"), 400)
	r, _ = filePost167(t, s, "claim", map[string]string{"ticket": ticket, "digest": fileProof167(data)})
	requireStatus167(t, r, 400)
	s.grants[ticket] = webviewOpenGrant167{expires: time.Now().Add(-time.Second)}
	requireStatus167(t, read(ticket, "0", "2"), 400)
	if _, stillPresent := s.grants[ticket]; stillPresent {
		t.Fatal("expired grant was retained")
	}

	invalid := []byte(`{"editor":"UKS","schemaVersion":2,"source":false}`)
	fileWrite167(t, mapPath, invalid)
	grants, err := s.grantOpen([]string{mapPath}, "map")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.claim(grants[0].Ticket, fileProof167(invalid)); err == nil {
		t.Fatal("invalid UKS JSON got a project handle")
	}
}

func TestWebviewFiles167ProjectSave(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "用户的工程.uks.json")
	next := filepath.Join(dir, "另存.uks.json")
	project := []byte(`{"editor":"UKS","schemaVersion":2,"source":"initial"}`)
	updated := []byte(`{"editor":"UKS","schemaVersion":2,"source":"updated"}`)
	picks := 0
	destination := path
	s := newWebviewFiles167(func(string) ([]string, error) { return []string{path}, nil }, func(name string, isProject bool) (string, error) {
		picks++
		if name != "test.uks.json" || !isProject {
			t.Fatalf("unexpected suggested name or type: %q %t", name, isProject)
		}
		return destination, nil
	})
	t.Cleanup(s.close)
	begin := func(handle string, as bool, size int) (*httptest.ResponseRecorder, map[string]any) {
		return filePost167(t, s, "save-begin", webviewSaveRequest167{
			Name: "test.uks.json", Project: true, Handle: handle, As: as, Size: int64(size),
		})
	}
	finish := func(id string) (*httptest.ResponseRecorder, map[string]any) {
		return filePost167(t, s, "save-finish", map[string]string{"ticket": id})
	}
	r, reply := begin("", false, len(project))
	requireStatus167(t, r, 200)
	ticket := reply["ticket"].(string)
	r, _ = begin("", true, len(project))
	requireStatus167(t, r, 400)
	requireStatus167(t, fileChunk167(s, ticket, 1, project[:3]), 400)
	requireStatus167(t, fileChunk167(s, ticket, 0, make([]byte, webviewChunkLimit167+1)), 400)
	requireStatus167(t, fileChunk167(s, ticket, 0, project[:3]), 200)
	requireStatus167(t, fileChunk167(s, ticket, 0, project[:3]), 400)
	requireStatus167(t, fileChunk167(s, ticket, 3, project[3:]), 200)
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("draft was published prematurely")
	}
	r, reply = finish(ticket)
	requireStatus167(t, r, 200)
	handle := reply["handle"].(string)
	if reply["ok"] != true || reply["filename"] != filepath.Base(path) || picks != 1 {
		t.Fatalf("initial save %#v; picks=%d", reply, picks)
	}
	requireContents167(t, path, project)
	fileNoSpools167(t, dir)
	r, _ = finish(ticket)
	requireStatus167(t, r, 400)
	r, reply = begin(handle, false, len(updated))
	requireStatus167(t, r, 200)
	ticket = reply["ticket"].(string)
	requireStatus167(t, fileChunk167(s, ticket, 0, updated), 200)
	r, reply = finish(ticket)
	requireStatus167(t, r, 200)
	if reply["handle"] != handle || picks != 1 {
		t.Fatalf("quick save unexpectedly prompted or changed project: %#v; picks=%d", reply, picks)
	}
	requireContents167(t, path, updated)
	fileNoSpools167(t, dir)

	r, reply = begin(handle, false, len(project))
	requireStatus167(t, r, 200)
	ticket = reply["ticket"].(string)
	requireStatus167(t, fileChunk167(s, ticket, 0, project), 200)
	external := []byte("external edit")
	fileWrite167(t, path, external)
	r, _ = finish(ticket)
	requireStatus167(t, r, 400)
	requireContents167(t, path, external)
	fileNoSpools167(t, dir)
	r, _ = begin(handle, false, len(project))
	requireStatus167(t, r, 400)
	r, _ = begin(handle, true, len(project))
	requireStatus167(t, r, 400)
	requireContents167(t, path, external)

	destination = ""
	r, reply = begin(handle, true, len(project))
	requireStatus167(t, r, 200)
	if reply["ok"] != false {
		t.Fatalf("cancel reply %#v", reply)
	}
	destination = next
	r, reply = begin(handle, true, len(project))
	requireStatus167(t, r, 200)
	ticket = reply["ticket"].(string)
	requireStatus167(t, fileChunk167(s, ticket, 0, project), 200)
	r, reply = finish(ticket)
	requireStatus167(t, r, 200)
	if reply["handle"] != handle || reply["filename"] != filepath.Base(next) {
		t.Fatalf("save as response %#v", reply)
	}
	requireContents167(t, next, project)
	requireContents167(t, path, external)
	fileNoSpools167(t, dir)
	r, _ = begin(handle, false, webviewProjectLimit167+1)
	requireStatus167(t, r, 400)
}

func TestWebviewFiles167RejectUnsafeDestinations(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "test.zip")
	destination := path
	s := newWebviewFiles167(nil, func(string, bool) (string, error) { return destination, nil })
	t.Cleanup(s.close)
	payload := []byte("zip payload")
	jobReq := webviewSaveRequest167{Name: "test.zip", Size: int64(len(payload))}
	begin := func() string {
		t.Helper()
		id, err := s.begin(jobReq)
		if err != nil {
			t.Fatal(err)
		}
		return id
	}
	ticket := begin()
	external := []byte("external file")
	fileWrite167(t, path, external)
	if err := s.write(ticket, 0, payload); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.finish(ticket); err == nil {
		t.Fatal("overwrote an unapproved new file")
	}
	requireContents167(t, path, external)
	fileNoSpools167(t, dir)

	ticket = begin()
	r, _ := filePost167(t, s, "save-cancel", map[string]string{"ticket": ticket})
	requireStatus167(t, r, 200)
	requireStatus167(t, fileChunk167(s, ticket, 0, payload), 400)
	requireContents167(t, path, external)
	fileNoSpools167(t, dir)

	ticket = begin()
	if err := s.write(ticket, 0, payload[:3]); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.finish(ticket); err == nil {
		t.Fatal("published an incomplete spool")
	}
	requireContents167(t, path, external)
	fileNoSpools167(t, dir)

	ticket = begin()
	if err := s.write(ticket, 0, payload); err != nil {
		t.Fatal(err)
	}
	fileWrite167(t, filepath.Join(s.active.file.dir, s.active.draft), bytes.Repeat([]byte("X"), len(payload)))
	if _, _, err := s.finish(ticket); err == nil {
		t.Fatal("published a corrupt spool")
	}
	requireContents167(t, path, external)
	fileNoSpools167(t, dir)

	hardlink := filepath.Join(dir, "hardlink.zip")
	if err := os.Link(path, hardlink); err == nil {
		destination = hardlink
		if _, err := s.begin(jobReq); err == nil {
			t.Fatal("accepted a hardlinked save target")
		}
		if _, err := s.grantOpen([]string{hardlink}, "map"); err == nil {
			t.Fatal("accepted a hardlinked open target")
		}
		if err := os.Remove(hardlink); err != nil {
			t.Fatal(err)
		}
	}
	symlink := filepath.Join(dir, "symlink.zip")
	if err := os.Symlink(path, symlink); err == nil {
		destination = symlink
		if _, err := s.begin(jobReq); err == nil {
			t.Fatal("accepted a linked save target")
		}
		if _, err := s.grantOpen([]string{symlink}, "map"); err == nil {
			t.Fatal("accepted a linked open target")
		}
	}
	destination = path
	ticket = begin()
	if err := s.write(ticket, 0, payload); err != nil {
		t.Fatal(err)
	}
	if _, file, err := s.finish(ticket); err != nil || file != "test.zip" {
		t.Fatalf("failed replacing confirmed export: %v", err)
	}
	requireContents167(t, path, payload)
	fileNoSpools167(t, dir)
	if _, err := s.begin(webviewSaveRequest167{Name: "bad." + strings.Repeat("a", 200)}); err == nil {
		t.Fatal("accepted invalid long extension")
	}
	if _, err := s.begin(webviewSaveRequest167{Name: "a.zip", Size: webviewExportLimit167 + 1}); err == nil {
		t.Fatal("accepted excessive export size")
	}
	ticket = begin()
	s.close()
	if err := s.write(ticket, 0, payload); err == nil {
		t.Fatal("saved a chunk after closing the service")
	}
	fileNoSpools167(t, dir)
}

func TestWebviewFiles167RejectMovedSaveFolder(t *testing.T) {
	workspace := t.TempDir()
	dir := filepath.Join(workspace, "maps")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "test.zip")
	s := newWebviewFiles167(nil, func(string, bool) (string, error) { return path, nil })
	t.Cleanup(s.close)
	data := []byte("new bytes")
	ticket, err := s.begin(webviewSaveRequest167{Name: "test.zip", Size: int64(len(data))})
	if err != nil {
		t.Fatal(err)
	}
	if err := s.write(ticket, 0, data); err != nil {
		t.Fatal(err)
	}
	moved := filepath.Join(workspace, "moved")
	if err := os.Rename(dir, moved); err != nil {
		t.Skipf("filesystem prevents moving an open directory: %v", err)
	}
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	if _, _, err := s.finish(ticket); err == nil {
		t.Fatal("saved despite a changed destination folder")
	}
	for _, folder := range []string{dir, moved} {
		if _, err := os.Stat(filepath.Join(folder, "test.zip")); !os.IsNotExist(err) {
			t.Fatal("file unexpectedly created after folder replacement")
		}
		fileNoSpools167(t, folder)
	}
}

func TestWebviewFiles167PublishNew(t *testing.T) {
	dir := t.TempDir()
	draft := filepath.Join(dir, "临时.tmp")
	path := filepath.Join(dir, "地图.uks.json")
	body := []byte("new bytes")
	existing := []byte("keeping original")
	fileWrite167(t, draft, body)
	fileWrite167(t, path, existing)
	if _, err := webviewPublishNew167(draft, path); err == nil {
		t.Fatal("first-publish replaced an existing destination")
	}
	requireContents167(t, draft, body)
	requireContents167(t, path, existing)
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	moved, err := webviewPublishNew167(draft, path)
	if err != nil {
		t.Fatal(err)
	}
	requireContents167(t, path, body)
	if moved {
		if _, err := os.Stat(draft); !os.IsNotExist(err) {
			t.Fatal("move did not consume its original directory entry")
		}
	}
}

func TestWebviewFiles167BusyDoesNotWait(t *testing.T) {
	s := newWebviewFiles167(nil, nil)
	if s.busy() {
		t.Fatal("idle service reports a busy close")
	}
	s.mu.Lock()
	called := make(chan bool, 1)
	go func() { called <- s.busy() }()
	select {
	case busy := <-called:
		if !busy {
			t.Error("file operation should reserve the native window")
		}
	case <-time.After(time.Second):
		t.Error("busy blocked waiting for disk state lock")
	}
	s.mu.Unlock()
	if s.busy() || !s.reservePrompt() || !s.busy() {
		t.Fatal("did not recognize a native file prompt as busy")
	}
	s.releasePrompt()
	if s.busy() {
		t.Fatal("finished prompt still reports busy")
	}
}
