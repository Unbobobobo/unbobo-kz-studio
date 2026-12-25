'use strict';
const assert=require('node:assert/strict'),{ModelText:T,IO:I,Build:B,Rockify,Solid110}=require('../boot');
const examples=[
 ['把选中的方块变成不规则岩石，保留顶部平面。',{kind:'rock',flat:true}],
 ['把这面墙等分成8段。',{kind:'split',count:8}],
 ['给选中的平台四周倒角8个单位。',{kind:'bevel',mode:'top',amount:8}],
 ['沿着这面墙向外挤出32个单位。',{kind:'extrude',amount:32}],
 ['将选中的柱子以圆形排列，半径256，一共12根。',{kind:'array',mode:'circle',radius:256,count:12}],
 ['让选中的柱子围成一圈，半径 128，八根',{kind:'array',mode:'circle',radius:128,count:8}],
 ['岩石化，层状，高密度，种子 1024，强度 75%，上限 32，保留落脚面',{kind:'rock',style:'layered',density:'high',seed:1024,amount:75,limit:32,protect:true}],
 ['沿 X 轴阶梯阵列，共八级，步距96，每级升高十六',{kind:'array',mode:'stair',axis:0,count:8,step:96,rise:16}],
 ['沿 -Y 轴直线阵列，共四份，步距96',{kind:'array',mode:'linear',axis:1,count:4,step:-96}],
 ['沿Z轴等分成八段',{kind:'split',axis:2,count:8}],
 ['沿X轴多段切割，间距 24',{kind:'split',axis:0,spacing:24}],
 ['将选中的面向内推拉16',{kind:'push',amount:-16}],
 ['当前面内缩8',{kind:'inset',amount:8}],
 ['竖边倒角4',{kind:'bevel',mode:'vertical',amount:4}],
 ['把方块改成峭壁，不保留平顶',{kind:'rock',style:'cliff',flat:false,protect:false}],
];
const doc=[I.ent()];B.fill(doc,[0,0,0,64,64,96]);
const raw=I.rawMap(doc),list=B.flatten(doc);
for(const [text,expected] of examples){
 const p=T.parse(text);assert.deepEqual(p,expected,text);
 const r=p.kind==='rock'?Rockify.preview(list,p):Solid110.preview(list,{...p,face:0});
 assert(r.parts>0);assert.equal(I.rawMap(doc),raw)
}
for(const s of ['等分成1 2段','等分成１，２段','竖边倒角1、2','把这面墙等分成0段','平台倒角-8','平台倒角8.5','分割成8段，再删除选区','岩石化，种子 1，种子 2','不要岩石化','岩石化，强度 101%','沿着墙向内挤出32','将柱子以圆形排列，半径32','内缩8并挤出4','沿Z轴直线阵列3个','把这面墙等分成8段，间距16','圈外请挤出32','岩石化，保护落脚面，不保留平顶'])assert.throws(()=>T.parse(s),s);
for(const s of ['沿 X 轴等距复制 8 个，间隔 128','向右生成6级台阶，每级升高16','沿选中路线两侧生成层状岩壁，高256，预留80','不规则山峰、宽640','10跳，BHOP','选中的墙体向内挖空，壁厚16','把这几块板子的顶面统一对齐。'])assert.equal(T.parse(s),null,s);
console.log('本地建模指令通过 · 五个原句、中文数值、负方向、强度、有效几何、歧义拦截、旧版分流');
