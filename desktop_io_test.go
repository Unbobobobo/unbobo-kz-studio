package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"io"
	"strings"
	"testing"
)

func TestLocalFrames(t *testing.T) {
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
	desktopIO(&b, &out)
	responses := map[uint32]bool{}
	for out.Len() > 0 {
		var h [3]uint32
		if binary.Read(&out, binary.LittleEndian, &h) != nil {
			t.Fatal("header")
		}
		var meta struct {
			Status       int
			Type, Policy string
		}
		m := make([]byte, h[1])
		d := make([]byte, h[2])
		io.ReadFull(&out, m)
		io.ReadFull(&out, d)
		if json.Unmarshal(m, &meta) != nil {
			t.Fatal("metadata")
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
		case 4:
			if !json.Valid(d) {
				t.Fatal("job")
			}
		}
	}
	if len(responses) != 4 {
		t.Fatal("lost packet")
	}
}
