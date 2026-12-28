# Unbobo KZ Studio V1.75 桌面版源码

## 源码目录

下文命令从仓库根目录运行。按文件名查找模块时，编辑器算法在 `web/core/`，界面脚本和 HTML 在 `web/ui/`，样式在 `web/styles/`，词库与翻译逻辑在 `web/i18n/`。Go 桌面程序及其测试位于根目录。离线 JavaScript 测试在 `tests/`，独立回归脚本在 `qa/`。

## Windows x64 公开版

需要 Node.js 22.2+（含 npm）和 Go 1.24+。Windows 和 macOS 都能从源码根目录构建 Windows x64 包。

    npm ci
    node build-webview.cjs

首次构建需要获取 go.mod 与 go.sum 固定的 Go 依赖。构建会生成界面、运行测试并输出 public/UKS.exe。发布时保持该目录中的使用指南、许可证和第三方许可。Windows 也可直接运行 `build.cmd`，由脚本先安装锁定的 npm 依赖，再构建。

VHLT 不随公开构建分发。用户可按 README.txt 第 11 节配置自己的外部编译器。内置 LIDU 的替代材质由源码生成，构建无需原始 WAD。

## 桌面壳和工程兼容

· Windows 成品用 Wails v2.12.0 和系统 WebView2 Runtime。桌面窗口从内部资源服务读取页面，并在同一进程里调用现有 Go 功能。
· webview167.go 映射既有本机接口，限制虚拟地址和请求范围。文件和资源接口分别处理授权、读取和写入。web/bridge/webview167_ui.js 提供编辑器调用的原生桥接。大文件使用分片，保存前复核原工程及临时文件。
· 桌面标题和界面版本沿用 desktop/package.json。appVersion 更新为 1.75，schemaVersion 仍为 2。开发版如果保留 V1.66 至 V1.74 的设置文件，可继续读取 KZ 模式、皮肤和键位。资源目录可在对应版本重新关联。
· Windows 启动需要微软官方 WebView2 Evergreen Runtime。安装参考 [微软下载说明](https://developer.microsoft.com/microsoft-edge/webview2/#download)。V1.66 可从此前归档取回。

## 内置语言

首次启动默认 zh-CN。欢迎页和设置页共用一份 language 偏好，支持 zh-CN 和 en。preferences.go 将旧版 ru 偏好迁移为 zh-CN，其他有效偏好保留。旧设置不含此字段时正常加载。语言切换不替换应用窗口，不重置编辑器，不调用网络。

- i18n-*.json 每项依次为简体中文原文和英语。保留所有 {0}、{1} 参数，顺序可按语法调整。locale.cjs 在构建时检查重复项、参数和编码，make.js 将词库嵌入程序。更新版本时只改 desktop/package.json 的版本号。
- i18n.js 负责文本、说明属性、示例和动态节点。新控件优先使用完整消息。参数中有用户内容时用 UKSI18N.message 传原值，纯数据节点用 UKSI18N.protect 或 translate="no"。逻辑判断使用 value、数据属性或原文，避免依赖当前显示语言。
- commands168.js 只为本地解析适配常用英文指令。向 API 发送用户文字时保留原输入。i18n.css 负责长标签和窄窗口。language.go 使用 i18n-native.json 为宿主窗口提供标题及说明。
- node tests/i18n.test.js 检查词库、消息参数、内置示例、几何结果和数据保护，已纳入 node testall.js。另有可选界面回归 qa/language168.cjs，先运行 node make.js，再用本地 Electron 测试环境运行该脚本。该环境仅用于自动化检查，Windows 成品使用 WebView2。
- 在 Windows 上还需实测不同显示缩放和输入法、文件窗口和路径、重启后的语言、真实编译及游戏试跳。切换语言前后，未保存工程应保持一致，撤销仍可用。

## 模型受光预览

- assets.js 读取 IDST v10 顶点与法线。assets_ui.js 共用静态骨架、贴图和预览材质。resource16_ui.js 按需从关联目录读取配套纹理，仅供预览。
- F6 和智能布光使用实时灯光。F7 由 light13.js 读取 BSP 表面及光照贴图，model_light169.js 在模型或有效 zhlt_copylight 目标下方采样，区分未取到光和黑色样本。只读预览不改写工程、BSP 或 MDL。
- 执行 node tests/model_light169.test.js --vhlt /path/to/bin 可用本机 VHLT 验证实际 BSP。运行 node make.js 后，可在本地 Electron 测试环境运行 qa/model169.cjs。设置 UKS_TEST_VHLT 为本机 VHLT 的 bin 目录即可包含 F7 的实编译像素对比。Electron 仅供开发测试。

## V1.70 透视图变换手柄

`gizmo170_ui.js` 和 `gizmo170.css` 为 3D 透视图提供局部预览手柄。变换通过 `Transform170.plan/apply` 走同一套 MAP 几何校验和撤销事务，不在拖动阶段改写原工程。`qa/gizmo170.cjs` 使用离线 Electron 测试拖动、平面、旋转、缩放、轴心、UV、撤销、取消、锁定、点实体、实体归属、组合、试跳隔离、语言和窄窗口。`qa/transform170_vhlt.cjs` 会将变换后的 MAP 交给本机 VHLT，检查 BSP 顶点、贴图、func_door 键值、光照、VIS 和 UKS 隐藏署名。

## V1.75 点实体、双地图与路径联动

- node testall.js 运行类型检查、点实体投影、双图打开规则、联动几何与格式回读。可用 node tests/path114.test.js --vhlt <目录> 实编译带联动墙的斜坡道路。
- 运行 node make.js 和 node launcher/resources.cjs 后，在本机 Electron 测试环境依次运行 qa/point-placement.cjs、qa/cancel172.cjs、qa/map-tabs.cjs 和 qa/construction12.cjs。分别测试 3D 放置、MDL／SPR 选择、双图切换和路径重编辑。
- Windows 实机检查原生选择窗口、Ctrl+Tab、同名工程分别保存和实际试跳。两张地图各保存一个独立的工程文件。

## V1.74 OBJ + MTL 导出

web/core/typed/obj.ts 以地图固体面生成 Wavefront 网格。web/core/obj.js 将旧工作台所用的数据适配到该模块。顶点沿用世界坐标与 Z 轴朝上，UV 投影与 3D 视口一致。同一固体共享角点，各面使用独立 UV。材料缺失时保留网格和材质名。默认跳过天空、触发区和辅助面。

obj_ui.js 调用现有分块写入流程，webview_obj174.go 核对同名文件和相对路径后输出到新文件夹。默认两个文件，勾选后加入当前加载的 PNG 贴图。在浏览器预览中下载 ZIP，解压后使用。node tests/obj.test.js 核对法线、UV、材质和贴图路径。Go 的 TestOBJBundle174 检查取消、同名目录、路径范围和失败回滚。

## V1.71 菜单与界面说明

- 更新菜单时，同步检查顶栏“界面说明”、操作帮助、README.txt 和中英文词条。核对普通模式与 KZ 模式的入口、选区相关命令的可用状态，以及切换菜单前后的键盘焦点。
- 运行 node make.js 后，在本地 Electron 测试环境执行 qa/menus171.cjs。另用 qa/workbench16.cjs 和 qa/keys166.cjs 检查常用操作与快捷键。在 Windows 真机检查系统缩放下的菜单边界和原生文件窗口。

## 验证 V1.72

先执行 node make.js 和 node launcher/resources.cjs，再用离线 Electron 测试环境运行 qa/cancel172.cjs。它用模拟的文件服务检查纹理选图、取消后重选、裁切、保存和撤销。Go 测试覆盖窗口关闭拦截、目录选择、授权读取和真实错误。Windows 上仍需在文件选择框中分别用取消、Esc 和右上角关闭进行复测，确认编辑器留在原面板，随后能重新选图和撤销。

先运行 node make.js。离线编辑器逻辑由 node testall.js 验证。之后运行 go test -tags webview,desktop,production,wv2runtime.error . 检查本机服务。在 macOS 上执行带 Wails 的测试需要 Xcode Command Line Tools。使用 CGO_ENABLED=1，并将 -framework UniformTypeIdentifiers 加到 CGO_LDFLAGS。Windows 的生产构建本身使用 CGO_ENABLED=0。WebView2 原生输入和 CS 1.6 游戏内回归需要 Windows 真机。

Windows 试用时，重点检查首次启动、打开大工程和保存、外部修改冲突、取消保存、拖入 MAP/WAD、资源关联、右键飞行与 WASD、F5 试跳、F9 编译、BSP 另存、投稿 ZIP、退出时的未保存提示。qa 目录保留部分历史界面自动化用例。旧版原生对话框和旧编译器包装器的回归请在 V1.66 归档源码中执行。V1.67 文件、资源和宿主接口由 webview 开头的 Go 测试覆盖。

## 使用指南与版本记录

README.txt 和 version data.txt 使用带 BOM 的 UTF-8 和 Windows 换行。开屏和费用提示共用 welcome.json。下文保留旧版的编辑模块与功能验证说明。

## CS 1.6 创作模式

本版本只面向 CS 1.6。start.js 在界面绘制前读取 kzEnhanced，旧偏好缺少此字段时默认为 true。onboarding.js 更新开关并派发 uks-kz-change，preferences.go 验证并保存布尔值。模式属于软件偏好，项目格式仍是 schemaVersion 2。欢迎页的独立开发声明来自 welcome.json 的 independence 字段，README.txt 保留同一原文。

workbench.js 区分两种启动内容并按偏好切换工具、建造提示和检查条件。切换不调用 setDoc 或 edit。model.js 的 room 默认沿用 KZ 出生点布局，传 false 时分别补足两队的起始出生点。UKS-CS16.fgd 追加 9 种普通地图任务实体。手工载入的同名定义在会话内优先。spatial.js 的普通模式保留固体碰撞和出生点、传送落点保护。archive.js、publish.js 的检查及打包入口接收当前模式，省略参数时沿用 KZ 规则。

## 代码结构

- boot.js 拼接离线模块并向 Node 测试导出对象，make.js 嵌入 HTML、样式、三维库、模板和全部交互脚本。修改后先重新执行 node make.js，再编译 Go。
- workbench.html、workbench.js、studio10.css 负责三视图、透视图、文档、历史、选择、属性、FGD、单张纹理制作与预览。带 _ui.js 后缀的模块由 make.js 放入同一个工作台闭包。tools_ui.js 提供组合建造和原生工程导出。
- texlab.html、texlab.css 和 texlab_ui.js 负责批量处理与成套生成。处理列表在内存中保留最多 32 项，支持多选、拖放、剪贴板、框选复用和单张制作结果。原图按比例缩至长边不超过 1536 像素。同步参数时保留各项取材范围、分类和名称。导出可合并为 WAD3 或按分类和索引生成 ZIP。勾选项批量加入材质库时只提交一条工程历史，原图和 API 配置不写入地图。
- texlab.js 负责分类建议、避开保留名和重名、边缘色差测量、边缘融合、镜像和 WAD3 MIPTEX 编码。宽高可各选 64、128、256 或 512。先在 RGB 空间生成四级 mipmap，再联合量化到同一张 256 色调色板。
- texset.js 为墙面、地板、岩石、金属、木板和跳台提供共用的主辅色、独立的程序纹理和分用途的在线描述。参考图在本机居中裁切为不超过 768 像素的正方形。在线模式复用纹理生成配置，确认后按用途逐项请求，可重试失败项。停止后不再发起后续请求。
- vision.js 实现三种离线识别。俯视轮廓按明暗分区，将相邻扫描行合并成矩形，复杂形状先按网格简化。红点跳台按各区域中心和指定顺序放置。灰度地形按亮度采样，共用 Landscape.cells 的面划分。单次最多保留 256 个独立区域，生成不超过 2048 个可编辑的凸 Brush。离线识别不依赖模型服务。
- vision.html、vision.css 和 vision_ui.js 负责选图、示例、识别结果叠加、排除区域、在线分组选择、偏移和预览。选图时在本机处理 PNG、JPG 或 WebP。只有点击“分析参考图”才发起视觉规划请求，使用“建造规划”配置。图像重绘后以长边不超过 1024 像素的 PNG 传送，不附完整工程。更改同一份结果的选组和偏移仅重新生成本地预览，应用时一次写入历史。
- providers_plan.go 校验参考图的视角、重点和整图宽度，仅接受允许的字段和选项。ai.go 对 6 MiB 以内的规划用 PNG 检查尺寸并重新编码，去除原始元数据。模型只返回 1–24 组构件参数，后台校验构件类型、方向、数量与数值范围，前端在本机生成几何。此流程不执行模型返回的代码。
- wish.js 解析本地指令并识别路线和修改意图。plan_geometry.js 接收参数和选区，生成预览几何。tools_ui.js 为组合构件应用偏移。普通单构件和组合建造在预览阶段检查静态冲突，冲突时允许再次确认。一次应用只提交一条编辑历史。
- refine.js 解析连续修改指令，区分绝对值与相对增减，检查目标编号、参数范围和构件类型。refine_plan.js 依据当前预览及上次目标生成修改方案，处理跳台、台阶、单侧岩壁、地形及已有普通固体的位移、固定顶部加厚、对齐、阵列复制和挖空。修改地貌参数时保留手绘点和平台，若网格行列变化会使这些点失去对应位置，则拒绝本次修改。
- refine_ui.js 和 refine.css 负责“继续修改”“文字修改选区”、错误提示和预览历史。预览撤销与重做独立于文档历史。失败时保留上一份有效预览，确认时一次写入最终方案。修改已有固体按选择顺序编号，挖空后一个编号可包含多片几何，复制则追加编号。提交副本时按批次重命名实体及组内目标引用。连续修改使用本机中文规则，不请求在线模型。
- spatial_index.js 按地图快照建立包围盒层次结构，先筛选附近固体，再按分离轴检测两个凸体是否有体积重叠。仅表面接触不算穿插。隐藏的实心物体仍参与检查。
- spatial.js 在本机解析空间指令，按选择顺序保护水平顶面和相邻台面间的通道，并为出生点、传送落点及附近候选跳台留出空间。放置时只平移新构件。默认水平预留 64 u、上方净空 128 u。自动选侧、指定单侧和沿选区长轴双侧布置共用静态碰撞检查。没有合适位置时不强行写入。spatial_ui.js 负责参数、预览和调整位置。识别为空间建造的描述不提交在线规划。
- landscape.js 根据地貌、尺寸、起伏和种子生成整数高度场。山地以 Z 为高程，岩壁以外凸厚度为采样值。笔刷点位用稀疏索引记录。导出时先合并完全共面的相邻网格，再将非平面单元拆成三角形，构造可编辑的凸 Brush。表面沿统一的纹理轴投影，侧面和背面可另选材质。
- landscape_text.js 将单行地貌指令转为参数，复用 wish.js 和 spatial.js 的数值及位置解析，维护地形和参考固体的索引，检查成员、记录与几何指纹。.uks.json 中的附加记录用于重新塑形，MAP、JMF 和 RMF 只导出实体和几何。
- landscape_view.js 用 Canvas 和深度缓冲绘制三维示意图。绘制笔触时按实际整数网格定位，左键拖动时补齐中间点。预览和导出复用 Landscape.cells 的面划分。landscape_ui.js 和 landscape.css 负责地形工坊、笔触历史、预览、应用与整组替换。网格行列变化或在山地和岩壁之间切换前需清空笔触。地形工坊完全在本机运行。
- rockify.js 在选定凸体内部划分并削切，按输出 MAP 平面校验落脚面及机关范围。rockify_ui.js 和 rockify.css 负责参数、材质、原状对比、WebGL 预览和软件回退。预览器与快速建模共用。
- modeltext110.js 在连续修改和在线规划之前识别本机几何指令。solid110.js 负责多段切割、倒角、推拉、挤出、内缩和三类阵列。model110_ui.js 与 model110.css 负责参数预览及单次提交，阵列按副本重建选择组，保留原有可见组关系。
- push110_ui.js 根据透视投影下的法线计算拖面距离。snap110.js 和 snap110_ui.js 复用空间索引，在三视图查询投影特征，在透视视图查询有投影重叠的平行面。吸附开关只影响当前编辑会话。
- cut107_ui.js 负责可调整的切割预览，沿用 Advanced 的平面分割。vertex107.js 和 vertex107_ui.js 处理共用顶点与边、拖动校验和单固体顶点焊接。carve.js 和 carve_ui.js 处理凸切刀的批量 CSG、切刀归属、纹理与预览。
- model.js、geometry_tools.js、advanced.js 实现几何编辑、截切、凸包、仿射变换和 UV。UKS-KZ.fgd 是内置的常用实体定义。scene.js 和 scene_ui.js 处理组合、可见组、相机、底图、目标连接与路径。组成员以文档索引保存，编辑时按对象继承关系重新映射。
- formats.js 处理 MAP、WAD3 和格式分派。native.js 读写 JMF 与 RMF。archive.js 读取 ZIP 与 BSP v30，核对独立 RES、目录与资源引用，publish.js 根据已选资源生成投稿包。assets.js 解析 MDL、SPR、PAK 和 TGA。diagnostics.js 解析门户、碰撞线框和漏点轨迹。
- ui.html、app.js 和 engine.js 包括路线编辑、署名、贴图和 ZIP 写入。geometry.js、kit.js、rock.js、plate.js 与 sample.js 提供构件、程序纹理和模板。orig 目录含作者提供的示例底图。lidu_materials.js 生成公开示例的同名替代纹理，third_party/three/build 目录含 Three.js 离线构建。
- reference.html、reference.js、airguide.js 和 strafe.js 负责 KZ 速查、坡角和空中转弯计算。jump.js 按固定时间步预测单跳，用轴对齐玩家碰撞体与静态凸体做扫掠检测。
- start.js、theme.css、skins.css、onboarding.html、onboarding.js 与 welcome.json 管理七种固定皮肤和介绍。皮肤写在原有的 theme 字段中，彩色皮肤共用浅色画布。README.txt 的第 01 节“欢迎来到 UKS”与开屏共用同一份介绍和鸣谢，修改时请同步更新 welcome.json。preferences.go 与 backup.go 管理本机偏好和恢复副本。三视图工程沿用 schemaVersion 2，appVersion 为 1.75。导入兼容旧版 version 2 和 schemaVersion 2，不依赖 appVersion。KZ 路线工程仍为 version 1。
- studio.go 负责本机服务、四阶段编译、纹理和署名核验。build_options.go 负责参数检查、取消任务及读取诊断文件。delivery.go 处理成品与游戏目录。tools_extra.go 处理缺图匹配和报错。ai.go 实现可选的图片生成、图片编辑、单构件与多构件规划。providers.go 管理本次进程中的临时配置、环境变量、供应商白名单与网络传输。providers_plan.go 和 providers_image.go 对接各家模型，providers.html 和 providers_ui.js 负责设置、测试和当前平台提示。设置和测试入口见 README.txt。
- compiler_ui.js 显示四项编译程序的状态、简短免责声明和许可链接。studio.go 按版本和本机设置检查工具，仅在生成 BSP 时调用编译器。公开版要求使用者自行配置外部 VHLT，恢复默认时只清空 VHLT 的路径。

## 验证范围

V1.66 的键位与菜单

- start.js 和 onboarding.js 读取并保存键位方案，preferences.go 校验该偏好。已有偏好缺少方案时按 UKS 默认处理。方案和自定义字母键都保存在软件偏好，工程结构保持原样。
- workbench.js、workbench16_ui.js 和 flight_ui.js 处理快捷键。在临时偏好中分别测试两种方案及切换后的行为。检查 Alt+Backspace 不触发删除、输入框和中文输入法组合状态、模态对话框、菜单导航、飞行及试跳。F9 应打开原编译窗口，由用户决定何时编译、复制试跳副本和启动游戏。
- 验证编辑菜单和右键仍走同一剪贴板与编辑事务。检查无选区、无剪贴板、锁定、多选和可撤销的情况。在小窗口用键盘展开并收起进阶命令。

    electron qa/keys166.cjs
    electron qa/quick14.cjs

V1.65 的制图体验与工程可靠性

- `workbench16.js` 校验编辑后的几何，重排锁定对象的索引，按来源筛选和分页显示材质。`workbench16_ui.js` 管理工作台菜单、选区属性、锁定与定位快捷键。`clip16.js` 在内存保留选区快照，粘贴时重建组、完整建造路径及常见目标引用，解决重名纹理。完整路径粘贴时按新位置重建标准 UV，普通固体遵循 UV 锁。剪切、粘贴和锁定都需要检查撤销、重做与失败回滚。
- `workbench.js` 在地图检查中调用 `Edit16.repair`，只为通过几何校验的冗余面提供手动清理。检查材质或 UV 冲突、锁定、撤销和重做。实体属性应验证标志与高级文本双向同步，错误重试仍须写回当前工程。
- `construction12.js` 用 `binding: 'bhop'` 标记整排路径。`kz115_ui.js` 提供选齐整排操作，`path114_ui.js` 按原成员顺序更新每个独立下沉的 func_door。测试部分转换、保持件数、逐块键值、分组和保存重开。
- `save16_ui.js` 检查工程上限并在手动保存前回读 MAP 与内嵌 WAD。`desktop/main.cjs` 关联本机工程，写入同目录临时文件并核对新旧文件内容。工程名变化、跨工程撤销、取消保存及外部修改都需单独验证。
- `resource16_ui.js` 按引用匹配本机目录。只有用户勾选时才在本机用户配置中保留目录。可携工程由 `resource16_ui.js` 汇总直接引用，`archive_ui.js` 和 `assets_ui.js` 恢复所选资源。检查同路径内容冲突、缺件确认、切图隔离及再次导出。工程上限 128 MiB，单项资源上限 64 MiB，外部资源最多 1,024 项，工程、清单和资源合计上限 192 MiB。`sky16.js` 负责方向、全景投影、离线预设及六面 TGA，`sky16_ui.js` 管理预览和工程记录。`studio.go` 校验天空名及图像后写入构建目录，安装试跳副本时检查同名文件。`publish_ui.js` 加入与 BSP 匹配的工程天空并提供本机资源匹配。
- `kz16.js` 规划 CT 出生点与接触回血区，检查重叠、站立空间、脚下支撑和回传风险。`UKS-KZ.fgd` 补充 func_detail 等实体。检查默认实心和 zhlt_noclip 两种碰撞选项，并用世界固体封闭测试房间。

在源码根目录依次执行下列命令。前两项生成页面并运行离线逻辑测试，包括 save16、kz16、clip16、sky16 和 workbench16。第三项用 Node.js 检查几何和格式往返。后五项需要另行安装能在本机运行的 Electron，使用临时用户目录，逐项执行。

    node make.js
    node testall.js
    node qa/geometry16.cjs
    electron qa/workbench16.cjs
    electron qa/clip16.cjs
    electron qa/kz16.cjs
    electron qa/bhop165.cjs
    electron qa/sky16.cjs

可选的大型 WAD 压力测试会额外占用内存。它检查含大型内嵌材质库的工程能否保存并回读，不在默认构建中运行。

    node tests/save16.test.js --large

桌面保存和资源目录测试需要在 macOS 上按下文的开发后端步骤重新生成 `maccheck/runner`。每次改过 UKS.html 或后端后都应重新构建该文件。以下两项使用临时工程及目录，不需要游戏或 API 密钥。

    go test -tags webview,desktop,production,wv2runtime.error -run "TestWebview" .

可选实编译需要本机可执行的四个 VHLT 工具。将下列路径替换为实际目录。测试在临时目录编译、预览和打包天空，不安装到游戏。

    node tests/kz16.test.js --vhlt "/path/to/tools"
    UKS_VHLT_DIR="/path/to/tools" node qa/geometry16.cjs

交付前另在 Windows x64 上检查快捷键、中文路径、保存冲突、工程重开和试跳副本安装。在 CS 1.6 中检查天空朝向与接缝、玩家碰撞、多人出生点、回传和实际回血效果。自动化结果无法确认游戏客户端或服务器插件的具体表现。

V1.5 的智能布光

- `route15.js` 只读扫描实体与可站立面。近邻连线用于选取照明位置，不作可达性判断。`lighting15.js` 估算直射光，处理补光、重布、清除和保留列表，返回待增删实体。逻辑以同一份 Build.flatten 快照为准。
- `lamp15.js` 检查灯具支撑、边界及交叠。非碰撞灯具与光源通过标签配对，找不到安装面时保留光源。`lighting15_view.js` 在独立场景对比方案，`lighting15_ui.js` 核对工程、修订号和选区，再以一条 edit 提交。测试应验证 Esc、撤销、重做和过期建议。
- 桌面端 `lighting` 接口使用建造规划配置。仅接收作者描述、配置修订号和经过校验的八项统计及设置。测试用模拟响应覆盖八个规划服务商、参数校验、配置变化和失败处理。开发测试无需真实密钥。
- 以下测试从源码根目录执行。可选的 VHLT 测试请把路径换成实际编译器目录。最后一项使用本机已安装的 Electron，自动化采用临时用户目录。

    node tests/route15.test.js
    node tests/lamp15.test.js
    node tests/lighting15.test.js
    node tests/lamp15.test.js --vhlt <编译器所在目录>
    node make.js
    electron qa/lighting15.cjs

在 Windows 上用内置示例的副本检查“智能补光”和“按路线重布”，应用后按 F7，检查实际烘焙结果。再用 CS 1.6 检查跳台、灯具净空、动态机关与帧率。需验证投稿包时，请另外核对 RES、依赖、计时与出生点。

V1.4 的创作效率与操作体验

- 选择相似和右键菜单按当前视口、对象及纹理提供操作。核对多条件交集、悬停预览、替换与追加选区、隐藏组和隔离范围。3D 右键需区分短按菜单与长按或拖动飞行，二维需保留右键拖动平移。跨工程剪贴板的测试见 V1.65。
- `play13.js` 和 `preview13_ui.js` 增加指定平台试跳及准星选面。按 F 返回编辑后，Alt+F5 根据当前碰撞几何验证上一次存点或出发处，必要时在附近寻找安全位置。重试记录只留在当前工程的内存中，避免直接复用编辑前的实体索引。
- `macro14.js` 解析受限的操作步骤，在临时几何上逐步预览。`macro14_ui.js` 记录受支持的编辑命令，整批应用写入一条撤销记录。桌面程序通过 `preferences.go` 单独读写 `uks-actions.json`，单个动作可用 `.uks-actions.json` 交换。测试应覆盖缺图、无效步骤、导入限制、未确认的预览和撤销。
- `dimension14.js` 和 `dimension14_ui.js` 使用单个固体的世界轴包围盒计算新尺寸。检查三轴与三种固定位置、UV 锁定、实体及组归属、越界与退化保护。双击尺寸进入预览，确认后替换原固体。飞行、试跳与其他建造工具工作时收起尺寸控件。

在源码根目录依次运行下列命令。前四项是 Node.js 逻辑测试。用 `node make.js` 更新页面后，使用本机 Electron 逐项执行交互测试，避免窗口争抢焦点。测试不要求配置在线 API。

    node tests/quick14.test.js
    node tests/dimension14.test.js
    node tests/macro14.test.js
    node tests/play13.test.js
    node make.js
    electron qa/quick14.cjs
    electron qa/dimension14.cjs
    electron qa/macro14.cjs
    electron qa/preview13.cjs

Windows 实机验收时，建议用鼠标和触控板分别测试右键短按、拖动和长按。再从平台进试跳，存点后按 F 选面，修改尺寸，按 Alt+F5 核对返回位置。重启 UKS 检查动作库，最后用 CS 1.6 复核实际跳距和机关。

V1.3 的即时试跳和光照预览

- `play13.js` 读取当前固体和实体，复用 JumpLab 的凸体扫掠与空间索引。模拟每步 0.01 秒，检查站蹲空间、贴地、台阶、空中加速和碰撞。计时、存点、回传和独立下沉台的状态只存在于本次试跳。复杂机关、服务器插件和编译后的精确碰撞仍需在 CS 1.6 内验证。
- `light13.js` 为实时预览选取最多 16 盏光源，按像素估算颜色和强度，不计算遮挡与反弹。编译预览校验 GoldSrc BSP v30 的几何、纹理和光照数据，构造独立的光照图集。多样式表面只显示静态样式。曝光不会写入 MAP。
- `preview13_ui.js` 和 `preview13.css` 管理 3D 视口、键盘与鼠标、临时状态和返回编辑。F5 进入试跳，Shift+F5 优先使用出生点，F6 切换明暗，F7 打开编译光照。编译光照中按 Home 跳至出生点，按住 Tab 对照全亮。`build_ui.js` 按工程名、修订号和编译任务核对 BSP。仅为光照预览发起的构建不会安装到游戏目录。

在源码根目录运行下列命令。前三项只需 Node.js，第四项使用可在本机运行的 Electron 和临时用户目录，最后一项另需本机可执行的 VHLT。将 `<目录>` 替换为包含四个编译程序的实际目录。

    node tests/play13.test.js
    node tests/light13.test.js
    node make.js
    electron qa/preview13.cjs
    node tests/light13.test.js --vhlt <目录>

运动测试包括视角与出生点、站蹲切换、跳跃、台阶、碰撞、存读点、回传、计时和下沉台。离线 Electron 测试检查原生按键、窗口失焦、预览期间的编辑保护、光照切换、删灯重绘、撤销和窄屏布局。VHLT 测试编译双色灯光房间，核对 BSP 的受光方向和子模型，并验证缺少 RAD 光照时拒绝显示。

V1.3 开发时在 macOS 使用 Electron 桌面窗口和本机 VHLT 验证预览流程。尚未在 Windows 真机或 CS 1.6 游戏内试跳。建议在 Windows 核对鼠标锁定、失焦与快捷键，再用同一张地图对照实机跳距、机关行为和光照。

V1.2 的 construction12.js 统一处理七种路径构件的参数、中文指令、预览与关联记录。cliff12.js 在开放折线两侧生成凸固体，architecture12.js 负责台阶、护栏和连拱门。path114_ui.js 管理点位、预览历史、实材与线框及整组替换。重编时只排除正在替换的原构件，沿线加建时保留并检查原件。

工程格式仍为 schemaVersion 2。可选的 meta.constructions 保存路径及其世界固体成员。scene_ui.js 在重排后按固体引用更新成员，重新载入时校验成员和指纹。局部修改、删除或转为实体会解除整条路径的参数关联。缺少记录的旧工程仍能打开。MAP、JMF 和 RMF 仅保存普通几何与实体。台阶和连拱门要求等高节点，岩壁开口按中心线水平弧长计算。预览检查不涵盖游戏中的实际跳跃和插件行为。

运行以下测试。前两项可追加 `--vhlt <编译器所在目录>`，用本机工具编译并回读 BSP v30。生成页面后用 Electron 运行 `qa/construction12.cjs`，核对本地中文调整、二次编辑、材质、撤销重做、重开工程、解除关联和窄窗口布局。

    node tests/cliff12.test.js
    node tests/architecture12.test.js
    node tests/construction12.test.js
    node make.js
    electron qa/construction12.cjs

V1.1.5 evo 的基础实体是手动工具。kz115.js 校验选区、参数和目标关系并生成待提交实体。kz115_ui.js 在确认后用一次 edit 写入，已有独立实体在原位置更新。kzpick115_ui.js 复用 3D 编辑控制器返回坐标，取点本身不写入地图。kzcheck115.js 为地图检查提供可定位的问题。此功能不扩展智能建造的指令或 API 参数。

执行 `node tests/kz115.test.js` 和 `node tests/kzcheck115.test.js`，检查内置示例、跳台独立性、计时按钮、回传关系、灯光与 MAP/JMF/RMF 回读。第一条命令可追加 `--vhlt <编译器所在目录>` 验证 BSP v30 实体表、独立模型和光照。运行 `node make.js`，再用 Electron 分别执行 `qa/kz115.cjs` 与 `qa/kzpick115.cjs` 测试实际交互。游戏内计时依赖服务器插件，自动化检查不覆盖插件和真实试跳。


V1.1.4 evo 的两种工具接入 direct113_ui.js，由第一行数字键 4 和 5 启动。paint114.js 处理取样快照、原 UV 保留、按实际纹理尺寸贴合与沿共边对齐。paint114_ui.js 在独立图层预览，松手前检查文档和纹理，整笔最多处理 256 面。预览只展示静态贴图，整块环绕可能有闭合接缝。

path114.js 按水平弧长采样，生成静态平台、立柱和斜接墙体。path114_ui.js 保留草稿节点和独立的撤销记录，预览及确认时使用 SpatialIndex 检查已有实心固体。应用时调用一次 edit，将整批几何写入 worldspawn。每条路径最多 64 个节点，最多生成 256 件。V1.1.4 和 V1.1.5 只在预览期间保留节点。V1.2 起，确认后的路径也会随 UKS 工程保存。

运行 `node tests/paint114.test.js` 和 `node tests/path114.test.js` 检查几何、UV、特殊材质、边界和 MAP/JMF/RMF 回读。两条命令均可追加 `--vhlt <编译器所在目录>`，编译并回读 BSP v30。运行 `node make.js` 后用 Electron 分别执行 `qa/paint114.cjs` 和 `qa/path114.cjs`，覆盖原生鼠标、取消整笔、材质与实体关系、坐标和尺寸、编辑节点、预览历史、交叠拦截、模式切换与空白工程。请另外在 Windows 和 CS 1.6 内检查实际操作与跳跃距离。

V1.1.3 evo 的 direct113_ui.js 负责 3D 编辑工具的切换、单指针捕获、拾取、投影、取消和快捷键。polygon113.js 和 polygon113_ui.js 处理局部轮廓、凹形拆分和凸体生成。vertex113_ui.js 复用 Vertex107，沿 XY 或 Z 拖动一块固体的点或边。cut113.js 和 cut113_ui.js 沿拾取面的外法线建立切割面，保留原有纹理和实体关系。direct113.css 管理大小视口的工具入口和预览栏。

运行 `node tests/polygon113.test.js` 和 `node tests/cut113.test.js` 检查几何、边界及 MAP/JMF/RMF 回读。两个命令均可追加 `--vhlt <编译器所在目录>`，生成 BSP v30 并检查顶点、光照和署名。运行 `node make.js` 后，用本机 Electron 分别执行 `qa/polygon113.cjs`、`qa/vertex113.cjs` 和 `qa/cut113.cjs`，覆盖鼠标、预览、选区、约束、材质、撤销、重做和错误处理。3D 切割与点边编辑一次只处理一个固体。多物体批量操作继续使用二维视图。

V1.1.2 evo 的 3D 表面建造由 surface112.js 计算局部平面和凸体，surface112_ui.js 与 surface112.css 管理拾取、网格、预览和输入。仅确认时通过 edit 写入一块独立的世界固体。预览按当前静态场景检查实心几何，忽略点实体和非实心区域。repeat112_ui.js 只保存最近一次可重复变换的参数和修订号。快捷键由 start.js 和 onboarding.js 管理，preferences.go 验证本机的可选 toolKeys 字段，旧版偏好可继续读取。

运行 `node tests/surface112.test.js` 检查任意角度表面、贴合精度、地图边界和 MAP、JMF、RMF 回读。可追加 `--vhlt <编译器所在目录>` 编译测试房间。执行 `node make.js` 后，用本机 Electron 分别运行 `qa/surface112.cjs`、`qa/repeat112.cjs` 和 `qa/keys112.cjs`，验证真实鼠标输入、空白起面、墙面与斜面、碰撞、取消与撤销、复制步距、快捷键交换和重启。测试使用临时用户目录，无需在线服务。

V1.1.1 evo 可直接运行 node tests/cs16.test.js 检查两队出生、任务实体、选区净空和 MAP 回读。追加 --vhlt <编译器所在目录> 可实编译 DE、CS、AS、ES 四张小图并回读 BSP。node tests/archive.test.js 和 node tests/publish.test.js 分别检查普通模式与 KZ 模式的报告和打包行为。node make.js 后用本机 Electron 运行 qa/modes111.cjs，可检查开屏、模式切换、工程和贴图内容一致、撤销重做、通用建造、FGD 选择及重新打开窗口。qa/skins.mjs 可配合原生开发后端测试设置持久化、旧配置兼容和七种皮肤。desktop_io_test.go 还会验证桌面管道传递的 BSP 内容和文件名一致。自动化检查不覆盖真实 CS 1.6 客户端及服务器插件。


V1.1.0 evo 可以单独运行以下四项，也可用 node testall.js 一并执行。附加的 BSP 检查需要本机可运行的 VHLT。把下方的 <编译器所在目录> 换成实际路径，含空格的路径请加引号。

    node tests/rockify.test.js
    node tests/modeltext110.test.js
    node tests/solid110.test.js
    node tests/snap110.test.js
    node tests/rockify.test.js --vhlt <编译器所在目录>
    node tests/solid110.test.js --vhlt <编译器所在目录>

岩石测试覆盖随机种子复现、顶面保护、材质、斜面和机关。建模测试覆盖分段、倒角、面操作、阵列、几何有效性，以及 MAP、JMF、RMF 回读。文字测试将示例指令送入几何预览，同时检查歧义输入和旧指令分流。吸附测试覆盖投影特征、隐藏物体过滤、平行面和 4096 块固体的空间查询。附加编译检查会回读 BSP v30、光照、纹理、几何和署名。


`diagnostics.js` 保留原有线框解析，新增对凸面结果的只读扫描。按实体归属和标准化平面集合检查完全重复的几何，同时标记异常平面、近零面积、超界与短于 0.1 u 的边。后者是编辑提示。常规地图检查按原有上限最多返回 80 项。

node testall.js 执行全部离线脚本测试。node tests/refine.test.js 检查修改指令解析和参数约束，node tests/refine_plan.test.js 检查目标范围与修改后几何。node tests/landscape.test.js 检查地貌采样、笔刷、几何和材质，node tests/landscape_text.test.js 检查指令解析及工程记录。可单独运行 node tests/spatial_index.test.js 和 node tests/spatial.test.js，分别检查静态相交判定和空间建造。node tests/core.test.js 可追加 MAP、WAD、JMF 或 RMF 文件名。node tests/native.test.js 可选传入 Sledge.Formats.Map.Tests/Resources 路径以扩展原生格式往返测试。未附第三方测试地图。Go 测试中，ai_test.go、providers_test.go 与 providers_plan_test.go 使用模拟传输检查各家接口字段、图片处理、建造校验、鉴权隔离、临时密钥与异常响应，无需真实密钥。preferences_test.go 和 studio10_test.go 检查主题、飞行参数、恢复副本轮换、编译参数及取消。desktop_io_test.go 验证并发管道分帧。launcher/unpack_test.go 验证首次展开、复用、异常缓存、完整运行库及 VHLT 排除情况。

V1.0.7 evo 可单独运行 `node tests/vertex107.test.js`、`node tests/carve.test.js`、`node tests/refine.test.js` 和 `node tests/refine_plan.test.js`。其中选区追改会连续执行固定顶部加厚、对齐、阵列和挖空，核对 108 块几何、独立副本引用、MAP 回读和超界阻止。使用 `node tests/vertex107.test.js --vhlt <编译器所在目录>` 检查顶点编辑后的 BSP。使用 `node tests/carve.test.js --vhlt <编译器所在目录>` 可实编译三棱柱切刀贯穿两堵墙的测试图并检查 BSP v30、光照和署名。

V1.0.6 evo 第六阶段可单独运行 `node tests/texlab.test.js` 和 `node tests/texset.test.js`，检查分类命名、矩形尺寸、拼缝处理、四级 mipmap、量化误差、六种材质结构、统一配色、种子复现、在线描述与 WAD3 回读。使用 `node tests/texlab.test.js --vhlt <编译器所在目录>` 可额外编译测试地图，核对 BSP v30 内嵌的自定义纹理和隐藏署名。

V1.0.5 第五阶段可单独运行 `node tests/vision.test.js`。测试用合成像素检查俯视轮廓和留空、区域排除、红点顺序和升降、灰度地形、几何有效性与边界，并验证 MAP、JMF 和 RMF 往返。追加 `--vhlt <编译器所在目录>` 可为三种离线结果分别加外壳，运行 CSG、BSP、VIS 和 RAD 并核对 BSP v30 和隐藏署名。需要本机可执行的 VHLT，默认测试不调用它。

V1.0.3 第四阶段的连续文字修改可以在空白工程中手动复核。用本地规则预览“向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96”，在“继续修改”中依次提交“把第3个跳台抬高16”“再抬高8”“全部抬高8”。四个台面相对原位置的高度变化应为 8、8、32、8 u。预览撤销一步后应为 0、0、24、0 u。确认前工程应保持原样，应用后一次文档撤销应恢复空图。此流程无需 API 密钥。

V1.0.2 可运行 `node tests/landscape.test.js --vhlt <编译器所在目录>`，逐一为七种默认地貌添加外壳并执行四阶段编译，检查 BSP v30 与署名纹理。macOS 上另在 Electron 开发窗口中测试了用文字指定 192 × 192 u 中心平台的山峰、峡谷和双侧层状岩壁，经过工程重开和加外壳后生成 BSP v30。山峰使用两张独立的表面及侧背贴图。以上测试没有调用付费模型，未在 Windows 或 CS 1.6 中试跑。

V1.0.1 在 macOS 的 Electron 开发窗口中用本地 VHLT 编译了内置示例、组合建造样例及从空图构建的四台双侧岩壁。空间样例通过 66 个新 Brush 的预览、写入、撤销、重做、补外壳和 BSP v30 文件头检查。编译报告核验了内嵌贴图及隐藏署名朝向。Windows x64 发行程序由交叉构建生成，未在 Windows 真机和 CS 1.6 中试跑。

此前版本在 macOS 的 Electron 桌面窗口中检查了打包入口、系统保存接口、鼠标和键盘、未保存提示、编译、BSP 回读及模拟游戏目录中的试跳副本。另用本机 Chrome 检查了界面、重启恢复、组合建造、导入与撤销、编辑、试算、导出、投稿 ZIP 回读。12 组地图在 macOS 使用本地 VHLT 完成 CSG、BSP、VIS 和 RAD，回读了纹理、署名方向、独立可见区和试跳副本。测试覆盖示例、JMF 房间、RMF 小样、手画几何及图生纹理、岩壁、拱门、地形、CSG、天空、路线以及 UKS 工程 JSON、KZ 路线 JSON 重开。JMF 和 RMF 样本搭配测试贴图库，RMF 小样另加外壳。自动化测试不涉及 Windows 真机、CS 1.6、J.A.C.K.、Hammer 或付费模型服务。

## 可选的操作回归

V1.1.0 evo 在运行 node make.js 后，用本机 Electron 可执行文件分别启动 qa/rock110.cjs、qa/model110.cjs 和 qa/snap110.cjs。三项测试在独立的临时目录中运行，覆盖默认示例、贴图预览、指令、对比与取消、直接拖面、吸附、组关系和工程撤销。测试会拦截外部 HTTP 请求。

在源码根目录运行 `node make.js` 后，可以使用 Electron 的可执行文件直接启动 `qa/geometry107.cjs`。此测试在 1024 × 640 的隔离窗口里校验顶点和整边联动、焊接、切割选择、批量 CSG、四句中文、重合固体定位和撤销。测试会拦截外部网络请求并检查异常。

运行 `node qa/refine.mjs maccheck/runner --selection` 可单独检查当前选区的四类文字编辑。两块成组跳台连续加厚、对齐、阵列、挖空，按原编号修改其中一块，再核对预览撤销重做、提交、独立组、工程完整撤销和本地请求计数。先按下文准备本机 runner 和 Chrome。

运行 node make.js 后，设置 CHROME_BIN 为本机 Chrome 可执行文件的路径。以下四条命令使用隔离的临时配置，分别检查普通和无法锁定指针的场景。只有这些额外的开发测试需要外部浏览器。使用包和标准构建流程都不依赖它。

    node qa/flight.mjs
    node qa/flight.mjs --no-lock
    node qa/routeflight.mjs
    node qa/routeflight.mjs --no-lock

qa/flightprefs.mjs、qa/skins.mjs、qa/textbuild.mjs、qa/spatial.mjs、qa/landscape.mjs、qa/refine.mjs、qa/vision.mjs 和 qa/texlab.mjs 可在 macOS 上验证飞行偏好、界面皮肤、文本建造、空间建造、地形工坊、连续文字修改、参考图建造和纹理工坊，需要本机 Chrome 和按本机架构编译的开发后端。先在 macOS 的源码目录执行以下命令。

    node make.js
    mkdir -p maccheck
    CGO_ENABLED=0 go build -trimpath -o maccheck/runner studio.go ai.go providers.go providers_plan.go providers_image.go delivery.go tools_extra.go preferences.go backup.go build_options.go desktop_io.go console_dev.go
    node qa/flightprefs.mjs maccheck/runner
    node qa/skins.mjs maccheck/runner
    node qa/textbuild.mjs maccheck/runner
    node qa/spatial.mjs maccheck/runner
    node qa/landscape.mjs maccheck/runner
    node qa/refine.mjs maccheck/runner
    node qa/vision.mjs maccheck/runner
    node qa/texlab.mjs maccheck/runner

纹理工坊回归测试使用合成图片和模拟图像 API，覆盖单张送入批量、取材、尺寸同步、分类导出、加入材质库、撤销与工程重开、成套生成、重试和停止。可追加 `--tools-dir=/path/to/bin` 核对本机 VHLT 编译结果。

参考图建造测试使用临时目录、合成图片和模拟的视觉规划响应，检查三种离线识别、区域排除和恢复、选图不发送请求、分析失败后重试、分组预览、应用与撤销。无需真实 API 密钥。可追加 `--tools-dir=/path/to/bin`，用本机 VHLT 验证离线结果的 BSP 编译。

早期的外部编译器和本机天空测试依赖独立开发环境，未随本仓库分发。

连续文字修改测试检查目标沿用、预览撤销与重做、错误后保留方案、选区按序位移和原位应用，并核对双侧岩壁只改一侧、地形保留落脚平台、网格行列变更受阻、工程撤销和在线规划请求计数。

地形工坊测试检查三维旋转、单点整平、拖动笔刷、笔触撤销与重做、换种子、预览和整组替换。另检查工程重开、手动编辑后解除联动、双侧岩壁与受保护的跳台，以及操作期间没有发起在线规划请求。

空间建造测试从内置 ubo_hb_lidu 和空白工程两条路径检查选区、单侧受阻、双侧净空、调整位置、预览失效、撤销和重做。测试还会检查空间建造没有发起在线规划请求。附近跳台的识别采用启发式规则，预览不会模拟真实跳跃或机关运动，仍需在游戏中验证。

文本测试使用隔离目录检查本地预览、整批撤销、落脚点提示、组合行号和 KZ 路线交接，不调用真实模型。

皮肤测试在隔离目录运行，检查七个预设、跟随系统、键盘选择、对比度、重启和旧配置兼容性，并核对切换前后的工程、MAP 与 WAD 内容。

桌面实现参考 [Electron 应用分发](https://www.electronjs.org/docs/latest/tutorial/application-distribution) 和 [自定义协议](https://www.electronjs.org/docs/latest/api/protocol)。
