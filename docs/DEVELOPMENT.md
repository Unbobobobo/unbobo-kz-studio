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

## 验证

先执行受影响模块的测试，再运行 node build-webview.cjs 完整构建。目录迁移及仅涉及构建的调整，优先比对同工具链下的 UKS.html 和公开 EXE。涉及工程读取、保存、撤销、编译或资源导出的改动要用既有工程做回归，并记录实际验证的平台。Windows x64 交叉构建可检查产物，Windows 原生窗口和文件对话框需要在实机验证。
