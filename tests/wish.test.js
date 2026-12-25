'use strict';
const assert=require('node:assert/strict');
const {Wish:W,PlanGeometry:P,Build:B,K:S,IO:I,JumpLab:J}=require('../boot');
const plan=text=>P.make(W.parse(text),[],0,'KB_TILE');
const tops=text=>plan(text).items.map(it=>it.g.hi[2]);
const equal=(text,expected)=>{
 const spec=W.parse(text);
 for(const [key,value] of Object.entries(expected))assert.equal(spec[key],value,text+' / '+key)
};
equal('向右生成 6 级台阶，每级升高 4',{kind:'stairs',count:6,direction:'+X',rise:4,height:128,gap:0});
equal('6级台阶，每级升高0',{rise:0,height:128});
equal('六级台阶，每级升高四，间隔三十二',{rise:4,count:6,gap:32});
equal('向左造六个跳台，高差-16，净距88，厚度32',{rise:-16,thickness:32,direction:'-X',depth:96});
equal('四个跳台，每个下降十六个单位',{count:4,rise:-16});
equal('右边做一排八个跳台，净距 112',{kind:'platforms',count:8,gap:112});
equal('生成普通跳台，数量 8 个',{count:8});
equal('做四个跳台，每跳下降 16u，宽 72，深 64，厚 32，交错',{width:72,depth:64,thickness:32,stagger:true});
equal('向前造８个跳台，净距：９６，等高',{rise:0,count:8,gap:96,direction:'+Y'});
equal('往后放置两块跳板，每跳升 0，不交错',{direction:'-Y',stagger:false,count:2,rise:0});
equal('十二个跳台，宽一百二十八，深九十六，净距六十四',{count:12,width:128,depth:96,gap:64});
equal('向右生成二十一级台阶，每级升高 4',{count:21});
equal('我想做一面不规则的岩壁，宽六百四十，高三百二十，起伏九十六，种子四十七',{kind:'wall',width:640,height:320,amplitude:96,seed:47});
equal('石拱门，外框宽 384，外框高 368，厚 80',{kind:'arch',width:384,height:368,depth:80});
equal('地形，宽 640，深 448，高 512，起伏 96',{kind:'terrain',width:640,depth:448,targetHeight:512});
equal('选中一个跳台，向右生成 6 级台阶，每级升高 16',{kind:'stairs',count:6,rise:16});
equal('4 stairs, width 96, depth 48, rise 4',{count:4,kind:'stairs',rise:4,width:96,depth:48});
assert.deepEqual(tops('向右 6 级台阶，每级升高 4'),[4,8,12,16,20,24]);
assert.deepEqual(tops('4 个跳台，每跳下降 16'),[-16,-32,-48,-64]);
assert.deepEqual(tops('5 个跳台，每跳升高 0'),[0,0,0,0,0]);
assert.equal(plan('岩壁，宽 640，高 320，起伏 96').items.length,39);
assert.equal(plan('8 个跳台，净距 96，厚 32').items[0].g.size[2],32);
assert.equal(Math.round(B.bounds(plan('地形，高 512').items).size[2]),512);
assert.equal(plan('6 级台阶，间距 32').items[1].g.lo[0],80);
const errors=[
 ['将第 3 个跳台抬高 8',/修改/],['删除两块跳台',/修改/],['把选中的跳台向右移动 32',/修改/],
 ['沿选中的跳台右侧生成岩壁，避开落脚点',/避开/],['右侧造岩壁',/位置/],
 ['岩壁，宽640，中间留一扇拱门净宽192净高160',/开洞/],['在岩壁中间开门洞',/开洞/],
 ['做一段52°滑坡',/角度/],['做六个Slide，倾角 55 度',/角度/],
 ['岩壁和拱门',/组合建造/],['台阶，贴图 UKS_SHALE',/材质库/],['3个跳台，净距16.5',/整数/],
 ['往左向右三个跳台',/方向/],['四个跳台，宽64，宽128',/宽度/],['三个跳台，自己会旋转',/修改/],
 ['做两个拱门',/每行/],['接着做三个跳台',/参考点/],['岩壁预留山洞',/开洞/],
 ['台阶，复杂装饰',/未识别/],['高度64的台阶',/每级/],['不要生成跳台',/否定/],
 ['拱门，净宽 192',/外框/],['第4块跳台下降16',/修改/],['地形，高2049',/高度/],
 ['八十个台阶',/数量/],['0个台阶',/数量/],['6级台阶，净距-40',/净距/],
 ['四个跳台，厚2',/板厚|厚度/],['跳台，净距 256，20个',/超出/],['6级台阶，每级升4；拱门',/组合建造/]
];
for(const [text,expected] of errors)assert.throws(()=>plan(text),expected,text);
const sample='10 跳，BHOP，台宽 72，净距 96，交错，岩壁';
for(const [text,n,kind,dz] of [[sample,10,'bhop',0],['做5个BHOP跳台，净距96，踩上去会下沉',5,'bhop',0],
 ['12 跳，攀爬，台宽 112，净距 88，每跳升 16，第 6 跳右转，岩壁',12,'stand',16],
 ['第六跳右转，十二跳，攀爬，每跳下降八',12,'stand',-8],['五个连跳板，每跳下降八',5,'bhop',-8],
 ['6 跳，Slide，台宽 192，净距 48，直线',6,'slide',0],['16 跳，综合，台宽 80，净距 112，折返',16,'mix',0]]){
 assert.equal(W.intent(text),'route',text);
 const a=S.ideas(text);assert.deepEqual([a.n,a.kind,a.dz],[n,kind,dz],text);
 assert.throws(()=>W.parse(text),/KZ 路线/);assert.throws(()=>W.intent(text,true),/路线/);
}
for(const [q,n] of [['6个连跳',6],['8个滑坡',8],['八个连跳台',8],['做5个BHOP跳台',5]])assert.equal(S.ideas(q).n,n,q);
const explicit=S.ideas('4个bhop跳台，宽度为72，净距为128，不交错');
assert.deepEqual([explicit.n,explicit.width,explicit.gap,explicit.shape],[4,72,128,'直线']);
for(const q of ['4跳BHOP和6跳slide','3个台阶，然后4个BHOP跳台','9跳BHOP，后面加5跳BHOP','41 跳 BHOP','六个滑坡，坡度52度','BHOP，净距 400','3 跳攀爬，每跳升高 64','6 跳 BHOP，台宽 64，台宽 128']){
 assert.ok(W.routeIssue(q),q);assert.throws(()=>W.intent(q),q)
}
assert.equal(B.generated(sample).filter(e=>e.kv.classname==='func_door').length,10);
const pad=B.flatten(I.readMAP(S.rebuild(S.initial()).text).all)[95],anchor=J.platform(pad);
const pos=[...anchor.center,anchor.z+36];
const wall=P.make(W.parse('岩壁，宽 640，高 320，起伏 96'),[pad],0,'KB_TILE');
assert.ok(wall.items.some(it=>J.sweep(it.g,pos,pos,36)?.inside));
console.log('文字建造通过 · 中英文参数、升降、间距、厚度、地形高度、歧义拦截、路线分流和 LIDU 落脚点');
