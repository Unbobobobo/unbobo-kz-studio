# UKS 仓库协作

Unbobo KZ Studio（GoldSrc 地图编辑器）。本文件只保留「省上下文 + 防误操作」的硬规则；详细约定按需读 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)、[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)、[CONTRIBUTING.md](CONTRIBUTING.md)。

## 省 token 的读文件规则（重要）

- **禁止整读大文件与构建产物**：`UKS.html`(3 MB)、`README.txt`(107 KB)、`BUILD.md`(45 KB)、`public/UKS.exe`(14 MB)、`.qa-norm/`、`launcher/uks_windows_amd64.syso`、`third_party/`、`web/i18n/*.json`。需要内容时用 `rg -n "关键词" <路径>` 或 `sed -n '起始,结束p' <路径>` 定位。
- 不要对 `tests/`、`qa/`、`public/`、`orig/` 做全目录遍历或批量 `cat`；先列目录，再按文件名精确读取。
- 运行 `node testall.js`、`node scripts/check-public.cjs` 等验证命令时只取尾部摘要（如 `| tail -20`），不要把整段日志塞进上下文。
- `UKS.html`、图标、EXE 由构建生成，不要手工修改，也不要整读。

## 任务 → 文件导航

- 界面/菜单/弹窗：`web/ui/`；核心计算（OBJ/MAP/WAD 等）：`web/core/`；样式：`web/styles/`；多语言：`web/i18n/`。
- 脚本加载顺序：`boot.js`；界面脚本合并作用域：`make.js`；前端打包：`build-webview.cjs`。
- Go 桌面层：仓库根目录 `*.go`（文件服务、备份、偏好、Webview 等），对应 `*_test.go`。
- 定位具体行为优先查 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 的分工表，不要全仓搜索。

## 修改与验证

- 一次只做一个可验收改动；按影响范围执行：
  - `node make.js`（资源/构建相关）
  - `node testall.js`（JavaScript 测试）
  - `go test -tags webview,desktop,production,wv2runtime.error .`（Go，需已安装 Go）
  - `node build-webview.cjs`（完整构建）
- 提交前 `node scripts/check-public.cjs`（`.githooks/pre-commit` 已启用，检查暂存区）；`node scripts/check-public.cjs HEAD` 检查提交。
- 改界面时同步检查简体中文与 English；涉及工程读写、撤销、编译或导出时附回归验证。

## Git 边界与发布纪律

- **在 UKS 仓库根目录工作**。执行 Git 写入前用 `git rev-parse --show-toplevel` 核对当前仓库，只暂存与任务有关的文件。
- 禁止提交 API Key、个人路径、`uks-preferences.json`、`paths.ini`、`desktop/uks.png`、VHLT/EXE/游戏资源；发布前按 [GITHUB_UPLOAD_CHECKLIST.md](GITHUB_UPLOAD_CHECKLIST.md) 核对。
- `git push` 属于发布操作，须用户明确确认；备份与回退见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。
