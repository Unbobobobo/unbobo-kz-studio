package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type fake func(*http.Request) (*http.Response, error)

func (f fake) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestNoNetwork(t *testing.T) {
	t.Setenv("OPENAI_API_KEY", "test-no-network")
	old := aiClient
	defer func() { aiClient = old }()
	routes := []string{"images/generations", "images/edits", "responses"}
	for _, path := range routes {
		aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != "https://api.openai.com/v1/"+path || r.Header.Get("Authorization") != "Bearer test-no-network" || r.Method != "POST" {
				t.Fatal("request")
			}
			out := "{\"data\":[{\"b64_json\":\"QUJDRA==\"}]}"
			if path == "images/edits" {
				if err := r.ParseMultipartForm(1 << 20); err != nil {
					t.Fatal(err)
				}
				file, h, err := r.FormFile("image")
				if err != nil || h.Filename != "reference.png" || !strings.Contains(r.FormValue("prompt"), "50 percent") {
					t.Fatal("source image", err)
				}
				file.Close()
			} else {
				var obj map[string]any
				if err := json.NewDecoder(r.Body).Decode(&obj); err != nil {
					t.Fatal(err)
				}
				if path == "responses" {
					if obj["input"] != "test brush" || obj["store"] != false || obj["text"].(map[string]any)["format"].(map[string]any)["strict"] != true {
						t.Fatal("invalid plan request")
					}
					plan := map[string]any{"kind": "wall", "direction": "+X", "count": 6, "width": 640, "depth": 96, "height": 320, "gap": 0, "rise": 8, "amplitude": 96, "seed": 22, "stagger": false}
					x, _ := json.Marshal(plan)
					out = fmt.Sprintf("{\"output\":[{\"content\":[{\"type\":\"output_text\",\"text\":%q}]}]}", x)
				} else if obj["size"] != "1024x1024" || !strings.Contains(obj["prompt"].(string), "test brush") {
					t.Fatal("generation")
				}
			}
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(out))}, nil
		})}
		rec := httptest.NewRecorder()
		data := map[string]any{"prompt": "test brush", "strength": 0.5}
		op := "image"
		if path == "images/edits" {
			data["image"] = []byte("\x89PNG\r\n\x1a\n")
		}
		if path == "responses" {
			op = "plan"
		}
		buf, _ := json.Marshal(data)
		req := httptest.NewRequest("POST", "/", strings.NewReader(string(buf)))
		handleAI(rec, req, op)
		var response map[string]any
		json.Unmarshal(rec.Body.Bytes(), &response)
		if response[op] == nil || strings.Contains(rec.Body.String(), "test-no-network") {
			t.Fatal(rec.Body.String())
		}
		t.Log(path, "PASS")
	}
}
