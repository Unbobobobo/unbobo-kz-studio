# Unbobo KZ Studio V1.72

Unbobo KZ Studio（UKS）是一款面向 Counter-Strike 1.6 的独立 GoldSrc 地图编辑器。它保留三视图和 J.A.C.K. 常用工作习惯，并提供 3D 建造、KZ 地图增强、MAP/RMF/JMF/WAD 兼容、VHLT 外部编译、RES 检查和可选 AI/API。

UKS is an independent GoldSrc map editor for Counter-Strike 1.6. It has KZ mapping tools, 3D editing and optional AI/API integrations.

## V1.72

[下载 Windows x64 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/download/v1.72/UKS-1.72-Public-Windows-x64.zip) · [更新说明与源码](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.72) · [历代版本记录](version%20data.txt)

完整解压 ZIP，运行 UKS.exe。V1.72 针对取消文件选择后意外退出的问题调整了选图与关闭流程。在纹理工坊取消选择时，原面板、裁切和待处理图片会保留。可直接重选图片，已做的地图修改仍可撤销。

Windows users can download the public x64 ZIP above, extract it and run UKS.exe. This pre-release addresses unintended exits when dismissing a file picker.

顶栏“界面说明”会按原工具名显示新位置，并可打开操作帮助。常用编辑工具留在第二工具栏，低频工具按工作流归入文件、编辑、视图、建造、地图、纹理、智能建造和检查与发布。

## 公开版说明

公开版不包含 VHLT、原始 LIDU WAD、个人收款信息或个人地图资源。示例地图 `ubo_hb_lidu` 使用 UKS 自有程序生成的替代纹理，如已拥有原 WAD，可通过“纹理 → 导入 WAD”在本机载入。

需要 BSP 编译时，请从 [VHLT V34 上游发行页](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)另行下载并按其许可配置。

## 构建

需要 Node.js 22.2+ 和 Go 1.24+。

```text
node build-webview.cjs
```

构建结果位于 `public/`，公开构建不包含 VHLT。Windows 需要 [Microsoft WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download)。

## 许可

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。第三方组件和示例资料见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE_NOTES.md](LICENSE_NOTES.md)。

## 验证范围

本版已通过 JavaScript 和 Go 测试、菜单回归、文件选择取消与重试测试，以及 Windows x64 交叉构建。原生 WebView 在 macOS 开发环境中用模拟选择结果验证。Windows 真机上的原始闪退和 CS 1.6 游戏内试跳仍待复核。

UKS 与 J.A.C.K.、Valve Hammer Editor 无官方关联。欢迎通过 [Issues](https://github.com/Unbobobobo/unbobo-kz-studio/issues) 反馈问题，或参阅[贡献指南](CONTRIBUTING.md)参与开发。请不要上传 API 密钥或个人路径。
