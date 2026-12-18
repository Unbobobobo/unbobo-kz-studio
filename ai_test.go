package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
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
	t.Setenv("UKS_PLAN_PROVIDER", "openai")
	t.Setenv("UKS_IMAGE_PROVIDER", "openai")
	t.Setenv("UKS_IMAGE_MODEL", "")
	t.Setenv("UKS_PLAN_MODEL", "")
	old := aiClient
	defer func() { aiClient = old }()
	var sample bytes.Buffer
	png.Encode(&sample, image.NewRGBA(image.Rect(0, 0, 4, 4)))
	routes := []string{"images/generations", "images/edits", "responses"}
	for _, path := range routes {
		aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != "https://api.openai.com/v1/"+path || r.Header.Get("Authorization") != "Bearer test-no-network" || r.Method != "POST" {
				t.Fatal("request")
			}
			out := fmt.Sprintf("{\"data\":[{\"b64_json\":%q}]}", base64.StdEncoding.EncodeToString(sample.Bytes()))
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
			data["image"] = sample.Bytes()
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

func TestLayoutAI(t *testing.T) {
	t.Setenv("OPENAI_API_KEY", "layout-test-fake-key")
	t.Setenv("UKS_PLAN_PROVIDER", "openai")
	t.Setenv("UKS_IMAGE_PROVIDER", "openai")
	t.Setenv("UKS_IMAGE_MODEL", "")
	t.Setenv("UKS_PLAN_MODEL", "")
	old := aiClient
	defer func() { aiClient = old }()
	var imageBytes bytes.Buffer
	if e := png.Encode(&imageBytes, image.NewNRGBA(image.Rect(0, 0, 16, 8))); e != nil {
		t.Fatal(e)
	}
	row := map[string]any{"kind": "stairs", "direction": "+X", "stagger": false, "count": 4, "width": 96, "depth": 48, "height": 128, "rise": 16, "gap": 0, "amplitude": 0, "seed": 25, "x": -40, "y": 64, "z": 0}
	row2 := map[string]any{"kind": "arch", "direction": "-Y", "stagger": false, "count": 1, "width": 384, "depth": 64, "height": 368, "rise": 0, "gap": 0, "amplitude": 0, "seed": 44, "x": 200, "y": 64, "z": 64}
	response := map[string]any{"operations": []any{row, row2}}
	calls := 0
	withImage := false
	aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.String() != "https://api.openai.com/v1/responses" {
			t.Fatal("wrong endpoint")
		}
		var api map[string]any
		if err := json.NewDecoder(r.Body).Decode(&api); err != nil {
			t.Fatal(err)
		}
		if api["store"] != false || len(api) != 5 {
			t.Fatal("unexpected fields", api)
		}
		format := api["text"].(map[string]any)["format"].(map[string]any)
		schema := format["schema"].(map[string]any)
		array := schema["properties"].(map[string]any)["operations"].(map[string]any)
		op := array["items"].(map[string]any)
		if format["strict"] != true || array["minItems"] != float64(1) || array["maxItems"] != float64(24) || len(op["required"].([]any)) != 14 || schema["additionalProperties"] != false || op["additionalProperties"] != false {
			t.Fatal("schema policy")
		}
		if withImage {
			msgs := api["input"].([]any)
			parts := msgs[0].(map[string]any)["content"].([]any)
			pic := parts[1].(map[string]any)
			if len(parts) != 2 || pic["type"] != "input_image" || parts[0].(map[string]any)["text"] != "layout test" {
				t.Fatal("missing multimodal input")
			}
			const prefix = "data:image/png;base64,"
			uri := pic["image_url"].(string)
			decoded, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(uri, prefix))
			if err != nil || !strings.HasPrefix(uri, prefix) || bytes.Contains(decoded, []byte("private-metadata")) {
				t.Fatal("image was not sanitized")
			}
			if _, e := png.Decode(bytes.NewReader(decoded)); e != nil {
				t.Fatal(e)
			}
		} else if api["input"] != "layout test" {
			t.Fatal("text only expected")
		}
		data, _ := json.Marshal(response)
		body := fmt.Sprintf("{\"status\":\"completed\",\"output\":[{\"content\":[{\"type\":\"output_text\",\"text\":%q}]}]}", data)
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	invoke := func(payload map[string]any, ok bool) {
		data, _ := json.Marshal(payload)
		rec := httptest.NewRecorder()
		handleAI(rec, httptest.NewRequest("POST", "/", bytes.NewReader(data)), "plan")
		var result map[string]any
		if json.Unmarshal(rec.Body.Bytes(), &result) != nil || (result["plan"] != nil) != ok || strings.Contains(rec.Body.String(), "layout-test-fake-key") {
			t.Fatalf("unexpected response %v", rec.Body.String())
		}
	}
	payload := map[string]any{"layout": true, "prompt": "layout test"}
	invoke(payload, true)
	withImage = true
	payload["image"] = append(imageBytes.Bytes(), []byte("private-metadata")...)
	invoke(payload, true)
	before := calls
	payload["image"] = []byte("not png")
	invoke(payload, false)
	var wide bytes.Buffer
	png.Encode(&wide, image.NewNRGBA(image.Rect(0, 0, 1025, 1)))
	payload["image"] = wide.Bytes()
	invoke(payload, false)
	payload["layout"] = false
	payload["image"] = imageBytes.Bytes()
	invoke(payload, false)
	if calls != before {
		t.Fatal("invalid image was sent")
	}
	payload["layout"] = true
	delete(payload, "image")
	withImage = false
	for k, v := range map[string]any{"count": 1.25, "kind": "code", "direction": "+Z", "x": 9000, "seed": -1, "width": 0, "stagger": "no", "height": nil, "text": "irrelevant"} {
		old, exists := row[k]
		row[k] = v
		invoke(payload, false)
		if exists {
			row[k] = old
		} else {
			delete(row, k)
		}
	}
	delete(row, "y")
	invoke(payload, false)
	row["y"] = 64
	response["operations"] = []any{}
	invoke(payload, false)
	many := make([]any, 25)
	for i := range many {
		many[i] = row
	}
	response["operations"] = many
	invoke(payload, false)
	response["operations"] = many[:24]
	invoke(payload, true)
	response["extra"] = true
	invoke(payload, false)
}
