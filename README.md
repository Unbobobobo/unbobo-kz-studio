# UKS V1.1.0 evo · 历史归档

岩石化与快速建模

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 选中的固体可生成碎裂、层状、块状或峭壁外形，并可保留完整落脚面。
- 新增多段切割、倒角、面内缩、阵列复制和 3D 拖面推拉。部分操作也可用文字指定。
- 智能吸附支持顶点、边中点、边和面中心，方便对齐相邻结构。

## 归档说明

以历史源码 UKS-1.1.0-evo-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
