//go:build webview

package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func callWebviewAsset167(a *webviewAssets167, method, endpoint, query, payload string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, "http://wails.localhost/"+endpoint+query, strings.NewReader(payload))
	recorder := httptest.NewRecorder()
	a.serve(recorder, request, endpoint)
	return recorder
}

func decodeWebviewAsset167[T any](t *testing.T, recorder *httptest.ResponseRecorder) T {
	t.Helper()
	var data T
	if recorder.Code != http.StatusOK {
		t.Fatalf("unexpected HTTP %d: %s", recorder.Code, recorder.Body)
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &data); err != nil {
		t.Fatalf("unexpected JSON: %v, response %s", err, recorder.Body)
	}
	return data
}

func decodeWebviewAssetList167(t *testing.T, a *webviewAssets167, paths []string, mode string) webviewAssetList167 {
	t.Helper()
	data, err := json.Marshal(map[string]any{"paths": paths, "mode": mode})
	if err != nil {
		t.Fatal(err)
	}
	list := decodeWebviewAsset167[webviewAssetList167](t, callWebviewAsset167(a, "POST", "asset-list", "", string(data)))
	if list.Error != "" {
		t.Fatal(list.Error)
	}
	return list
}

func readWebviewAssetChunk167(a *webviewAssets167, ticket string, offset, length int) *httptest.ResponseRecorder {
	query := "?ticket=" + ticket + "&offset=" + strconv.Itoa(offset) + "&length=" + strconv.Itoa(length)
	return callWebviewAsset167(a, "GET", "asset-read", query, "")
}

func makeWebviewAssetFile167(t *testing.T, root, name string, data []byte) string {
	t.Helper()
	target := filepath.Join(root, filepath.FromSlash(name))
	if err := os.MkdirAll(filepath.Dir(target), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(target, data, 0600); err != nil {
		t.Fatal(err)
	}
	return target
}

func realWebviewAssetTestFolder167(t *testing.T) string {
	t.Helper()
	folder, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	return folder
}

func TestWebviewAssetDirectory167(t *testing.T) {
	base := realWebviewAssetTestFolder167(t)
	root := filepath.Join(base, "author", "cstrike")
	model := makeWebviewAssetFile167(t, root, "models/wall.mdl", []byte("wall"))
	pref := filepath.Join(base, "user", "uks-resources.json")
	target, picks := root, 0
	picker := func() (string, error) { picks++; return target, nil }
	assets := newWebviewAssets167(pref, picker)
	choose := func(a *webviewAssets167, payload string) webviewAssetStatus167 {
		return decodeWebviewAsset167[webviewAssetStatus167](t, callWebviewAsset167(a, "POST", "assets-select", "", payload))
	}
	empty := decodeWebviewAssetList167(t, assets, []string{"models/wall.mdl"}, "preview")
	if empty.Configured || empty.Rows == nil || len(empty.Rows) != 0 {
		t.Fatalf("expected a non-null empty list, got %+v", empty)
	}
	injected := callWebviewAsset167(assets, "POST", "assets-select", "", "{\"action\":\"pick\",\"directory\":\""+root+"\"}")
	if picks != 0 || !strings.Contains(injected.Body.String(), "error") {
		t.Fatalf("caller supplied a directory: %s", injected.Body)
	}
	selection := callWebviewAsset167(assets, "POST", "assets-select", "", "{\"action\":\"pick\",\"remember\":true}")
	status := decodeWebviewAsset167[webviewAssetStatus167](t, selection)
	if !status.Configured || !status.Remember || status.Label != "cstrike" || status.Epoch != 1 ||
		strings.Contains(selection.Body.String(), base) || strings.Contains(selection.Body.String(), "author") {
		t.Fatalf("unexpected grant or leaked path: %s", selection.Body)
	}
	data, err := os.ReadFile(pref)
	if err != nil || !strings.Contains(string(data), webviewAssetConfig167) {
		t.Fatalf("private preference missing: %v", err)
	}
	row := decodeWebviewAssetList167(t, assets, []string{"models/wall.mdl"}, "preview").Rows[0]
	if row.Ticket == "" || row.Size != 4 {
		t.Fatalf("missing file ticket: %+v", row)
	}

	restored := newWebviewAssets167(pref, nil)
	if status := choose(restored, "{\"action\":\"status\"}"); !status.Configured || !status.Remember {
		t.Fatalf("grant was not restored: %+v", status)
	}
	restoredRow := decodeWebviewAssetList167(t, restored, []string{"models/wall.mdl"}, "preview").Rows[0]
	if restoredRow.Ticket == "" || readWebviewAssetChunk167(restored, row.Ticket, 0, 4).Code != http.StatusNotFound {
		t.Fatalf("a ticket crossed the renderer instance boundary: %+v", restoredRow)
	}
	target = ""
	if canceled := choose(assets, "{\"action\":\"pick\",\"remember\":false}"); !canceled.Canceled || !canceled.Remember || canceled.Epoch != 1 {
		t.Fatalf("cancel replaced the grant: %+v", canceled)
	}
	remember := choose(assets, "{\"action\":\"remember\",\"remember\":false}")
	if !remember.Configured || remember.Remember || remember.Epoch != 2 || readWebviewAssetChunk167(assets, row.Ticket, 0, 4).Code != http.StatusNotFound {
		t.Fatalf("remember change retained an old read grant: %+v", remember)
	}
	if _, err := os.Stat(pref); !os.IsNotExist(err) {
		t.Fatal("private preference was not removed")
	}
	if cleared := choose(assets, "{\"action\":\"clear\"}"); cleared.Configured || cleared.Label != "" || cleared.Epoch != 3 {
		t.Fatalf("clear retained the grant: %+v", cleared)
	}
	if got, err := os.ReadFile(model); err != nil || string(got) != "wall" {
		t.Fatal("clearing a grant changed the user's resource file")
	}
}

func TestWebviewAssetRead167(t *testing.T) {
	root := realWebviewAssetTestFolder167(t)
	assets := newWebviewAssets167("", func() (string, error) { return root, nil })
	modelBytes := bytes.Repeat([]byte("four"), webviewAssetChunkLimit167/4+3)
	file := makeWebviewAssetFile167(t, root, "models/file.mdl", modelBytes)
	wave := make([]byte, 48)
	copy(wave, "RIFF")
	binary.LittleEndian.PutUint32(wave[4:8], uint32(len(wave)-8))
	copy(wave[8:], "WAVE")
	makeWebviewAssetFile167(t, root, "sound/water.wav", wave)
	makeWebviewAssetFile167(t, root, "sound/broken.wav", make([]byte, len(wave)))
	makeWebviewAssetFile167(t, root, "sound/stream.mp3", append([]byte{0xff, 0xe0}, make([]byte, 20)...))
	makeWebviewAssetFile167(t, root, "con.wad", []byte("blocked"))
	pick := decodeWebviewAsset167[webviewAssetStatus167](t, callWebviewAsset167(assets, "POST", "assets-select", "", "{}"))
	if !pick.Configured {
		t.Fatal("expected native pick to configure the folder")
	}
	r := decodeWebviewAssetList167(t, assets, []string{
		"models/file.mdl", "MODELS/FILE.MDL", "sound/water.wav", "sound/broken.wav", "sound/stream.mp3",
		"models/absent.mdl", "models/../file.mdl", "con.wad", "models/linK.mdl",
	}, "preview")
	rows := r.Rows
	if len(rows) != 8 {
		t.Fatalf("expected case-insensitive deduplication, got %+v", rows)
	}
	model := rows[0]
	if model.Size != int64(len(modelBytes)) || model.Ticket == "" || !rows[1].Present || rows[1].Ticket != "" ||
		rows[2].Issue != "声音文件头无效" || !rows[3].Present || rows[4].Issue != "未找到" {
		t.Fatalf("wrong resource rows: %+v", rows)
	}
	for _, row := range rows[5:] {
		if row.Issue != "路径格式不支持" || row.Ticket != "" {
			t.Fatalf("invalid path was accepted: %+v", row)
		}
	}

	offset := 0
	for _, length := range []int{webviewAssetChunkLimit167, len(modelBytes) - webviewAssetChunkLimit167} {
		got := readWebviewAssetChunk167(assets, model.Ticket, offset, length)
		if got.Code != http.StatusOK || got.Header().Get("Content-Type") != "application/octet-stream" ||
			got.Header().Get("Cache-Control") != "no-store" || !bytes.Equal(modelBytes[offset:offset+length], got.Body.Bytes()) {
			t.Fatalf("unexpected binary chunk offset %d size %d HTTP %d", offset, length, got.Code)
		}
		offset += length
	}
	for _, ranges := range [][2]int{{-1, 3}, {0, 0}, {0, webviewAssetChunkLimit167 + 1}, {len(modelBytes), 1}} {
		if got := readWebviewAssetChunk167(assets, model.Ticket, ranges[0], ranges[1]); got.Code != http.StatusBadRequest {
			t.Fatalf("bad range %v was accepted: HTTP %d", ranges, got.Code)
		}
	}
	pack := decodeWebviewAssetList167(t, assets, []string{"sound/water.wav"}, "pack").Rows[0]
	if pack.Ticket == "" || pack.Present || !bytes.Equal(readWebviewAssetChunk167(assets, pack.Ticket, 0, len(wave)).Body.Bytes(), wave) {
		t.Fatalf("pack mode did not issue a full sound ticket: %+v", pack)
	}
	if err := os.Rename(file, file+".bak"); err != nil {
		t.Fatal(err)
	}
	makeWebviewAssetFile167(t, root, "models/file.mdl", modelBytes)
	if got := readWebviewAssetChunk167(assets, model.Ticket, 0, 4); got.Code != http.StatusConflict || strings.Contains(got.Body.String(), root) {
		t.Fatalf("old ticket accepted a replaced file or leaked a path: HTTP %d %s", got.Code, got.Body)
	}
}

func TestWebviewAssetSecurity167(t *testing.T) {
	base := realWebviewAssetTestFolder167(t)
	root := filepath.Join(base, "cstrike")
	model := makeWebviewAssetFile167(t, root, "models/real.mdl", []byte("safe"))
	other := makeWebviewAssetFile167(t, base, "outside/external.mdl", []byte("external"))
	assets := newWebviewAssets167("", func() (string, error) { return root, nil })
	paths := []string{"models/real.mdl", "models/hard.mdl"}
	if err := os.Link(other, filepath.Join(root, "models", "hard.mdl")); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(other, filepath.Join(root, "models", "symlink.mdl")); err == nil {
		paths = append(paths, "models/symlink.mdl")
	}
	if err := os.Symlink(filepath.Dir(other), filepath.Join(root, "models", "indirect")); err == nil {
		paths = append(paths, "models/indirect/external.mdl")
	}
	if err := os.Symlink(model, filepath.Join(root, "models", "internal.mdl")); err == nil {
		paths = append(paths, "models/internal.mdl")
	}
	for _, input := range []struct {
		method, endpoint, payload string
		status                    int
	}{
		{"GET", "assets-select", "", http.StatusMethodNotAllowed},
		{"POST", "asset-read", "", http.StatusMethodNotAllowed},
		{"GET", "unknown", "", http.StatusNotFound},
	} {
		if got := callWebviewAsset167(assets, input.method, input.endpoint, "", input.payload); got.Code != input.status {
			t.Fatalf("unexpected method behavior: %+v HTTP %d", input, got.Code)
		}
	}
	for _, payload := range []string{"{}", "null", "{\"paths\":[null]}", "{\"paths\":[5]}", "{\"paths\":[],\"mode\":\"other\"}", "{\"paths\":[]} {\"paths\":[]}"} {
		got := callWebviewAsset167(assets, "POST", "asset-list", "", payload)
		if !strings.Contains(got.Body.String(), "error") {
			t.Fatalf("accepted malformed asset list %s: %s", payload, got.Body)
		}
	}
	_ = callWebviewAsset167(assets, "POST", "assets-select", "", "{}")
	rows := decodeWebviewAssetList167(t, assets, paths, "preview").Rows
	for _, row := range rows[1:] {
		if row.Ticket != "" || row.Issue == "" {
			t.Fatalf("a linked path was not blocked: %+v", row)
		}
	}
	key := rows[0].Ticket
	if key == "" {
		t.Fatal("missing ticket for ordinary file")
	}
	if err := os.Link(model, filepath.Join(root, "models", "duplicate.mdl")); err != nil {
		t.Fatal(err)
	}
	if got := readWebviewAssetChunk167(assets, key, 0, 4); got.Code != http.StatusConflict {
		t.Fatalf("read did not recheck hard-link count: HTTP %d %s", got.Code, got.Body)
	}
	if err := os.Remove(filepath.Join(root, "models", "duplicate.mdl")); err != nil {
		t.Fatal(err)
	}
	ticket := assets.tickets[key]
	ticket.expires = time.Now().Add(-time.Second)
	assets.tickets[key] = ticket
	if got := readWebviewAssetChunk167(assets, key, 0, 4); got.Code != http.StatusNotFound {
		t.Fatalf("expired ticket accepted: HTTP %d", got.Code)
	}
	key = decodeWebviewAssetList167(t, assets, paths[:1], "preview").Rows[0].Ticket
	if err := os.Rename(root, root+".bak"); err != nil {
		t.Fatal(err)
	}
	makeWebviewAssetFile167(t, root, "models/real.mdl", []byte("xxxx"))
	if got := readWebviewAssetChunk167(assets, key, 0, 4); got.Code != http.StatusConflict {
		t.Fatalf("replaced root accepted: HTTP %d", got.Code)
	}
	list := callWebviewAsset167(assets, "POST", "asset-list", "", "{\"paths\":[\"models/real.mdl\"]}")
	if !strings.Contains(list.Body.String(), "重新关联") || strings.Contains(list.Body.String(), root) {
		t.Fatalf("unexpected status for replaced root: %s", list.Body)
	}
}

func TestWebviewAssetReadBudget167(t *testing.T) {
	root := realWebviewAssetTestFolder167(t)
	assets := newWebviewAssets167("", func() (string, error) { return root, nil })
	paths := []string{"models/one.mdl", "models/two.mdl", "models/three.mdl"}
	for i, name := range paths {
		path := makeWebviewAssetFile167(t, root, name, []byte("data"))
		var size int64 = 128 << 20
		if i == 2 {
			size++
		}
		if err := os.Truncate(path, size); err != nil {
			t.Fatal(err)
		}
	}
	_ = callWebviewAsset167(assets, "POST", "assets-select", "", "{}")
	if preview := decodeWebviewAssetList167(t, assets, paths, "preview"); preview.Rows[0].Issue == "" || preview.Rows[0].Ticket != "" {
		t.Fatalf("preview limit failed: %+v", preview)
	}
	makeWebviewAssetFile167(t, root, "models/four.mdl", []byte("data"))
	paths = append(paths, "models/four.mdl")
	pack := decodeWebviewAssetList167(t, assets, paths, "pack").Rows
	if pack[0].Ticket == "" || pack[1].Ticket == "" || pack[2].Issue == "" || pack[3].Issue == "" {
		t.Fatalf("pack per-file or aggregate limit failed: %+v", pack)
	}
}
