const QuickRef=(()=>{
const makeGroups=()=>[
['人物与跳高',[
 ['使用条件','CS 1.6 经典 KZ。下面的物理估算以 100 FPS、sv_gravity 800、sv_airaccelerate 10、参考最大地速 250 u/s 为例。实服参数、帧率、连跳和插件都会改变结果。'],
 ['站立碰撞体','宽 32 × 深 32 × 高 72。水平中心到四边各 16，脚底至碰撞体原点 36。转身时碰撞方盒不跟着旋转。[1]'],
 ['蹲下碰撞体','宽 32 × 深 32 × 高 36，脚底至原点 18。蹲下只能减少高度，不会缩窄通道需求。[1]'],
 ['门洞与通道 · 建议','日常通道宽 48–64，站立净高 80–96，蹲行净高 40–48。32 宽、72 高或 36 高只是碰撞尺寸，紧贴极限时容易卡边。'],
 ['台阶','默认迈步高度约 18。普通楼梯可从升 8 或 16、踏面深 24–32 开始。做需要主动起跳的单级直角台，先试升 24–32。[2]'],
 ['站跳 · 平地起跳','竖直初速约 268.33 u/s。理论上升 45，100 FPS 离散峰值约 44.99。站直上台建议先留在 40–44 内，接近 45 要实测。[2][4]'],
 ['站跳后空中收腿','空中从站立切换蹲姿，脚底可再抬高约 18，常规直角台极限附近约 63。练习先试 48 / 56 / 60，62–63 逐级实测。起跳前已蹲下不重复获得这 18。[2]'],
 ['起跳头顶净空','同高普通站跳的头顶峰值约为起跳面上方 72 + 45 = 117。建议至少预留 128，连续起伏处从沿途最高台面向上复核。'],
 ['出生点 · 建议','info_player_start 是 CT 出生点。原点可先放在地面上方 40，水平距墙至少 24；多点中心间隔可从 48–64 起。实际检查站姿空间与头顶。']
]],
['板距与路线',[
 ['净距与中心距','沿 X 或 Y 正跳时，板距取两台相对边的空隙。净距 = 中心距 − ½ ×（前台沿跳向的长度 + 后台沿跳向的长度）。两台各宽 64，中心距 160，净距就是 96。'],
 ['为什么要减 32','等高、边平行、正对起跳时，碰撞体两端各能多覆盖 16。240 板要求中心水平位移接近 208，260 板接近 228。实跳还要留起跳和落地误差。[1]'],
 ['斜跳与切角','人物碰撞盒始终沿世界轴。两块平行长边沿法线跨越时，投影宽约 32 ×（|cos θ| + |sin θ|）。斜 45° 可达 45.25，240 间隙的理想中心位移约 194.75。小台、角对角及有障碍时需单独量。[1]'],
 ['最大板距 · LJ','Kreedz 于 2026-06-05 公布 komi 完成 260 板标准 LongJump。这里引用已确认的实跳标杆。CJ、Bhop、滑坡带速及落差跳分属不同条件，不能共用一个最大值。[5]'],
 ['普通直跑估算','忽略加速与离散判定，站跳等高飞行约 0.67 秒，水平匀速 250 时中心约走 168，理想轴向净距约 200。这个估算不考虑空中收腿、加速或边缘损失，不能代替试跳。[4]'],
 ['Climb · UKS 建议','基础路线先试净距 80–128、台面 96–128、每跳升 8–24；进阶单跳试 144–176。高度、拐角与净距尽量一次只增加一项。'],
 ['Bhop · UKS 建议','起步试净距 80–112、台面 64–96、同高或每跳升 0–8。更紧凑的连跳先留较宽落点，确认节奏后再缩台。关闭 mpbhop 连续测试。'],
 ['LJ 练习 · UKS 建议','单独练习区可从 180、192、200、208、216、224 递增，再按 2–4 u 调整。240 以上留给有明确技术目标的练习段，不把排行榜成绩当主线基准。'],
 ['高台 HJ 与边缘摩擦','默认 edgefriction 2。引擎沿速度方向向前探 16，再向下检测。典型直角边缘站姿下方落差超过约 70，蹲姿超过约 52 时可能触发更强边缘摩擦。附近台阶、斜面和设置都会改变判定。[6]'],
 ['在当前图里量距','按 ' +toolLabel('v')+' 选起跳台，按住 Shift 再选落点。俯视图标出最近边，属性栏显示水平最短净距与最高点高差。斜面实际落点可能低于最高点。选中两个水平顶面的平台后点“试算跳跃”，可查看静态障碍、腾空高度和落地余量。']
]],
['滑坡角度',[
 ['角度怎么量','角度以水平地面为 0°，竖直墙为 90°。坡角 = atan（垂直升高 ÷ 水平跑长）。水平跑长取沿最陡坡向的投影，不用斜面本身的长度。'],
 ['可站与可滑','朝上的表面法线 Z 分量小于 0.7，即坡角大于约 45.573°，才进入陡坡判定。45° 仍可站，90° 属于竖墙。判定不保证玩家一定能沿坡上滑。[3][4]'],
 ['常规滑坡 · UKS 建议','初次调试可先用 48–56°。横向留 128–192，入口与出口给出过渡空间。UKS 路线生成器的 Slide 默认高差约为水平跑长的 1.3 倍，约 52.43°，整数取整会略有变化。'],
 ['蹲滑与陡滑','按上述 100 FPS、AA 10、地速上限 250 的简化模型，纯蹲姿持续上滑约在 45.573° 至 46.141° 的狭窄区间。站姿持续向上加速的理论分界约 72.255°。带初速冲坡、侧滑、转向不受这两个数值简单限定。[3]'],
 ['跑长 128 · 切坡表','升 64 → 26.565°　｜　升 96 → 36.870°　｜　升 128 → 45.000°。这三种都在可站坡范围。'],
 ['跑长 128 · 临界坡','升 130 → 45.444°，仍在可站范围。升 131 → 45.664°，升 132 → 45.881°，升 133 → 46.097°。临界坡按 1 u 网格做，编译后实测。'],
 ['跑长 128 · 滑坡','升 144 → 48.366°　｜　升 160 → 51.340°　｜　升 192 → 56.310°　｜　升 224 → 60.255°　｜　升 256 → 63.435°。'],
 ['跑长 128 · 陡坡','升 384 → 71.565°　｜　升 400 → 72.255°　｜　升 416 → 72.897°。做陡坡前确认目标是上滑、越顶还是控制下落。'],
 ['接缝和碰撞','沿坡向相邻顶点用相同整数坐标。看起来连续的坡也可能因碰撞外壳、切刀或不同编译设置而有隐形台阶。沿上坡、下坡与侧向各跑一次。[2]']
]],
['切固体',[
 ['画块与第三轴','B 拖出矩形。XY 俯视控制 Z 厚度，XZ 正视控制 Y，YZ 侧视控制 X。第三轴覆盖范围为起面到起面 + 厚度。建议大结构网格 16–32，细节 4–8，修点 1–2。'],
 ['切出一块 51.34° 滑坡','在 XZ 正视图用 ' +toolLabel('b')+' 画宽 128、高 176 的矩形，起面 Y=0、厚度 160。把网格设为 16，按 ' +toolLabel('c')+' 从左下角上方 16 处切到右上角。按 ' +toolLabel('v')+' 选上半块并删除。保留坡面跑长 128、升 160，低端仍厚 16。'],
 ['斜切与倒角','多选纯 Brush 后按 ' +toolLabel('c')+' 拖线。默认保留两侧，沿画线方向按住 Shift 松开留左、Alt 松开留右。未穿过内部的块保持原样。网格 8 时，从同一角沿两条边各退 8 再连线，得到 45° 倒角。退 8 和 16 得到一对 26.565° / 63.435° 角。'],
 ['凸体与顶点','一个可编译的凸 Brush 至少有 4 个有效平面。'+toolLabel('p')+' 描轮廓并按 Enter 挤出，凹轮廓自动拆分。'+toolLabel('x')+' 拖点，Alt 或 Shift 单独移动重叠点中第三轴坐标较高或较低的点。“几何工具”可精调一个凸体的多个顶点，最多 96 个点。避免重合点、零厚度和细长碎面。'],
 ['挖门窗 · 建议','正视图选墙后按 ' +toolLabel('h')+' 拖出开口，贯穿墙厚。常规门洞可从 64 × 96 开始，墙厚 16。只挖浅槽时，先选墙，按 Shift 选有深度的切刀，再用 CSG 相减。'],
 ['挖空与外壳','创建房间可先画大块再向内挖空，壁厚从 16–32 起。挖空后内尺寸约等于外尺寸减去两倍壁厚。复杂岩壁别靠大量薄片密封，在背后保留简单的世界墙体。'],
 ['防卡边','同一坡面尽量使用连续切面，转折点按网格对齐。不要让两个同平面表面完全重叠。用 I 隔离后检查细缝和小台阶，斜切外墙后再做一次封闭检查。']
]],
['机关与检查',[
 ['转换实体','Ctrl+T 把所选 Brush 绑定为一个 func 或 trigger 实体，Alt+Enter 打开属性表。需要不同步运动的跳台应分别绑定。普通实体墙不能承担封闭世界的职责。'],
 ['下沉 Bhop · UKS 建议','func_door 先试 angles=90 0 0、speed=100、wait=1、lip=4。纯竖向下沉时行程约为块高减 lip。高 32、lip 4 时约走 28，匀速 100 时约 0.28 秒。检查与墙面相交及回位夹人。'],
 ['本图实例 · ubo_hb_lidu','内置原图有 71 个 func_door，speed 均为 100，wait 均为 1。其中 25 个包围盒为 64 × 64 × 36，15 个为 70 × 43 × 56。以上是原图统计，后续改图不会改写这份静态参考。'],
 ['起终点与传送','常用计时按钮 func_button 的 target 为 counter_start / counter_off。trigger_teleport 的 target 与 info_teleport_destination 的 targetname 配对。传送点与终点回程应有清晰标识。'],
 ['天空墙','外部边界用 worldspawn 封闭。天空边界整块使用 SKY，skyname 填天空图前缀。天空离最高跳跃面可先留 256–384。自定义天空的六张图在 gfx/env 另行提供。'],
 ['编译提示','漏点先查世界外壳与外部点实体。混合内容先查同块 SKY、液体和普通材质。贴图轴报错查 UV 和比例。缺贴图先导入配套 WAD。“编译诊断”可叠加 PTS / LIN 漏点轨迹。需要检查碰撞时，在编译高级参数中勾选“保留碰撞线框”。'],
 ['投稿前 · 依你提供的规则','至少 16 个 CT 出生点、一个起点与一个终点、补血设施或无补血通关证明。常规图以 60 秒以上为目标，特殊短图最低 20 秒，Slide 最低 30 秒。检查关闭 mpbhop 时的通关、回程、标距、稳定 100 FPS 及资源包。'],
 ['贴图与交付','UKS 生成 256 × 256 的 WAD3 贴图，名称最多 15 个 ASCII 字符。BSP 自动内嵌使用的贴图。模型、声音、精灵和自定义天空仍需随地图分发并检查 .res。']
]],
['空中加速与转弯',[
 ['Strafe 怎么看','把玩家当前的水平速度画成一支箭，把视角和移动键合成另一支输入箭，两箭的夹角才是下面的输入角。它和鼠标每帧要转几度是两回事。按 A 或 D 时，输入方向通常在视角左或右 90°。[7]'],
 ['为什么能超过 30','GoldSrc 把空中输入方向的目标投影限制在 min(wishspeed, 30) u/s。已有投影达到这个值时，本帧不再沿该方向加速，原有速度仍保留。总水平速度可以远大于 30 u/s。[7][8]'],
 ['最大增速与保速','入弯 250 u/s、输入 250 u/s、100 FPS、AA 10、摩擦乘数 1 时，约 88.854° 输入使下一帧速度达到 251.744 u/s。换成 92.866° 输入，水平速度保持 250 u/s，速度方向每帧改变约 5.732°。做连续弯时要随速度方向更新输入。'],
 ['逐帧怎么算','每帧可用的加速量约为 sv_airaccelerate × wishspeed × 摩擦乘数 ÷ FPS。先从目标投影减去已有投影，再把差值限制到 0 和可用加速量之间。沿输入方向把结果加到当前速度向量上。[8]'],
 ['反向减速','把输入角改到 180°，观察下一帧速度。默认例子从 250 降到 225 u/s。通道太紧时可把减速空间留在弯前，避免迫使玩家先撞墙。'],
 ['弯道留宽','这里按世界轴对齐、两臂同宽的 90° 转角估算。玩家宽 32 u，可供中心横移的宽度是净宽减 32。理想圆弧半径上限约为横移宽度的 3.414 倍。圆弧贴外墙，临界时还会擦过内角。实际作图请另留余量。[1][7]'],
 ['保速半径','UKS 把每帧位移当作圆的弦，用每帧位移 ÷ [2 × sin(每帧转角 ÷ 2)] 求半径。结果只描述恒定水平速度的转弯。加速飞行时半径会变。斜墙、立柱、坡面和台阶须单独测试。'],
 ['空中与地面','Strafing 指利用输入方向控制速度和转向，Bhop 指连续起跳。地面有摩擦，落地、再次起跳和服务器限速都可能改变入弯速度。FPS 会改变每步加速量，实际移动帧时长也会取整，不能直接把高帧率当作更宽松的通关条件。[7][8]'],
 ['在当前图里试','选中同一条走廊的两侧平行墙体，打开本页，点击“用所选净距”。先按目标入弯速度估算，再看能否有足够长的腾空时间完成转向。用目标服设置从进弯前两跳开始连测。']
]]
];
const groups=makeGroups();
window.addEventListener('uks-hotkeys-change',()=>groups.splice(0,groups.length,...makeGroups()));
const refs=[
 ['KZ-Rush · 碰撞盒、净距与斜跳','https://kz-rush.ru/en/page/calculating-distance'],
 ['KZ-Rush · 编译碰撞、台阶与跳高','https://kz-rush.ru/en/page/cliptype-physics'],
 ['KZ-Rush · 滑坡物理与角度','https://kz-rush.ru/en/page/slide-physics'],
 ['ReGameDLL_CS · 移动与起跳实现','https://github.com/rehlds/ReGameDLL_CS/blob/master/regamedll/pm_shared/pm_shared.cpp'],
 ['Kreedz · 2026 年 260 板 LJ 公告','https://kreedz.com/news/2841'],
 ['KZ-Rush · HJ 与边缘摩擦','https://kz-rush.ru/en/page/highjump-physics'],
 ['Jiangwei Chong · Half-Life Physics Reference 第 6 章 Strafing','https://jwchong.com/hl/strafing.html'],
 ['ReGameDLL_CS · PM_AirAccelerate 空中加速实现','https://github.com/rehlds/ReGameDLL_CS/blob/master/regamedll/pm_shared/pm_shared.cpp#L1268-L1302']
];
function toText(){
 const t=UKSI18N.translate;
 const section=n=>UKSI18N.locale==='zh-CN'?'【'+n+'】':'['+t(n)+']';
 return [t('Unbobo KZ Studio V{{UKS_VERSION}} · CS 1.6 KZ 制图速查　｜　单位 u'),
  t('物理条件与制作建议须区分。数据按 2026-12-14 核对。'),
  ...groups.map(([n,rows])=>'\n'+section(n)+'\n'+rows.map(([k,v])=>t(k)+'\n'+t(v)).join('\n\n')),
  '\n'+airRecord().split('\n').map(t).join('\n'),
  '\n'+t('【资料】')+'\n'+refs.map(([name,url],j)=>'['+(j+1)+'] '+t(name)+'\n'+url).join('\n')
 ].join('\n').replace(/\n/g,'\r\n')
}
let tab=0;
function selectedHint(){
 const a=selected();if(a.length===1&&fi>=0&&a[0].g.fs[fi]){
  let f=a[0].g.fs[fi],z=f.n[2],deg=Math.acos(ct(Math.abs(z),0,1))*180/Math.PI;
  return '当前所选面　'+deg.toFixed(3)+'°　·　'+(z<-.00001?'朝下的表面':z<.00001?'竖直墙面':z<.7?'陡坡判定':'可站坡角')+'　·　'+f.tex
 }
 if(a.length===2&&a.every(i=>!i.point)){let m=measure(a[0].g,a[1].g);return '当前两块　水平最短净距 '+m.gap+' u　·　顶面高差 '+m.dz+' u　·　中心距 '+m.centers+' u'}
 return '在 3D 里点击一个面，再打开速查可查看坡角。选中两块可查看净距。'
}
function calc(){
 let wrap=el('div',null,'gSlope'),[l1,x]=field('水平跑长',128),[l2,y]=field('垂直升高',160),deg=el('strong'),hint=el('span');
 x.id='bspanRun';y.id='bspanRise';deg.id='bangleOut';x.step=y.step='any';x.min='0.01';y.min='0';
 function recalc(){let r=x.valueAsNumber,h=y.valueAsNumber;if(!(r>0)||!(h>=0)){deg.textContent='—';hint.textContent='请输入正跑长和非负升高';return}
 let d=Math.atan2(h,r)*180/Math.PI;deg.textContent=d.toFixed(3)+'°';hint.textContent=(Math.cos(d*Math.PI/180)>=.7?'可站坡角':h/r>=25/8?'陡滑区间':'滑坡区间')+'　·　斜长 '+Math.hypot(r,h).toFixed(2)+' u'}
 x.oninput=y.oninput=recalc;wrap.append(l1,l2,deg,hint);recalc();return wrap
}
/*AIRGUIDE*/
function drawRef(){
 const root=b('guideScroll'),search=b('guideSearch').value.trim().toLowerCase(),tabs=b('guideTabs');tabs.replaceChildren();root.replaceChildren();
 [...groups.map(t=>t[0]),'资料来源'].forEach((t,i)=>{let n=el('button',t,!search&&tab===i?'active':'ghost');n.onclick=()=>{b('guideSearch').value='';tab=i;drawRef()};tabs.append(n)});
 let tip=el('div',selectedHint());tip.id='bguideSel';tip.style.marginTop='10px';root.append(tip);
 let hits=0;
 for(let [j,[title,rows]] of groups.entries()){if(!search&&tab!==j)continue;let found=rows.filter(r=>!search||UKSI18N.matches(search,title,...r));if(!found.length)continue;
 root.append(el('h3',title));if(j===2)root.append(calc());if(j===5)root.append(airCalc());for(let [key,t] of found){let row=el('div',null,'gRow');row.append(el('b',key),el('span',t));root.append(row);hits++}}
 if(tab===groups.length&&!search){root.append(el('h3','资料来源 · 2026-12-14 核对'),el('p','物理数据以经典 CS 1.6 条件为基准。标有建议的尺寸为 UKS 试做值，具体难度需在目标服务器实测。链接需联网打开。'));
 refs.forEach(([name,url],i)=>{let p=el('p'),a=el('a','['+(i+1)+']　'+name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);root.append(p)})}
 if(!hits&&search)root.append(el('p','没有匹配项。试试“碰撞”“滑坡”“挖孔”“板距”或“传送”。'));
 root.scrollTop=0
}
listen('refOpen',()=>{b('guideSearch').value='';drawRef();b('refGuide').showModal()});listen('guideClear',()=>{b('guideSearch').value='';drawRef()});b('guideSearch').oninput=drawRef;
listen('guideTxt',()=>saveBlob(UKSI18N.translate('UKS-KZ-速查.txt'),new Blob(['\ufeff',toText()],{type:'text/plain;charset=utf-8'})));
return {groups,toText}
})();
