package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestVendorPlanRequests(t *testing.T) {
	old := aiClient
	t.Cleanup(func() { aiClient = old })
	const key = "uks-fake-plan-key"
	const uri = "data:image/png;base64,QUJDRA=="
	const expected = `{"kind":"wall"}`
	const chat = `{"choices":[{"finish_reason":"stop","message":{"reasoning_content":"ignore","content":"{\"kind\":\"wall\"}"}}]}`
	const claude = `{"stop_reason":"end_turn","content":[{"type":"thinking","text":"ignore"},{"type":"text","text":"{\"kind\":\"wall\"}"}]}`
	const gemini = `{"candidates":[{"finishReason":"STOP","content":{"parts":[{"thought":true,"text":"ignore"},{"text":"{\"kind\":\"wall\"}"}]}}]}`
	for _, tc := range []struct{ provider, url, response string }{
		{"claude", "https://api.anthropic.com/v1/messages", claude},
		{"gemini", "https://generativelanguage.googleapis.com/v1beta/models/demo-1.5:generateContent", gemini},
		{"deepseek", "https://api.deepseek.com/chat/completions", chat},
		{"minimax", "https://api.minimax.cn/v1/chat/completions", chat},
		{"doubao", "https://ark.cn-beijing.volces.com/api/v3/chat/completions", chat},
		{"kimi", "https://api.moonshot.cn/v1/chat/completions", chat},
		{"qwen", "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", chat},
	} {
		t.Run(tc.provider, func(t *testing.T) {
			cfg := aiConfig{Provider: tc.provider, Key: key, Model: "demo-1.5"}
			for _, img := range []string{"", uri} {
				called := 0
				aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
					called++
					if r.Method != http.MethodPost || r.URL.String() != tc.url {
						t.Fatal("request target")
					}
					body, err := io.ReadAll(r.Body)
					if err != nil {
						t.Fatal(err)
					}
					text := string(body)
					if !json.Valid(body) || strings.Contains(text, key) || !strings.Contains(text, "build objects") || !strings.Contains(text, "construct a wall") || !strings.Contains(text, "kind") {
						t.Fatal("incorrect payload")
					}
					if strings.Contains(text, "QUJDRA==") != (img != "") {
						t.Fatal("image presence")
					}
					var obj map[string]any
					if err := json.Unmarshal(body, &obj); err != nil {
						t.Fatal(err)
					}
					if tc.provider != "gemini" && obj["model"] != cfg.Model {
						t.Fatal("invalid model")
					}
					switch tc.provider {
					case "claude":
						if r.Header.Get("x-api-key") != key || r.Header.Get("anthropic-version") != "2023-06-01" || obj["system"] == nil {
							t.Fatal("Claude authentication or system field")
						}
						if img != "" && (!strings.Contains(text, `"media_type":"image/png"`) || !strings.Contains(text, `"type":"base64"`)) {
							t.Fatal("Claude image")
						}
					case "gemini":
						if r.Header.Get("x-goog-api-key") != key || obj["systemInstruction"] == nil || obj["generationConfig"].(map[string]any)["responseJsonSchema"] == nil {
							t.Fatal("Gemini authentication or schema")
						}
						if img != "" && (!strings.Contains(text, `"mimeType":"image/png"`) || !strings.Contains(text, `"inlineData"`)) {
							t.Fatal("Gemini image")
						}
					default:
						if r.Header.Get("Authorization") != "Bearer "+key || obj["stream"] != false {
							t.Fatal("chat authentication or stream")
						}
						if img != "" && (!strings.Contains(text, `"image_url"`) || !strings.Contains(text, uri)) {
							t.Fatal("chat image")
						}
					}
					return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(tc.response))}, nil
				})}
				out, err := vendorPlan(context.Background(), cfg, "build objects", "construct a wall", img, map[string]any{"type": "object", "required": []string{"kind"}})
				if called != 1 || err != nil || out != expected {
					t.Fatalf("got %q, %v, calls=%d", out, err, called)
				}
			}
		})
	}
}

func TestVendorPlanRejectsIncomplete(t *testing.T) {
	old := aiClient
	t.Cleanup(func() { aiClient = old })
	for _, tc := range []struct{ provider, response string }{
		{"claude", `{"stop_reason":"max_tokens","content":[{"type":"text","text":"{}"}]}`},
		{"gemini", `{"candidates":[{"finishReason":"SAFETY","content":{"parts":[{"text":"{}"}]}}]}`},
		{"gemini", `{"candidates":[]}`},
		{"qwen", `{"choices":[{"finish_reason":"length","message":{"content":"{}"}}]}`},
		{"deepseek", `{"choices":[]}`},
		{"kimi", `{"choices":[{"message":{"content":"non-JSON instructions"}}]}`},
	} {
		aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(tc.response))}, nil
		})}
		if _, err := vendorPlan(context.Background(), aiConfig{Provider: tc.provider, Model: "demo", Key: "fake-key"}, "sys", "prompt", "", nil); err == nil {
			t.Fatalf("accepted incomplete %s response", tc.provider)
		}
	}
	aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
		t.Fatal("invalid request reached network")
		return nil, nil
	})}
	for _, tc := range []struct{ provider, model, uri string }{
		{"gemini", "../../example", ""},
		{"gemini", "model?key=second", ""},
		{"unknown", "demo", ""},
		{"claude", "demo", "https://example.org/remote.png"},
		{"kimi", "demo", "data:image/png;base64,"},
	} {
		if _, err := vendorPlan(context.Background(), aiConfig{Provider: tc.provider, Model: tc.model, Key: "fake-key"}, "sys", "prompt", tc.uri, nil); err == nil {
			t.Fatal("accepted invalid request")
		}
	}
}

func TestPlanJSON(t *testing.T) {
	for _, s := range []string{" {} ", "<think>ignore {example}</think>\n{}", "```json\n{}\n```", "```\n{}\n```"} {
		if got, err := planJSON(s); err != nil || got != "{}" {
			t.Fatalf("valid JSON %q, %v", got, err)
		}
	}
	for _, s := range []string{"", "[]", "{", "null", "{} {}", "explanation {}", "<think>missing end {}", `{"field":"` + strings.Repeat("a", 64<<10) + `"}`} {
		if _, err := planJSON(s); err == nil {
			t.Fatal("accepted invalid response")
		}
	}
}
