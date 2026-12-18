# UKS V1.68 · 历史归档

简体中文、英语和俄语

这是 UKS 历史版本的公开归档。日常制图推荐使用 [V1.69 公开版](https://github.com/Unbobobobo/unbobo-kz-studio/releases/tag/v1.69)。

## 当时的更新

- 欢迎页和“设置 → 语言”都可以切换界面语言，立即生效，自动保存。默认简体中文，兼容旧版偏好。三种语言均可离线使用。
- 菜单、工具提示、实体说明、材质与光照工具、KZ 速查、检查结果、编译提示和 UKS 文件窗口标题支持三语。长文本会随窗口宽度换行。
- 常用本地建造示例和 KZ 路线预设支持英文与俄文。支持俄语键盘布局下的建模快捷键。速查搜索与 TXT 导出适配当前语言。
- 切换语言时保留工程内容、个人输入和撤销记录。原始编译日志、外部资料、实体标识及作者署名保留原样。系统按钮由 Windows 控制。

## 归档说明

以历史源码 UKS-1.68-Source.zip 为底本。

保留作者示例 MAP、原贴图坐标和历史功能。示例外观使用 UKS 生成的同名纹理。原始 WAD、内置 VHLT 和个人收款图未随附。编译 BSP 需使用自己配置的 [VHLT V34](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)。旧手册中提到的随包工具和安装路径以本归档说明为准。

本条目附有重新构建的 Windows x64 ZIP。 Windows 真机与 CS 1.6 游戏内试跳未在此次归档中复测。

## 构建入口

    node build-webview.cjs

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。[第三方组件和示例](THIRD_PARTY_NOTICES.md)。
