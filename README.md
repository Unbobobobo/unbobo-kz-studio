# UKS V1.1.5 evo · 历史归档

基础实体与 3D 取点

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- “基础实体”可通过 Ctrl+Shift+T 打开。多选平台后，一次绑定为各自独立的下沉跳台，也能批量调整速度、复位等待和保留厚度。Ctrl+T 保留原有的合并绑定操作。
- 起点和终点沿用 ubo_hb_lidu 的按钮设置，识别已有计时按钮并可定位。回传区可连接已有落点，也可与新落点一次配对。
- 通过 3D 视口放置回传落点和点光源，支持调整离面距离、坐标、朝向、灯光颜色及亮度。可再次选中点实体编辑。
- 地图检查增加回传目标、灯光参数、计时重复和下沉行程提示。修改已有独立实体保留原有分组和额外键值。整批操作可撤销和重做。

## 归档说明

以历史源码 UKS-1.1.5-evo-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
