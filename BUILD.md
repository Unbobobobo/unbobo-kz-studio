# UKS 0.9 源码

## 生成 Windows 程序

解压到本地，安装 Node.js 与 Go。在 Windows x64 上双击 build.cmd。构建不需要 npm 依赖或模型密钥。脚本生成 UKS.html 并嵌入 UKS.exe。保留相邻的 tools、licenses、README.txt 和 paths.ini 即可运行。验证时使用 Node.js 24 和 Go 1.24.4。

在 macOS 或 Linux 上交叉编译 Windows 版本可执行下列命令。

    node make.js
    node core.test.js
    node strafe.test.js
    go test studio.go ai.go delivery.go tools_extra.go preferences.go ai_test.go preferences_test.go
    CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o UKS.exe studio.go ai.go delivery.go tools_extra.go preferences.go

## 目录与数据

- workbench.html 和 workbench.js 管理三视图、透视图、文档、历史、属性表、材质工坊和预览。
- reference.html 和 reference.js 管理中文 KZ 速查、搜索、坡角换算和文本导出。airguide.js 提供空中转弯试算界面，strafe.js 提供无依赖的数学函数。node strafe.test.js 覆盖边界输入及 210 组逐角扫描。
- start.js 在首次绘制前应用主题，theme.css、onboarding.html、onboarding.js 和 welcome.json 提供外观设置与欢迎页。发行包中的 README.txt 末尾与 welcome.json 使用同一份文案。
- preferences.go 读写程序旁的 uks-preferences.json。preferences_test.go 验证 6 组偏好、损坏文件、来源检查和编译忙碌时保存。
- model.js 和 geometry_tools.js 实现几何编辑、程序材质、凸包重建、CSG 与 FGD 解析。UKS-KZ.fgd 是内置的基础中文定义。
- formats.js 读取 MAP、JMF、RMF 和 WAD3。sample.js 提供八种程序纹理和可选的 KZ 模板。
- ui.html、app.js 和 engine.js 保留路线生成器、签名与打包功能。geometry.js、kit.js、rock.js、plate.js 分别提供构件、贴图、岩石纹理和署名资源。
- boot.js 和 make.js 生成单文件页面。orig 内为作者提供的示例底图和配套 WAD。package/build 内为 Three.js 的离线构建文件。
- studio.go 管理本机服务、编译与签名检查。delivery.go 处理成品与游戏目录。tools_extra.go 处理本机缺图匹配及编译报错。ai.go 实现可选的图片和建造规划调用。
- tools 内是随包原样提供的 Windows x64 VHLT 编译工具，编译器源码在 licenses/VHLT-Source.zip，未混入 UKS 源码。第三方说明和引用地址见 README.txt。

## 验证

node core.test.js 可追加多个 MAP、WAD、JMF、RMF 文件名，验证导入与几何数量回读。ai_test.go 使用模拟传输验证图片生成、图片编辑与结构化建造请求，不发送外网请求。

本次还通过 Chrome 进行三视图、拖动、缩放、切割、顶点、挖孔、FGD、材质、导入和存档测试。10 组测试在 macOS 本机用 VHLT 完成 CSG、BSP、VIS 和 RAD，回读贴图、署名朝向、独立可见区及试跳副本。包含作者示例、JMF 房间、RMF 小样、手画几何与图生纹理、岩壁、拱门、地形、CSG、天空和路线。JMF、RMF 样本使用测试贴图库，RMF 小样另加外壳。Windows 包内为 VHLT v34 的原始 x64 程序，尚未在 Windows 下运行。没有使用真实付费模型或 CS 客户端。
