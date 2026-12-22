//go:build webview

package main

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	webviewAssetConfig167      = "UKS.LocalResources.1"
	webviewAssetConfigLimit167 = 32768
	webviewAssetMaxPaths167    = 2048
	webviewAssetBatchLimit167  = 256 << 20
	webviewAssetChunkLimit167  = 4 << 20
	webviewAssetPathLimit167   = 127
	webviewAssetTicketLimit167 = 4 * webviewAssetMaxPaths167
	webviewAssetTicketTTL167   = 3 * time.Minute
)

var (
	webviewAssetName167         = regexp.MustCompile("(?i)^(?:models/(?:[a-z0-9_-]+/)*[a-z0-9_-]+[.]mdl|sprites/(?:[a-z0-9_-]+/)*[a-z0-9_-]+[.]spr|sound/(?:[a-z0-9_-]+/)*[a-z0-9_-]+[.](?:wav|mp3)|gfx/env/[a-z0-9_-]+[.]tga|[a-z0-9_-]+[.]wad)$")
	webviewAssetReserved167     = regexp.MustCompile("(?i)^(?:con|aux|nul|prn|com[0-9]|lpt[0-9])(?:[.]|$)")
	webviewAssetTicketFormat167 = regexp.MustCompile("^[A-Za-z0-9_-]{24}$")
	webviewAssetNumber167       = regexp.MustCompile("^(?:0|[1-9][0-9]{0,8})$")
)

type webviewResourceConfig167 struct {
	Type      string `json:"type"`
	Directory string `json:"directory"`
}

type webviewAssetStatus167 struct {
	Configured bool   `json:"configured"`
	Remember   bool   `json:"remember"`
	Label      string `json:"label"`
	Epoch      uint64 `json:"epoch"`
	Canceled   bool   `json:"canceled,omitempty"`
}

type webviewAssetRow167 struct {
	Path    string `json:"path"`
	Ticket  string `json:"ticket,omitempty"`
	Size    int64  `json:"size,omitempty"`
	Issue   string `json:"issue,omitempty"`
	Present bool   `json:"present,omitempty"`
}

type webviewAssetList167 struct {
	webviewAssetStatus167
	Rows  []webviewAssetRow167 `json:"rows"`
	Error string               `json:"error,omitempty"`
}

type webviewAssetGrant167 struct {
	directory string
	identity  os.FileInfo
	remember  bool
	epoch     uint64
}

func (g webviewAssetGrant167) status() webviewAssetStatus167 {
	var label string
	if g.directory != "" {
		label = filepath.Base(g.directory)
		if strings.ContainsAny(label, "/\\:") {
			label = ""
		}
	}
	return webviewAssetStatus167{
		Configured: g.directory != "", Remember: g.remember, Label: label, Epoch: g.epoch,
	}
}

type webviewAssetTicket167 struct {
	name    string
	info    os.FileInfo
	epoch   uint64
	expires time.Time
}

type webviewAssets167 struct {
	configPath string
	pick       func() (string, error)
	mu         sync.Mutex
	choosing   bool
	grant      webviewAssetGrant167
	tickets    map[string]webviewAssetTicket167
	readSlots  chan struct{}
}

func newWebviewAssets167(configPath string, pick func() (string, error)) *webviewAssets167 {
	service := &webviewAssets167{
		configPath: configPath, pick: pick, tickets: make(map[string]webviewAssetTicket167),
		readSlots: make(chan struct{}, 6),
	}
	config, _, err := readWebviewAssetConfig167(configPath)
	if err == nil && config != nil {
		// Keep a disconnected remembered location visible until the user relinks it.
		directory := filepath.Clean(config.Directory)
		service.grant = webviewAssetGrant167{directory: directory, remember: true}
		if device, info, err := openWebviewAssetRoot167(directory, nil); err == nil {
			service.grant.identity = info
			device.Close()
		}
	}
	return service
}

func webviewLocalAssetDirectory167(directory string) bool {
	return filepath.IsAbs(directory) && !strings.ContainsAny(directory, "\x00\r\n") &&
		!strings.HasPrefix(strings.ReplaceAll(directory, "\\", "/"), "//")
}

func webviewAssetSamePath167(first, second string) bool {
	if runtime.GOOS == "windows" {
		return strings.EqualFold(filepath.Clean(first), filepath.Clean(second))
	}
	return filepath.Clean(first) == filepath.Clean(second)
}

// The opened root is the authority for every subsequent relative lookup.
// Confirm the directory by file identity as well as its name.
func openWebviewAssetRoot167(directory string, expected os.FileInfo) (*os.Root, os.FileInfo, error) {
	info, err := os.Lstat(directory)
	if err != nil || !info.IsDir() {
		return nil, nil, errors.New("unavailable asset directory")
	}
	canonical, err := filepath.EvalSymlinks(directory)
	if err != nil || !webviewAssetSamePath167(canonical, directory) {
		return nil, nil, errors.New("asset directory changed")
	}
	root, err := os.OpenRoot(directory)
	if err != nil {
		return nil, nil, err
	}
	f, err := root.Open(".")
	if err != nil {
		root.Close()
		return nil, nil, err
	}
	opened, err := f.Stat()
	f.Close()
	if err != nil || !opened.IsDir() || !os.SameFile(info, opened) ||
		(expected != nil && !os.SameFile(expected, opened)) {
		root.Close()
		return nil, nil, errors.New("asset directory changed")
	}
	return root, opened, nil
}

func readWebviewAssetConfig167(path string) (*webviewResourceConfig167, os.FileInfo, error) {
	if path == "" {
		return nil, nil, errors.New("asset configuration unavailable")
	}
	info, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil, nil
	}
	if err != nil || !info.Mode().IsRegular() || info.Size() > webviewAssetConfigLimit167 {
		return nil, nil, errors.New("invalid asset configuration")
	}
	f, err := os.OpenFile(path, webviewAssetOpenFlags167, 0)
	if err != nil {
		return nil, nil, err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !sameWebviewAsset167(info, opened) {
		return nil, nil, errors.New("asset configuration changed")
	}
	if links, err := webviewLinks167(f); err != nil || links != 1 {
		return nil, nil, errors.New("asset configuration has multiple links")
	}
	data, err := io.ReadAll(io.LimitReader(f, webviewAssetConfigLimit167+1))
	var config webviewResourceConfig167
	if err != nil || len(data) > webviewAssetConfigLimit167 || json.Unmarshal(data, &config) != nil ||
		config.Type != webviewAssetConfig167 || !webviewLocalAssetDirectory167(config.Directory) {
		return nil, nil, errors.New("invalid asset configuration")
	}
	return &config, opened, nil
}

func saveWebviewAssetConfig167(path, directory string, remember bool) error {
	_, original, err := readWebviewAssetConfig167(path)
	if err != nil {
		return err
	}
	unchanged := func() bool {
		current, err := os.Lstat(path)
		if original == nil {
			return errors.Is(err, os.ErrNotExist)
		}
		return err == nil && current.Mode().IsRegular() && sameWebviewAsset167(original, current)
	}
	if !remember {
		if original == nil {
			return nil
		}
		if !unchanged() {
			return errors.New("asset configuration changed")
		}
		return os.Remove(path)
	}
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	data, err := json.Marshal(webviewResourceConfig167{Type: webviewAssetConfig167, Directory: directory})
	if err != nil || len(data) > webviewAssetConfigLimit167 {
		return errors.New("invalid asset configuration")
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".uks-resources-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	if !unchanged() {
		return errors.New("asset configuration changed")
	}
	if original == nil {
		// Do not overwrite a file created by another program after the check.
		return os.Link(f.Name(), path)
	}
	return os.Rename(f.Name(), path)
}

func webviewAssetsJSON167(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func webviewAssetsError167(w http.ResponseWriter, status int, message string) {
	webviewAssetsJSON167(w, status, map[string]string{"error": message})
}

func readWebviewAssetsJSON167(w http.ResponseWriter, r *http.Request, limit int64, body any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(body); err != nil {
		return false
	}
	var extra json.RawMessage
	return decoder.Decode(&extra) == io.EOF
}

func webviewAssetOptional167(value json.RawMessage, dest any) bool {
	return len(value) == 0 || (!bytes.Equal(bytes.TrimSpace(value), []byte("null")) && json.Unmarshal(value, dest) == nil)
}

func (a *webviewAssets167) serve(w http.ResponseWriter, r *http.Request, action string) {
	switch action {
	case "assets-select", "asset-list":
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			webviewAssetsError167(w, http.StatusMethodNotAllowed, "资源操作需要 POST。")
			return
		}
		if action == "assets-select" {
			a.selectDirectory(w, r)
		} else {
			a.list(w, r)
		}
	case "asset-read":
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			webviewAssetsError167(w, http.StatusMethodNotAllowed, "读取资源需要 GET。")
			return
		}
		a.read(w, r)
	default:
		webviewAssetsError167(w, http.StatusNotFound, "未知的资源操作。")
	}
}

func (a *webviewAssets167) selectDirectory(w http.ResponseWriter, r *http.Request) {
	var request *struct {
		Action   json.RawMessage `json:"action"`
		Remember json.RawMessage `json:"remember"`
	}
	action, remember := "pick", false
	if !readWebviewAssetsJSON167(w, r, 4096, &request) || request == nil ||
		!webviewAssetOptional167(request.Action, &action) || !webviewAssetOptional167(request.Remember, &remember) {
		webviewAssetsError167(w, http.StatusOK, "无法确认资源目录。")
		return
	}
	a.mu.Lock()
	grant := a.grant
	if action == "status" {
		a.mu.Unlock()
		webviewAssetsJSON167(w, http.StatusOK, grant.status())
		return
	}
	if action != "pick" && action != "clear" && action != "remember" {
		a.mu.Unlock()
		webviewAssetsError167(w, http.StatusOK, "无法确认资源目录。")
		return
	}
	if a.choosing {
		a.mu.Unlock()
		webviewAssetsError167(w, http.StatusOK, "请先完成当前目录选择。")
		return
	}
	a.choosing = true
	a.mu.Unlock()
	defer func() {
		a.mu.Lock()
		a.choosing = false
		a.mu.Unlock()
	}()
	oldRemember := grant.remember

	switch action {
	case "pick":
		if a.pick == nil {
			webviewAssetsError167(w, http.StatusOK, "目录选择暂不可用。")
			return
		}
		target, err := a.pick()
		if err != nil {
			if webviewDialogCanceled167(err) {
				status := grant.status()
				status.Canceled = true
				webviewAssetsJSON167(w, http.StatusOK, status)
				return
			}
			webviewAssetsError167(w, http.StatusOK, "无法打开目录选择。")
			return
		}
		if target == "" {
			status := grant.status()
			status.Canceled = true
			webviewAssetsJSON167(w, http.StatusOK, status)
			return
		}
		if !webviewLocalAssetDirectory167(target) {
			webviewAssetsError167(w, http.StatusOK, "请选择本机 cstrike 资源根目录。")
			return
		}
		directory, err := filepath.EvalSymlinks(target)
		if err != nil || !webviewLocalAssetDirectory167(directory) {
			webviewAssetsError167(w, http.StatusOK, "无法使用此目录。")
			return
		}
		root, identity, err := openWebviewAssetRoot167(directory, nil)
		if err != nil {
			webviewAssetsError167(w, http.StatusOK, "无法使用此目录。")
			return
		}
		valid := strings.EqualFold(filepath.Base(directory), "cstrike")
		for _, name := range []string{"models", "sprites", "gfx", "sound"} {
			if info, err := root.Lstat(name); err == nil && info.IsDir() {
				valid = true
				break
			}
		}
		root.Close()
		if !valid {
			webviewAssetsError167(w, http.StatusOK, "请选择包含 models、sprites、sound 或 gfx 的上一级目录。")
			return
		}
		grant.directory, grant.identity = directory, identity
	case "clear":
		grant.directory, grant.identity, remember = "", nil, false
	case "remember":
		if grant.directory == "" {
			webviewAssetsError167(w, http.StatusOK, "请先选择资源目录。")
			return
		}
	}

	if r.Context().Err() != nil {
		return
	}
	if oldRemember || remember {
		if err := saveWebviewAssetConfig167(a.configPath, grant.directory, remember); err != nil {
			webviewAssetsError167(w, http.StatusOK, "无法关联或保存此目录。请检查目录权限及本机用户配置。")
			return
		}
	}
	a.mu.Lock()
	grant.remember = remember
	grant.epoch++
	a.grant = grant
	clear(a.tickets)
	a.mu.Unlock()
	webviewAssetsJSON167(w, http.StatusOK, grant.status())
}

func webviewAssetValidPath167(name string) bool {
	if len(name) > webviewAssetPathLimit167 {
		return false
	}
	for i := range len(name) {
		if name[i] >= 128 {
			return false
		}
	}
	if !webviewAssetName167.MatchString(name) {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if webviewAssetReserved167.MatchString(part) {
			return false
		}
	}
	return true
}

func webviewAssetPathInfo167(root *os.Root, relative string) (os.FileInfo, string) {
	parts := strings.Split(relative, "/")
	for i := range parts {
		info, err := root.Lstat(filepath.Join(parts[:i+1]...))
		if errors.Is(err, os.ErrNotExist) {
			return nil, "未找到"
		}
		if err != nil {
			return nil, "无法读取"
		}
		if i == len(parts)-1 {
			if info.Mode().IsRegular() {
				return info, ""
			}
		} else if info.IsDir() {
			continue
		}
		return nil, "请使用普通目录和文件"
	}
	return nil, "无效的资源路径"
}

func sameWebviewAsset167(previous, current os.FileInfo) bool {
	return os.SameFile(previous, current) && previous.Size() == current.Size() && previous.ModTime().Equal(current.ModTime())
}

func proveWebviewAsset167(name string, root *os.Root, f *os.File, expected os.FileInfo) string {
	opened, err := f.Stat()
	if err != nil || !opened.Mode().IsRegular() || !sameWebviewAsset167(expected, opened) {
		return "文件已变化，请刷新"
	}
	linked, err := webviewLinks167(f)
	if err != nil || linked != 1 {
		return "请使用目录内的普通文件"
	}
	actual, issue := webviewAssetPathInfo167(root, name)
	if issue != "" || !sameWebviewAsset167(opened, actual) {
		return "文件已变化，请刷新"
	}
	return ""
}

func webviewAssetAudio167(ext string, header []byte, size int64) bool {
	if ext == ".wav" {
		return len(header) >= 12 && string(header[:4]) == "RIFF" && string(header[8:12]) == "WAVE" &&
			int64(binary.LittleEndian.Uint32(header[4:8]))+8 <= size
	}
	return len(header) >= 3 && string(header[:3]) == "ID3" ||
		len(header) >= 2 && header[0] == 255 && header[1]&224 == 224
}

func prepareWebviewAsset167(root *os.Root, name string, remaining int64, pack bool) (webviewAssetRow167, os.FileInfo) {
	row := webviewAssetRow167{Path: name}
	if !webviewAssetValidPath167(name) {
		row.Issue = "路径格式不支持"
		return row, nil
	}
	info, issue := webviewAssetPathInfo167(root, name)
	if issue != "" {
		row.Issue = issue
		return row, nil
	}
	limit := int64(64 << 20)
	if pack {
		limit = 128 << 20
	}
	if info.Size() <= 0 || info.Size() > limit || info.Size() > remaining {
		row.Issue = "文件为空或超过读取上限"
		return row, nil
	}
	f, err := root.OpenFile(filepath.FromSlash(name), webviewAssetOpenFlags167, 0)
	if err != nil {
		row.Issue = "无法读取"
		return row, nil
	}
	defer f.Close()
	if row.Issue = proveWebviewAsset167(name, root, f, info); row.Issue != "" {
		return row, nil
	}
	opened, err := f.Stat()
	if err != nil {
		row.Issue = "无法读取"
		return row, nil
	}
	ext := strings.ToLower(filepath.Ext(name))
	if !pack && info.Size() > 12 && (ext == ".wav" || ext == ".mp3") {
		var header [12]byte
		if _, err := io.ReadFull(f, header[:]); err != nil {
			row.Issue = "读取不完整"
		} else if issue := proveWebviewAsset167(name, root, f, opened); issue != "" {
			row.Issue = issue
		} else if !webviewAssetAudio167(ext, header[:], info.Size()) {
			row.Issue = "声音文件头无效"
		} else {
			row.Present = true
		}
		return row, nil
	}
	row.Size = info.Size()
	return row, opened
}

func newWebviewAssetTicket167() (string, error) {
	var buf [18]byte
	_, err := rand.Read(buf[:])
	return base64.RawURLEncoding.EncodeToString(buf[:]), err
}

func (a *webviewAssets167) rootChanged(grant webviewAssetGrant167) bool {
	a.mu.Lock()
	valid := grant.epoch == a.grant.epoch
	a.mu.Unlock()
	return !valid
}

func (a *webviewAssets167) list(w http.ResponseWriter, r *http.Request) {
	const maxJSON = 2 << 20 // Accommodates JSON escaping on all 2,048 bounded paths.
	var request *struct {
		Paths []json.RawMessage `json:"paths"`
		Mode  json.RawMessage   `json:"mode"`
	}
	mode := "preview"
	if !readWebviewAssetsJSON167(w, r, maxJSON, &request) || request == nil ||
		request.Paths == nil || len(request.Paths) > webviewAssetMaxPaths167 ||
		!webviewAssetOptional167(request.Mode, &mode) || (mode != "preview" && mode != "pack") {
		webviewAssetsError167(w, http.StatusOK, "一次最多核对 2048 项资源。")
		return
	}
	paths := make([]string, len(request.Paths))
	for i, raw := range request.Paths {
		if !webviewAssetOptional167(raw, &paths[i]) || len(paths[i]) > webviewAssetPathLimit167 {
			webviewAssetsError167(w, http.StatusOK, "无效的资源路径。")
			return
		}
	}

	a.mu.Lock()
	grant := a.grant
	a.mu.Unlock()
	reply := webviewAssetList167{webviewAssetStatus167: grant.status(), Rows: make([]webviewAssetRow167, 0, len(paths))}
	if grant.directory == "" {
		webviewAssetsJSON167(w, http.StatusOK, reply)
		return
	}
	if grant.identity == nil {
		reply.Error = "资源目录已移动或无法访问，请重新关联。"
		webviewAssetsJSON167(w, http.StatusOK, reply)
		return
	}
	root, _, err := openWebviewAssetRoot167(grant.directory, grant.identity)
	if err != nil {
		reply.Error = "资源目录已移动或无法访问，请重新关联。"
		webviewAssetsJSON167(w, http.StatusOK, reply)
		return
	}
	defer root.Close()

	seen := make(map[string]bool, len(paths))
	pending := make(map[string]webviewAssetTicket167)
	remaining := int64(webviewAssetBatchLimit167)
	for _, name := range paths {
		if r.Context().Err() != nil {
			return
		}
		if a.rootChanged(grant) {
			webviewAssetsError167(w, http.StatusOK, "资源目录已变化，请重新核对。")
			return
		}
		key := strings.ToLower(name)
		if seen[key] {
			continue
		}
		seen[key] = true
		row, info := prepareWebviewAsset167(root, name, remaining, mode == "pack")
		if info != nil {
			ticket, err := newWebviewAssetTicket167()
			if err != nil {
				webviewAssetsError167(w, http.StatusOK, "无法生成本次资源凭据。")
				return
			}
			row.Ticket = ticket
			pending[ticket] = webviewAssetTicket167{name: name, info: info, epoch: grant.epoch}
			remaining -= row.Size
		}
		reply.Rows = append(reply.Rows, row)
	}

	a.mu.Lock()
	if grant.epoch != a.grant.epoch {
		a.mu.Unlock()
		webviewAssetsError167(w, http.StatusOK, "资源目录已变化，请重新核对。")
		return
	}
	now := time.Now()
	for key, ticket := range a.tickets {
		if !now.Before(ticket.expires) {
			delete(a.tickets, key)
		}
	}
	if excess := len(a.tickets) + len(pending) - webviewAssetTicketLimit167; excess > 0 {
		oldest := make([]string, 0, len(a.tickets))
		for key := range a.tickets {
			oldest = append(oldest, key)
		}
		sort.Slice(oldest, func(i, j int) bool {
			return a.tickets[oldest[i]].expires.Before(a.tickets[oldest[j]].expires)
		})
		for _, key := range oldest[:excess] {
			delete(a.tickets, key)
		}
	}
	for key, ticket := range pending {
		ticket.expires = now.Add(webviewAssetTicketTTL167)
		a.tickets[key] = ticket
	}
	a.mu.Unlock()
	webviewAssetsJSON167(w, http.StatusOK, reply)
}

func (a *webviewAssets167) read(w http.ResponseWriter, r *http.Request) {
	if len(r.URL.RawQuery) > 256 {
		webviewAssetsError167(w, http.StatusBadRequest, "无效的资源范围。")
		return
	}
	query, queryErr := url.ParseQuery(r.URL.RawQuery)
	value := func(key string) string {
		if len(query[key]) != 1 {
			return ""
		}
		return query[key][0]
	}
	key, from, count := value("ticket"), value("offset"), value("length")
	if queryErr != nil || len(query) != 3 || !webviewAssetTicketFormat167.MatchString(key) ||
		!webviewAssetNumber167.MatchString(from) || !webviewAssetNumber167.MatchString(count) {
		webviewAssetsError167(w, http.StatusBadRequest, "无效的资源范围。")
		return
	}
	offset, _ := strconv.ParseInt(from, 10, 64)
	length, _ := strconv.ParseInt(count, 10, 64)
	if length < 1 || length > webviewAssetChunkLimit167 {
		webviewAssetsError167(w, http.StatusBadRequest, "单次最多读取 4 MiB。")
		return
	}

	select {
	case a.readSlots <- struct{}{}:
		defer func() { <-a.readSlots }()
	case <-r.Context().Done():
		return
	}

	a.mu.Lock()
	grant := a.grant
	ticket, ok := a.tickets[key]
	expired := !time.Now().Before(ticket.expires)
	if ok && expired {
		delete(a.tickets, key)
	}
	a.mu.Unlock()
	if !ok || expired || grant.identity == nil || ticket.epoch != grant.epoch {
		webviewAssetsError167(w, http.StatusNotFound, "资源凭据已失效，请重新核对。")
		return
	}
	if offset > ticket.info.Size() || length > ticket.info.Size()-offset {
		webviewAssetsError167(w, http.StatusBadRequest, "无效的资源范围。")
		return
	}
	root, _, err := openWebviewAssetRoot167(grant.directory, grant.identity)
	if err != nil {
		webviewAssetsError167(w, http.StatusConflict, "资源目录已移动或无法访问，请重新关联。")
		return
	}
	defer root.Close()
	if current, issue := webviewAssetPathInfo167(root, ticket.name); issue != "" || !sameWebviewAsset167(ticket.info, current) {
		webviewAssetsError167(w, http.StatusConflict, "文件已变化，请刷新。")
		return
	}
	f, err := root.OpenFile(filepath.FromSlash(ticket.name), webviewAssetOpenFlags167, 0)
	if err != nil {
		webviewAssetsError167(w, http.StatusConflict, "无法读取资源文件，请刷新。")
		return
	}
	defer f.Close()
	if issue := proveWebviewAsset167(ticket.name, root, f, ticket.info); issue != "" {
		webviewAssetsError167(w, http.StatusConflict, issue)
		return
	}
	data := make([]byte, length)
	if _, err := f.ReadAt(data, offset); err != nil {
		webviewAssetsError167(w, http.StatusConflict, "读取不完整，请刷新。")
		return
	}
	if issue := proveWebviewAsset167(ticket.name, root, f, ticket.info); issue != "" {
		webviewAssetsError167(w, http.StatusConflict, issue)
		return
	}
	if a.rootChanged(grant) {
		webviewAssetsError167(w, http.StatusConflict, "资源目录已变化，请重新核对。")
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	_, _ = w.Write(data)
}
