package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// No credentials or external requests are needed, including for negative tests.
// Restore shared process state so these tests also work in shuffled order.
func isolateProviders(t *testing.T) {
	t.Helper()
	activeAI.Lock()
	prev, rev, client := activeAI.session, activeAI.revision, aiClient
	activeAI.session, activeAI.revision = nil, 0
	activeAI.Unlock()
	aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
		t.Fatal("unexpected HTTP request")
		return nil, nil
	})}
	t.Cleanup(func() {
		activeAI.Lock()
		activeAI.session, activeAI.revision, aiClient = prev, rev, client
		activeAI.Unlock()
	})
	for _, v := range catalog {
		t.Setenv(v.Env, "")
	}
	for _, name := range []string{"UKS_PLAN_PROVIDER", "UKS_PLAN_MODEL", "UKS_IMAGE_PROVIDER", "UKS_IMAGE_MODEL"} {
		t.Setenv(name, "")
	}
}

type publicProvider struct {
	Provider, Model, Source string
	Ready                   bool
}
type providerReply struct {
	OK          bool
	Detail      string
	Revision    uint64
	Plan, Image publicProvider
	Catalog     []service
}

func providerCall(t *testing.T, in any, ok bool) providerReply {
	t.Helper()
	raw, literal := in.(string)
	if !literal {
		data, err := json.Marshal(in)
		if err != nil {
			t.Fatal(err)
		}
		raw = string(data)
	}
	w := httptest.NewRecorder()
	serveProviders(w, httptest.NewRequest(http.MethodPost, "/", strings.NewReader(raw)))
	var out providerReply
	if json.Unmarshal(w.Body.Bytes(), &out) != nil || out.OK != ok || !ok && out.Detail == "" {
		t.Fatalf("unexpected settings result (want OK=%v)", ok)
	}
	if strings.Contains(w.Body.String(), "test-secret-") {
		t.Fatal("secret returned in settings")
	}
	return out
}

func TestProviderCatalogAndEnvironment(t *testing.T) {
	isolateProviders(t)
	got := providerCall(t, providerRequest{Action: "get"}, true)
	if got.Revision != 0 || got.Plan.Provider != "openai" || got.Image.Provider != "openai" || got.Plan.Source != "none" || got.Image.Source != "none" || hasAI() {
		t.Fatal("unexpected defaults")
	}
	want := map[string]string{"openai": "pi", "gemini": "pi", "minimax": "pi", "qwen": "pi", "claude": "p", "deepseek": "p", "doubao": "p", "kimi": "p", "seedream": "i"}
	for _, v := range got.Catalog {
		roles := want[v.ID]
		if roles == "" || v.Env == "" || v.Host == "" || !strings.HasPrefix(v.Portal, "https://") {
			t.Fatal("incomplete or duplicate catalog entry", v.ID)
		}
		delete(want, v.ID)
		for _, role := range []string{"plan", "image"} {
			supported := strings.Contains(roles, role[:1])
			if supported != (v.model(role) != "") || supported && !validModel(v.model(role)) {
				t.Fatal("invalid default", v.ID, role)
			}
			c, e := newAIConfig(role, providerInput{Provider: v.ID})
			if supported != (e == nil) || supported && (c.Provider != v.ID || c.Model != v.model(role)) {
				t.Fatal("capability mismatch", v.ID, role)
			}
		}
		t.Setenv(v.Env, "test-secret-"+v.ID)
	}
	if len(want) != 0 {
		t.Fatal("missing providers", want)
	}
	t.Setenv("UKS_PLAN_PROVIDER", "DEEPSEEK")
	t.Setenv("UKS_PLAN_MODEL", "custom-1.5")
	t.Setenv("UKS_IMAGE_PROVIDER", "seedream")
	got = providerCall(t, providerRequest{Action: "get"}, true)
	if !hasAI() || !got.Plan.Ready || !got.Image.Ready || got.Plan.Source != "environment" || got.Plan.Model != "custom-1.5" || got.Image.Provider != "seedream" {
		t.Fatal("environment configuration did not apply")
	}
	t.Setenv("UKS_PLAN_PROVIDER", "unknown")
	t.Setenv("UKS_IMAGE_PROVIDER", "claude")
	if hasAI() {
		t.Fatal("unsupported environment choice fell back to another provider")
	}
	t.Setenv("UKS_PLAN_PROVIDER", "deepseek")
	t.Setenv("UKS_PLAN_MODEL", "https://example.invalid")
	if _, e := requestedAI("plan", 0); e == nil {
		t.Fatal("invalid environment model accepted")
	}
	t.Setenv("UKS_KEEP_TEST", "visible")
	t.Setenv("openai_api_key", "test-secret-lowercase")
	keep := false
	for _, pair := range childEnvironment() {
		if strings.Contains(pair, "test-secret-") {
			t.Fatal("provider secret reached child process")
		}
		if pair == "UKS_KEEP_TEST=visible" {
			keep = true
		}
	}
	if !keep {
		t.Fatal("unrelated environment variable removed")
	}
}

func TestProviderSessionIsolationAndRevision(t *testing.T) {
	isolateProviders(t)
	t.Setenv("ANTHROPIC_API_KEY", "test-secret-env")
	req := providerRequest{Action: "set", Plan: providerInput{Provider: "claude", Key: "test-secret-plan"}, Image: providerInput{Provider: "gemini", Key: "test-secret-image"}}
	got := providerCall(t, req, true)
	if got.Revision != 1 || !got.Plan.Ready || !got.Image.Ready || got.Plan.Source != "session" || got.Image.Source != "session" {
		t.Fatal("session not ready")
	}
	check := func(role string, rev uint64, key string) {
		t.Helper()
		c, e := requestedAI(role, rev)
		if key == "" {
			if e == nil || c.Key != "" {
				t.Fatal("unexpected key", role)
			}
			return
		}
		if e != nil || c.Key != key {
			t.Fatal("wrong key source", role)
		}
		data, _ := json.Marshal(c)
		if bytes.Contains(data, []byte(key)) {
			t.Fatal("config can serialize secret")
		}
	}
	check("plan", 1, "test-secret-plan")
	check("image", 1, "test-secret-image")
	check("plan", 0, "")
	providerCall(t, req, false) // a second window has the stale revision
	req.Revision = 1
	req.Plan.Key, req.Image.Key = "", ""
	req.Plan.Model = "custom-1"
	if providerCall(t, req, true).Revision != 2 {
		t.Fatal("model-only update")
	}
	check("plan", 2, "test-secret-plan")
	check("image", 2, "test-secret-image")
	req.Revision = 2
	req.Plan.Clear = true
	req.Image.Clear = true
	got = providerCall(t, req, true)
	if got.Plan.Source != "environment" || !got.Plan.Ready || got.Image.Source != "none" || got.Image.Ready {
		t.Fatal("incorrect clear behavior")
	}
	check("plan", 3, "test-secret-env")
	check("image", 3, "")
	req.Revision = 3
	req.Plan = providerInput{Provider: "qwen", Key: "test-secret-qwen"}
	req.Image = providerInput{Provider: "qwen"}
	providerCall(t, req, true)
	check("plan", 4, "test-secret-qwen")
	check("image", 4, "") // session keys stay separate even for the same provider
	req.Revision = 4
	req.Plan = providerInput{Provider: "deepseek"}
	providerCall(t, req, true)
	check("plan", 5, "") // do not reuse Qwen's key for DeepSeek
	check("plan", 4, "")
}

func TestProviderRejectsInvalidSettingsAtomically(t *testing.T) {
	isolateProviders(t)
	req := providerRequest{Action: "set", Plan: providerInput{Provider: "kimi", Key: "test-secret-one"}, Image: providerInput{Provider: "openai", Key: "test-secret-two"}}
	providerCall(t, req, true)
	req.Revision = 1
	req.Plan.Key = "test-secret-replacement"
	for _, bad := range []providerInput{
		{Provider: "deepseek"}, {Provider: "example"},
		{Provider: "gemini", Model: "../other"}, {Provider: "gemini", Model: "sk-wrong-field"},
		{Provider: "openai", Model: "test-secret-one"}, {Provider: "qwen", Model: "test-secret-replacement"},
		{Provider: "openai", Key: "invalid key"}, {Provider: "openai", Key: "a\nb"}, {Provider: "gemini", Key: strings.Repeat("A", 4097)},
	} {
		req.Image = bad
		providerCall(t, req, false)
	}
	for _, raw := range []string{`{"action":"get","unknown":true}`, `{"action":"get"}{}`, `{"action":"get"`, `{"action":"other"}`, `{"action":"set","plan":{"key":"` + strings.Repeat("x", 17000) + `"}}`} {
		providerCall(t, raw, false)
	}
	c, e := requestedAI("plan", 1)
	if e != nil || c.Key != "test-secret-one" {
		t.Fatal("failed save changed active settings")
	}
}

func providerPNG(t *testing.T) []byte {
	t.Helper()
	var b bytes.Buffer
	if e := png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 7, 5))); e != nil {
		t.Fatal(e)
	}
	return b.Bytes()
}
func providerHTTP(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(body))}
}
func providerInvoke(t *testing.T, role string, input any, ok bool) map[string]any {
	t.Helper()
	raw, literal := input.(string)
	if !literal {
		data, e := json.Marshal(input)
		if e != nil {
			t.Fatal(e)
		}
		raw = string(data)
	}
	rec := httptest.NewRecorder()
	handleAI(rec, httptest.NewRequest(http.MethodPost, "/", strings.NewReader(raw)), role)
	var result map[string]any
	if json.Unmarshal(rec.Body.Bytes(), &result) != nil || (result[role] != nil) != ok || (!ok && result["Detail"] == nil) || strings.Contains(rec.Body.String(), "test-secret-") {
		t.Fatalf("incorrect %s response, wanted success=%v", role, ok)
	}
	return result
}

func TestConfiguredVendorImages(t *testing.T) {
	for _, tc := range []struct{ id, url string }{
		{"gemini", "https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent"},
		{"minimax", "https://api.minimax.cn/v1/image_generation"},
		{"seedream", "https://ark.cn-beijing.volces.com/api/v3/images/generations"},
		{"qwen", "https://dashscope.aliyuncs.com/compatible-mode/v1/images/generations"},
	} {
		t.Run(tc.id, func(t *testing.T) {
			isolateProviders(t)
			const key = "test-secret-images"
			req := providerRequest{Action: "set", Plan: providerInput{Provider: "claude", Key: "test-secret-planning"}, Image: providerInput{Provider: tc.id, Model: "test-model", Key: key}}
			providerCall(t, req, true)
			pixels := providerPNG(t)
			b64 := base64.StdEncoding.EncodeToString(pixels)
			for _, ref := range []bool{false, true} {
				calls := 0
				aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
					calls++
					if r.Method != "POST" || r.URL.String() != tc.url || r.Header.Get("Content-Type") != "application/json" {
						t.Fatal("unexpected image target")
					}
					raw, e := io.ReadAll(r.Body)
					var body map[string]any
					if e != nil || json.Unmarshal(raw, &body) != nil || bytes.Contains(raw, []byte("test-secret-")) || !bytes.Contains(raw, []byte("granite")) || bytes.Contains(raw, []byte("40 percent")) != ref {
						t.Fatal("invalid image request")
					}
					if tc.id == "gemini" {
						if r.Header.Get("x-goog-api-key") != key || r.Header.Get("Authorization") != "" || !bytes.Contains(raw, []byte(`"IMAGE"`)) {
							t.Fatal("Gemini authentication or modality")
						}
						parts := body["contents"].([]any)[0].(map[string]any)["parts"].([]any)
						if (len(parts) == 2) != ref {
							t.Fatal("Gemini image parts")
						}
						if ref {
							embedded := parts[1].(map[string]any)["inlineData"].(map[string]any)
							if embedded["data"] != b64 || embedded["mimeType"] != "image/png" {
								t.Fatal("Gemini reference was not sanitized")
							}
						}
						return providerHTTP(200, fmt.Sprintf(`{"candidates":[{"content":{"parts":[{"thought":true,"inlineData":{"mimeType":"image/png","data":"bad"}},{"inlineData":{"mimeType":"image/png","data":%q}}]}}]}`, b64)), nil
					}
					if r.Header.Get("Authorization") != "Bearer "+key || body["model"] != "test-model" {
						t.Fatal("wrong model or auth")
					}
					if tc.id == "minimax" {
						if ref || body["response_format"] != "base64" || body["aspect_ratio"] != "1:1" {
							t.Fatal("MiniMax parameters")
						}
						return providerHTTP(200, fmt.Sprintf(`{"base_resp":{"status_code":0},"data":{"image_base64":[%q]}}`, b64)), nil
					}
					if body["response_format"] != "b64_json" || (!ref && body["image"] != nil) || ref && body["image"] != "data:image/png;base64,"+b64 {
						t.Fatal("invalid image format or reference")
					}
					if tc.id == "qwen" && body["size"] != "1024x1024" || tc.id == "seedream" && body["size"] != "2K" {
						t.Fatal("invalid output size")
					}
					return providerHTTP(200, fmt.Sprintf(`{"data":[{"b64_json":%q}]}`, b64)), nil
				})}
				input := aiInput{Prompt: "granite", Revision: 1, Strength: 0.4}
				if ref {
					input.Image = append(bytes.Clone(pixels), []byte("private metadata")...)
				}
				if tc.id == "minimax" && ref {
					providerInvoke(t, "image", input, false)
					if calls != 0 {
						t.Fatal("MiniMax sent unsupported image")
					}
					continue
				}
				out := providerInvoke(t, "image", input, true)
				if calls != 1 || out["mime"] != "image/png" || out["image"] != b64 {
					t.Fatal("invalid image result")
				}
			}
		})
	}
}

func TestVendorImageFailures(t *testing.T) {
	isolateProviders(t)
	ctx := context.Background()
	for _, tc := range []struct {
		id     string
		status int
		body   string
	}{
		{"qwen", 200, `{"data":[{"url":"https://example.invalid/private.png"}]}`},
		{"qwen", 200, `{"data":[{"b64_json":"not-base64"}]}`},
		{"gemini", 200, `{"candidates":[{"content":{"parts":[{"text":"test-secret-raw"}]}}]}`},
		{"minimax", 200, `{"base_resp":{"status_code":401,"status_msg":"test-secret-raw"},"data":{"image_base64":["ignored"]}}`},
		{"seedream", 200, "{broken test-secret-raw"},
		{"seedream", 401, "test-secret-raw"},
		{"seedream", 429, "test-secret-raw"},
	} {
		calls := 0
		aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			calls++
			return providerHTTP(tc.status, tc.body), nil
		})}
		cfg := aiConfig{Provider: tc.id, Model: "test-model", Key: "test-secret-image"}
		if _, e := imageAI(ctx, cfg, aiInput{Prompt: "rock"}); e == nil || strings.Contains(e.Error(), "test-secret-") || calls != 1 {
			t.Fatal("bad image response accepted or leaked", tc.id)
		}
	}
	// A parsable header alone is insufficient to render the image.
	data := providerPNG(t)
	if _, e := png.DecodeConfig(bytes.NewReader(data[:33])); e != nil {
		t.Fatal(e)
	}
	if _, e := imageResult(base64.StdEncoding.EncodeToString(data[:33])); e == nil {
		t.Error("accepted truncated PNG")
	}
	var jpg bytes.Buffer
	if e := jpeg.Encode(&jpg, image.NewRGBA(image.Rect(0, 0, 4, 4)), nil); e != nil {
		t.Fatal(e)
	}
	out, e := imageResult(base64.StdEncoding.EncodeToString(jpg.Bytes()))
	if e != nil || out["mime"] != "image/jpeg" {
		t.Fatal("valid JPEG rejected")
	}
}

func TestRejectInvalidAIInputs(t *testing.T) {
	isolateProviders(t)
	req := providerRequest{Action: "set", Plan: providerInput{Provider: "deepseek", Key: "test-secret-plan"}, Image: providerInput{Provider: "qwen", Key: "test-secret-image"}}
	providerCall(t, req, true)
	// All of these must fail locally before an API can charge for a call.
	for _, in := range []any{
		aiInput{Prompt: "stale", Revision: 0}, aiInput{Prompt: "  ", Revision: 1}, aiInput{Prompt: strings.Repeat("x", 8001), Revision: 1},
		aiInput{Prompt: "bad image", Revision: 1, Layout: true, Image: []byte("bad")},
		aiInput{Prompt: "single part", Revision: 1, Image: providerPNG(t)},
		`{"prompt":"wall","revision":1}{}`, `{"prompt":"wall","revision":1}junk`, `{"prompt":`,
	} {
		providerInvoke(t, "plan", in, false)
	}
	providerInvoke(t, "image", aiInput{Prompt: "bad strength", Image: providerPNG(t), Strength: 1.1, Revision: 1}, false)
	providerInvoke(t, "image", aiInput{Prompt: "bad reference", Image: []byte("invalid"), Revision: 1}, false)
	cfg := aiConfig{Provider: "deepseek", Model: "demo", Key: "test-secret-plan"}
	for _, endpoint := range []string{"http://api.deepseek.com/chat/completions", "https://api.other.invalid/", "https://user@api.deepseek.com/", "https://api.deepseek.com/?key=wrong", "https://api.deepseek.com/#fragment"} {
		if err := vendorPost(context.Background(), cfg, endpoint, nil, nil, &struct{}{}); err == nil {
			t.Fatal("unexpected destination accepted")
		}
	}

}

func TestConfiguredPlanValidation(t *testing.T) {
	isolateProviders(t)
	req := providerRequest{Action: "set", Plan: providerInput{Provider: "deepseek", Key: "test-secret-plan"}, Image: providerInput{Provider: "qwen", Key: "test-secret-image"}}
	providerCall(t, req, true)
	const valid = `{"kind":"wall","direction":"+X","stagger":false,"count":6,"width":640,"depth":96,"height":320,"gap":0,"rise":8,"amplitude":96,"seed":22}`
	for _, answer := range []string{valid, strings.Replace(valid, `"count":6`, `"count":41`, 1), strings.Replace(valid, "640", "640.5", 1), strings.Replace(valid, "wall", "unknown", 1), valid[:len(valid)-1] + `,"script":"test-secret-raw"}`, `{"error":"test-secret-raw"}`, "test-secret-raw", "{broken"} {
		calls := 0
		aiClient = &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			calls++
			if r.URL.Host != "api.deepseek.com" || r.Header.Get("Authorization") != "Bearer test-secret-plan" {
				t.Fatal("wrong plan account")
			}
			return providerHTTP(200, fmt.Sprintf(`{"choices":[{"finish_reason":"stop","message":{"content":%q}}]}`, answer)), nil
		})}
		providerInvoke(t, "plan", aiInput{Prompt: "build wall", Revision: 1}, answer == valid)
		if calls != 1 {
			t.Fatal("wrong request count")
		}
	}
}
