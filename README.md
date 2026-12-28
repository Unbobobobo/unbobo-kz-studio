# Unbobo KZ Studio V1.75

Unbobo KZ Studio（UKS）是一款面向 Counter-Strike 1.6 的独立 GoldSrc 地图编辑器。它保留三视图和 J.A.C.K. 常用工作习惯，并提供 3D 建造、KZ 地图增强、MAP/RMF/JMF/WAD 兼容、VHLT 外部编译、RES 检查和可选 AI/API。

UKS is an independent GoldSrc map editor for Counter-Strike 1.6. It has KZ mapping tools, 3D editing and optional AI/API integrations.

## V1.75

[Windows x64 公开版下载](https://github.com/Unbobobobo/unbobo-kz-studio/releases/download/v1.75/UKS-1.75-Public-Windows-x64.zip) · [更新说明与源码](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.75) · [历代版本记录](version%20data.txt)

完整解压 ZIP 后运行 **UKS.exe**。本版为 Windows x64 预发布版。

- **3D 点实体**。选择「点实体」，单击固体表面放置，再短按右键修改类别和属性。`cycler_sprite` 支持 MDL 模型和 SPR 精灵。
- **双图编辑**。在「文件 → 打开」同时选择两张源图。用 Ctrl+C 复制选区，Ctrl+Tab 切换地图，Ctrl+V 粘贴。两张地图各自保存和撤销。
- **联动墙**。按 5 画折线，选择「连续墙」或「道路」，通过「沿顶边加墙」生成上层墙。保存为 `.uks.json` 后可以继续编辑路径。

Place point entities directly on 3D brush faces, choose MDL or SPR files for `cycler_sprite`, and copy selections between two map tabs. Press 5 to draw a wall or road and attach a second wall along its top edge. Save the UKS project to keep the path editable.

## 导出 OBJ + MTL

在「检查与发布 → 导出 OBJ + MTL」选一次位置，UKS 会把同名的 OBJ 和 MTL 放进一个新文件夹。需要同时导出当前工程已加载的贴图时，可勾选「同时导出 PNG 贴图」。在外部三维软件导入 OBJ 时，请保留同目录的 MTL 和随附的 textures 文件夹。

Choose **Export OBJ + MTL** from **Check & Publish**. UKS saves the matching files in one folder. Enable **Include PNG textures** to include loaded textures. Keep the files together when importing the OBJ.

顶栏“界面说明”会按原工具名显示新位置，并可打开操作帮助。常用编辑工具留在第二工具栏，低频工具按工作流归入文件、编辑、视图、建造、地图、纹理、智能建造和检查与发布。

## 公开版说明

公开版不包含 VHLT、原始 LIDU WAD、个人收款信息或个人地图资源。示例地图 `ubo_hb_lidu` 使用 UKS 自有程序生成的替代纹理，如已拥有原 WAD，可通过“纹理 → 导入 WAD”在本机载入。

需要 BSP 编译时，请从 [VHLT V34 上游发行页](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)另行下载并按其许可配置。

## 构建

需要 Node.js 22.2+（含 npm）和 Go 1.24+。先安装锁定的开发依赖，再构建。

```text
npm ci
node build-webview.cjs
```

构建结果位于 `public/`，公开构建不包含 VHLT。Windows 需要 [Microsoft WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download)。

## 许可

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。第三方组件和示例资料见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE_NOTES.md](LICENSE_NOTES.md)。

## 验证范围

本版已通过 TypeScript 类型检查、JavaScript 和 Go 测试、双图编辑与 3D 操作回归，以及 Windows x64 交叉构建。已在 macOS 上用 VHLT 编译测试地图，Windows 真机与 CS 1.6 游戏内验证仍待完成。

UKS 与 J.A.C.K.、Valve Hammer Editor 无官方关联。欢迎通过 [Issues](https://github.com/Unbobobobo/unbobo-kz-studio/issues) 反馈问题，或参阅[贡献指南](CONTRIBUTING.md)参与开发。请不要上传 API 密钥或个人路径。
