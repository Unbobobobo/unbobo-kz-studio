# UKS V1.1.4 evo · 历史归档

3D 材质刷与折线建造

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 按 4 在 3D 视口直接取材、点涂或连续拖刷。Alt 取材，Shift 起笔刷整块。支持保留 UV、单面贴合、沿共面和相邻折角续贴，整笔可撤销。
- 按 5 点出路线，按中心间距连续布置平台和立柱，也可沿折线拉出连续墙。支持逐件升降、按路线转向、反向铺设和墙体闭合。
- 在 3D 拖动节点，或在侧栏输入坐标、插点和删点。四个视口同步显示预览，确认前检查尺寸、转角、越界和实心固体穿插。
- 折线预览可逐步撤销和重做。确认后生成独立世界固体，整批一次撤销。材质刷和折线模式下双击材质库只选材，防止误改原选区。

## 归档说明

以历史源码 UKS-1.1.4-evo-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
