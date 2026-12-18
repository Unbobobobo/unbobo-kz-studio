// Planning requests use pinned official endpoints. Only the final JSON answer
// is passed to the existing local schema and geometry validators.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

var planModelSegment = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`)

func planJSON(text string) (string, error) {
	const fence = "```"
	text = strings.TrimSpace(text)
	// Some compatible models include a separate leading reasoning section.
	if strings.HasPrefix(text, "<think>") {
		if _, answer, ok := strings.Cut(text, "</think>"); ok {
			text = strings.TrimSpace(answer)
		}
	}
	if strings.HasPrefix(text, fence) && strings.HasSuffix(text, fence) {
		lang, body, ok := strings.Cut(text, "\n")
		if ok && (strings.TrimSpace(lang) == fence || strings.EqualFold(strings.TrimSpace(lang), fence+"json")) {
			text = strings.TrimSpace(strings.TrimSuffix(body, fence))
		}
	}
	if len(text) == 0 || len(text) > 64<<10 || text[0] != '{' || !json.Valid([]byte(text)) {
		return "", fmt.Errorf("模型没有返回完整的 JSON 建造方案。请简化描述，或选择支持结构化输出的模型。")
	}
	return text, nil
}

func vendorPlan(ctx context.Context, cfg aiConfig, instructions, prompt, uri string, schema map[string]any) (string, error) {
	type obj = map[string]any
	const prefix = "data:image/png;base64,"
	if uri != "" && (!strings.HasPrefix(uri, prefix) || len(uri) == len(prefix)) {
		return "", fmt.Errorf("规划参考图只接受本地处理后的 PNG。")
	}
	data := strings.TrimPrefix(uri, prefix)
	raw, err := json.Marshal(schema)
	if err != nil {
		return "", fmt.Errorf("无法构建规划格式。")
	}
	instructions += " Return exactly one valid JSON object matching this JSON Schema. No Markdown, comments, or surrounding text. " + string(raw)
	var answer strings.Builder
	incomplete := fmt.Errorf("规划未完成。请减少构件数量或缩短描述后重试。")
	switch cfg.Provider {
	case "claude":
		parts := []obj{}
		if uri != "" {
			parts = append(parts, obj{"type": "image", "source": obj{"type": "base64", "media_type": "image/png", "data": data}})
		}
		parts = append(parts, obj{"type": "text", "text": prompt})
		body := obj{"model": cfg.Model, "system": instructions, "max_tokens": 8192, "messages": []obj{{"role": "user", "content": parts}}}
		var out struct {
			Stop    string `json:"stop_reason"`
			Content []struct{ Type, Text string }
		}
		if err := vendorPost(ctx, cfg, "https://api.anthropic.com/v1/messages", map[string]string{"x-api-key": cfg.Key, "anthropic-version": "2023-06-01"}, body, &out); err != nil {
			return "", err
		}
		if out.Stop != "" && out.Stop != "end_turn" && out.Stop != "stop_sequence" {
			return "", incomplete
		}
		for _, p := range out.Content {
			if p.Type == "text" {
				answer.WriteString(p.Text)
			}
		}
	case "gemini":
		if !planModelSegment.MatchString(cfg.Model) {
			return "", fmt.Errorf("Gemini 模型 ID 只能包含字母、数字、点、短横线和下划线。")
		}
		parts := []obj{}
		if uri != "" {
			parts = append(parts, obj{"inlineData": obj{"mimeType": "image/png", "data": data}})
		}
		parts = append(parts, obj{"text": prompt})
		body := obj{"systemInstruction": obj{"parts": []obj{{"text": instructions}}}, "contents": []obj{{"role": "user", "parts": parts}}, "generationConfig": obj{"responseMimeType": "application/json", "responseJsonSchema": schema}}
		var out struct {
			Candidates []struct {
				FinishReason string
				Content      struct {
					Parts []struct {
						Text    string
						Thought bool
					}
				}
			}
		}
		if err := vendorPost(ctx, cfg, "https://generativelanguage.googleapis.com/v1beta/models/"+cfg.Model+":generateContent", map[string]string{"x-goog-api-key": cfg.Key}, body, &out); err != nil {
			return "", err
		}
		if len(out.Candidates) == 0 {
			return "", incomplete
		}
		c := out.Candidates[0]
		if c.FinishReason != "" && c.FinishReason != "STOP" {
			return "", incomplete
		}
		for _, p := range c.Content.Parts {
			if !p.Thought {
				answer.WriteString(p.Text)
			}
		}
	default:
		endpoint := map[string]string{
			"deepseek": "https://api.deepseek.com/chat/completions",
			"minimax":  "https://api.minimax.cn/v1/chat/completions",
			"doubao":   "https://ark.cn-beijing.volces.com/api/v3/chat/completions",
			"kimi":     "https://api.moonshot.cn/v1/chat/completions",
			"qwen":     "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
		}[cfg.Provider]
		if endpoint == "" {
			return "", fmt.Errorf("当前服务不支持建造规划。")
		}
		var content any = prompt
		if uri != "" {
			content = []obj{{"type": "image_url", "image_url": obj{"url": uri}}, {"type": "text", "text": prompt}}
		}
		body := obj{"model": cfg.Model, "messages": []obj{{"role": "system", "content": instructions}, {"role": "user", "content": content}}, "stream": false}
		var out struct {
			Choices []struct {
				Finish  string `json:"finish_reason"`
				Message struct{ Content string }
			}
		}
		if err := vendorPost(ctx, cfg, endpoint, map[string]string{"Authorization": "Bearer " + cfg.Key}, body, &out); err != nil {
			return "", err
		}
		if len(out.Choices) == 0 || (out.Choices[0].Finish != "" && out.Choices[0].Finish != "stop") {
			return "", incomplete
		}
		answer.WriteString(out.Choices[0].Message.Content)
	}
	return planJSON(answer.String())
}
