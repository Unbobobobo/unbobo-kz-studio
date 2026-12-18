# UKS V1.1.2 evo · 历史归档

3D 表面建造与连续操作

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 按 R 在地面、墙面、斜面或天花板上画矩形，再拉出厚度。支持空白水平起面、网格与特征点吸附、精确尺寸输入和多视图预览。
- 按住 Shift 单击复用上一次尺寸。矩形越过所选面、与已有实心块穿插或超出坐标范围时会提示并阻止建造。
- Ctrl+Shift+D 重复平移、复制或旋转。先复制再调位置，可按同一步距和高差连续放置。
- 设置中可调整九种建模快捷键，支持冲突提示、交换和恢复默认。工具提示随设置更新。

## 归档说明

以历史源码 UKS-1.1.2-evo-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
