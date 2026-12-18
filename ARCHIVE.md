# UKS V1.0 · 历史归档

编辑、编译与桌面操作

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 扩展几何变换、分组、实体路径和批量贴图，增加工程自动备份与恢复、JMF 和 RMF 导出。
- 增加单跳试算、编译诊断、BSP 与 ZIP 只读检查、RES 资源自查和 KZ 投稿打包。
- 新增独立桌面窗口、WASD 飞行与鼠标灵敏度设置，并加入红、黄、绿、蓝四种纯色皮肤。
- 建造规划和纹理生成可分别选择 API 提供方。本地文字建造扩展了中文数字、间距、升降和板厚等参数。

## 归档说明

以历史源码 UKS-1.0-TextBuild-Source.zip 为底本。以同版本最后的 TextBuild 桌面构建为底本。早先的普通版、API、Desktop 和 Skins 为 V1.0 中间构建。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
