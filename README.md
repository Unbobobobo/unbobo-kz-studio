# Unbobo KZ Studio V1.69

Unbobo KZ Studio（UKS）是一款面向 Counter-Strike 1.6 的独立 GoldSrc 地图编辑器。它支持三视图和 3D 直接建造、KZ 地图创作增强、MAP/RMF/JMF/WAD、FGD、VHLT 编译、RES 检查、资源打包和可选 AI API。

UKS is an independent GoldSrc map editor for Counter-Strike 1.6, with KZ mapping tools and offline editing.

## 当前状态

Windows x64 版使用系统 WebView2，在独立窗口中运行。完整解压发行 ZIP 后双击 UKS.exe。编辑、保存和本地辅助建造可离线使用。

UKS 与 J.A.C.K.、Valve Hammer Editor 无官方关联。项目参考经典 GoldSrc 制图工作流程，未使用这些编辑器的源码。

## 本地构建

需要 Node.js 22.2+ 和 Go 1.24+。

    node build-webview.cjs

构建结果在 public/。该构建不包含 VHLT。首次构建会运行 JavaScript 和 Go 测试。

Windows 版使用 Wails 和系统 Microsoft Edge WebView2 Runtime。缺少运行时，请从微软官方页面安装 Evergreen Runtime。

[Microsoft WebView2 Runtime 下载](https://developer.microsoft.com/microsoft-edge/webview2/#download)

需要生成 BSP 时，请从 VHLT V34 上游发行页另行下载并遵守其许可条款。UKS 不在这个公开候选中分发 VHLT。

[VHLT V34 发行页](https://github.com/twhl-community/VHLT-V34/releases/tag/V34)

更完整的构建、测试和兼容性说明见 BUILD.md，完整中文使用手册见 README.txt，历史更新见 version data.txt。

## 功能范围

- CS 1.6 普通地图和 KZ 增强模式
- 三视图、3D 视口建造、切割、顶点编辑、CSG 挖孔和选区变换
- 基础实体、func_detail、FGD、KZ 起终点、回传、落点和 Bhop 跳台
- MAP、RMF、JMF、UKS JSON 和 WAD
- F5 近似试跳、F6 实时光照、F7 VHLT 编译光照与模型受光估算
- 本地文字建造、参考图建造、地形和岩壁工具
- 可选的多服务商 AI/API 接入
- BSP、RES、资源引用和投稿 ZIP 静态检查

AI/API 不是离线制图的必要条件。API 请求由使用者主动配置和发起，可能产生服务商费用。

## 已知验证范围

V1.69 已完成离线 JavaScript、Go、格式回读、Windows x64 交叉构建、本机 VHLT 编译和 macOS 开发环境回归。Windows 真机、不同 Windows WebView2 环境和 CS 1.6 游戏内试跳仍需要外部测试。F5 是近似物理预览，F7 对 MDL 的受光是基于 BSP 地面样本的估算，不能代替游戏内最终检查。

## 示例资料

默认示例保留 Unbobo 制作的 ubo_hb_lidu 地图、跳台和路线。公开版用 UKS 生成的同名替代纹理，保留原贴图坐标。颜色、图案和标牌外观会与原图不同。原始 WAD 不随公开源码或成品分发。已有原 WAD 的作者可以用“导入 WAD”在本机覆盖同名材质。

## 许可

UKS 自有源码采用 [GPL-3.0-only](LICENSE)。分发修改后的 UKS 时，应遵守 GPL 并向接收者提供对应源码。

第三方组件和地图素材见[第三方组件与示例资料](THIRD_PARTY_NOTICES.md)及[许可说明](LICENSE_NOTES.md)。

## 贡献和问题反馈

贡献方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。Bug 和功能建议模板位于 .github/ISSUE_TEMPLATE/。请不要在 Issue、日志或截图中粘贴 API Key、个人地图资源或完整本机路径。
