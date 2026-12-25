# Unbobo KZ Studio V1.69

UKS 的首个 GitHub 预发行版本。

- 移除俄语界面，保留简体中文和 English，并兼容旧版俄语设置迁移。
- 增加 MDL 模型 F6 实时受光预览。
- 增加 F7 编译 BSP 光照中的模型受光估算。
- 支持有效的 zhlt_copylight 目标。
- 修正 BSP 光照贴图边界读取误差。
- 内置 ubo_hb_lidu 保留地图几何、路线和机关，使用 UKS 生成的替代纹理。原始 WAD 不随附。
- 公开 Windows 构建不内置 VHLT，编译 BSP 时由使用者从 VHLT 上游下载。
- Windows 真机和 CS 1.6 游戏内试跳仍需要外部验证。
