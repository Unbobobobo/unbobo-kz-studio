# UKS V0.8 · 历史归档

三视图与地图编辑

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 新增三视图和 3D 视口，支持从空白地图起步、绘制固体、切割、顶点编辑、挖孔和实体绑定。
- 支持导入常见 MAP、JMF、RMF 和 WAD 文件，提供 FGD 实体定义、天空墙、地图检查和 KZ 速查。
- 新增文字建造预览和纹理工坊，可从描述或参考图制作 WAD3 纹理。
- 可直接将当前地图或所选源文件编译为 BSP，并为游戏生成独立的试跳副本。

## 归档说明

以历史源码 UKS-0.8-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留早期的本机服务和浏览器界面。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    build.cmd

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
