# Unbobo KZ Studio V1.74

## 导出 OBJ + MTL

- 在「检查与发布 → 导出 OBJ + MTL」选择一次位置，UKS 会在新文件夹中保存同名的 OBJ 和 MTL。OBJ 保留地图固体的网格、UV、法线和材质分组，Z 轴朝上。
- 默认导出两个文件。勾选「同时导出 PNG 贴图」，可把已加载的贴图一并写入 textures 文件夹，由 MTL 用相对路径引用。贴图缺失时仍会保留几何和材质名。
- 导入到 Blender 等三维软件时，打开 OBJ 并保留旁边的 MTL。附带 PNG 时，请将 textures 文件夹一起移动。OBJ 导出适用于墙体、地形和跳台等静态固体。

## 下载与验证

- 下载 **UKS-1.74-Public-Windows-x64.zip**，完整解压后运行 **UKS.exe**。如缺少运行时，请安装 [Microsoft WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/#download)。
- 开发者可下载 **UKS-1.74-GitHub-Source.zip**。构建步骤见 [BUILD.md](https://github.com/Unbobobobo/unbobo-kz-studio/blob/v1.74/BUILD.md)。
- 编译 BSP 时，请自行配置外部 VHLT。[VHLT V34 上游发行页](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)

本版是 Windows x64 预发布版。已在桌面开发环境导出示例地图并验证网格、UV、材质和 PNG 引用。Windows x64 交叉构建及自动化测试通过，Windows 真机验证仍待完成。

## English

Choose **Export OBJ + MTL** from **Check & Publish** to save matching files in one folder. The export includes static map geometry, UVs, normals, and material groups. Enable **Include PNG textures** to include loaded textures. Keep the OBJ, MTL and optional textures folder together when importing.

Extract the public Windows x64 ZIP and run **UKS.exe**. The app uses WebView2 Evergreen. Configure VHLT separately for BSP compilation.
