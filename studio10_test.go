package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestBackups(t *testing.T) {
	dir := t.TempDir()
	p := []byte("{\"editor\":\"UKS\",\"schemaVersion\":2,\"source\":\"worldspawn\"}")
	user := filepath.Join(dir, "untitled.json")
	os.WriteFile(user, p, 0600)
	for i := 0; i < 22; i++ {
		if _, e := keepBackup(dir, "edit", "demo", p); e != nil {
			t.Fatal(e)
		}
		time.Sleep(time.Millisecond)
	}
	list, e := recentBackups(dir)
	if e != nil || len(list) != 20 || list[0].Name != "demo" || !isfile(user) {
		t.Fatal("rotation", len(list))
	}
	if _, e := keepBackup(dir, "edit", "../bad", p); e == nil {
		t.Fatal("name")
	}
	for _, id := range []string{list[0].ID, "../untitled.json", "untitled.json"} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("POST", "/", strings.NewReader("{\"Action\":\"read\",\"ID\":\""+id+"\"}"))
		serveBackup(w, r, dir)
		var x struct {
			OK      bool
			Project json.RawMessage
		}
		json.Unmarshal(w.Body.Bytes(), &x)
		if x.OK != (id == list[0].ID) || x.OK && string(x.Project) != string(p) {
			t.Fatal("read backup")
		}
	}
}
func TestCompilerArgs(t *testing.T) {
	o := &compileSettings{Threads: 2, Clip: "precise", Vis: "full", Extra: true, Bounce: 2, Node: 512, Gamma: 1.1, MinLight: 4, Scale: 1}
	a, e := compilerArgs("demo", false, o)
	if e != nil || len(a) != 4 || !strings.Contains(strings.Join(a[0], " "), "-nowadtextures") || !strings.Contains(strings.Join(a[3], " "), "-gamma 1.1") {
		t.Fatal(a, e)
	}
	o.Clip = "bad"
	if _, e := compilerArgs("demo", true, o); e == nil {
		t.Fatal("invalid option")
	}
	ctx, end := beginJob()
	defer end()
	w := httptest.NewRecorder()
	jobInfo(w, true)
	if ctx.Err() == nil {
		t.Fatal("cancel")
	}
}
