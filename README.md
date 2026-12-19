# Unbobo KZ Studio V1.71

Unbobo KZ Studio（UKS）是一款面向 Counter-Strike 1.6 的独立 GoldSrc 地图编辑器。它保留三视图和 J.A.C.K. 常用工作习惯，并提供 3D 建造、KZ 地图增强、MAP/RMF/JMF/WAD 兼容、VHLT 外部编译、RES 检查和可选 AI/API。

UKS is an independent GoldSrc map editor for Counter-Strike 1.6. It has KZ mapping tools, 3D editing and optional AI/API integrations.

## V1.71

本版主要整理界面入口。顶栏“界面说明”会按原工具名显示新位置，并可打开操作帮助。常用编辑工具留在第二工具栏，低频工具按工作流归入文件、编辑、视图、建造、地图、纹理、智能建造和检查与发布。

Windows x64 版使用系统 WebView2，在独立窗口中运行。编辑、保存、离线建造和本地检查不需要 API。

## 公开版说明

公开版不包含 VHLT、原始 LIDU WAD、个人收款信息或个人地图资源。示例地图 `ubo_hb_lidu` 使用 UKS 自有程序生成的替代纹理，原始纹理可由作者在本机通过“导入 WAD”载入。

需要 BSP 编译时，请从 [VHLT V34 上游发行页](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)另行下载并按其许可配置。

## 构建

需要 Node.js 22.2+ 和 Go 1.24+。

```text
node build-webview.cjs
```

构建结果位于 `public/`，公开构建不包含 VHLT。Windows 需要微软官方 WebView2 Evergreen Runtime。

## 许可

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。第三方组件和示例资料见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE_NOTES.md](LICENSE_NOTES.md)。

## 验证范围

V1.71 已完成离线 JavaScript、Go、格式回读、菜单回归、本机 VHLT 编译和 macOS 开发环境回归。Windows 真机、不同 WebView2 环境和 CS 1.6 游戏内试跳仍需外部测试。

欢迎提交 Issue 和 Pull Request。请不要在 Issue、日志或截图中粘贴 API Key、个人地图资源或完整本机路径。
