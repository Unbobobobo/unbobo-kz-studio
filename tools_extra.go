package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

func reason(s string, stage int) string {
	s = strings.ToLower(s)
	switch {
	case strings.Contains(s, "leak in hull") || strings.Contains(s, "**** leaked") || strings.Contains(s, "outside world"):
		return "地图外壳可能漏了。检查地板、天空与墙体之间的缝隙，确保所有点实体都在封闭空间内。可在构建目录查看点文件。"
	case strings.Contains(s, "mixed face contents"):
		return "同一个物体混用了天空、液体或普通贴图。请把特殊内容拆成单独的 Brush。"
	case strings.Contains(s, "outside world") || strings.Contains(s, "outside valid range"):
		return "部分几何超出世界范围。请检查日志里的坐标并移动相关物体。"
	case strings.Contains(s, "bad surface extents") || strings.Contains(s, "texture axis") || strings.Contains(s, "perpendicular"):
		return "表面贴图坐标异常。检查纹理轴、缩放值和过长的表面。"
	case strings.Contains(s, "not found in wad") || strings.Contains(s, "could not open wad") || strings.Contains(s, "missing texture"):
		return "有纹理无法读取。请重新导入原图的 WAD，再试一次。"
	case strings.Contains(s, "coplanar") || strings.Contains(s, "no visible sides") || strings.Contains(s, "invalid brush") || strings.Contains(s, "plane with no normal"):
		return "发现重复平面或退化几何。请按日志中的物体编号检查顶点和切割位置。"
	case strings.Contains(s, "max_map_") || strings.Contains(s, "allocblock"):
		return "地图数据超过了当前编译器的某项上限。请根据日志中的项目减少可见细节或分区。"
	}
	return []string{"几何预处理失败，请检查无效面、贴图和尺寸。", "空间划分失败，请检查封闭性和重叠几何。", "可见性计算失败，请检查是否存在泄漏或过于复杂的开放空间。", "光照计算失败，请检查灯光、纹理缩放与表面数量。"}[stage]
}

// Only match requested texture names from the configured game's top-level WAD3 files.
func matchWad(w http.ResponseWriter, r *http.Request) {
	var q struct{ Names []string }
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&q) != nil || len(q.Names) > 16000 {
		reply(w, result{Detail: "需要匹配的纹理列表过大。"})
		return
	}
	names := map[string]bool{}
	for _, n := range q.Names {
		if len(n) > 0 && len(n) < 16 {
			names[strings.ToUpper(n)] = true
		}
	}
	dirs := []string{tools}
	if game != "" {
		dirs = append(dirs, filepath.Join(game, "cstrike"), filepath.Join(game, "valve"))
	}
	type record struct {
		label, source string
		data          []byte
	}
	var found []record
	var size int
	for _, dir := range dirs {
		if dir == "" {
			continue
		}
		files, _ := os.ReadDir(dir)
		for _, f := range files {
			if !f.Type().IsRegular() || strings.ToLower(filepath.Ext(f.Name())) != ".wad" {
				continue
			}
			info, err := f.Info()
			if err != nil || info.Size() > 192<<20 || info.Size() < 12 {
				continue
			}
			data, err := os.ReadFile(filepath.Join(dir, f.Name()))
			if err != nil || len(data) < 12 || string(data[:4]) != "WAD3" {
				continue
			}
			n, at := uint32at(data, 4), uint32at(data, 8)
			if n > 32000 || at+n*32 > len(data) {
				continue
			}
			for i := 0; i < n; i++ {
				p := at + i*32
				if data[p+12] != 67 || data[p+13] != 0 {
					continue
				}
				a, k := uint32at(data, p), uint32at(data, p+4)
				if k < 812 || a+k > len(data) || k > 8<<20 || size+k > 32<<20 {
					continue
				}
				name := strings.ToUpper(string(bytes.SplitN(data[a:a+16], []byte{0}, 2)[0]))
				if !names[name] {
					continue
				}
				delete(names, name)
				size += k
				found = append(found, record{name, f.Name(), bytes.Clone(data[a : a+k])})
			}
			if len(names) == 0 {
				break
			}
		}
	}
	if len(found) == 0 {
		reply(w, result{Detail: "游戏与工具目录没有匹配项，请手动导入配套 WAD。"})
		return
	}
	dst := make([]byte, 12+size+32*len(found))
	copy(dst, "WAD3")
	put := func(i, v int) { binary.LittleEndian.PutUint32(dst[i:], uint32(v)) }
	put(4, len(found))
	put(8, 12+size)
	offset := 12
	for i, x := range found {
		copy(dst[offset:], x.data)
		p := 12 + size + 32*i
		put(p, offset)
		put(p+4, len(x.data))
		put(p+8, len(x.data))
		dst[p+12] = 67
		copy(dst[p+16:], x.label)
		offset += len(x.data)
	}
	reply(w, map[string]any{"wad": dst, "Detail": fmt.Sprintf("已从本机匹配 %d 张纹理。", len(found))})
}
