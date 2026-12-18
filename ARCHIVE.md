# UKS V1.66 · 历史归档

快捷键兼容与菜单整理

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 修正带 Alt 的退格键误删选区。Alt+Backspace 撤销，Alt+Shift+Backspace 重做。
- 增加 J.A.C.K. 键位方案，兼容选择、方块、点实体、顶点、切割、单视图及细节固体相关快捷键，可切回 UKS 默认方案。
- 两种方案都支持快捷键新建、全选可见对象、地图检查、恢复四视图和隔离。F9 打开“生成 BSP”窗口，F5 继续用于即时试跳。
- 文件菜单增加保存，编辑菜单集中撤销、重做和剪贴板。右键增加“进阶操作”，两块跳台的间距调整和跳跃试算并列。
- 几何工具按用途归组，贴图工具移到材质库，天空盒和天空墙在地图菜单相邻。点实体、实体预设、固体转实体和实体管理按各自用途命名。

## 归档说明

以历史源码 UKS-1.66-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
