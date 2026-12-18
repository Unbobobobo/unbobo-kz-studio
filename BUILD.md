# Unbobo KZ Studio V1.0.3 桌面版源码

## 生成 Windows x64 的 UKS.exe

使用 Node.js 22.2 或更新版本、Go 1.24 或更新版本。本次构建使用 Node.js 24 和 Go 1.24.4。无需 npm install、API 密钥或游戏。建议留出 1.5 GB 以上的可用空间供工具缓存、编译和运行库解压测试使用。

1. 将源码 ZIP 完整解压到可写目录。
2. Windows 下双击 build.cmd，或在源码根目录运行下面的命令。macOS 和 Linux 也可用同一命令交叉构建 Windows x64 版本。

       node build-desktop.cjs

3. 脚本会拼装编辑器、运行 JS 和 Go 测试、生成图标和版本资源、编译后台程序、校验并封装运行库、试解压、验证二次启动缓存，最后输出根目录的 UKS.exe。构建失败请看首条报错，勿分发上次残留的 EXE。
4. 发布时把 UKS.exe、README.txt、paths.ini 和 licenses 目录放在一起。桌面组件、编辑器、示例、纹理和编译器都在这一个 EXE 里。请勿分发个人偏好、备份、构建缓存或 API 配置。

首次构建会从 Electron 官方 GitHub Releases 下载固定版本，失败时尝试 npmmirror，两个地址都使用同一份 SHA-256 校验。源码包不重复分发大型 Electron 二进制。离线重建前，请自行将未改动的 [官方 Windows x64 压缩包](https://github.com/electron/electron/releases/download/v45.7.0/electron-v45.7.0-win32-x64.zip) 放在下列位置。已构建好的 Windows 版在启动时无需下载。

    distcache/electron-v45.7.0-win32-x64.zip
    SHA-256  911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82

## 桌面入口

- build-desktop.cjs 是 Windows 本机与跨平台的统一入口。make.js 生成 UKS.html 中间文件，Go 用 embed 嵌入 uks-core.exe。windowsgui 只用于最外层的启动器。后台程序由桌面进程在隐藏窗口下以匿名管道启动。
- packager/main.go 在校验上游压缩包后加入 desktop 代码、后端、中文与英文资源及 Windows VHLT，生成 launcher/runtime.zip 和 manifest.json。launcher/resources.cjs 使用工作台标志重建 PNG 和 Windows 资源。Windows 文件版本、产品版本和应用清单使用 desktop/package.json 中的 1.0.3 补零为 1.0.3.0。
- launcher 作为完整 Go 包编译以链接 .syso。首次启动先解压至用户缓存的临时子目录，核验每个文件后才使用。后续运行按清单校验已有副本。缓存异常时会从 EXE 释放干净副本。程序旁的 paths.ini、uks-preferences.json、recovery 和 builds 独立于组件缓存。
- 桌面标题栏显示“Unbobo KZ Studio V主版本.次版本.修订号”。发布时在 desktop/package.json 更新 version。桌面窗口直接读取该值，make.js 将同一版本写入页面标题、欢迎页、设置、工具栏和工程的 appVersion。切换地图、编译和切换工作区不会改写原生标题。工程的 schemaVersion 单独管理。
- desktop/main.cjs 创建沙盒窗口并处理 uks://editor/ 私有协议、系统另存为、快捷键和退出提示。preload.cjs 只向编辑器提供受限的保存接口。desktop/bridge.cjs 和 desktop_io.go 用匿名管道交换带编号的请求与响应。Windows 发行版不启动 HTTP 监听器。仅非 Windows 的本机开发程序在无 --pipe 参数时保留旧版回归测试入口。
- flight_ui.js 和 flight.css 供两个 3D 视口共用，处理右键飞行、Z 切换、鼠标锁定与捕获回退、按键清理和滚轮调速。设置由 onboarding.js 维护，经 preferences.go 校验后保存。

## 代码结构

- boot.js 拼接离线模块并向 Node 测试导出对象，make.js 嵌入 HTML、样式、三维库、模板和全部交互脚本。修改后先重新执行 node make.js，再编译 Go。
- workbench.html、workbench.js、studio10.css 负责三视图、透视图、文档、历史、选择、属性、FGD、材质工坊与预览。带 _ui.js 后缀的模块由 make.js 放入同一个工作台闭包。tools_ui.js 提供组合建造和原生工程导出。
- wish.js 解析本地指令并识别路线和修改意图。plan_geometry.js 接收参数和选区，生成预览几何。tools_ui.js 为组合构件应用偏移。普通单构件和组合建造在预览阶段检查静态冲突，冲突时允许再次确认。一次应用只提交一条编辑历史。
- refine.js 解析连续修改指令，区分绝对值与相对增减，检查目标编号、参数范围和构件类型。refine_plan.js 依据当前预览及上次目标生成修改方案，处理跳台、台阶、单侧岩壁、地形及已有普通固体的位移。修改地貌参数时保留手绘点和平台，若网格行列变化会使这些点失去对应位置，则拒绝本次修改。
- refine_ui.js 和 refine.css 负责“继续修改”“文字修改选区”、错误提示和预览历史。预览撤销与重做独立于文档历史。失败时保留上一份有效预览，确认时一次写入最终方案。修改已有固体按选择顺序编号，原位更新，避免重复添加。连续修改使用本机中文规则，不请求在线模型。
- spatial_index.js 按地图快照建立包围盒层次结构，先筛选附近固体，再按分离轴检测两个凸体是否有体积重叠。仅表面接触不算穿插。隐藏的实心物体仍参与检查。
- spatial.js 在本机解析空间指令，按选择顺序保护水平顶面和相邻台面间的通道，并为出生点、传送落点及附近候选跳台留出空间。放置时只平移新构件。默认水平预留 64 u、上方净空 128 u。自动选侧、指定单侧和沿选区长轴双侧布置共用静态碰撞检查。没有合适位置时不强行写入。spatial_ui.js 负责参数、预览和调整位置。识别为空间建造的描述不提交在线规划。
- landscape.js 根据地貌、尺寸、起伏和种子生成整数高度场。山地以 Z 为高程，岩壁以外凸厚度为采样值。笔刷点位用稀疏索引记录。导出时先合并完全共面的相邻网格，再将非平面单元拆成三角形，构造可编辑的凸 Brush。表面沿统一的纹理轴投影，侧面和背面可另选材质。
- landscape_text.js 将单行地貌指令转为参数，复用 wish.js 和 spatial.js 的数值及位置解析，维护地形和参考固体的索引，检查成员、记录与几何指纹。.uks.json 中的附加记录用于重新塑形，MAP、JMF 和 RMF 只导出实体和几何。
- landscape_view.js 用 Canvas 和深度缓冲绘制三维示意图。绘制笔触时按实际整数网格定位，左键拖动时补齐中间点。预览和导出复用 Landscape.cells 的面划分。landscape_ui.js 和 landscape.css 负责地形工坊、笔触历史、预览、应用与整组替换。网格行列变化或在山地和岩壁之间切换前需清空笔触。地形工坊完全在本机运行。
- model.js、geometry_tools.js、advanced.js 实现几何编辑、截切、凸包、仿射变换和 UV。UKS-KZ.fgd 是内置的常用实体定义。scene.js 和 scene_ui.js 处理组合、可见组、相机、底图、目标连接与路径。组成员以文档索引保存，编辑时按对象继承关系重新映射。
- formats.js 处理 MAP、WAD3 和格式分派。native.js 读写 JMF 与 RMF。archive.js 读取 ZIP 与 BSP v30，核对独立 RES、目录与资源引用，publish.js 根据已选资源生成投稿包。assets.js 解析 MDL、SPR、PAK 和 TGA。diagnostics.js 解析门户、碰撞线框和漏点轨迹。
- ui.html、app.js 和 engine.js 包括路线编辑、署名、贴图和 ZIP 写入。geometry.js、kit.js、rock.js、plate.js 与 sample.js 提供构件、程序纹理和模板。orig 目录含作者提供的示例底图和配套贴图，package/build 目录含 Three.js 离线构建。
- reference.html、reference.js、airguide.js 和 strafe.js 负责 KZ 速查、坡角和空中转弯计算。jump.js 按固定时间步预测单跳，用轴对齐玩家碰撞体与静态凸体做扫掠检测。
- start.js、theme.css、skins.css、onboarding.html、onboarding.js 与 welcome.json 管理七种固定皮肤和介绍。皮肤写在原有的 theme 字段中，彩色皮肤共用浅色画布。README.txt 末尾使用同一段文案。preferences.go 与 backup.go 管理本机偏好和恢复副本。三视图工程沿用 schemaVersion 2，appVersion 为 1.0.3。导入兼容旧版 version 2 和 schemaVersion 2，不依赖 appVersion。KZ 路线工程仍为 version 1。
- studio.go 负责本机服务、四阶段编译、纹理和署名核验。build_options.go 负责参数检查、取消任务及读取诊断文件。delivery.go 处理成品与游戏目录。tools_extra.go 处理缺图匹配和报错。ai.go 实现可选的图片生成、图片编辑、单构件与多构件规划。providers.go 管理本次进程中的临时配置、环境变量、供应商白名单与网络传输。providers_plan.go 和 providers_image.go 对接各家模型，providers.html 和 providers_ui.js 负责设置、测试和当前平台提示。设置和测试入口见 README.txt。
- tools 是独立的 Windows x64 VHLT 编译工具。编译器源码压缩包在 licenses/VHLT-Source.zip。第三方说明和引用地址见 README.txt 与 licenses。

## 验证范围

node testall.js 运行 18 组离线测试。node refine.test.js 检查修改指令解析和参数约束，node refine_plan.test.js 检查目标范围与修改后几何。node landscape.test.js 检查地貌采样、笔刷、几何和材质，node landscape_text.test.js 检查指令解析及工程记录。可单独运行 node spatial_index.test.js 和 node spatial.test.js，分别检查静态相交判定和空间建造。node core.test.js 可追加 MAP、WAD、JMF 或 RMF 文件名。node native.test.js 可选传入 Sledge.Formats.Map.Tests/Resources 路径以扩展原生格式往返测试。未附第三方测试地图。Go 测试中，ai_test.go、providers_test.go 与 providers_plan_test.go 使用模拟传输检查各家接口字段、图片处理、建造校验、鉴权隔离、临时密钥与异常响应，无需真实密钥。preferences_test.go 和 studio10_test.go 检查主题、飞行参数、恢复副本轮换、编译参数及取消。desktop_io_test.go 验证并发管道分帧。launcher/unpack_test.go 验证首次展开、复用、异常缓存和完整运行库。

V1.0.3 第四阶段的连续文字修改可以在空白工程中手动复核。用本地规则预览“向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96”，在“继续修改”中依次提交“把第3个跳台抬高16”“再抬高8”“全部抬高8”。四个台面相对原位置的高度变化应为 8、8、32、8 u。预览撤销一步后应为 0、0、24、0 u。确认前工程应保持原样，应用后一次文档撤销应恢复空图。此流程无需 API 密钥。

V1.0.2 可运行 `node landscape.test.js --vhlt <编译器所在目录>`，逐一为七种默认地貌添加外壳并执行四阶段编译，检查 BSP v30 与署名纹理。macOS 上另在 Electron 开发窗口中测试了用文字指定 192 × 192 u 中心平台的山峰、峡谷和双侧层状岩壁，经过工程重开和加外壳后生成 BSP v30。山峰使用两张独立的表面及侧背贴图。以上测试没有调用付费模型，未在 Windows 或 CS 1.6 中试跑。

V1.0.1 在 macOS 的 Electron 开发窗口中用本地 VHLT 编译了内置示例、组合建造样例及从空图构建的四台双侧岩壁。空间样例通过 66 个新 Brush 的预览、写入、撤销、重做、补外壳和 BSP v30 文件头检查。编译报告核验了内嵌贴图及隐藏署名朝向。Windows x64 发行程序由交叉构建生成，未在 Windows 真机和 CS 1.6 中试跑。

此前版本在 macOS 的 Electron 桌面窗口中检查了打包入口、系统保存接口、鼠标和键盘、未保存提示、编译、BSP 回读及模拟游戏目录中的试跳副本。另用本机 Chrome 检查了界面、重启恢复、组合建造、导入与撤销、编辑、试算、导出、投稿 ZIP 回读。12 组地图在 macOS 使用本地 VHLT 完成 CSG、BSP、VIS 和 RAD，回读了纹理、署名方向、独立可见区和试跳副本。测试覆盖示例、JMF 房间、RMF 小样、手画几何及图生纹理、岩壁、拱门、地形、CSG、天空、路线以及 UKS 工程 JSON、KZ 路线 JSON 重开。JMF 和 RMF 样本搭配测试贴图库，RMF 小样另加外壳。自动化测试不涉及 Windows 真机、CS 1.6、J.A.C.K.、Hammer 或付费模型服务。

## 可选的操作回归

运行 node make.js 后，设置 CHROME_BIN 为本机 Chrome 可执行文件的路径。以下四条命令使用隔离的临时配置，分别检查普通和无法锁定指针的场景。只有这些额外的开发测试需要外部浏览器。使用包和标准构建流程都不依赖它。

    node qa09/flight.mjs
    node qa09/flight.mjs --no-lock
    node qa09/routeflight.mjs
    node qa09/routeflight.mjs --no-lock

qa09/flightprefs.mjs、qa09/skins.mjs、qa09/textbuild.mjs、qa09/spatial.mjs、qa09/landscape.mjs 和 qa09/refine.mjs 可在 macOS 上验证飞行偏好、界面皮肤、文本建造、空间建造、地形工坊和连续文字修改，需要本机 Chrome 和按本机架构编译的开发后端。先在 macOS 的源码目录执行以下命令。

    node make.js
    mkdir -p maccheck
    CGO_ENABLED=0 go build -trimpath -o maccheck/runner studio.go ai.go providers.go providers_plan.go providers_image.go delivery.go tools_extra.go preferences.go backup.go build_options.go desktop_io.go console_dev.go
    node qa09/flightprefs.mjs maccheck/runner
    node qa09/skins.mjs maccheck/runner
    node qa09/textbuild.mjs maccheck/runner
    node qa09/spatial.mjs maccheck/runner
    node qa09/landscape.mjs maccheck/runner
    node qa09/refine.mjs maccheck/runner

连续文字修改测试检查目标沿用、预览撤销与重做、错误后保留方案、选区按序位移和原位应用，并核对双侧岩壁只改一侧、地形保留落脚平台、网格行列变更受阻、工程撤销和在线规划请求计数。

地形工坊测试检查三维旋转、单点整平、拖动笔刷、笔触撤销与重做、换种子、预览和整组替换。另检查工程重开、手动编辑后解除联动、双侧岩壁与受保护的跳台，以及操作期间没有发起在线规划请求。

空间建造测试从内置 ubo_hb_lidu 和空白工程两条路径检查选区、单侧受阻、双侧净空、调整位置、预览失效、撤销和重做。测试还会检查空间建造没有发起在线规划请求。附近跳台的识别采用启发式规则，预览不会模拟真实跳跃或机关运动，仍需在游戏中验证。

文本测试使用隔离目录检查本地预览、整批撤销、落脚点提示、组合行号和 KZ 路线交接，不调用真实模型。

皮肤测试在隔离目录运行，检查七个预设、跟随系统、键盘选择、对比度、重启和旧配置兼容性，并核对切换前后的工程、MAP 与 WAD 内容。

桌面实现参考 [Electron 应用分发](https://www.electronjs.org/docs/latest/tutorial/application-distribution) 和 [自定义协议](https://www.electronjs.org/docs/latest/api/protocol)。
