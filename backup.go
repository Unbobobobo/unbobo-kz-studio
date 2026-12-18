package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

// This directory is local to this installation. Existing normal saves are never pruned.
var backupLock sync.Mutex
var backupName = regexp.MustCompile("^uks-(20[0-9]{6}-[0-9]{6}-[0-9]{9})-([0-9a-f]{10})-(edit|route)-([a-zA-Z0-9_-]{1,45})[.]json$")
var projectName = regexp.MustCompile("^[a-zA-Z0-9_-]{1,45}$")

const backupLimit = 128 << 20

type backupEntry struct {
	ID, Name, Kind string
	Bytes, Time    int64
}

func recentBackups(dir string) ([]backupEntry, error) {
	list := make([]backupEntry, 0)
	entries, err := os.ReadDir(dir)
	if os.IsNotExist(err) {
		return list, nil
	}
	if err != nil {
		return nil, err
	}
	for _, e := range entries {
		parts := backupName.FindStringSubmatch(e.Name())
		if len(parts) == 0 || !e.Type().IsRegular() {
			continue
		}
		info, err := e.Info()
		if err != nil || !info.Mode().IsRegular() {
			continue
		}
		list = append(list, backupEntry{e.Name(), parts[4], parts[3], info.Size(), info.ModTime().UnixMilli()})
	}
	sort.Slice(list, func(a, b int) bool { return list[a].ID > list[b].ID })
	return list, nil
}
func keepBackup(dir, kind, name string, p json.RawMessage) (string, error) {
	var head struct {
		Editor                 string
		SchemaVersion, Version int
		Mode, Source           string
	}
	if !projectName.MatchString(name) || len(p) > backupLimit || json.Unmarshal(p, &head) != nil ||
		!(kind == "edit" && head.Editor == "UKS" && head.SchemaVersion == 2 && strings.Contains(head.Source, "worldspawn") || kind == "route" && head.Version == 1 && (head.Mode == "draft" || head.Mode == "original")) {
		return "", fmt.Errorf("无效的备份")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	id := "uks-" + time.Now().UTC().Format("20060102-150405.000000000") + "-" + token(5) + "-" + kind + "-" + name + ".json"
	id = strings.Replace(id, ".", "-", 1)
	f, err := os.CreateTemp(dir, ".saving-*")
	if err != nil {
		return "", err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(p)
	if err == nil {
		err = f.Sync()
	}
	ce := f.Close()
	if err != nil {
		return "", err
	}
	if ce != nil {
		return "", ce
	}
	if err = os.Rename(f.Name(), filepath.Join(dir, id)); err != nil {
		return "", err
	}
	list, err := recentBackups(dir)
	if err == nil {
		var total int64
		for i, item := range list {
			total += item.Bytes
			if i >= 20 || total > 512<<20 {
				if item.ID != id {
					os.Remove(filepath.Join(dir, item.ID))
				}
			}
		}
	}
	return id, nil
}
func serveBackup(w http.ResponseWriter, r *http.Request, dir string) {
	var req struct {
		Action, Name, ID, Kind string
		Project                json.RawMessage
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, backupLimit+4096)).Decode(&req) != nil {
		reply(w, result{Detail: "备份无效或超过 128 MB。"})
		return
	}
	backupLock.Lock()
	defer backupLock.Unlock()
	switch req.Action {
	case "list":
		l, e := recentBackups(dir)
		if e == nil {
			reply(w, map[string]any{"OK": true, "List": l})
			return
		}
	case "save":
		name, e := keepBackup(dir, req.Kind, req.Name, req.Project)
		if e == nil {
			reply(w, map[string]any{"OK": true, "ID": name})
			return
		}
	case "read":
		if backupName.MatchString(req.ID) {
			path := filepath.Join(dir, req.ID)
			if st, e := os.Lstat(path); e == nil && st.Mode().IsRegular() && st.Size() <= backupLimit {
				f, e := os.Open(path)
				if e == nil {
					defer f.Close()
					data, e := io.ReadAll(io.LimitReader(f, backupLimit+1))
					if e == nil && len(data) <= backupLimit && json.Valid(data) {
						reply(w, map[string]any{"OK": true, "Project": json.RawMessage(data)})
						return
					}
				}
			}
		}
	}
	reply(w, result{Detail: "无法读写恢复副本，请确认安装目录可写、备份完整且磁盘空间充足。"})
}
