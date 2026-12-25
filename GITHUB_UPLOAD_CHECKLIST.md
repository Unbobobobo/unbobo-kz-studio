# GitHub 上架检查清单

## 仓库内容

- [ ] 确认仓库可见性和仓库名称。
- [ ] 确认作者账号和 Git 提交邮箱。
- [ ] 核对 UKS 自有源码的 GPL-3.0-only 许可及随包通知。
- [x] 作者确认可公开 `orig/ubo_hb_lidu.map`。原始 `lidu_edit.wad` 排除。
- [ ] 确认 `support.json` 保持空收款配置。
- [ ] 不提交 `public/`、`release/`、`distcache/`、个人配置或 VHLT 压缩包。

## 首次提交

只使用本干净快照的提交。此仓库的根提交须已排除原 WAD。旧候选的 Git 历史和发行 ZIP 仍含原纹理，不可上传。发布前核对 Git 的可达文件树及 Release ZIP。

## Release v1.74

- [ ] 创建标签 `v1.74`。
- [ ] 标记为预发布。
- [ ] 上传 `release/UKS-1.74-Public-Windows-x64.zip` 和 `release/UKS-1.74-GitHub-Source.zip`。
- [ ] 发布说明使用 `docs/releases/RELEASE_NOTES_V1.74.md`。
- [ ] 说明 Windows 真机、WebView2 和 CS 1.6 游戏内验证仍需外部测试。
- [ ] 在发布页面提供 VHLT V34 上游链接，不把 VHLT 打进公开 ZIP。

## 发布前最后扫描

确认 Git 跟踪文件和 Release ZIP 中没有 API Key、个人路径、`uks-preferences.json`、VHLT 二进制、VHLT 压缩包和个人收款码。
