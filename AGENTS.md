# UKS 仓库协作

Unbobo KZ Studio（GoldSrc 地图编辑器）。本文件只保留「省上下文 + 防误操作」的硬规则；详细约定按需读 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)、[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)、[CONTRIBUTING.md](CONTRIBUTING.md)。

## 省 token 的读文件规则（重要）

- **禁止整读大文件与构建产物**：`UKS.html`(3 MB)、`README.txt`(107 KB)、`BUILD.md`(45 KB)、`public/UKS.exe`(14 MB)、`.qa-norm/`、`launcher/uks_windows_amd64.syso`、`third_party/`、`web/i18n/*.json`。需要内容时用 `rg -n "关键词" <路径>` 或 `sed -n '起始,结束p' <路径>` 定位。
- 不要对 `tests/`、`qa/`、`public/`、`orig/` 做全目录遍历或批量 `cat`；先列目录，再按文件名精确读取。
- 运行 `node testall.js`、`node scripts/check-public.cjs` 等验证命令时只取尾部摘要（如 `| tail -20`），不要把整段日志塞进上下文。
- `UKS.html`、图标、EXE 由构建生成，不要手工修改，也不要整读。

## 任务 → 文件导航

- `web/ui/` 管界面与编辑事务，`web/core/` 管算法与格式，`web/bridge/` 管桌面通信。样式和词条在 `web/styles/` 与 `web/i18n/`。
- `web/modules.cjs` 登记前端源码和加载顺序。`boot.js` 装配核心，`make.js` 生成页面，`build-webview.cjs` 构建 Windows 程序。
- 根目录 Go 文件负责本机文件、备份、偏好、编译和 API，对应回归在 `*_test.go`。
- 定位具体行为优先查 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 的分工表，不要全仓搜索。

## 修改与验证

- 一次只做一个可验收改动。复用现有入口、编辑事务和格式，新增核心计算通过参数接收数据和依赖。
- 新的独立计算模块优先采用严格 TypeScript，放在 `web/core/typed/` 并登记到 `web/modules.cjs` 的 `typedCore`。迁移既有模块时保留它的调用接口。
- 新克隆和锁文件更新后运行 `npm ci`。`npm run typecheck` 检查类型，`node testall.js` 同时检查类型和 JavaScript 行为，`node build-webview.cjs` 完成页面生成、Go 测试和 Windows x64 构建。
- 改界面时检查中英文、受影响的快捷键和取消行为。涉及工程、撤销、编译或导出时用既有文件回归，并记录实际验证的平台。
- 新克隆运行 `git config --local core.hooksPath .githooks`。提交前用 `node scripts/check-public.cjs` 检查暂存区，提交后可用 `node scripts/check-public.cjs HEAD` 检查该提交的源码树。

## Git 边界与发布纪律

- **在 UKS 仓库根目录工作**。执行 Git 写入前用 `git rev-parse --show-toplevel` 核对当前仓库，只暂存与任务有关的文件。
- 禁止提交 API Key、个人路径、`uks-preferences.json`、`paths.ini`、`desktop/uks.png`、VHLT/EXE/游戏资源；发布前按 [GITHUB_UPLOAD_CHECKLIST.md](GITHUB_UPLOAD_CHECKLIST.md) 核对。
- `git push` 属于发布操作，须用户明确确认；备份与回退见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。
