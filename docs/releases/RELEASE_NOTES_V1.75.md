# Unbobo KZ Studio V1.75

## 3D 点实体

- 在「点实体」模式下，单击 3D 视口里的固体表面即可创建实体，斜面也能直接取点。短按右键点选实体，可修改类别和属性。按住右键仍可飞行。
- 内置 `cycler_sprite`，可从属性窗口选择 MDL 模型或 SPR 精灵。选择游戏资源目录内的文件时，UKS 会尝试填入相对路径。

## 两张地图之间复制

在「文件 → 打开」里同时选择两张源图，也可以用「文件 → 在另一标签打开…」保留当前图。每个窗口最多打开两张地图，各自保留视角、选区、撤销记录和保存位置。

选中旧图里的一组跳台，按 Ctrl+C，接着按 Ctrl+Tab 切到新图。指向目标位置按 Ctrl+V，或按 Ctrl+Shift+V 保留原坐标。右键菜单也能完成复制和粘贴。

## 沿折线建道路与联动墙

按 5 画出路径，选择「道路」或「连续墙」，再用「沿顶边加墙」添加一层墙。开放路径可选左沿或右沿，闭合路径可选内沿或外沿。上层默认使用 `SKY`，可调整高度、厚度和贴图。

拖动底层节点，两层会一起更新。按 Enter 确认，Ctrl+Z 可整组撤销。请保留 `.uks.json` 以便继续调整路径。MAP、JMF 和 RMF 保存生成的固体。

## 下载与验证

- Windows 用户请下载 **UKS-1.75-Public-Windows-x64.zip**，完整解压后运行 **UKS.exe**。如缺少运行时，请安装 [Microsoft WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/#download)。
- 生成 BSP 需要单独配置外部 VHLT。[VHLT V34 上游发行页](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)
- 开发者可下载 **UKS-1.75-GitHub-Source.zip**。[构建指南](https://github.com/Unbobobobo/unbobo-kz-studio/blob/v1.75/BUILD.md)

本版为 Windows x64 预发布版。TypeScript 类型检查、JavaScript 与 Go 测试、桌面交互回归和交叉构建均已通过。已在 macOS 上使用 VHLT 编译测试地图。Windows 真机上的 WebView2 交互和 CS 1.6 游戏内试跳仍待验证。

## English

- Click a brush face in 3D to place a point entity. Right-click the point to change its class or properties. The `cycler_sprite` picker accepts MDL models and SPR sprites.
- Open up to two maps, copy with Ctrl+C, switch tabs with Ctrl+Tab, and paste with Ctrl+V. Ctrl+Shift+V keeps the original coordinates. Each tab has its own save destination and undo history.
- Press 5 to draw a road or wall, then attach one wall to its top edge. Moving the base path updates both layers. Save the `.uks.json` project to keep the path editable.

Extract **UKS-1.75-Public-Windows-x64.zip** and run **UKS.exe**. This prerelease uses WebView2 Evergreen and an external VHLT installation for BSP compilation. Native Windows and in-game testing are still pending.
