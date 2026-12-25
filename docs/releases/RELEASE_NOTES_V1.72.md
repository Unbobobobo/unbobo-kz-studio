# Unbobo KZ Studio V1.72

## 取消选图后，继续在原面板编辑

针对用户反馈的“取消选择文件后 UKS 退出”，这一版调整了图片选择和主窗口退出流程。

- 在“纹理 → 图片制纹理”或“纹理工坊”选图时，点“取消”或按一次 Esc 会返回原面板。已加载的图片、裁切状态和描述会保留，可以重新选择同一张图。
- 参考图建造、组合建造、路线参考图、三视图底图和天空盒也使用同一套桌面选图流程。
- 打开地图、导入 WAD、另存工程和选择 VHLT 或资源目录时，取消不会覆盖原来的文件或路径。系统选择窗口打开期间，UKS 会拦截主窗口退出请求。

## 下载和使用

1. Windows 用户请下载 **UKS-1.72-Public-Windows-x64.zip**，完整解压到新目录，再运行 **UKS.exe**。如缺少运行时，请安装 [Microsoft WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/#download)。
2. 开发者请下载 **UKS-1.72-GitHub-Source.zip**。构建步骤见 [BUILD.md](https://github.com/Unbobobobo/unbobo-kz-studio/blob/v1.72/BUILD.md)。
3. 编辑地图和 F5 试跳无需编译器。生成 BSP 时，请自行下载 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)，在“设置 → BSP 编译器”中选择工具目录。公开版的 LIDU 示例使用程序生成的替代纹理。

## 测试与反馈

本版为 Windows x64 预发布版。已用模拟选择结果检查取消、重选、保存和撤销，并在 macOS 开发环境验证原生 WebView 与文件服务的配合。尚未在 Windows 真机上复现并确认原始闪退。若仍遇到退出，请在 [Issues](https://github.com/Unbobobobo/unbobo-kz-studio/issues) 留下 Windows 和 WebView2 版本、使用的菜单，以及当时点了取消、关闭还是按了 Esc。请隐去个人路径和密钥。

## English

V1.72 addresses reports of UKS exiting when a file picker is cancelled. Cancelling an image selection should keep the current panel, queue, crop and text in place. You can retry without reopening the editor. Open, save and folder dialogs also guard against unintended exits.

Download **UKS-1.72-Public-Windows-x64.zip**, extract the entire archive and run **UKS.exe**. The source archive is for developers. WebView2 is required. VHLT is separate and only needed to compile BSPs. Tests used simulated picker results and a macOS development WebView. The original Windows crash still needs confirmation on a Windows PC.
