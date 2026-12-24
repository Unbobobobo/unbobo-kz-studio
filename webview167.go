//go:build webview

package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	wailsRuntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed desktop/package.json
var desktopManifest167 []byte

const internalOrigin167 = "http://uks.internal"
const internalPrefix167 = "webview167"
const sessionHeader167 = "X-UKS-Session"
const webviewCSP167 = "default-src 'none'; img-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; worker-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
const nativePrefix167 = "/desktop167/"

var debugQuery167 = regexp.MustCompile("^kind=(?:p[0-3]|prt|pts|lin|log)$")

type webviewContext167 struct {
	name    string
	origin  string
	session string
	core    http.Handler
	files   *webviewFiles167
	assets  *webviewAssets167

	lifecycle sync.Mutex
	ctx       context.Context
	ready     bool
	quitID    string
	quitBusy  bool
	quitOK    bool

	dialog sync.Mutex
}

func webviewOrigin167() string {
	if runtime.GOOS == "windows" {
		return "http://wails.localhost"
	}
	return "wails://wails"
}

func webviewTitle167() string {
	var manifest struct {
		ProductName string
		Version     string
	}
	if json.Unmarshal(desktopManifest167, &manifest) != nil || manifest.ProductName == "" || manifest.Version == "" {
		return "Unbobo KZ Studio"
	}
	return manifest.ProductName + " V" + manifest.Version
}

func newWebview167() *webviewContext167 {
	host := &webviewContext167{
		name: webviewTitle167(), origin: webviewOrigin167(), session: token(32), core: http.HandlerFunc(serve),
	}
	host.files = newWebviewFiles167(host.pickFiles, host.pickSave)
	host.files.pickOBJFolder = func() (string, error) { return host.pickDir("选择 OBJ 导出位置") }
	host.assets = newWebviewAssets167(filepath.Join(desktopHome(), "uks-resources.json"), func() (string, error) {
		return host.pickDir("关联 CS 1.6 场景资源目录")
	})
	return host
}

func (host *webviewContext167) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("X-Frame-Options", "DENY")
	if r.URL.User != nil || r.URL.RawPath != "" || r.URL.Fragment != "" || !host.sameOrigin(r) {
		http.Error(w, "未开放的来源。", http.StatusForbidden)
		return
	}

	path := r.URL.Path
	if (path == "/" || path == "/index.html") && r.Method == http.MethodGet && r.URL.RawQuery == "" {
		page := loadPage(prefFile)
		marker := []byte("<head>")
		if !bytes.Contains(page, marker) {
			http.Error(w, "编辑器页面不完整。", http.StatusInternalServerError)
			return
		}
		// The asset handler never opens a listening socket. The token grants
		// access to its API from the bundled page in this process.
		meta := []byte("<head>\n<meta name=\"uks-webview-session\" content=\"" + host.session + "\">")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Content-Security-Policy", webviewCSP167)
		_, _ = w.Write(bytes.Replace(page, marker, meta, 1))
		return
	}

	supplied := r.Header.Values(sessionHeader167)
	if len(supplied) != 1 || subtle.ConstantTimeCompare([]byte(supplied[0]), []byte(host.session)) != 1 {
		http.Error(w, "会话已失效，请重新打开 UKS。", http.StatusForbidden)
		return
	}
	if strings.HasPrefix(path, nativePrefix167) {
		action := strings.TrimPrefix(path, nativePrefix167)
		if !acceptNativeQuery167(action, r.URL.RawQuery) {
			http.NotFound(w, r)
			return
		}
		host.native(w, r, action)
		return
	}
	if !acceptCoreRoute167(r) {
		http.NotFound(w, r)
		return
	}

	// Use the same private URL contract as the legacy pipe once the
	// WebView request has passed the single-origin session check.
	inner := r.Clone(r.Context())
	inner.URL.Scheme = "http"
	inner.URL.Host = strings.TrimPrefix(internalOrigin167, "http://")
	inner.Host = inner.URL.Host
	inner.URL.Path = "/" + internalPrefix167 + path
	inner.URL.RawPath = ""
	inner.RequestURI = inner.URL.RequestURI()
	inner.Header.Set("Origin", internalOrigin167)
	inner.Header.Set("X-UKS", "local")
	inner.Header.Del(sessionHeader167)
	host.core.ServeHTTP(w, inner)
}

func (host *webviewContext167) sameOrigin(r *http.Request) bool {
	expected, err := url.Parse(host.origin)
	if err != nil || r.Host != expected.Host ||
		r.URL.Scheme != "" && r.URL.Scheme != expected.Scheme ||
		r.URL.Host != "" && r.URL.Host != expected.Host {
		return false
	}
	// WKWebView's internal custom scheme can have an opaque web origin.
	// Every native or core action still requires the session token.
	supplied := r.Header.Get("Origin")
	if supplied != "" && supplied != host.origin && !(expected.Scheme == "wails" && supplied == "null") {
		return false
	}
	switch r.Header.Get("Sec-Fetch-Site") {
	case "", "none", "same-origin":
		return true
	default:
		return false
	}
}

func acceptCoreRoute167(r *http.Request) bool {
	path := r.URL.Path
	if r.Method == http.MethodGet {
		return path == "/bsp" && r.URL.RawQuery == ""
	}
	if r.Method != http.MethodPost {
		return false
	}
	if path == "/debug" {
		return debugQuery167.MatchString(r.URL.RawQuery)
	}
	if r.URL.RawQuery != "" {
		return false
	}
	switch path {
	case "/preferences", "/providers", "/image", "/plan", "/lighting", "/backup",
		"/job", "/stop", "/status", "/build", "/match", "/reveal", "/launch":
		return true
	default:
		return false
	}
}

func acceptNativeQuery167(action, raw string) bool {
	var keys []string
	switch action {
	case "read", "asset-read":
		keys = []string{"ticket", "offset", "length"}
	case "save-chunk":
		keys = []string{"ticket", "offset"}
	default:
		return raw == ""
	}
	if len(raw) > 512 {
		return false
	}
	query, err := url.ParseQuery(raw)
	if err != nil || len(query) != len(keys) {
		return false
	}
	for _, key := range keys {
		if len(query[key]) != 1 || query[key][0] == "" {
			return false
		}
	}
	return true
}

func allowedExternal167(raw string) (string, bool) {
	if raw == "mailto:eezzcsgo@gmail.com" {
		return raw, true
	}
	link, err := url.Parse(raw)
	if err != nil || link.Scheme != "https" || link.User != nil || link.Host != link.Hostname() ||
		strings.ContainsAny(raw, "\\\r\n\t") {
		return "", false
	}
	switch link.Hostname() {
	case "platform.openai.com", "platform.claude.com", "aistudio.google.com", "platform.deepseek.com",
		"platform.minimax.cn", "console.volcengine.com", "platform.kimi.com", "bailian.console.aliyun.com",
		"kz-rush.ru", "github.com", "kreedz.com", "jwchong.com",
		"uks-kz-textures.encouragingoasis8.chatgpt.site":
		return link.String(), true
	default:
		return "", false
	}
}

func readWebviewJSON167(w http.ResponseWriter, r *http.Request, target any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	decoder.DisallowUnknownFields()
	if decoder.Decode(target) != nil || decoder.Decode(&struct{}{}) != io.EOF {
		http.Error(w, "请求内容无效。", http.StatusBadRequest)
		return false
	}
	return true
}

func (host *webviewContext167) native(w http.ResponseWriter, r *http.Request, action string) {
	switch action {
	case "open", "claim", "read", "save-begin", "save-chunk", "save-finish", "save-cancel":
		host.files.serve(w, r, action)
		return
	case "assets-select", "asset-list", "asset-read":
		host.assets.serve(w, r, action)
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "请求方式未开放。", http.StatusMethodNotAllowed)
		return
	}
	switch action {
	case "compiler-pick", "compiler-restore":
		host.changeCompiler(w, r, action == "compiler-restore")
	case "external":
		var req struct{ URL string }
		if !readWebviewJSON167(w, r, &req) {
			return
		}
		link, ok := allowedExternal167(req.URL)
		ctx := host.windowContext()
		if !ok || ctx == nil {
			http.Error(w, "此链接未开放。", http.StatusForbidden)
			return
		}
		wailsRuntime.BrowserOpenURL(ctx, link)
		reply(w, map[string]bool{"ok": true})
	case "fullscreen":
		ctx := host.windowContext()
		if ctx == nil {
			http.Error(w, "窗口正在启动。", http.StatusServiceUnavailable)
			return
		}
		full := !wailsRuntime.WindowIsFullscreen(ctx)
		if full {
			wailsRuntime.WindowFullscreen(ctx)
		} else {
			wailsRuntime.WindowUnfullscreen(ctx)
		}
		reply(w, map[string]bool{"ok": true, "fullscreen": full})
	case "quit-state":
		var state struct {
			ID    string
			Dirty *bool
		}
		if !readWebviewJSON167(w, r, &state) {
			return
		}
		if state.Dirty == nil || !host.answerClose(state.ID, *state.Dirty) {
			http.Error(w, "关闭请求已过期。", http.StatusConflict)
			return
		}
		reply(w, map[string]bool{"ok": true})
	default:
		http.NotFound(w, r)
	}
}

func (host *webviewContext167) windowContext() context.Context {
	host.lifecycle.Lock()
	defer host.lifecycle.Unlock()
	return host.ctx
}

func (host *webviewContext167) pickFiles(mode string) ([]string, error) {
	if !host.dialog.TryLock() {
		return nil, errors.New("请先关闭上一个文件选择窗口")
	}
	defer host.dialog.Unlock()
	ctx := host.windowContext()
	if ctx == nil {
		return nil, errors.New("窗口仍在启动，请稍候")
	}
	tr := nativeStrings()
	spec, ok := openSpecs172[mode]
	if !ok {
		return nil, errors.New("请选择支持的打开类型。")
	}
	opts := wailsRuntime.OpenDialogOptions{Title: tr(spec.title), Filters: []wailsRuntime.FileFilter{{DisplayName: tr(spec.label), Pattern: spec.pattern}}}
	if spec.multiple {
		return wailsRuntime.OpenMultipleFilesDialog(ctx, opts)
	}
	picked, err := wailsRuntime.OpenFileDialog(ctx, opts)
	if picked == "" || err != nil {
		return nil, err
	}
	return []string{picked}, nil
}

func (host *webviewContext167) pickSave(name string, project bool) (string, error) {
	if !host.dialog.TryLock() {
		return "", errors.New("请先关闭上一个文件选择窗口")
	}
	defer host.dialog.Unlock()
	ctx := host.windowContext()
	if ctx == nil {
		return "", errors.New("窗口仍在启动，请稍候")
	}
	title := "保存文件"
	extension := strings.ToLower(filepath.Ext(name))
	if project {
		title = "保存 UKS 工程"
	}
	tr := nativeStrings()
	opts := wailsRuntime.SaveDialogOptions{
		Title: tr(title), DefaultFilename: name, CanCreateDirectories: true,
		Filters: []wailsRuntime.FileFilter{{DisplayName: strings.ReplaceAll(tr("{0} 文件"), "{0}", strings.ToUpper(strings.TrimPrefix(extension, "."))), Pattern: "*" + extension}},
	}
	return wailsRuntime.SaveFileDialog(ctx, opts)
}

func (host *webviewContext167) pickDir(title string) (string, error) {
	if !host.dialog.TryLock() {
		return "", errors.New("请先关闭上一个目录选择窗口")
	}
	defer host.dialog.Unlock()
	ctx := host.windowContext()
	if ctx == nil {
		return "", errors.New("窗口仍在启动，请稍候")
	}
	path, err := wailsRuntime.OpenDirectoryDialog(ctx, wailsRuntime.OpenDialogOptions{Title: nativeStrings()(title)})
	if err != nil && webviewDialogCanceled167(err) {
		return "", nil
	}
	return path, err
}

func (host *webviewContext167) changeCompiler(w http.ResponseWriter, r *http.Request, restore bool) {
	request := struct {
		Directory   string
		UseEmbedded bool
	}{UseEmbedded: restore}
	if !restore {
		dir, err := host.pickDir("选择 VHLT 编译器目录")
		if err != nil {
			reply(w, result{Detail: err.Error()})
			return
		}
		if dir == "" {
			reply(w, map[string]bool{"canceled": true})
			return
		}
		request.Directory = dir
	}
	data, _ := json.Marshal(request)
	inner := r.Clone(r.Context())
	inner.Body = io.NopCloser(bytes.NewReader(data))
	configureCompiler(w, inner)
}

func (host *webviewContext167) rememberContext(ctx context.Context, ready bool) {
	host.lifecycle.Lock()
	host.ctx = ctx
	host.ready = host.ready || ready
	host.lifecycle.Unlock()
}

func (host *webviewContext167) beforeClose(ctx context.Context) bool {
	if host.files.busy() {
		return true
	}
	// A native open/save/folder dialog owns this lock. A cancel click closes
	// that dialog, not the editor window, so never start the quit handshake
	// while the native dialog is still active.
	if !host.dialog.TryLock() {
		return true
	}
	host.dialog.Unlock()
	host.lifecycle.Lock()
	if host.quitOK {
		host.lifecycle.Unlock()
		return false
	}
	if host.quitID != "" {
		host.lifecycle.Unlock()
		return true
	}
	id, ready := token(16), host.ready
	host.ctx = ctx
	host.quitID = id
	host.lifecycle.Unlock()

	if !ready {
		go host.answerClose(id, true)
		return true
	}
	time.AfterFunc(3*time.Second, func() { host.answerClose(id, true) })
	go wailsRuntime.EventsEmit(ctx, "uks:request-close", id)
	return true
}

func (host *webviewContext167) answerClose(id string, dirty bool) bool {
	host.lifecycle.Lock()
	if id == "" || host.quitID != id || host.quitBusy || host.quitOK {
		host.lifecycle.Unlock()
		return false
	}
	host.quitBusy = true
	ctx := host.ctx
	host.lifecycle.Unlock()

	go func() {
		allow := false
		// Do not quit while a separate native save or open dialog is active.
		if ctx != nil && !host.files.busy() && host.dialog.TryLock() {
			allow = !dirty
			if dirty {
				// Windows recognizes the standard Yes/No group. The operating
				// system localizes these labels. No is the default.
				tr := nativeStrings()
				answer, err := wailsRuntime.MessageDialog(ctx, wailsRuntime.MessageDialogOptions{
					Type: wailsRuntime.QuestionDialog, Title: tr("退出 UKS"),
					Message: tr("工程可能有未保存的修改，或仍在编译。\n\n是否放弃未完成的操作并退出？"),
					Buttons: []string{"Yes", "No"}, DefaultButton: "No", CancelButton: "No",
				})
				allow = err == nil && strings.EqualFold(answer, "yes")
			}
			host.dialog.Unlock()
		}
		host.lifecycle.Lock()
		host.quitID = ""
		host.quitBusy = false
		host.quitOK = allow
		host.lifecycle.Unlock()
		if allow {
			wailsRuntime.Quit(ctx)
		}
	}()
	return true
}

func (host *webviewContext167) shutdown(context.Context) {
	job.Lock()
	if job.cancel != nil {
		job.cancel()
	}
	job.Unlock()
	host.files.close()
}

func webviewMessages167() *windows.Messages {
	tr := nativeStrings()
	messages := windows.DefaultMessages()
	messages.Error = tr("启动 Unbobo KZ Studio")
	messages.ContactAdmin = tr("缺少可用的 Microsoft Edge WebView2 Runtime。请安装或更新微软官方 Evergreen Runtime 后重新打开 UKS。安装说明在同目录 README.txt。")
	messages.InvalidFixedWebview2 = tr("找不到可用的 WebView2 Runtime，请按 README.txt 安装微软官方 Evergreen Runtime。")
	messages.WebView2ProcessCrash = tr("WebView2 进程已停止。请重新打开 UKS，并在恢复中心检查未保存的工程。")
	return messages
}

func main() {
	origin, key = internalOrigin167, internalPrefix167
	load()
	host := newWebview167()
	appOptions := &options.App{
		Title: host.name, Width: 1500, Height: 940, MinWidth: 980, MinHeight: 620,
		BackgroundColour: options.NewRGB(23, 33, 43),
		AssetServer:      &assetserver.Options{Handler: host},
		OnStartup:        func(ctx context.Context) { host.rememberContext(ctx, false) },
		OnDomReady:       func(ctx context.Context) { host.rememberContext(ctx, true) },
		OnBeforeClose:    host.beforeClose, OnShutdown: host.shutdown,
		Windows: &windows.Options{
			Theme: windows.SystemDefault, DisablePinchZoom: true,
			WindowClassName: "UnboboKZStudioWebView",
			Messages:        webviewMessages167(),
		},
	}
	if err := wails.Run(appOptions); err != nil {
		fmt.Fprintln(os.Stderr, err)
	}
}
