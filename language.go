package main

import (
	_ "embed"
	"encoding/json"
	"io"
	"os"
)

// Use the same small offline catalog as the editor. Native dialog captions
// and filters belong to UKS. Windows provides the standard dialog buttons.
//
//go:embed i18n-native.json
var nativeCatalog []byte

var nativeRows = func() map[string][3]string {
	var rows [][3]string
	if err := json.Unmarshal(nativeCatalog, &rows); err != nil {
		panic(err)
	}
	m := make(map[string][3]string, len(rows))
	for _, row := range rows {
		m[row[0]] = row
	}
	return m
}()

func nativeStrings() func(string) string {
	return dialogStrings(prefFile)
}

func dialogStrings(path string) func(string) string {
	// Only read at dialog creation, after any in-flight atomic write.
	prefMu.Lock()
	defer prefMu.Unlock()
	index := 0
	if f, err := os.Open(path); err == nil {
		defer f.Close()
		if data, err := io.ReadAll(io.LimitReader(f, 1025)); err == nil && len(data) <= 1024 {
			if p, valid := parsePrefs(data); valid {
				switch p.Language {
				case "en":
					index = 1
				case "ru":
					index = 2
				}
			}
		}
	}
	return func(original string) string {
		if row, ok := nativeRows[original]; ok {
			return row[index]
		}
		return original
	}
}
