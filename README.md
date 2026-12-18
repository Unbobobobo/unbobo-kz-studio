# UKS UKS 初版 · 历史归档

KZ 路线工作台

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 内置 ubo_hb_lidu 编辑副本，支持俯视调整跳台、三维查看、测量板距和批量改点。
- 可用文字起草 Climb、Bhop、Slide 或综合路线，也可在参考图上描点排台。
- 支持保存 JSON 工程、编译试跳，并在地图下方设置朝向 −Z 的隐藏署名。

## 归档说明

以历史源码 UKS-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留早期的本机服务和浏览器界面。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node make.js
    go build -o UKS.exe studio.go

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
