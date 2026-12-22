# Unbobo KZ Studio V1.73

Unbobo KZ Studio（UKS）是一款面向 Counter-Strike 1.6 的独立 GoldSrc 地图编辑器。它保留三视图和 J.A.C.K. 常用工作习惯，并提供 3D 建造、KZ 地图增强、MAP/RMF/JMF/WAD 兼容、VHLT 外部编译、RES 检查和可选 AI/API。

UKS is an independent GoldSrc map editor for Counter-Strike 1.6. It has KZ mapping tools, 3D editing and optional AI/API integrations.

## V1.73

[Windows x64 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/download/v1.73/UKS-1.73-Public-Windows-x64.zip) · [更新说明与源码](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.73) · [历代版本记录](version%20data.txt)

完整解压 ZIP 后运行 UKS.exe。在“纹理 → UPK 纹理库”可以用默认浏览器打开纹理首页。网站顶部的“模型”可切换到模型目录。下载 WAD 后，用“纹理 → 导入 WAD”加入当前工程。

From the Texture menu, open **UPK Texture Library** in your default browser. Use the site's **Models** tab to browse models. Import downloaded WAD files with **Texture → Import WAD**.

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

本版已通过 JavaScript 和 Go 测试、中英文菜单和键盘回归，以及 Windows x64 交叉构建。纹理库链接在桌面开发环境中验证了从菜单到原生打开网址的流程。

UKS 与 J.A.C.K.、Valve Hammer Editor 无官方关联。欢迎通过 [Issues](https://github.com/Unbobobobo/unbobo-kz-studio/issues) 反馈问题，或参阅[贡献指南](CONTRIBUTING.md)参与开发。请不要上传 API 密钥或个人路径。
