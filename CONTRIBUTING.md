
# 贡献 UKS

提交改动前，请先说明实际问题和复现步骤。保持修改范围清楚，优先复用现有格式、撤销记录和检查逻辑。

请在本地运行：

    node make.js
    node testall.js
    go test -tags webview,desktop,production,wv2runtime.error .

改动界面时同步检查简体中文和 English。几何、格式、编译和资源检查改动应附最小可复现工程或合成测试数据。不要提交 API Key、个人配置、VHLT 压缩包、游戏目录、未经确认授权的地图和资源。

UKS 当前没有 CLA 或 DCO 要求。提交 Pull Request 前，请确认你有权提交所包含的代码和资源。
