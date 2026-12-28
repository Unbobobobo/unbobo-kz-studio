//go:build webview

package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"hash"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

const (
	webviewProjectLimit167 = 128 << 20
	webviewExportLimit167  = 310 << 20
	webviewOpenLimit167    = 350 << 20
	webviewChunkLimit167   = 4 << 20
	webviewGrantLimit167   = 128
	webviewFileTTL167      = 20 * time.Minute
)

var (
	webviewProjectName167 = regexp.MustCompile("(?i)^[a-z0-9_-]{1,45}[.]uks[.]json$")
	webviewDigest167      = regexp.MustCompile("^[a-f0-9]{64}$")
	webviewBadName167     = regexp.MustCompile("[\\\\/:*?\"<>|\\x00-\\x1f]")
	webviewConflict167    = errors.New("原文件已被外部修改、移动或删除。为保护原件，请换一个文件名另存。")
)

type webviewFile167 struct {
	dir, name string
	folder    os.FileInfo
}

type webviewOpened167 struct {
	AssetPath string `json:"assetPath,omitempty"`
	Name      string `json:"name"`
	Ticket    string `json:"ticket"`
	Size      int64  `json:"size"`
}

type webviewOpenGrant167 struct {
	file    webviewFile167
	info    os.FileInfo
	expires time.Time
}

type webviewProjectGrant167 struct {
	file   webviewFile167
	proof  webviewFingerprint167
	issued time.Time
}

type webviewFingerprint167 struct {
	info os.FileInfo
	hash string
}

type webviewSave167 struct {
	file          webviewFile167
	root          *os.Root
	spool         *os.File
	spoolInfo     os.FileInfo
	draft, ticket string
	handle        string
	project       bool
	objBundle     bool
	expected      webviewFingerprint167
	received      int64
	size          int64
	hash          hash.Hash
	timer         *time.Timer
}

type webviewFiles167 struct {
	mu            sync.Mutex
	open          func(mode string) ([]string, error)
	save          func(name string, project bool) (string, error)
	pickOBJFolder func() (string, error)
	grants        map[string]webviewOpenGrant167
	projects      map[string]webviewProjectGrant167
	active        *webviewSave167
	prompt        bool
	closed        bool
}

func newWebviewFiles167(open func(string) ([]string, error), save func(string, bool) (string, error)) *webviewFiles167 {
	return &webviewFiles167{
		open: open, save: save,
		grants: make(map[string]webviewOpenGrant167), projects: make(map[string]webviewProjectGrant167),
	}
}

func webviewTicket167() string {
	var bytes [24]byte
	rand.Read(bytes[:])
	return hex.EncodeToString(bytes[:])
}

func webviewAbsoluteLocal167(path string) bool {
	return filepath.IsAbs(path) && !strings.HasPrefix(path, "//") &&
		!strings.HasPrefix(path, `\\`) && !strings.ContainsAny(path, "\x00\r\n")
}

func webviewPath167(path string) (webviewFile167, error) {
	if !webviewAbsoluteLocal167(path) {
		return webviewFile167{}, errors.New("请选择本机文件。")
	}
	path = filepath.Clean(path)
	dir, err := filepath.EvalSymlinks(filepath.Dir(path))
	if err != nil || !webviewAbsoluteLocal167(dir) {
		return webviewFile167{}, errors.New("无法确认所选文件的本机目录。")
	}
	name := filepath.Base(path)
	if name == "." || name == ".." || webviewBadName167.MatchString(name) ||
		runtime.GOOS == "windows" && name != strings.TrimRight(name, ". ") {
		return webviewFile167{}, errors.New("文件名包含系统保留字符。")
	}
	folder, err := webviewFolderStat167(dir)
	if err != nil {
		return webviewFile167{}, errors.New("无法读取所选文件所在目录。")
	}
	return webviewFile167{dir, name, folder}, nil
}

func (f webviewFile167) openRoot() (*os.Root, error) {
	root, err := os.OpenRoot(f.dir)
	if err != nil {
		return nil, err
	}
	stat, err := root.Stat(".")
	if err != nil || !os.SameFile(f.folder, stat) {
		root.Close()
		return nil, webviewConflict167
	}
	return root, nil
}

func webviewFolderStat167(dir string) (os.FileInfo, error) {
	folder, err := os.Open(dir)
	if err != nil {
		return nil, err
	}
	defer folder.Close()
	info, err := folder.Stat()
	entry, pathErr := os.Lstat(dir)
	if err != nil || pathErr != nil || !entry.IsDir() || !os.SameFile(info, entry) {
		return nil, webviewConflict167
	}
	return info, nil
}

func (f webviewFile167) verifyRoot() error {
	stat, err := webviewFolderStat167(f.dir)
	if err != nil || !os.SameFile(f.folder, stat) {
		return webviewConflict167
	}
	return nil
}

func (f webviewFile167) samePath(other webviewFile167) bool {
	if f.dir == other.dir && f.name == other.name {
		return true
	}
	return runtime.GOOS == "windows" && strings.EqualFold(f.name, other.name) && strings.EqualFold(f.dir, other.dir)
}

// Compare snapshots from open file handles, not from a path looked up again once it has changed.
func webviewSameFile167(a, b os.FileInfo) bool {
	return a != nil && b != nil && os.SameFile(a, b) && a.Size() == b.Size() && a.ModTime().Equal(b.ModTime())
}

func webviewReadFile167(root *os.Root, name string, limit int64) (*os.File, os.FileInfo, error) {
	entry, err := root.Lstat(name)
	if err != nil {
		return nil, nil, err
	}
	if !entry.Mode().IsRegular() || entry.Size() > limit {
		return nil, nil, errors.New("文件类型或大小不受支持。")
	}
	file, err := root.Open(name)
	if err != nil {
		return nil, nil, err
	}
	info, err := file.Stat()
	links, linkErr := webviewLinks167(file)
	if err != nil || linkErr != nil || links != 1 || !info.Mode().IsRegular() || !webviewSameFile167(entry, info) {
		file.Close()
		return nil, nil, errors.New("无法确认普通本机文件，或文件已被外部改动。")
	}
	return file, info, nil
}

func webviewCheckRead167(root *os.Root, file *os.File, name string, before os.FileInfo) error {
	after, afterErr := file.Stat()
	entry, entryErr := root.Lstat(name)
	links, linkErr := webviewLinks167(file)
	if afterErr != nil || entryErr != nil || linkErr != nil || links != 1 ||
		!entry.Mode().IsRegular() || !webviewSameFile167(before, after) || !webviewSameFile167(after, entry) {
		return webviewConflict167
	}
	return nil
}

func webviewProof167(root *os.Root, name string, limit int64) (webviewFingerprint167, error) {
	file, info, err := webviewReadFile167(root, name, limit)
	if os.IsNotExist(err) {
		return webviewFingerprint167{}, nil
	}
	if err != nil {
		return webviewFingerprint167{}, err
	}
	defer file.Close()
	digest := sha256.New()
	count, err := io.Copy(digest, io.LimitReader(file, limit+1))
	if err != nil || count != info.Size() {
		return webviewFingerprint167{}, webviewConflict167
	}
	if err := webviewCheckRead167(root, file, name, info); err != nil {
		return webviewFingerprint167{}, err
	}
	return webviewFingerprint167{info: info, hash: hex.EncodeToString(digest.Sum(nil))}, nil
}

func (p webviewFingerprint167) matches(other webviewFingerprint167) bool {
	if p.info == nil || other.info == nil {
		return p.info == nil && other.info == nil
	}
	return p.hash == other.hash && webviewSameFile167(p.info, other.info)
}

// A picker mode controls both the native filter and the allowed results.
// The renderer supplies the mode only, never a file path or filter.
type pickerSpec172 struct {
	title, label, pattern string
	multiple              bool
	maxBytes              int64
}

var openSpecs172 = map[string]pickerSpec172{
	"pointAsset": {"选择模型或精灵", "MDL 模型与 SPR 精灵", "*.mdl;*.spr", false, 64 << 20},
	"map":        {"打开地图、工程或资源", "UKS 工程、地图与相关资源", "*.json;*.map;*.jmf;*.rmf;*.wad;*.zip;*.bsp;*.res;*.mdl;*.spr;*.wav;*.mp3;*.tga;*.bmp;*.bik;*.txt", true, webviewOpenLimit167},
	"wad":        {"导入 WAD", "GoldSrc WAD 文件", "*.wad", true, webviewOpenLimit167},
	"image":      {"选择一张图片", "图片文件", "*.png;*.jpg;*.jpeg;*.webp", false, 24 << 20},
	"images":     {"选择纹理图片", "图片文件", "*.png;*.jpg;*.jpeg;*.webp", true, 24 << 20},
	"backdrop":   {"选择底图文件", "图片文件", "*.png;*.jpg;*.jpeg;*.webp;*.bmp", false, 24 << 20},
	"skyFaces":   {"选择天空盒六面图", "图片文件", "*.tga;*.png;*.jpg;*.jpeg;*.webp", true, 24 << 20},
	"panorama":   {"选择天空盒全景图", "图片文件", "*.tga;*.png;*.jpg;*.jpeg;*.webp", false, 64 << 20},
}

func webviewOpenExtension167(name, mode string) bool {
	spec, ok := openSpecs172[mode]
	if !ok {
		return false
	}
	ext := strings.ToLower(filepath.Ext(name))
	for _, pattern := range strings.Split(spec.pattern, ";") {
		if pattern == "*"+ext {
			return true
		}
	}
	return false
}

func webviewProjectFile167(name string) bool {
	return strings.HasSuffix(strings.ToLower(name), ".uks.json")
}

func webviewOpenCap167(name string) int64 {
	if webviewProjectFile167(name) {
		return webviewProjectLimit167
	}
	return webviewOpenLimit167
}

func webviewExportExt167(name string) string {
	ext := strings.ToLower(filepath.Ext(name))
	switch ext {
	case ".json", ".zip", ".wad", ".bsp", ".txt", ".log", ".map", ".res", ".jmf", ".rmf":
		return ext
	}
	return ""
}

func webviewExportName167(name string) string {
	name = webviewBadName167.ReplaceAllString(strings.TrimSpace(name), "_")
	runes := []rune(name)
	if len(runes) > 180 {
		ext := []rune(filepath.Ext(name))
		if len(ext) >= 180 {
			return ""
		}
		name = string(runes[:180-len(ext)]) + string(ext)
	}
	return name
}

func (s *webviewFiles167) reservePrompt() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed || s.prompt || s.active != nil {
		return false
	}
	s.prompt = true
	return true
}

func (s *webviewFiles167) releasePrompt() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.prompt = false
}

// Wails normally returns no paths. Some hosts return a typed cancellation
// or a short dialog status instead. Never hide a genuine disk or path error.
func webviewDialogCanceled167(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, context.Canceled) || errors.Is(err, syscall.Errno(1223)) || errors.Is(err, syscall.Errno(0x800704c7)) {
		return true
	}
	switch strings.ToLower(strings.TrimSpace(err.Error())) {
	case "cancelled", "canceled", "cancelled by user", "canceled by user", "operation canceled", "operation cancelled", "user canceled", "user cancelled", "用户取消", "操作已取消":
		return true
	}
	return false
}

func (s *webviewFiles167) pickOpen(mode string) ([]webviewOpened167, error) {
	if mode == "" {
		mode = "map"
	}
	if _, ok := openSpecs172[mode]; !ok {
		return nil, errors.New("请选择支持的打开类型。")
	}
	if s.open == nil || !s.reservePrompt() {
		return nil, errors.New("请先完成当前本机文件操作。")
	}
	defer s.releasePrompt()
	paths, err := s.open(mode)
	if err != nil {
		if webviewDialogCanceled167(err) {
			return []webviewOpened167{}, nil
		}
		return nil, errors.New("无法打开本机文件选择窗口。")
	}
	if len(paths) == 0 || len(paths) == 1 && paths[0] == "" {
		return []webviewOpened167{}, nil
	}
	return s.grantOpen(paths, mode)
}

// Return only a validated GoldSrc resource name. Never expose the absolute
// path or any folders above the closest matching models/ or sprites/ root.
func pointAssetPath(file webviewFile167) string {
	root := "models"
	if strings.EqualFold(filepath.Ext(file.name), ".spr") {
		root = "sprites"
	}
	relative := file.name
	for dir := file.dir; len(relative) < webviewAssetPathLimit167; dir = filepath.Dir(dir) {
		if strings.EqualFold(filepath.Base(dir), root) {
			relative = root + "/" + relative
			if webviewAssetValidPath167(relative) {
				return relative
			}
			return ""
		}
		if dir == filepath.Dir(dir) {
			break
		}
		relative = filepath.Base(dir) + "/" + relative
	}
	return ""
}

// Only trusted native pick or drop handlers may submit OS paths here.
func (s *webviewFiles167) grantOpen(paths []string, mode string) ([]webviewOpened167, error) {
	spec, ok := openSpecs172[mode]
	if !ok || (!spec.multiple && len(paths) > 1) {
		return nil, errors.New("请选择支持的打开类型。")
	}
	if len(paths) > 32 {
		return nil, errors.New("每次最多打开 32 个文件。")
	}
	result := make([]webviewOpened167, 0, len(paths))
	grants := make([]webviewOpenGrant167, 0, len(paths))
	expires := time.Now().Add(webviewFileTTL167)
	for _, path := range paths {
		target, err := webviewPath167(path)
		if err != nil {
			return nil, err
		}
		if !webviewOpenExtension167(target.name, mode) {
			return nil, errors.New("选择中包含不支持的文件类型。")
		}
		root, err := target.openRoot()
		if err != nil {
			return nil, webviewConflict167
		}
		file, info, err := webviewReadFile167(root, target.name, min(spec.maxBytes, webviewOpenCap167(target.name)))
		root.Close()
		if err != nil {
			return nil, errors.New("无法确认本机普通文件，或文件超过打开容量。")
		}
		file.Close()
		id := webviewTicket167()
		grants = append(grants, webviewOpenGrant167{target, info, expires})
		opened := webviewOpened167{Name: target.name, Ticket: id, Size: info.Size()}
		if mode == "pointAsset" {
			opened.AssetPath = pointAssetPath(target)
		}
		result = append(result, opened)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return nil, errors.New("本机文件服务已关闭。")
	}
	for id, grant := range s.grants {
		if time.Now().After(grant.expires) {
			delete(s.grants, id)
		}
	}
	for len(s.grants)+len(grants) > webviewGrantLimit167 {
		var oldest string
		for id, grant := range s.grants {
			if oldest == "" || grant.expires.Before(s.grants[oldest].expires) {
				oldest = id
			}
		}
		delete(s.grants, oldest)
	}
	for i, item := range result {
		s.grants[item.Ticket] = grants[i]
	}
	return result, nil
}

func (s *webviewFiles167) grant(ticket string) (webviewOpenGrant167, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	grant, exists := s.grants[ticket]
	if exists && time.Now().After(grant.expires) {
		delete(s.grants, ticket)
		return webviewOpenGrant167{}, false
	}
	return grant, exists
}

func (g webviewOpenGrant167) open() (*os.Root, *os.File, error) {
	root, err := g.file.openRoot()
	if err != nil {
		return nil, nil, webviewConflict167
	}
	file, info, err := webviewReadFile167(root, g.file.name, webviewOpenCap167(g.file.name))
	if err != nil || !webviewSameFile167(g.info, info) {
		if file != nil {
			file.Close()
		}
		root.Close()
		return nil, nil, webviewConflict167
	}
	return root, file, nil
}

func (s *webviewFiles167) read(ticket string, offset, length int64) ([]byte, error) {
	grant, exists := s.grant(ticket)
	if !exists {
		return nil, errors.New("文件读取授权已失效，请重新打开。")
	}
	if offset < 0 || length < 1 || length > webviewChunkLimit167 || offset > grant.info.Size()-length {
		return nil, errors.New("文件读取位置或长度无效。")
	}
	root, file, err := grant.open()
	if err != nil {
		return nil, err
	}
	defer root.Close()
	defer file.Close()
	data := make([]byte, int(length))
	if _, err := file.ReadAt(data, offset); err != nil {
		return nil, webviewConflict167
	}
	if err := webviewCheckRead167(root, file, grant.file.name, grant.info); err != nil {
		return nil, err
	}
	return data, nil
}

func (s *webviewFiles167) projectGrant(target webviewFile167, proof webviewFingerprint167, handle string) string {
	if handle == "" {
		handle = webviewTicket167()
	}
	s.projects[handle] = webviewProjectGrant167{target, proof, time.Now()}
	if len(s.projects) > webviewGrantLimit167 {
		var oldest string
		for id, record := range s.projects {
			if oldest == "" || record.issued.Before(s.projects[oldest].issued) {
				oldest = id
			}
		}
		delete(s.projects, oldest)
	}
	return handle
}

func (s *webviewFiles167) claim(ticket, digest string) (string, error) {
	grant, exists := s.grant(ticket)
	if !exists || !webviewProjectFile167(grant.file.name) || !webviewDigest167.MatchString(digest) {
		return "", errors.New("未能确认所选 UKS 工程。")
	}
	root, file, err := grant.open()
	if err != nil {
		return "", err
	}
	defer root.Close()
	defer file.Close()
	sum := sha256.New()
	// A claim is accepted only for a valid UKS JSON envelope the editor also accepts.
	type envelope struct {
		Editor        string
		SchemaVersion int
		Version       int
		Source        *string
	}
	input := bufio.NewReader(io.TeeReader(io.LimitReader(file, webviewProjectLimit167+1), sum))
	if prefix, err := input.Peek(3); err == nil && string(prefix) == "\xef\xbb\xbf" {
		input.Discard(3)
	}
	decoder := json.NewDecoder(input)
	var project envelope
	if err := decoder.Decode(&project); err != nil || project.Editor != "UKS" || project.Source == nil ||
		(project.Version != 2 && project.SchemaVersion != 2) || decoder.Decode(new(any)) != io.EOF {
		return "", errors.New("未能确认所选 UKS 工程内容。")
	}
	if digest != hex.EncodeToString(sum.Sum(nil)) {
		return "", webviewConflict167
	}
	if err := webviewCheckRead167(root, file, grant.file.name, grant.info); err != nil {
		return "", err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, exists := s.grants[ticket]; !exists || s.closed || time.Now().After(grant.expires) {
		return "", errors.New("工程打开授权已失效，请重新打开。")
	}
	return s.projectGrant(grant.file, webviewFingerprint167{grant.info, digest}, ""), nil
}

type webviewSaveRequest167 struct {
	Name      string `json:"name"`
	Project   bool   `json:"project"`
	Handle    string `json:"handle"`
	As        bool   `json:"as"`
	OBJBundle bool   `json:"objBundle"`
	Size      int64  `json:"size"`
}

func (s *webviewFiles167) begin(req webviewSaveRequest167) (string, error) {
	if req.OBJBundle {
		return s.beginOBJ174(req)
	}
	var limit int64 = webviewExportLimit167
	if req.Project {
		limit = webviewProjectLimit167
		if !webviewProjectName167.MatchString(req.Name) || req.Size < 1 {
			return "", errors.New("请检查工程名与内容，工程上限为 128 MiB。")
		}
	} else {
		req.Name = webviewExportName167(req.Name)
		if webviewExportExt167(req.Name) == "" || len(req.Name) <= len(filepath.Ext(req.Name)) {
			return "", errors.New("不支持的导出文件名或格式。")
		}
	}
	if req.Size < 0 || req.Size > limit {
		return "", errors.New("文件超过保存容量，请减小文件后再试。")
	}
	if s.save == nil || !s.reservePrompt() {
		return "", errors.New("请先完成上一次本机文件操作。")
	}
	defer s.releasePrompt()
	var prior webviewProjectGrant167
	if req.Project {
		s.mu.Lock()
		prior = s.projects[req.Handle]
		s.mu.Unlock()
	}
	target := prior.file
	if target.name == "" || req.As {
		picked, err := s.save(req.Name, req.Project)
		if err != nil {
			if webviewDialogCanceled167(err) {
				return "", nil
			}
			return "", errors.New("无法打开本机文件保存窗口。")
		}
		if picked == "" {
			return "", nil
		}
		target, err = webviewPath167(picked)
		if err != nil {
			return "", err
		}
		if req.Project && !webviewProjectFile167(target.name) {
			return "", errors.New("请在文件名末尾保留 .uks.json。")
		}
		if !req.Project && !strings.EqualFold(filepath.Ext(target.name), filepath.Ext(req.Name)) {
			return "", errors.New("请保留 " + filepath.Ext(req.Name) + " 扩展名。")
		}
	}
	root, err := target.openRoot()
	if err != nil {
		return "", webviewConflict167
	}
	same := target.samePath(prior.file)
	expected, err := webviewProof167(root, target.name, limit)
	if err != nil {
		root.Close()
		return "", errors.New("目标不是普通文件、已被外部改动或超过容量限制。")
	}
	if same && (!os.SameFile(target.folder, prior.file.folder) || !prior.proof.matches(expected)) {
		root.Close()
		return "", webviewConflict167
	}
	// Protect aliases of the same file on case-insensitive filesystems even when
	// the OS lets a native Save As result spell its name with different case.
	if prior.proof.info != nil && expected.info != nil && os.SameFile(prior.proof.info, expected.info) &&
		!prior.proof.matches(expected) {
		root.Close()
		return "", webviewConflict167
	}
	var handle string
	if prior.file.name != "" {
		handle = req.Handle
	}
	return s.stageSave(req, target, root, expected, handle)
}

func (s *webviewFiles167) stageSave(req webviewSaveRequest167, target webviewFile167, root *os.Root, expected webviewFingerprint167, handle string) (string, error) {
	draft := ".uks-" + webviewTicket167() + ".tmp"
	spool, err := root.OpenFile(draft, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		root.Close()
		return "", errors.New("无法在目标目录创建临时文件，请检查目录权限。")
	}
	job := &webviewSave167{
		file: target, root: root, spool: spool, draft: draft, ticket: webviewTicket167(),
		project: req.Project, objBundle: req.OBJBundle, handle: handle, expected: expected, size: req.Size, hash: sha256.New(),
	}
	job.spoolInfo, err = spool.Stat()
	if err != nil {
		job.close()
		return "", errors.New("无法校验新建的临时文件。")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		job.close()
		return "", errors.New("本机文件服务已关闭。")
	}
	job.timer = time.AfterFunc(webviewFileTTL167, func() { s.cancel(job.ticket) })
	s.active = job
	return job.ticket, nil
}

func (j *webviewSave167) close() {
	if j.timer != nil {
		j.timer.Stop()
	}
	if j.spool != nil {
		j.spool.Close()
	}
	if j.draft != "" {
		j.root.Remove(j.draft)
	}
	j.root.Close()
}

func (s *webviewFiles167) cancel(ticket string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.active != nil && s.active.ticket == ticket {
		s.active.close()
		s.active = nil
	}
}

// The desktop checks this before accepting a quit. Disk operations can take
// longer on a removable drive and must not block the UI thread.
func (s *webviewFiles167) busy() bool {
	if !s.mu.TryLock() {
		return true
	}
	defer s.mu.Unlock()
	return s.prompt || s.active != nil
}

func (s *webviewFiles167) close() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.closed = true
	if s.active != nil {
		s.active.close()
		s.active = nil
	}
	clear(s.grants)
	clear(s.projects)
}

func (s *webviewFiles167) write(ticket string, offset int64, data []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	job := s.active
	if job == nil || ticket != job.ticket {
		return errors.New("保存授权已失效，请重试保存。")
	}
	if offset != job.received || len(data) == 0 || len(data) > webviewChunkLimit167 ||
		int64(len(data)) > job.size-job.received {
		return errors.New("收到的文件片段超出范围或顺序不正确。")
	}
	n, err := job.spool.Write(data)
	if err != nil || n != len(data) {
		job.close()
		s.active = nil
		return errors.New("临时文件写入失败。请检查磁盘空间和权限。")
	}
	job.hash.Write(data)
	job.received += int64(n)
	return nil
}

func (s *webviewFiles167) finish(ticket string) (handle, filename string, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	job := s.active
	if job == nil || ticket != job.ticket {
		return "", "", errors.New("保存授权已失效，请重试保存。")
	}
	defer func() {
		job.close()
		s.active = nil
	}()
	if job.received != job.size {
		return "", "", errors.New("收到的文件数据不完整，原文件未改动。")
	}
	ioErr := errors.New("无法写入文件，请检查空间、权限和文件占用情况。")
	if err := job.spool.Sync(); err != nil {
		return "", "", ioErr
	}
	if err := job.spool.Close(); err != nil {
		return "", "", ioErr
	}
	job.spool = nil
	proof, err := webviewProof167(job.root, job.draft, job.size)
	if err != nil || proof.info == nil || !os.SameFile(job.spoolInfo, proof.info) || proof.info.Size() != job.size || proof.hash != hex.EncodeToString(job.hash.Sum(nil)) {
		return "", "", errors.New("写入后的文件校验失败，原文件未改动。")
	}
	if job.objBundle {
		name, err := finishOBJ174(job)
		return "", name, err
	}
	var limit int64 = webviewExportLimit167
	if job.project {
		limit = webviewProjectLimit167
	}
	current, err := webviewProof167(job.root, job.file.name, limit)
	if err != nil || !current.matches(job.expected) || job.file.verifyRoot() != nil {
		return "", "", webviewConflict167
	}
	draft := filepath.Join(job.file.dir, job.draft)
	target := filepath.Join(job.file.dir, job.file.name)
	// Only an approved, revalidated target can be replaced. First saves use
	// a no-clobber operation so a newly created file survives a late conflict.
	moved := true
	if current.info == nil {
		moved, err = webviewPublishNew167(draft, target)
		if os.IsExist(err) {
			return "", "", webviewConflict167
		}
	} else {
		err = os.Rename(draft, target)
	}
	if err != nil {
		return "", "", ioErr
	}
	if moved || job.root.Remove(job.draft) == nil {
		job.draft = ""
	}
	// The file contents are synced before publishing. Also flush directory
	// metadata on platforms/filesystems that support it.
	if runtime.GOOS != "windows" {
		if folder, err := job.root.Open("."); err == nil {
			folder.Sync()
			folder.Close()
		}
	}
	if job.project {
		// FAT can assign a fresh identity on rename. Certify the installed
		// content before binding that identity for future quick saves.
		if runtime.GOOS == "windows" {
			if installed, err := webviewProof167(job.root, job.file.name, limit); err == nil && installed.hash == proof.hash {
				proof = installed
			}
		}
		handle = s.projectGrant(job.file, proof, job.handle)
	}
	return handle, job.file.name, nil
}

// Return whether the source entry was removed. Windows installs a true move
// so it can use this API on filesystems without hardlink support.
var webviewPublishNew167 = func(draft, target string) (bool, error) {
	return false, os.Link(draft, target)
}

func webviewFilesJSON167(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(value)
}

func webviewFilesError167(w http.ResponseWriter, status int, err error) {
	webviewFilesJSON167(w, status, map[string]string{"error": err.Error()})
}

func webviewDecode167(w http.ResponseWriter, r *http.Request, value any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(value); err != nil || dec.Decode(new(any)) != io.EOF {
		webviewFilesError167(w, http.StatusBadRequest, errors.New("本机文件请求格式无效。"))
		return false
	}
	return true
}

func (s *webviewFiles167) serve(w http.ResponseWriter, r *http.Request, action string) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	method := http.MethodPost
	if action == "read" {
		method = http.MethodGet
	}
	if r.Method != method {
		w.Header().Set("Allow", method)
		webviewFilesError167(w, http.StatusMethodNotAllowed, errors.New("本机文件请求的方法无效。"))
		return
	}
	var err error
	switch action {
	case "open":
		req := struct{ Mode string }{}
		if !webviewDecode167(w, r, &req) {
			return
		}
		var result []webviewOpened167
		result, err = s.pickOpen(req.Mode)
		if err == nil {
			webviewFilesJSON167(w, http.StatusOK, struct {
				Files []webviewOpened167 `json:"files"`
			}{result})
		}
	case "read":
		q := r.URL.Query()
		offset, offsetErr := strconv.ParseInt(q.Get("offset"), 10, 64)
		length, lengthErr := strconv.ParseInt(q.Get("length"), 10, 64)
		if offsetErr != nil || lengthErr != nil {
			err = errors.New("文件读取位置或长度无效。")
			break
		}
		var data []byte
		data, err = s.read(q.Get("ticket"), offset, length)
		if err == nil {
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("Content-Length", strconv.Itoa(len(data)))
			w.Write(data)
		}
	case "claim":
		req := struct{ Ticket, Digest string }{}
		if !webviewDecode167(w, r, &req) {
			return
		}
		var handle string
		handle, err = s.claim(req.Ticket, req.Digest)
		if err == nil {
			webviewFilesJSON167(w, http.StatusOK, map[string]string{"handle": handle})
		}
	case "save-begin":
		var req webviewSaveRequest167
		if !webviewDecode167(w, r, &req) {
			return
		}
		var ticket string
		ticket, err = s.begin(req)
		if err == nil && ticket == "" {
			webviewFilesJSON167(w, http.StatusOK, map[string]bool{"ok": false})
		} else if err == nil {
			webviewFilesJSON167(w, http.StatusOK, map[string]string{"ticket": ticket})
		}
	case "save-chunk":
		q := r.URL.Query()
		offset, parseErr := strconv.ParseInt(q.Get("offset"), 10, 64)
		if parseErr != nil || offset < 0 {
			err = errors.New("文件片段位置无效。")
			break
		}
		var data []byte
		data, err = io.ReadAll(http.MaxBytesReader(w, r.Body, webviewChunkLimit167))
		if err != nil {
			err = errors.New("文件片段超过 4 MiB，无法保存。")
			break
		}
		err = s.write(q.Get("ticket"), offset, data)
		if err == nil {
			webviewFilesJSON167(w, http.StatusOK, map[string]bool{"ok": true})
		}
	case "save-cancel", "save-finish":
		req := struct{ Ticket string }{}
		if !webviewDecode167(w, r, &req) {
			return
		}
		if action == "save-cancel" {
			s.cancel(req.Ticket)
			webviewFilesJSON167(w, http.StatusOK, map[string]bool{"ok": true})
			break
		}
		var handle, filename string
		handle, filename, err = s.finish(req.Ticket)
		if err == nil {
			webviewFilesJSON167(w, http.StatusOK, struct {
				OK       bool   `json:"ok"`
				Handle   string `json:"handle,omitempty"`
				Filename string `json:"filename"`
			}{true, handle, filename})
		}
	default:
		webviewFilesError167(w, http.StatusNotFound, errors.New("未开放的本机文件功能。"))
		return
	}
	if err != nil {
		webviewFilesError167(w, http.StatusBadRequest, err)
	}
}
