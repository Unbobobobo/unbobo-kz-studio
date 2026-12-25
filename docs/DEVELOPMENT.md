# UKS 本地开发与恢复

## 仓库与提交

- 在 UKS 的 Git 仓库根目录开发。用 git status 和 git log 确认当前分支和基线。正式发布对应 vX.Y 标签，开发阶段使用独立分支。
- 一次提交记录一项可验收的改动。先运行相关测试，再逐文件暂存。提交前看 git diff --cached，检查实际将写进 Git 的内容。发布版本号与说明随产品发布更新。
- 原版 MAP／WAD、VHLT、收款素材、本机路径、API 密钥及生成的 EXE 放在源码树外或已有的忽略目录。公开样图和素材采用仓库已确认的版本。git push 是单独的发布操作，执行前先得到仓库所有者授权。
- 在新的本地克隆中执行下面的命令启用提交检查。现有 Git 钩子可以手动调用相同命令。Windows 可用 Git for Windows 自带的 Git Bash。

    git config --local core.hooksPath .githooks
    node scripts/check-public.cjs
    node scripts/check-public.cjs HEAD

不带提交参数时检查暂存区，传入 HEAD 或标签时检查该提交。检查会筛出常见的误提交，发布前仍需检查对应源码树和生成包。

## 备份

在重要阶段前后备份到独立目录。下面的命令生成一个带提交号和时间的 Git bundle，随后从该 bundle 克隆临时镜像，运行对象校验并比对引用。备份目录已有文件会保留。可把 bundle 另存到其他磁盘。

    node scripts/backup.cjs ../backups/unbobo-kz-studio

Git bundle 包含已提交的历史、分支和标签。工作区未提交的内容、个人配置、项目文件、构建输出和认证信息需要分别保管。历史标签指向早期提交，按其当时的构建文档恢复。

## 回退与恢复

要核对旧版本，开一个独立工作树，保留当前修改。以下以 V1.74 为例。

    git worktree add --detach ../uks-v174-check v1.74

要撤销工作分支上的一次改动，先确认工作区干净，执行 git revert <提交号>，再复跑该阶段的测试。连续且相互依赖的改动按逆序处理。旧提交、发布标签与其他分支仍可用于核对历史。

要恢复整个仓库，从本地 bundle 克隆到新目录。镜像形式可保留 bundle 中的引用，普通克隆便于直接编辑。以下把路径和分支名换成备份生成时的实际值。

    git clone --mirror path/to/UKS-backup.bundle ../uks-recovered.git
    git -C ../uks-recovered.git fsck --full
    git clone --branch codex/engineering-foundation path/to/UKS-backup.bundle ../uks-recovered

检查恢复目录的 git log 与 git tag，再按 BUILD.md 构建。恢复目录可用后，再调整自己的工作入口。

## 开发与验收

开始修改前确认分支和已有本地改动，按本次需求列出要保留的入口、格式和操作。每阶段先做可单独测试的改动，再用实际入口验收。把代码迁移与用户可见的功能改动放在不同提交。新增模块按架构文档登记并核对调用方。[模块边界与接口规范](ARCHITECTURE.md)

首次从干净源码构建时，按构建指南准备带 npm 的 Node.js 和 Go，再安装锁定依赖。[构建指南](../BUILD.md)

    npm ci
    npm run build

开发中可以先用 `npm run typecheck` 检查类型，或通过 `npm test` 执行类型检查和全部 JavaScript 测试。完整构建会生成页面、执行 JavaScript 和 Go 测试，并打包 Windows x64 程序。

| 改动范围 | 回归验证 |
| --- | --- |
| 模块搬迁或构建调整 | 从干净源码重新安装依赖并构建。用同一工具链比对 `UKS.html` 和 EXE，解释可预期的产物变化。 |
| 几何、选区或界面操作 | 用现有菜单或快捷键操作，核对选区、预览、取消及受影响的撤销和重做。有可见文本时检查简体中文和英文。 |
| 工程读写或资源导出 | 打开旧工程，执行编辑和保存，再回读核对几何、实体、材质及相关工程字段。涉及 MAP、RMF、JMF、WAD 或 OBJ 时，按改动范围用已有样本核对数据与关联资源。 |
| 桌面、编译或发布流程 | 覆盖正常执行、用户取消、错误后的重试和资源路径。能调用本机 VHLT 时用实际编译验证 BSP，提交包按需核对 RES 和资源是否齐全。 |

交接时记录分支、提交号、实际运行的检查、平台和待验证项目。Windows x64 交叉构建检查产物，原生 WebView2、系统文件对话框和 CS 1.6 游戏内行为由 Windows 实机验证。阶段验收后按上文生成并验证本地备份。
