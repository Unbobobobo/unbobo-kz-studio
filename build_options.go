package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

type compileSettings struct {
	Threads                              int
	Clip, Vis                            string
	Bounce, MinLight                     int
	Extra, Economy, DetailLog, KeepHulls bool
	Smooth, Gamma, Scale                 float64
	Node                                 int
}

func compilerArgs(name string, full bool, opt *compileSettings) ([][]string, error) {
	o := compileSettings{Threads: 4, Vis: "fast", Bounce: 1, Clip: "legacy"}
	if full {
		o.Vis = "normal"
		o.Bounce = 3
		o.Extra = true
	}
	if opt != nil {
		o = *opt
	}
	if o.Threads < 1 || o.Threads > 32 || o.Bounce < 0 || o.Bounce > 16 || o.MinLight < 0 || o.MinLight > 255 || o.Gamma < 0 || o.Gamma > 5 || o.Scale < 0 || o.Scale > 16 || o.Smooth < 0 || o.Smooth > 180 || o.Node != 0 && (o.Node < 64 || o.Node > 8192) {
		return nil, fmt.Errorf("请检查线程、光照与节点尺寸的范围。")
	}
	var a = make([][]string, 4)
	for i := range a {
		a[i] = []string{"-threads", strconv.Itoa(o.Threads)}
		if o.DetailLog {
			a[i] = append(a[i], "-verbose")
		}
	}
	a[0] = append(a[0], "-nowadtextures")
	switch o.Clip {
	case "legacy", "":
	case "precise", "normalized", "simple", "smallest":
		a[0] = append(a[0], "-cliptype", o.Clip)
	default:
		return nil, fmt.Errorf("不支持该碰撞模式。")
	}
	if o.Economy {
		a[0] = append(a[0], "-clipeconomy")
	}
	if o.Node != 0 {
		a[1] = append(a[1], "-maxnodesize", strconv.Itoa(o.Node))
	}
	switch o.Vis {
	case "normal", "":
	case "fast", "full":
		a[2] = append(a[2], "-"+o.Vis)
	default:
		return nil, fmt.Errorf("不支持该 VIS 模式。")
	}
	if o.Extra {
		a[3] = append(a[3], "-extra")
	}
	a[3] = append(a[3], "-bounce", strconv.Itoa(o.Bounce), "-chart")
	if o.MinLight != 0 {
		a[3] = append(a[3], "-minlight", strconv.Itoa(o.MinLight))
	}
	for _, v := range []struct {
		k string
		f float64
	}{{"-smooth", o.Smooth}, {"-gamma", o.Gamma}, {"-scale", o.Scale}} {
		if v.f != 0 {
			a[3] = append(a[3], v.k, strconv.FormatFloat(v.f, 'f', -1, 64))
		}
	}
	for i := range a {
		a[i] = append(a[i], name)
	}
	return a, nil
}

var job struct {
	sync.Mutex
	cancel    context.CancelFunc
	stage     string
	start     time.Time
	dir, name string
}

func beginJob() (context.Context, func()) {
	ctx, cancel := context.WithCancel(context.Background())
	job.Lock()
	job.cancel = cancel
	job.stage = "检查输入"
	job.start = time.Now()
	job.dir = ""
	job.name = ""
	job.Unlock()
	return ctx, func() { cancel(); job.Lock(); job.cancel = nil; job.stage = ""; job.Unlock() }
}
func jobInfo(w http.ResponseWriter, stop bool) {
	job.Lock()
	defer job.Unlock()
	if stop && job.cancel != nil {
		job.cancel()
	}
	reply(w, map[string]any{"OK": job.cancel != nil, "Stage": job.stage, "Elapsed": time.Since(job.start).Milliseconds()})
}
func preserveHulls(dir, name string) {
	for i := 0; i < 4; i++ {
		src := filepath.Join(dir, name+".p"+strconv.Itoa(i))
		dst := filepath.Join(dir, "uks_hull.p"+strconv.Itoa(i))
		if os.Link(src, dst) != nil {
			if d, e := os.Stat(src); e == nil && d.Size() <= 64<<20 {
				if data, e := os.ReadFile(src); e == nil {
					os.WriteFile(dst, data, 0600)
				}
			}
		}
	}
}
func displayFile(w http.ResponseWriter, r *http.Request) {
	job.Lock()
	dir, name, busy := job.dir, job.name, job.cancel != nil
	job.Unlock()
	ext := r.URL.Query().Get("kind")
	var file string
	switch ext {
	case "p0", "p1", "p2", "p3":
		file = "uks_hull." + ext
	case "prt", "pts", "lin", "log":
		file = name + "." + ext
	default:
		http.NotFound(w, r)
		return
	}
	if busy || dir == "" {
		http.NotFound(w, r)
		return
	}
	h, e := os.Open(filepath.Join(dir, file))
	if e != nil {
		http.NotFound(w, r)
		return
	}
	defer h.Close()
	info, e := h.Stat()
	if e != nil || !info.Mode().IsRegular() || info.Size() > 32<<20 {
		http.Error(w, "32 MB", 413)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	io.Copy(w, h)
}
