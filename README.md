# UKS V1.1.3 evo · 历史归档

3D 轮廓、顶点与切割

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 在 3D 视口按 1，沿地面、墙面或斜面逐点画轮廓，闭合后拉出厚度。凹形自动拆成凸固体，支持一次撤销。
- 按 2 拖动单个顶点或整条边，支持 XY 水平移动、Z 高度调整和 Shift 临时升降。
- 按 3 在固体表面拖线或点两次切割。可微调切线、预览保留侧，保留原面纹理、实体归属和分组。
- 放大 3D 后，方块、轮廓、顶点和切割可直接在透视视口操作。四视图保留二维工具，较窄的 3D 视口将新增工具收进“编辑”菜单。

## 归档说明

以历史源码 UKS-1.1.3-evo-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
