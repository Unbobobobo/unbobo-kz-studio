package main

import (
	"context"
	"encoding/base64"
	"fmt"
	"strings"
)

// Accept inline pixels only. Never fetch a URL returned by a model or follow
// a remote redirect with a user's API key.
func vendorImage(ctx context.Context, cfg aiConfig, prompt string, pngBytes []byte) (string, error) {
	type obj = map[string]any
	ref := base64.StdEncoding.EncodeToString(pngBytes)
	auth := map[string]string{"Authorization": "Bearer " + cfg.Key}
	empty := fmt.Errorf("%s 未返回图片，请核对模型权限、图片格式或描述。", lookupService(cfg.Provider).Label)
	switch cfg.Provider {
	case "gemini":
		if !validModel(cfg.Model) {
			return "", fmt.Errorf("Gemini 模型 ID 无效。")
		}
		parts := []obj{{"text": prompt}}
		if ref != "" {
			parts = append(parts, obj{"inlineData": obj{"mimeType": "image/png", "data": ref}})
		}
		req := obj{"contents": []obj{{"role": "user", "parts": parts}}, "generationConfig": obj{"responseModalities": []string{"TEXT", "IMAGE"}, "imageConfig": obj{"aspectRatio": "1:1"}}}
		var out struct {
			Candidates []struct {
				Content struct {
					Parts []struct {
						Thought    bool
						InlineData struct{ MimeType, Data string }
					}
				}
			}
		}
		err := vendorPost(ctx, cfg, "https://generativelanguage.googleapis.com/v1beta/models/"+cfg.Model+":generateContent", map[string]string{"x-goog-api-key": cfg.Key}, req, &out)
		if err != nil {
			return "", err
		}
		for _, c := range out.Candidates {
			for _, part := range c.Content.Parts {
				if !part.Thought && strings.HasPrefix(part.InlineData.MimeType, "image/") && part.InlineData.Data != "" {
					return part.InlineData.Data, nil
				}
			}
		}
	case "minimax":
		if ref != "" {
			return "", fmt.Errorf("MiniMax 纹理仅支持文生图。图生图请选择 OpenAI、Gemini、Seedream 或 Qwen。")
		}
		req := obj{"model": cfg.Model, "prompt": prompt, "aspect_ratio": "1:1", "response_format": "base64", "n": 1}
		var out struct {
			Data struct {
				Images []string `json:"image_base64"`
			}
			Status struct {
				Code int `json:"status_code"`
			} `json:"base_resp"`
		}
		if err := vendorPost(ctx, cfg, "https://api.minimax.cn/v1/image_generation", auth, req, &out); err != nil {
			return "", err
		}
		if out.Status.Code != 0 {
			return "", fmt.Errorf("MiniMax 返回错误 %d，请检查密钥、额度和模型权限。", out.Status.Code)
		}
		if len(out.Data.Images) > 0 && out.Data.Images[0] != "" {
			return out.Data.Images[0], nil
		}
	case "seedream", "qwen":
		req := obj{"prompt": prompt, "response_format": "b64_json", "model": cfg.Model}
		endpoint := "https://ark.cn-beijing.volces.com/api/v3/images/generations"
		if cfg.Provider == "qwen" {
			endpoint = "https://dashscope.aliyuncs.com/compatible-mode/v1/images/generations"
			req["size"] = "1024x1024"
			req["n"] = 1
		} else {
			req["size"] = "2K"
		}
		if ref != "" {
			req["image"] = "data:image/png;base64," + ref
		}
		var out struct {
			Data []struct {
				B64 string `json:"b64_json"`
			}
		}
		if err := vendorPost(ctx, cfg, endpoint, auth, req, &out); err != nil {
			return "", err
		}
		if len(out.Data) > 0 && out.Data[0].B64 != "" {
			return out.Data[0].B64, nil
		}
	default:
		return "", fmt.Errorf("请选择支持生成纹理的服务商。")
	}
	return "", empty
}
