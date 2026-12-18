package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
)

func TestLocalFrames(t *testing.T) {
	previousBSP := currentBSP
	defer func() { currentBSP = previousBSP }()
	content := []byte("UKS local BSP packet")
	if _, err := saveBSP(t.TempDir(), "de_uksroom", content); err != nil {
		t.Fatal(err)
	}
	oldURL, oldKey := origin, key
	defer func() { origin = oldURL; key = oldKey }()
	var b, out bytes.Buffer
	req := func(i int, uri, body string) {
		binary.Write(&b, binary.LittleEndian, [3]uint32{uint32(i), uint32(len(uri)), uint32(len(body))})
		b.WriteString(uri)
		b.WriteString(body)
	}
	req(1, "GET /", "")
	req(2, "POST /providers", "{\"action\":\"get\"}")
	req(3, "GET /unknown", "")
	req(4, "POST /job", "{}")
	req(5, "GET /bsp", "")
	desktopIO(&b, &out)
	responses := map[uint32]bool{}
	for out.Len() > 0 {
		var h [3]uint32
		if binary.Read(&out, binary.LittleEndian, &h) != nil {
			t.Fatal("header")
		}
		var meta struct {
			Status                    int
			Type, Policy, Disposition string
		}
		m := make([]byte, h[1])
		d := make([]byte, h[2])
		io.ReadFull(&out, m)
		io.ReadFull(&out, d)
		if json.Unmarshal(m, &meta) != nil {
			t.Fatal("metadata")
		}
		if h[0] != 5 && meta.Disposition != "" {
			t.Fatal("unexpected BSP filename on another request")
		}
		responses[h[0]] = true
		switch h[0] {
		case 1:
			if meta.Status != 200 || meta.Policy == "" || !strings.Contains(string(d), "Unbobo KZ Studio") {
				t.Fatal("html")
			}
		case 2:
			if meta.Status != 200 || !strings.Contains(string(d), "catalog") {
				t.Fatal("provider")
			}
		case 3:
			if meta.Status == 200 {
				t.Fatal("unexpected route")
			}
		case 5:
			if meta.Status != 200 || meta.Disposition != `attachment; filename="de_uksroom.bsp"` || !bytes.Equal(d, content) {
				t.Fatal("BSP identity or payload lost in the desktop pipe", meta)
			}
		case 4:
			if !json.Valid(d) {
				t.Fatal("job")
			}
		}
	}
	if len(responses) != 5 {
		t.Fatal("lost packet")
	}
}

type compilerResponse struct {
	compilerInfo
	OK       bool
	Maps     string
	Game     bool
	Personal *bool
}

func compilerFrame(t *testing.T, route, dir string) compilerResponse {
	t.Helper()
	oldURL, oldKey := origin, key
	defer func() { origin, key = oldURL, oldKey }()
	var in, out bytes.Buffer
	body, err := json.Marshal(map[string]string{"directory": dir})
	if err != nil {
		t.Fatal(err)
	}
	if err = binary.Write(&in, binary.LittleEndian, [3]uint32{1, uint32(len(route)), uint32(len(body))}); err != nil {
		t.Fatal(err)
	}
	in.WriteString(route)
	in.Write(body)
	desktopIO(&in, &out)
	var h [3]uint32
	if err = binary.Read(&out, binary.LittleEndian, &h); err != nil || h[0] != 1 || int(h[1]+h[2]) != out.Len() {
		t.Fatal("invalid frame", err, h)
	}
	var meta struct{ Status int }
	if err = json.Unmarshal(out.Next(int(h[1])), &meta); err != nil || meta.Status != 200 {
		t.Fatal("unexpected status", err, meta)
	}
	var result compilerResponse
	if err = json.Unmarshal(out.Bytes(), &result); err != nil || result.Detail == "" {
		t.Fatal("response", err, out.String())
	}
	return result
}

func testToolFiles(t *testing.T, dir string, files ...string) {
	t.Helper()
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	for _, f := range files {
		if err := os.WriteFile(filepath.Join(dir, f), []byte("fixture"), 0755); err != nil {
			t.Fatal(err)
		}
	}
}

func nativeToolFiles() []string {
	files := []string{"hlcsg", "hlbsp", "hlvis", "hlrad"}
	if runtime.GOOS == "windows" {
		for i := range files {
			files[i] += ".exe"
		}
	}
	return files
}

func TestCompilerSelection(t *testing.T) {
	oldEdition := compilerEdition
	defer func() { compilerEdition = oldEdition }()
	compilerEdition = "public"
	home := t.TempDir()
	t.Setenv("UKS_INTERNAL_MODE", "desktop")
	t.Setenv("UKS_PORTABLE_HOME", home)
	allowed := filepath.Join(home, "编译 #1; 源", "tools")
	maps := filepath.Join(home, "游戏 #1", "cstrike", "maps")
	if err := os.MkdirAll(maps, 0755); err != nil {
		t.Fatal(err)
	}
	ini := filepath.Join(home, "paths.ini")
	original := "\ufeff VHLT =   ; 提示\r\nHalfLife=\"游戏 #1\" # 游戏\r\n; END\r\n"
	if err := os.WriteFile(ini, []byte(original), 0600); err != nil {
		t.Fatal(err)
	}
	check := func(want string) {
		t.Helper()
		b, e := os.ReadFile(ini)
		if e != nil || string(b) != want {
			t.Fatalf("unexpected ini: %q %v, want %q", b, e, want)
		}
	}
	s := compilerFrame(t, "POST /status", "")
	if s.Personal == nil || *s.Personal || s.Ready || s.Source != "none" || s.Tools != "" || len(s.Missing) != 4 || !s.Game || s.Maps != maps {
		t.Fatal("initial status", s)
	}
	files := nativeToolFiles()
	testToolFiles(t, allowed, files...)
	for _, dir := range []string{"", "relative", allowed + "\nHalfLife=something"} {
		if got := compilerFrame(t, "POST /compiler", dir); got.OK {
			t.Fatal("invalid choice", got)
		}
		check(original)
	}
	func() {
		mu.Lock()
		defer mu.Unlock()
		if busy := compilerFrame(t, "POST /compiler", allowed); busy.OK || !strings.Contains(busy.Detail, "稍后") {
			t.Fatal("selection during build", busy)
		}
		if still := compilerFrame(t, "POST /status", ""); still.Source != "none" {
			t.Fatal("status during build", still)
		}
	}()
	check(original)
	r := compilerFrame(t, "POST /compiler", filepath.Dir(allowed))
	if !r.OK || !r.Ready || r.Tools != allowed || !slices.Equal(r.Compilers, files) || len(r.Missing) != 0 {
		t.Fatal("configured", r)
	}
	saved := strings.Replace(original, "VHLT =", "VHLT =\""+allowed+"\"", 1)
	check(saved)
	s = compilerFrame(t, "POST /status", "")
	if !s.Ready || s.Tools != allowed || s.Source != "configured" || !s.Game || s.Maps != maps {
		t.Fatal("refresh", s)
	}
	incomplete := filepath.Join(home, "incomplete")
	testToolFiles(t, incomplete, files[:2]...)
	failed := compilerFrame(t, "POST /compiler", incomplete)
	if failed.OK || failed.Ready || !slices.Equal(failed.Missing, []string{"hlvis", "hlrad"}) {
		t.Fatal("incomplete", failed)
	}
	check(saved)
	if err := os.Remove(filepath.Join(allowed, files[1])); err != nil {
		t.Fatal(err)
	}
	s = compilerFrame(t, "POST /status", "")
	if s.Ready || s.Tools != allowed || !slices.Equal(s.Missing, []string{"hlbsp"}) {
		t.Fatal("live refresh", s)
	}
	oldBase, oldTools, oldGame, oldExe := base, tools, game, exeNames
	defer func() { base, tools, game, exeNames = oldBase, oldTools, oldGame, oldExe }()
	if build := compilerFrame(t, "POST /build", ""); build.OK || !strings.Contains(build.Detail, "hlbsp") || isdir(filepath.Join(home, "builds")) {
		t.Fatal("build without tools", build)
	}
	testToolFiles(t, allowed, files[1])
	if c := load(); !c.Ready || len(exeNames) != 4 || exeNames[1] != filepath.Join(allowed, files[1]) {
		t.Fatal("loaded compiler paths", c, exeNames)
	}
}

func TestCompilerFallbackAndConfig(t *testing.T) {
	oldEdition := compilerEdition
	defer func() { compilerEdition = oldEdition }()
	compilerEdition = "public"
	home := t.TempDir()
	ini := filepath.Join(home, "paths.ini")
	portable := filepath.Join(home, "tools")
	testToolFiles(t, portable, nativeToolFiles()...)
	c, _ := readPaths(home)
	if !c.Ready || c.Tools != portable || c.Source != "portable" {
		t.Fatal("portable", c)
	}
	for _, text := range []string{"VHLT= \"stale folder\" # missing\n", "V\x00H\x00L\x00T\x00=\x00", "VHLT=\xff"} {
		if err := os.WriteFile(ini, []byte(text), 0600); err != nil {
			t.Fatal(err)
		}
		if got, _ := readPaths(home); got.Ready || got.Source != "configured" {
			t.Fatal("unexpected fallback", got)
		}
	}
	if err := saveCompilerPath(ini, portable); err == nil {
		t.Fatal("overwrote unsupported encoding")
	}
	if err := os.WriteFile(ini, []byte("# a\nHalfLife=game"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := saveCompilerPath(ini, portable); err != nil {
		t.Fatal(err)
	}
	if b, e := os.ReadFile(ini); e != nil || string(b) != "# a\nHalfLife=game\nVHLT="+portable+"\n" {
		t.Fatal("append", string(b), e)
	}
	if err := os.WriteFile(ini, []byte("vhlt= tools ; dir\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if got, _ := readPaths(home); !got.Ready || got.Tools != portable || got.Source != "configured" {
		t.Fatal("relative", got)
	}
}

func TestPersonalCompilerSelection(t *testing.T) {
	home := t.TempDir()
	t.Setenv("UKS_INTERNAL_MODE", "desktop")
	t.Setenv("UKS_PORTABLE_HOME", home)
	oldEdition := compilerEdition
	defer func() { compilerEdition = oldEdition }()
	compilerEdition = "personal"
	backend := filepath.Join(t.TempDir(), "resources", "uks-core.exe")
	executable := func() (string, error) { return backend, nil }
	internal := filepath.Join(filepath.Dir(backend), "tools")
	portable := filepath.Join(home, "tools")
	files := nativeToolFiles()
	testToolFiles(t, portable, files...)
	// A missing internal component must never select the adjacent portable copy.
	if c, _ := readPathsFor(home, "personal", executable); c.Source != "embedded" || c.Ready || len(c.Missing) != 4 || c.Tools != internal {
		t.Fatal("missing internal toolchain", c)
	}
	testToolFiles(t, internal, files[:3]...)
	if c, _ := readPathsFor(home, "personal", executable); c.Source != "embedded" || c.Ready || !slices.Equal(c.Missing, []string{"hlrad"}) || !strings.Contains(c.Detail, "hlrad") {
		t.Fatal("incomplete internal toolchain", c)
	}
	testToolFiles(t, internal, files[3])
	ini := filepath.Join(home, "paths.ini")
	write := func(value string) {
		t.Helper()
		if err := os.WriteFile(ini, []byte("VHLT="+value+"\r\nHalfLife=my game\r\n"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write("")
	if c, gamePath := readPathsFor(home, "personal", executable); c.Source != "embedded" || !c.Ready || c.Tools != internal || gamePath != filepath.Join(home, "my game") {
		t.Fatal("private default", c, gamePath)
	}
	if c, _ := readPathsFor(home, "public", executable); c.Source != "portable" || !c.Ready || c.Tools != portable {
		t.Fatal("public default", c)
	}
	if c, _ := readPathsFor(home, "personal", func() (string, error) { return "", os.ErrNotExist }); c.Source != "embedded" || c.Ready || c.Tools != "" {
		t.Fatal("unknown backend location", c)
	}
	write("missing")
	if c, _ := readPathsFor(home, "personal", executable); c.Source != "configured" || c.Ready || c.Tools != filepath.Join(home, "missing") {
		t.Fatal("missing configured overrides embedded", c)
	}
	write("tools")
	if c := compilerFrame(t, "POST /status", ""); c.Personal == nil || !*c.Personal || c.Source != "configured" || !c.Ready || c.Tools != portable {
		t.Fatal("personal flag with external tools", c)
	}
	write("")
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	if c := compilerFrame(t, "POST /status", ""); c.Personal == nil || !*c.Personal || c.Source != "embedded" || c.Tools != filepath.Join(filepath.Dir(exe), "tools") {
		t.Fatal("personal flag after clearing path", c)
	}
}

func TestCompilerVariants(t *testing.T) {
	dir := t.TempDir()
	testToolFiles(t, dir, "hlcsg.exe", "hlcsg_x64.exe", "hlbsp.exe", "hlvis_x64.exe", "hlrad")
	if e := os.WriteFile(filepath.Join(dir, "hlrad_x64.exe"), nil, 0755); e != nil {
		t.Fatal(e)
	}
	if e := os.Mkdir(filepath.Join(dir, "hlrad.exe"), 0755); e != nil {
		t.Fatal(e)
	}
	testToolFiles(t, filepath.Join(dir, "tools"), "hlrad.exe")
	c := resolveCompilers(dir, true)
	if c.Ready || !slices.Equal(c.Compilers, []string{"hlcsg_x64.exe", "hlbsp.exe", "hlvis_x64.exe"}) || !slices.Equal(c.Missing, []string{"hlrad"}) {
		t.Fatal("file selection or directory mixing", c)
	}
	testToolFiles(t, dir, "hlrad_x64.exe")
	if got := inspectCompilers(dir, true); !got.Ready || len(got.Compilers) != 4 {
		t.Fatal("complete windows", got)
	}
	if runtime.GOOS != "windows" {
		testToolFiles(t, dir, "hlcsg", "hlbsp", "hlvis")
		if err := os.Chmod(filepath.Join(dir, "hlvis"), 0644); err != nil {
			t.Fatal(err)
		}
		if got := inspectCompilers(dir, false); got.Ready || !slices.Equal(got.Missing, []string{"hlvis"}) {
			t.Fatal("missing execute permission", got)
		}
	}
}

func TestCompilerPickerDesktopOnly(t *testing.T) {
	oldURL, oldKey := origin, key
	defer func() { origin, key = oldURL, oldKey }()
	origin, key = "http://uks.internal", "pipe"
	home := t.TempDir()
	t.Setenv("UKS_INTERNAL_MODE", "desktop")
	t.Setenv("UKS_PORTABLE_HOME", home)
	testToolFiles(t, home, nativeToolFiles()...)
	data, err := json.Marshal(map[string]string{"directory": home})
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("POST", origin+"/pipe/compiler", bytes.NewReader(data))
	r.Header.Set("Origin", origin)
	r.Header.Set("X-UKS", "local")
	w := httptest.NewRecorder()
	serve(w, r)
	if w.Code != 404 || isfile(filepath.Join(home, "paths.ini")) {
		t.Fatal("unexpected HTTP picker", w.Code)
	}
}

func TestRestoreEmbeddedCompiler(t *testing.T) {
	home := t.TempDir()
	t.Setenv("UKS_INTERNAL_MODE", "desktop")
	t.Setenv("UKS_PORTABLE_HOME", home)
	ini := filepath.Join(home, "paths.ini")
	initial := "\ufeff; existing\r\nVHLT=other ; keep\r\nHalfLife=game\r\nmore=ok\r\n"
	if err := os.WriteFile(ini, []byte(initial), 0600); err != nil {
		t.Fatal(err)
	}
	exe := filepath.Join(t.TempDir(), "resources", "uks-core.exe")
	executable := func() (string, error) { return exe, nil }
	internal := filepath.Join(filepath.Dir(exe), "tools")
	files := nativeToolFiles()
	testToolFiles(t, internal, files[:3]...)
	check := func(want string) {
		t.Helper()
		if b, e := os.ReadFile(ini); e != nil || string(b) != want {
			t.Fatal("configuration changed", string(b), e)
		}
	}
	post := func(edition, body string) compilerResponse {
		t.Helper()
		r := httptest.NewRequest("POST", "/compiler", strings.NewReader(body))
		w := httptest.NewRecorder()
		configureCompilerFor(w, r, edition, executable)
		var c compilerResponse
		if err := json.Unmarshal(w.Body.Bytes(), &c); err != nil || c.Detail == "" {
			t.Fatal("missing reply", c, err)
		}
		return c
	}
	const reset = `{"useEmbedded":true}`
	if c := post("personal", reset); c.OK || c.Source != "embedded" || !slices.Equal(c.Missing, []string{"hlrad"}) {
		t.Fatal("incomplete recovery", c)
	}
	check(initial)
	testToolFiles(t, internal, files[3])
	if c := post("public", reset); c.OK || !strings.Contains(c.Detail, "没有内置") {
		t.Fatal("public recovery", c)
	}
	check(initial)
	if c := post("personal", `{"useEmbedded":true,"directory":"other"}`); c.OK {
		t.Fatal("ambiguous recovery", c)
	}
	check(initial)
	func() {
		mu.Lock()
		defer mu.Unlock()
		if c := post("personal", reset); c.OK || !strings.Contains(c.Detail, "稍后") {
			t.Fatal("recovery during build", c)
		}
	}()
	check(initial)
	if c := post("personal", reset); !c.OK || !c.Ready || c.Source != "embedded" || c.Tools != internal || !strings.Contains(c.Detail, "已恢复") {
		t.Fatal("restore", c)
	}
	check(strings.Replace(initial, "VHLT=other", "VHLT=", 1))
	if c, gamePath := readPathsFor(home, "personal", executable); c.Source != "embedded" || !c.Ready || gamePath != filepath.Join(home, "game") {
		t.Fatal("reloaded", c, gamePath)
	}
}
