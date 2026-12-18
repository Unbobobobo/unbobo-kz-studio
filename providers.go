// API secrets live in the local process. Only explicitly constructed public
// fields are serialized. There is no configurable URL or cross-vendor fallback.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
)

type aiConfig struct {
	Provider string
	Model    string
	Key      string `json:"-"`
}
type service struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Plan   string `json:"plan"`
	Image  string `json:"image"`
	Env    string `json:"env"`
	Host   string `json:"host"`
	Portal string `json:"portal"`
}

var catalog = []service{
	{"openai", "OpenAI", "gpt-5-mini", "gpt-image-2", "OPENAI_API_KEY", "api.openai.com", "https://platform.openai.com/api-keys"},
	{"claude", "Claude", "claude-sonnet-4-6", "", "ANTHROPIC_API_KEY", "api.anthropic.com", "https://platform.claude.com/"},
	{"gemini", "Gemini", "gemini-3.6-flash", "gemini-3.1-flash-image", "GEMINI_API_KEY", "generativelanguage.googleapis.com", "https://aistudio.google.com/apikey"},
	{"deepseek", "DeepSeek", "deepseek-flash", "", "DEEPSEEK_API_KEY", "api.deepseek.com", "https://platform.deepseek.com/api_keys"},
	{"minimax", "MiniMax", "MiniMax-M4", "image-01", "MINIMAX_API_KEY", "api.minimax.cn", "https://platform.minimax.cn/"},
	{"doubao", "豆包", "doubao-seed-2-0-lite-260428", "", "ARK_API_KEY", "ark.cn-beijing.volces.com", "https://console.volcengine.com/ark/"},
	{"seedream", "Seedream", "", "doubao-seedream-5-0-260128", "ARK_API_KEY", "ark.cn-beijing.volces.com", "https://console.volcengine.com/ark/"},
	{"kimi", "Kimi", "kimi-k3.1-pro", "", "MOONSHOT_API_KEY", "api.moonshot.cn", "https://platform.kimi.com/"},
	{"qwen", "Qwen", "qwen3-vl-plus", "qwen-image-3.0", "DASHSCOPE_API_KEY", "dashscope.aliyuncs.com", "https://bailian.console.aliyun.com/"},
}

func lookupService(id string) service {
	for _, v := range catalog {
		if id == v.ID {
			return v
		}
	}
	return service{}
}
func (v service) model(role string) string {
	if role == "plan" {
		return v.Plan
	}
	if role == "image" {
		return v.Image
	}
	return ""
}

type providerInput struct {
	Provider, Model, Key string
	Clear                bool
}
type providerRequest struct {
	Action      string
	Revision    uint64
	Plan, Image providerInput
}

var activeAI = struct {
	sync.Mutex
	session  map[string]aiConfig
	revision uint64
}{}

func configLocked(role string) aiConfig {
	if c, exists := activeAI.session[role]; exists {
		return c
	}
	prefix := "UKS_" + strings.ToUpper(role) + "_"
	id := strings.ToLower(setting(prefix+"PROVIDER", "openai"))
	v := lookupService(id)
	// An invalid environment choice must never silently use a different service.
	if v.model(role) == "" {
		return aiConfig{}
	}
	model := setting(prefix+"MODEL", v.model(role))
	if !validModel(model) {
		model = ""
	}
	return aiConfig{Provider: id, Model: model}
}
func validModel(s string) bool {
	return planModelSegment.MatchString(s) && !strings.HasPrefix(strings.ToLower(s), "sk-") && !strings.HasPrefix(s, "AIza") && !strings.Contains(s, "..")
}
func validKey(k string) bool {
	if len(k) > 4096 {
		return false
	}
	for _, r := range k {
		if r < 33 || r > 126 {
			return false
		}
	}
	return true
}
func resolveAI(c aiConfig) (aiConfig, string) {
	src := "session"
	if c.Key == "" {
		src = "environment"
		c.Key = strings.TrimSpace(os.Getenv(lookupService(c.Provider).Env))
	}
	if c.Key == "" || !validKey(c.Key) {
		src = "none"
		c.Key = ""
	}
	return c, src
}
func publicAILocked(role string) map[string]any {
	c, src := resolveAI(configLocked(role))
	return map[string]any{"provider": c.Provider, "model": c.Model, "ready": c.Key != "" && c.Model != "", "source": src}
}
func settingsLocked() map[string]any {
	return map[string]any{"OK": true, "catalog": catalog, "revision": activeAI.revision, "plan": publicAILocked("plan"), "image": publicAILocked("image")}
}
func hasAI() bool {
	activeAI.Lock()
	defer activeAI.Unlock()
	return publicAILocked("plan")["ready"] == true || publicAILocked("image")["ready"] == true
}
func requestedAI(role string, rev uint64) (aiConfig, error) {
	activeAI.Lock()
	defer activeAI.Unlock()
	if rev != activeAI.revision {
		return aiConfig{}, fmt.Errorf("AI 配置已在其他窗口更改。请重新打开“设置 → AI 与 API”，确认平台后再预览。")
	}
	c, _ := resolveAI(configLocked(role))
	if c.Model == "" || lookupService(c.Provider).model(role) == "" {
		return aiConfig{}, fmt.Errorf("请在“设置 → AI 与 API”中选择服务商并填写有效模型 ID。")
	}
	if c.Key == "" {
		return aiConfig{}, fmt.Errorf("请到“设置 → AI 与 API”填入 %s 密钥，或设置 %s 后重启。", lookupService(c.Provider).Label, lookupService(c.Provider).Env)
	}
	return c, nil
}
func newAIConfig(role string, in providerInput) (aiConfig, error) {
	prev := configLocked(role)
	v := lookupService(in.Provider)
	if v.model(role) == "" {
		return aiConfig{}, fmt.Errorf("此服务商不支持所选用途。")
	}
	c := aiConfig{v.ID, strings.TrimSpace(in.Model), strings.TrimSpace(in.Key)}
	if c.Model == "" {
		c.Model = v.model(role)
	}
	if !validModel(c.Model) {
		return aiConfig{}, fmt.Errorf("模型 ID 请填写平台提供的名称，限 128 位英文字母、数字、点、下划线和短横线。请勿填写网址或密钥。")
	}
	if !validKey(c.Key) {
		return aiConfig{}, fmt.Errorf("密钥含空格、换行或无效字符，请重新复制。")
	}
	if in.Clear {
		c.Key = ""
	} else if c.Key == "" && prev.Provider == c.Provider {
		c.Key = prev.Key
	}
	return c, nil
}
func serveProviders(w http.ResponseWriter, r *http.Request) {
	var q providerRequest
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
	dec.DisallowUnknownFields()
	if dec.Decode(&q) != nil || dec.Decode(new(any)) != io.EOF {
		reply(w, result{Detail: "配置格式无效，请检查输入长度。"})
		return
	}
	activeAI.Lock()
	defer activeAI.Unlock()
	switch q.Action {
	case "get":
	case "set":
		if q.Revision != activeAI.revision {
			reply(w, result{Detail: "其他窗口已更新配置，请关闭后重新打开。"})
			return
		}
		plan, e := newAIConfig("plan", q.Plan)
		if e != nil {
			reply(w, result{Detail: "建造规划 · " + e.Error()})
			return
		}
		texture, e := newAIConfig("image", q.Image)
		if e != nil {
			reply(w, result{Detail: "纹理生成 · " + e.Error()})
			return
		}
		for _, c := range []aiConfig{plan, texture} {
			for _, other := range []aiConfig{plan, texture, configLocked("plan"), configLocked("image")} {
				x, _ := resolveAI(other)
				if x.Key != "" && c.Model == x.Key {
					reply(w, result{Detail: "请勿把密钥填入模型 ID。"})
					return
				}
			}
		}
		activeAI.session = map[string]aiConfig{"plan": plan, "image": texture}
		activeAI.revision++
	default:
		reply(w, result{Detail: "未知配置操作。"})
		return
	}
	reply(w, settingsLocked())
}
func childEnvironment() []string {
	var clean []string
	omit := make(map[string]bool)
	for _, v := range catalog {
		omit[v.Env] = true
	}
	for _, pair := range os.Environ() {
		name, _, _ := strings.Cut(pair, "=")
		if !omit[strings.ToUpper(name)] {
			clean = append(clean, pair)
		}
	}
	return clean
}

func vendorPost(ctx context.Context, cfg aiConfig, endpoint string, headers map[string]string, body any, out any) error {
	raw, e := json.Marshal(body)
	if e != nil {
		return fmt.Errorf("无法准备 API 参数。")
	}
	return sendVendor(ctx, cfg, endpoint, "application/json", headers, bytes.NewReader(raw), out)
}

// Keep status codes available for contextual help. Never surface raw vendor
// error messages, which can echo user input or account details.
type vendorHTTPError struct {
	status  int
	message string
}

func (e *vendorHTTPError) Error() string { return e.message }

func sendVendor(ctx context.Context, cfg aiConfig, endpoint, contentType string, headers map[string]string, body io.Reader, out any) error {
	v := lookupService(cfg.Provider)
	req, e := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, body)
	if e != nil || v.ID == "" || req.URL.Scheme != "https" || req.URL.Host != v.Host || req.URL.User != nil || req.URL.RawQuery != "" || req.URL.Fragment != "" || !validModel(cfg.Model) || cfg.Key == "" || !validKey(cfg.Key) {
		return fmt.Errorf("请检查服务、模型与密钥配置。")
	}
	req.Header.Set("Content-Type", contentType)
	for k, s := range headers {
		req.Header.Set(k, s)
	}
	resp, e := aiClient.Do(req)
	if e != nil {
		return fmt.Errorf("无法连接 %s，或请求已超时。请检查网络。", v.Label)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		hint := map[int]string{400: "请检查模型、参数或参考图是否受支持。", 401: "请检查密钥。", 403: "请检查模型权限和服务地区。", 404: "请核对模型 ID 和服务地区。", 413: "图片或描述过大。", 422: "模型不接受当前参数或图片。", 429: "请检查额度和请求频率。"}[resp.StatusCode]
		if hint == "" {
			hint = "服务暂时不可用，请稍后重试。"
		}
		return &vendorHTTPError{resp.StatusCode, fmt.Sprintf("%s 返回 HTTP %d。%s", v.Label, resp.StatusCode, hint)}
	}
	const max = 32 << 20
	raw, e := io.ReadAll(io.LimitReader(resp.Body, max+1))
	if e != nil || len(raw) > max || json.Unmarshal(raw, out) != nil {
		return fmt.Errorf("%s 的响应过大或格式不正确。", v.Label)
	}
	return nil
}
