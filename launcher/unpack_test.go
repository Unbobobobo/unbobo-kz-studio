package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPortableCache(t *testing.T) {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	m := map[string]string{"resources/app/shell.cjs": "desktop", "UKS-Desktop.exe": "test"}
	for k, v := range m {
		f, e := z.Create(k)
		if e != nil {
			t.Fatal(e)
		}
		f.Write([]byte(v))
		m[k] = checksum(strings.NewReader(v))
	}
	z.Close()
	data, _ := json.Marshal(m)
	dst := t.TempDir()
	root, tmp, e := prepare(dst, b.String(), string(data))
	if e != nil || tmp || !checkTree(root, m) {
		t.Fatal("first", e)
	}
	path, _, e := prepare(dst, b.String(), string(data))
	if e != nil || root != path {
		t.Fatal("cache", e)
	}
	os.WriteFile(filepath.Join(root, "other.dll"), []byte("unexpected"), 0600)
	path, _, e = prepare(dst, b.String(), string(data))
	if e != nil || root == path || !checkTree(path, m) {
		t.Fatal("repair", e)
	}
	if _, _, e := prepare(dst, b.String(), "{\"../bad\":\"bad\"}"); e == nil {
		t.Fatal("unsafe manifest")
	}
}
func TestFullPayload(t *testing.T) {
	a, e := os.ReadFile("runtime.zip")
	if os.IsNotExist(e) {
		t.Skip("create runtime.zip first")
	}
	if e != nil {
		t.Fatal(e)
	}
	m, e := os.ReadFile("manifest.json")
	if e != nil {
		t.Fatal(e)
	}
	cache := t.TempDir()
	r, tmp, e := prepare(cache, string(a), string(m))
	if e != nil || tmp {
		t.Fatal(e)
	}
	for _, file := range []string{"UKS-Desktop.exe", "resources/uks-core.exe", "resources/app/main.cjs"} {
		if _, e := os.Stat(filepath.Join(r, file)); e != nil {
			t.Fatal(e)
		}
	}
	private := os.Getenv("UKS_TEST_BUNDLE") == "personal"
	if _, e := os.Stat(filepath.Join(r, "resources", "tools")); !private && !os.IsNotExist(e) {
		t.Fatalf("unexpected bundled tools directory (%v)", e)
	}
	var manifest map[string]string
	if e := json.Unmarshal(m, &manifest); e != nil {
		t.Fatal(e)
	}
	expectedTools := map[string]bool{}
	if private {
		for _, f := range []string{"hlcsg_x64.exe", "hlbsp_x64.exe", "hlvis_x64.exe", "hlrad_x64.exe", "lights.rad", "settings.txt", "wad.cfg", "zhlt.fgd", "zhlt.wad"} {
			expectedTools["resources/tools/"+f] = true
		}
	}
	for name := range manifest {
		if expectedTools[name] {
			delete(expectedTools, name)
			continue
		}
		key := strings.ToLower(filepath.ToSlash(name))
		if strings.Contains("/"+key, "/tools/") || strings.Contains(key, "vhlt") {
			t.Errorf("unexpected compiler resource %s", name)
		}
		switch filepath.Base(key) {
		case "hlcsg_x64.exe", "hlbsp_x64.exe", "hlvis_x64.exe", "hlrad_x64.exe",
			"hlcsg.exe", "hlbsp.exe", "hlvis.exe", "hlrad.exe",
			"lights.rad", "settings.txt", "wad.cfg", "zhlt.fgd", "zhlt.wad":
			t.Errorf("unexpected compiler component %s", name)
		}
	}
	if len(expectedTools) > 0 {
		t.Fatal("missing private compiler files", expectedTools)
	}
	r2, tmp, e := prepare(cache, string(a), string(m))
	if e != nil || tmp || r2 != r {
		t.Fatal("cached runtime", e)
	}
}
