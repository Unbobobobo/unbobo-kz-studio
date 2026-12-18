# UKS V1.3 · 历史归档

即时试跳与光照预览

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 按 F5 从 3D 视角附近试跳，Shift+F5 从出生点出发。无需先保存或编译，按 Esc 返回原地继续编辑。试跳时保护地图和撤销记录，窗口失焦自动退出。
- 支持移动、蹲跳、慢走和空中加速，显示速度与跳跃次数。C 存点，V 读点，R 重置。可预览独立下沉跳台、普通回传和常用计时按钮。移动与碰撞采用本地近似模拟，极限动作仍需进游戏验证。
- 按 F6 在编辑、全亮和实时光照之间切换，试跳时也可使用。选中灯光可预览颜色与亮度，确认后写入并支持撤销。曝光仅影响预览。
- 按 F7 查看当前 BSP 的烘焙光照。缺少匹配结果时用 VHLT 编译副本，不复制到游戏。按 Home 跳至出生点，按住 Tab 对照全亮，松开恢复光照。

## 归档说明

以历史源码 UKS-1.3-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

源码保留 Electron 桌面实现。重建需原脚本指定的 Electron 运行时。此条目提供源码归档。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-desktop.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
