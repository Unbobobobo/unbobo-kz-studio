package main

import (
	"bytes"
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

func exampleSkyRequest() request {
	in := request{Map: "// UKS\r\n{\r\n\"classname\" \"worldspawn\"\r\n\"skyname\"\t\"Morning_2\"\r\n{\r\n}\r\n}", SkyName: "Morning_2"}
	for n := 0; n < 6; n++ {
		face := make([]byte, 18+256*256*3)
		face[2], face[13], face[15], face[16], face[18] = 2, 1, 1, 24, byte(n)
		in.SkyFaces = append(in.SkyFaces, face)
	}
	return in
}

func TestBuildSky(t *testing.T) {
	if assets, e := buildSky(request{Map: exampleSkyRequest().Map}); e != nil || len(assets) != 0 {
		t.Fatal("stock sky", e)
	}
	original := exampleSkyRequest()
	wire, err := json.Marshal(original)
	if err != nil {
		t.Fatal(err)
	}
	var in request
	if err = json.Unmarshal(wire, &in); err != nil {
		t.Fatal(err)
	}
	in.SkyName = strings.ToLower(in.SkyName)
	assets, err := buildSky(in)
	if err != nil || len(assets) != 6 {
		t.Fatal("sky", err)
	}
	dir := t.TempDir()
	if e := writeBuildFiles(dir, assets, "", nil); e != nil {
		t.Fatal(e)
	}
	for i, side := range []string{"rt", "lf", "bk", "ft", "up", "dn"} {
		got, e := os.ReadFile(filepath.Join(dir, "gfx", "env", "Morning_2"+side+".tga"))
		if e != nil || !bytes.Equal(got, original.SkyFaces[i]) {
			t.Fatal("output", side, e)
		}
	}
	for label, edit := range map[string]func(*request){
		"missing name":   func(r *request) { r.SkyName = "" },
		"missing images": func(r *request) { r.SkyFaces = nil },
		"missing side":   func(r *request) { r.SkyFaces = r.SkyFaces[:5] },
		"extra side":     func(r *request) { r.SkyFaces = append(r.SkyFaces, r.SkyFaces[0]) },
		"path":           func(r *request) { r.SkyName = "../evil"; r.Map = strings.ReplaceAll(r.Map, "Morning_2", r.SkyName) },
		"name length": func(r *request) {
			r.SkyName = strings.Repeat("a", 32)
			r.Map = strings.ReplaceAll(r.Map, "Morning_2", r.SkyName)
		},
		"mismatch":       func(r *request) { r.SkyName = "test" },
		"comment":        func(r *request) { r.Map = strings.ReplaceAll(r.Map, `"skyname"`, `// "skyname"`) },
		"duplicate":      func(r *request) { r.Map = strings.Replace(r.Map, "\n{\r\n}", "\n\"SKYNAME\" \"Morning_2\"\n{\n}", 1) },
		"nonworld":       func(r *request) { r.Map = strings.ReplaceAll(r.Map, "worldspawn", "light") },
		"other entity":   func(r *request) { r.Map = "{\n\"classname\" \"worldspawn\"\n}\n" + r.Map },
		"invalid size":   func(r *request) { r.SkyFaces[0][12] = 2 },
		"invalid height": func(r *request) { r.SkyFaces[1][15] = 2 },
		"invalid bpp":    func(r *request) { r.SkyFaces[2][16] = 32 },
		"invalid type":   func(r *request) { r.SkyFaces[3][2] = 10 },
		"invalid flags":  func(r *request) { r.SkyFaces[4][17] = 1 },
		"truncated data": func(r *request) { r.SkyFaces[5] = []byte{0, 1, 2} },
	} {
		t.Run(label, func(t *testing.T) {
			r := exampleSkyRequest()
			edit(&r)
			if _, e := buildSky(r); e == nil {
				t.Fatal("accepted invalid sky")
			}
		})
	}
}

func TestInstallSky(t *testing.T) {
	faces, err := buildSky(exampleSkyRequest())
	if err != nil {
		t.Fatal(err)
	}
	bsp := []byte("isolated copy")
	setup := func(t *testing.T) (string, string, string) {
		t.Helper()
		game := t.TempDir()
		maps := filepath.Join(game, "cstrike", "maps")
		if e := os.MkdirAll(maps, 0755); e != nil {
			t.Fatal(e)
		}
		return game, maps, filepath.Join(game, "cstrike", "gfx", "env")
	}
	check := func(t *testing.T, file string, expected []byte) os.FileInfo {
		t.Helper()
		got, e := os.ReadFile(file)
		if e != nil || !bytes.Equal(got, expected) {
			t.Fatal("changed or missing", file, e)
		}
		info, e := os.Lstat(file)
		if e != nil {
			t.Fatal(e)
		}
		return info
	}
	missing := func(t *testing.T, file string) {
		t.Helper()
		if _, e := os.Lstat(file); !os.IsNotExist(e) {
			t.Fatal("unexpected file", file, e)
		}
	}
	t.Run("stock", func(t *testing.T) {
		home, maps, env := setup(t)
		if e := writeBuildFiles(home, nil, "plain", bsp); e != nil {
			t.Fatal(e)
		}
		check(t, filepath.Join(maps, "plain.bsp"), bsp)
		missing(t, filepath.Dir(env))
	})
	t.Run("reuse", func(t *testing.T) {
		home, maps, env := setup(t)
		if e := writeBuildFiles(home, faces, "test1", bsp); e != nil {
			t.Fatal(e)
		}
		file := filepath.Join(env, faces[2].name)
		before := check(t, file, faces[2].data)
		if e := writeBuildFiles(home, faces, "test2", bsp); e != nil {
			t.Fatal(e)
		}
		after := check(t, file, faces[2].data)
		if !os.SameFile(before, after) || !before.ModTime().Equal(after.ModTime()) {
			t.Fatal("replaced an identical asset")
		}
		for _, face := range faces {
			check(t, filepath.Join(env, face.name), face.data)
		}
		check(t, filepath.Join(maps, "test1.bsp"), bsp)
		check(t, filepath.Join(maps, "test2.bsp"), bsp)
	})
	t.Run("conflict", func(t *testing.T) {
		home, maps, env := setup(t)
		if err := os.MkdirAll(env, 0755); err != nil {
			t.Fatal(err)
		}
		for _, index := range []int{0, 5} {
			if e := os.WriteFile(filepath.Join(env, faces[index].name), faces[0].data, 0600); e != nil {
				t.Fatal(e)
			}
		}
		if e := writeBuildFiles(home, faces, "test", bsp); e == nil || !strings.Contains(e.Error(), faces[5].name) || !strings.Contains(e.Error(), "未覆盖") {
			t.Fatal("conflict", e)
		}
		missing(t, filepath.Join(maps, "test.bsp"))
		for _, index := range []int{0, 5} {
			check(t, filepath.Join(env, faces[index].name), faces[0].data)
		}
		for _, face := range faces[1:5] {
			missing(t, filepath.Join(env, face.name))
		}
	})
	t.Run("duplicate bsp", func(t *testing.T) {
		home, maps, env := setup(t)
		dst := filepath.Join(maps, "test.bsp")
		if e := os.WriteFile(dst, bsp, 0600); e != nil {
			t.Fatal(e)
		}
		if e := writeBuildFiles(home, faces, "test", bsp); e == nil {
			t.Fatal("accepted duplicate BSP")
		}
		check(t, dst, bsp)
		missing(t, filepath.Dir(env))
	})
	for _, part := range []string{"game", "cstrike", "maps", "gfx", "env", "image"} {
		t.Run("link "+part, func(t *testing.T) {
			home, maps, env := setup(t)
			out := t.TempDir()
			dest, src := filepath.Join(out, "game"), home
			switch part {
			case "game":
				home = dest
			case "cstrike", "maps":
				src, dest = filepath.Join(out, part), filepath.Join(home, "cstrike")
				if part == "maps" {
					dest = maps
				}
				if e := os.Rename(dest, src); e != nil {
					t.Fatal(e)
				}
			case "gfx", "env":
				src, dest = out, filepath.Dir(env)
				if part == "env" {
					dest = env
				}
			case "image":
				src, dest = filepath.Join(out, "orig.tga"), filepath.Join(env, faces[3].name)
				if e := os.WriteFile(src, faces[3].data, 0644); e != nil {
					t.Fatal(e)
				}
			}
			if e := os.MkdirAll(filepath.Dir(dest), 0755); e != nil {
				t.Fatal(e)
			}
			if e := os.Symlink(src, dest); e != nil {
				t.Skip("symlink unavailable", e)
			}
			if e := writeBuildFiles(home, faces, "test", bsp); e == nil {
				t.Fatal("followed link", part)
			}
			missing(t, filepath.Join(maps, "test.bsp"))
			missing(t, filepath.Join(env, faces[0].name))
			if part == "image" {
				check(t, src, faces[3].data)
			}
		})
	}
}
