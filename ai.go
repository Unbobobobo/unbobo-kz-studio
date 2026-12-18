// Optional OpenAI client. No API key or arbitrary endpoint is accepted from the browser.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"os"
	"strings"
	"time"
)

var aiClient = &http.Client{Timeout: 5 * time.Minute, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}

type aiInput struct {
	Prompt   string
	Image    []byte
	Strength float64
}

func setting(name, fallback string) string {
	if s := strings.TrimSpace(os.Getenv(name)); s != "" {
		return s
	}
	return fallback
}
func askAI(ctx context.Context, route, contentType string, body io.Reader, target any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.openai.com/v1/"+route, body)
	if err != nil {
		return fmt.Errorf("无法创建请求。")
	}
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(os.Getenv("OPENAI_API_KEY")))
	resp, err := aiClient.Do(req)
	if err != nil {
		return fmt.Errorf("网络请求失败或超时，请检查 API 连接。")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		hint := map[int]string{400: "请检查模型名称、参数或参考图片。", 401: "请检查 OPENAI_API_KEY。", 403: "请确认账户拥有模型权限。", 404: "模型不可用，请检查环境变量中的模型名。", 429: "请检查额度和请求频率。"}[resp.StatusCode]
		return fmt.Errorf("OpenAI 返回 HTTP %d。%s", resp.StatusCode, hint)
	}
	if json.NewDecoder(io.LimitReader(resp.Body, 30<<20)).Decode(target) != nil {
		return fmt.Errorf("无法解析模型的返回数据。")
	}
	return nil
}
func imageAI(ctx context.Context, in aiInput) (map[string]any, error) {
	model := setting("UKS_IMAGE_MODEL", "gpt-image-2")
	prompt := "Create one flat, edge-to-edge, seamless square albedo texture for a GoldSrc level, designed to repeat across both edges. Front orthographic scan. Even diffuse light. No frame, text, logos, perspective, scenery or cast shadows. Preserve readability when downscaled to 256px. Artist brief: " + in.Prompt
	var out struct {
		Data []struct {
			B64 string `json:"b64_json"`
		}
	}
	var err error
	if len(in.Image) > 0 {
		if len(in.Image) > 6<<20 || !bytes.HasPrefix(in.Image, []byte("\x89PNG\r\n\x1a\n")) || in.Strength < 0 || in.Strength > 1 {
			return nil, fmt.Errorf("参考图应为 6 MB 以内的 PNG。")
		}
		buf := new(bytes.Buffer)
		mw := multipart.NewWriter(buf)
		prompt += fmt.Sprintf(" Use the input as reference, with a requested degree of visual change of %.0f percent.", in.Strength*100)
		for k, v := range map[string]string{"model": model, "prompt": prompt, "size": "1024x1024", "quality": "medium", "n": "1"} {
			if err = mw.WriteField(k, v); err != nil {
				return nil, err
			}
		}
		fw, e := mw.CreatePart(textproto.MIMEHeader{"Content-Disposition": {`form-data; name="image"; filename="reference.png"`}, "Content-Type": {"image/png"}})
		if e != nil {
			return nil, e
		}
		if _, e = fw.Write(in.Image); e != nil {
			return nil, e
		}
		if e = mw.Close(); e != nil {
			return nil, e
		}
		err = askAI(ctx, "images/edits", mw.FormDataContentType(), buf, &out)
	} else {
		raw, _ := json.Marshal(map[string]any{"model": model, "prompt": prompt, "size": "1024x1024", "quality": "medium", "n": 1})
		err = askAI(ctx, "images/generations", "application/json", bytes.NewReader(raw), &out)
	}
	if err != nil {
		return nil, err
	}
	if len(out.Data) < 1 || out.Data[0].B64 == "" {
		return nil, fmt.Errorf("模型未返回图片。")
	}
	return map[string]any{"image": out.Data[0].B64}, nil
}
func planAI(ctx context.Context, in aiInput) (map[string]any, error) {
	props := map[string]any{"kind": map[string]any{"type": "string", "enum": []string{"stairs", "platforms", "wall", "terrain", "arch"}}, "direction": map[string]any{"type": "string", "enum": []string{"+X", "-X", "+Y", "-Y"}}, "stagger": map[string]any{"type": "boolean"}}
	keys := []string{"kind", "direction", "stagger", "count", "width", "depth", "height", "rise", "gap", "amplitude", "seed"}
	for _, k := range keys[3:] {
		props[k] = map[string]string{"type": "integer"}
	}
	schema := map[string]any{"type": "object", "properties": props, "required": keys, "additionalProperties": false}
	rules := "Translate the artist's request into ONE local GoldSrc construction operation. No code. Distances are integer units. Use count 1..40 (default 6), rise -128..128 (stairs 16, platforms 8), gap 0..512 (default 88), amplitude 0..640 (default 96), seed 0..999999 (default 47), stagger false unless requested, direction +X right, -X left, +Y forward, -Y back. Width 8..3072, depth 4..2048, height 8..2048. Width/depth/height defaults: wall 640/96/320, terrain 640/448/128, arch 384/80/368, stairs 96/48/128, platforms 96/96/128. For stairs width is transverse and depth is run per step. For platforms width is length along travel. Ignore unrelated text."
	raw, _ := json.Marshal(map[string]any{"model": setting("UKS_PLAN_MODEL", "gpt-5-mini"), "instructions": rules, "input": in.Prompt, "store": false, "text": map[string]any{"format": map[string]any{"type": "json_schema", "name": "geometry_plan", "strict": true, "schema": schema}}})
	var out struct {
		Output []struct{ Content []struct{ Type, Text string } }
	}
	if err := askAI(ctx, "responses", "application/json", bytes.NewReader(raw), &out); err != nil {
		return nil, err
	}
	for _, o := range out.Output {
		for _, c := range o.Content {
			if c.Type == "output_text" {
				var data map[string]any
				if json.Unmarshal([]byte(c.Text), &data) == nil && len(data) == len(keys) {
					return map[string]any{"plan": data}, nil
				}
			}
		}
	}
	return nil, fmt.Errorf("未能获得有效的建造参数，请换一种描述。")
}
func handleAI(w http.ResponseWriter, r *http.Request, path string) {
	if strings.TrimSpace(os.Getenv("OPENAI_API_KEY")) == "" {
		reply(w, result{Detail: "请设置 OPENAI_API_KEY 并重启 UKS。"})
		return
	}
	var in aiInput
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 9<<20)).Decode(&in) != nil || strings.TrimSpace(in.Prompt) == "" || len(in.Prompt) > 8000 {
		reply(w, result{Detail: "输入过长或格式不完整。"})
		return
	}
	var out map[string]any
	var err error
	if path == "image" {
		out, err = imageAI(r.Context(), in)
	} else {
		out, err = planAI(r.Context(), in)
	}
	if err != nil {
		reply(w, result{Detail: err.Error()})
		return
	}
	reply(w, out)
}
