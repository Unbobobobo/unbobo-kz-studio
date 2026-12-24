//go:build webview

package main

import (
	"archive/zip"
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"
)

func objArchive174(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buffer bytes.Buffer
	archive := zip.NewWriter(&buffer)
	for name, contents := range files {
		entry, err := archive.CreateHeader(&zip.FileHeader{Name: name, Method: zip.Store})
		if err != nil {
			t.Fatal(err)
		}
		if _, err = entry.Write([]byte(contents)); err != nil {
			t.Fatal(err)
		}
	}
	if err := archive.Close(); err != nil {
		t.Fatal(err)
	}
	return buffer.Bytes()
}

func sendOBJ174(t *testing.T, files *webviewFiles167, data []byte, wantStatus int) map[string]any {
	t.Helper()
	recorder, reply := filePost167(t, files, "save-begin", webviewSaveRequest167{Name: "level", Size: int64(len(data)), OBJBundle: true})
	requireStatus167(t, recorder, 200)
	ticket, exists := reply["ticket"].(string)
	if !exists {
		t.Fatalf("missing save ticket %#v", reply)
	}
	requireStatus167(t, fileChunk167(files, ticket, 0, data), 200)
	recorder, reply = filePost167(t, files, "save-finish", map[string]string{"ticket": ticket})
	requireStatus167(t, recorder, wantStatus)
	if files.busy() {
		t.Fatal("OBJ job did not release its save slot")
	}
	return reply
}

func TestOBJBundle174(t *testing.T) {
	dir := t.TempDir()
	files := newWebviewFiles167(nil, nil)
	defer files.close()
	var pickCount int
	files.pickOBJFolder = func() (string, error) {
		pickCount++
		if pickCount == 1 {
			return "", context.Canceled
		}
		return dir, nil
	}
	basic := map[string]string{"level.obj": "mtllib level.mtl\n", "level.mtl": "newmtl TILE\n"}
	data := objArchive174(t, basic)
	recorder, reply := filePost167(t, files, "save-begin", webviewSaveRequest167{Name: "level", Size: int64(len(data)), OBJBundle: true})
	requireStatus167(t, recorder, 200)
	if reply["ok"] != false || files.busy() {
		t.Fatalf("cancelled picker: %#v", reply)
	}
	entries, err := os.ReadDir(dir)
	if err != nil || len(entries) != 0 {
		t.Fatalf("cancel wrote a file: %v %v", entries, err)
	}

	reply = sendOBJ174(t, files, data, 200)
	if reply["filename"] != "level_OBJ" {
		t.Fatalf("exported folder: %#v", reply)
	}
	original := filepath.Join(dir, "level_OBJ")
	entries, err = os.ReadDir(original)
	if err != nil || len(entries) != 2 {
		t.Fatalf("expected only the pair: %v %v", entries, err)
	}
	for name, contents := range basic {
		requireContents167(t, filepath.Join(original, name), []byte(contents))
	}

	withImage := map[string]string{
		"level.obj": basic["level.obj"], "level.mtl": "newmtl TILE\nmap_Kd textures/tex_TILE.png\n",
		"textures/tex_TILE.png": "synthetic PNG data",
	}
	reply = sendOBJ174(t, files, objArchive174(t, withImage), 200)
	if reply["filename"] != "level_OBJ_2" || pickCount != 3 {
		t.Fatalf("expected one chooser per export and a distinct folder: %#v", reply)
	}
	for name, contents := range withImage {
		requireContents167(t, filepath.Join(dir, "level_OBJ_2", filepath.FromSlash(name)), []byte(contents))
	}
	requireContents167(t, filepath.Join(original, "level.mtl"), []byte(basic["level.mtl"]))
	fileNoSpools167(t, dir)

	for _, extra := range []string{"../escape.png", "textures/../bad.png", "textures\\tex_TILE.png", "nested/x.obj", "textures/tex_TILE.PNG"} {
		bad := objArchive174(t, map[string]string{"level.obj": basic["level.obj"], "level.mtl": basic["level.mtl"], extra: "bad"})
		sendOBJ174(t, files, bad, 400)
	}
	sendOBJ174(t, files, objArchive174(t, map[string]string{"level.obj": basic["level.obj"]}), 400)
	broken := bytes.Clone(data)
	off := bytes.Index(broken, []byte(basic["level.mtl"]))
	if off < 0 {
		t.Fatal("missing stored MTL payload")
	}
	broken[off] ^= 1
	sendOBJ174(t, files, broken, 400)
	entries, err = os.ReadDir(dir)
	if err != nil || len(entries) != 2 {
		t.Fatalf("failed export left a partial pair: %v %v", entries, err)
	}
	for _, name := range []string{"../outside", "NUL"} {
		before := pickCount
		recorder, _ := filePost167(t, files, "save-begin", webviewSaveRequest167{Name: name, Size: int64(len(data)), OBJBundle: true})
		requireStatus167(t, recorder, 400)
		if before != pickCount {
			t.Fatal("invalid name reached directory chooser")
		}
	}
}
