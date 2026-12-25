'use strict';
const assert=require('node:assert/strict');
const {Refine:R,Wish:W,Spatial:S,PlanGeometry:P,Build:B,Landscape:L,LandscapeText:T}=require('../boot');
const op=(text,key,mode,value,target='all',indices)=>{
 const cmd=R.read(text);
 assert.deepEqual(cmd.ops,[{key,mode,value}],text);
 assert.equal(cmd.target,target,text);
 assert.deepEqual(cmd.indices,indices,text);
 if(target!=='all')assert.equal(cmd.explicitTarget,true,text)
};
for(const text of ['向右生成 6 级台阶，每级升高 4','六级台阶，每级升高四，间隔三十二','四个跳台，每跳下降16',
 '向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96','请帮我做一个山峰','在选中跳台右侧生成岩壁，宽 320，高 192，起伏 48，避开落脚点，预留 64',
 '沿选中路线两侧生成层状岩壁，高 256，起伏 64，预留 80','山峰，宽 768，深 576，高 320，网格 96，中央留 192×192 的落脚平台，平台高 256',
 '12 跳，攀爬，台宽 112，净距 88，每跳升 16，第 6 跳右转，岩壁','第六跳右转，十二跳，攀爬，每跳下降八',
 '做5个BHOP跳台，净距96，踩上去会下沉','四跳，移动板','6 跳，Slide，台宽 192，净距 48，直线',
 '山峰，网格 96，种子 47','地形，高 128，起伏 96','加一面层状岩壁','加一座山峰','在右侧加高山','选中一个跳台，向右生成 6 级台阶，每级升高 16','']) {
 assert.equal(R.requested(text),false,text);
 assert.equal(R.read(text),null,text)
}
for(const [text,key,mode,n] of [
 ['再高一点','height','add',16],['再高32','height','add',32],['再压低16','height','add',-16],
 ['整体降低16','dz','add',-16],['再抬高8','dz','add',8],['再往上移8','dz','add',8],
 ['再往下移动十六个单位','dz','add',-16],['整体向左平移 32u','dx','add',-32],['往后挪一点','dy','add',-16],
 ['再加两个跳台','count','add',2],['改成十二级台阶','count','set',12],['再少两级','count','add',-2],
 ['把预留改成96','clearance','set',96],['上方净空增加16','air','add',16],['换一个种子','seed','add',1],
 ['换个随机种子','seed','add',1],['种子改成0','seed','set',0],['把山峰改成山脊','profile','set','ridge'],
 ['改为双侧','side','set','both'],['改成两侧','side','set','both'],['移到左侧','side','set','left'],
 ['方向改成向前','direction','set','+Y'],['改为交错','stagger','set',true],['改成直排','stagger','set',false],
 ['每跳升高8','rise','set',8],['每级下降八','rise','set',-8],['改成等高','rise','set',0],
 ['起伏小一点','amplitude','add',-16],['加宽32，保持其他不变','width','add',32],
 ['再薄一点','thickness','add',-16],['调整高度到128','height','set',128],['高度降低16','height','add',-16],['再把它压低一点','height','add',-16],
 ['起伏调小一点','amplitude','add',-16],['起伏再大一些','amplitude','add',16],
 ['加宽到128','width','set',128],['再往上抬8','dz','add',8],['再往右32','dx','add',32],['数量多2个','count','add',2],
 ['再来两个跳台','count','add',2],['再来一个种子','seed','add',1],['每跳升高改成8','rise','set',8],
 ['高度+16','height','add',16],['高度-16','height','add',-16],['每跳高差-16','rise','set',-16],
 ['把净距拉大16','gap','add',16],['把净空提高到160','air','set',160],['移动到右边','side','set','right'],['再加深32','depth','add',32]
])op(text,key,mode,n);
for(const [text,target] of [['只改右侧','right'],['前方','front'],['全部','all'],['只改第3个跳台','indices']]){
 const c=R.read(text);assert.equal(c.scopeOnly,true);assert.equal(c.target,target)
}
op('只把右侧提高32','height','add',32,'right');
op('把第3个跳台抬高16','dz','add',16,'indices',[3]);
op('把第2到3个跳台抬高8','dz','add',8,'indices',[2,3]);
op('第二到第四个跳台向右移三十二','dx','add',32,'indices',[2,3,4]);
op('把第２个至第４个跳台往后挪１６，其他不变','dy','add',-16,'indices',[2,3,4]);
op('把右侧的墙壁整体往右移32','dx','add',32,'right');
op('第2块固体往后移8','dy','add',-8,'indices',[2]);
op('只把右侧岩壁再加高64','height','add',64,'right');
op('只把前方岩壁加高64','height','add',64,'front');
op('只改左侧，起伏改成32','amplitude','set',32,'left');
op('把后方岩壁改成碎裂岩壁','profile','set','broken','back');
for(const t of ['再抬高8','移到右侧','再高一点'])assert.equal(R.read(t).explicitTarget,false,t);
for(const t of ['全部抬高8','整体抬高8','所有跳台抬高8','把这组跳台整体上移8'])assert.equal(R.read(t).explicitTarget,true,t);
assert.deepEqual(R.read('高度改为256，起伏增加16').ops,[{key:'height',mode:'set',value:256},{key:'amplitude',mode:'add',value:16}]);
assert.deepEqual(R.read('再高32，宽640，再深16').ops,[{key:'height',mode:'add',value:32},{key:'width',mode:'set',value:640},{key:'depth',mode:'add',value:16}]);
assert.deepEqual(R.read('整体右移 8，抬高 16').ops,[{key:'dx',mode:'add',value:8},{key:'dz',mode:'add',value:16}]);
const opts={...S.settings,side:'center'};
const updates=(spec,text,settings=opts)=>R.change(spec,settings,R.read(text));
const wall=Object.freeze(L.defaults('layered')),options=Object.freeze({...opts,side:'both'});
const result=updates(wall,'高度改为256，起伏增加16，预留改成96，净空改成144，厚度加8',options);
assert.deepEqual(result.spec,{...wall,height:256,amplitude:128,depth:72});
assert.deepEqual(result.opts,{...options,gap:96,height:144});
assert.deepEqual(updates(wall,'再压低16').spec,{...wall,height:432});
assert.equal(updates({...wall,seed:999999},'换一个种子').spec.seed,0);
assert.equal(updates(wall,'移到左侧').opts.side,'left');
assert.equal(updates(wall,'网格改成64').spec.step,64);
assert.equal(updates(wall,'方向改成向前').spec.direction,'+Y');
const pads=W.parse('四个跳台，净距96');
const updated=updates(pads,'再加两个跳台，净距减少16，每跳下降8，厚度加8，改成交错').spec;
assert.deepEqual(updated,{...pads,count:6,gap:80,rise:-8,thickness:32,stagger:true});
assert.deepEqual(P.make(updated,[],0,'KB_TILE').items.map(x=>x.g.hi[2]),[-8,-16,-24,-32,-40,-48]);
const old=W.parse('地形，宽320，深192，起伏96');
const peakOf=spec=>Math.round(B.bounds(P.make(spec,[],0,'KB_TILE').items).hi[2]);
assert.equal(peakOf(updates(old,'再高32').spec),peakOf(old)+32);
assert.equal(peakOf(updates(old,'高度改为128').spec),128);
const {spec}=T.read('山峰，宽 768，深 576，高 320，网格 96，中央留 192×192 的落脚平台，平台高 256');
const original=JSON.stringify(spec);
const updatedPeak=updates(spec,'把山峰改成山脊，起伏改成128，换一个种子');
assert.equal(updatedPeak.spec.profile,'ridge');
assert.equal(updatedPeak.spec.seed,spec.seed+1);
assert.equal(updatedPeak.spec.amplitude,128);
assert.deepEqual(updatedPeak.spec.edits,spec.edits);
assert.notEqual(updatedPeak.spec.edits,spec.edits);
assert.equal(Object.keys(updatedPeak.spec.edits).length,9);
assert.ok(L.make(updatedPeak.spec).items.length);
for(const [text,re] of [['删除全部',/不支持/],['把第0个跳台抬高16',/编号/],['第4到2个台阶抬高16',/编号/],
 ['第1到100000000个跳台抬高8',/编号/],['把高度改成16.5',/整数/],['再加高-8',/正整数/],
 ['高度改为64，改成蓝色',/整数|未识别/],['加高16，旋转90度',/不支持/],['高度改为256，改一下纹理',/未识别/],
 ['宽度改成96，宽度改成128',/多次/],['右移8，左移4',/多次/],['再高一点；再低一点',/一次/],
 ['保持其他不变',/说明/],['再加高16，删除一个跳台',/不支持/],['第1个跳台抬高8，第2个跳台降低16',/未识别/]])
 assert.throws(()=>R.read(text),re,text);
for(const [obj,text,re,settings] of [
 [spec,'网格改成64',/网格行列/],[spec,'高度改成128',/笔触/],[spec,'改成层状岩壁',/互换/],
 [spec,'起伏改成641',/起伏/],[wall,'再加两个跳台',/跳台/],[wall,'预留改成96',/选区/],
 [wall,'净空改成64',/净空/,options],[wall,'厚度改为16，进深改为64',/多次/],
 [wall,'方向改成向左',/自动朝向/,options],[pads,'再高一点',/每跳/],[pads,'数量改成41',/数量/],
 [pads,'再少四个',/数量/],[pads,'板厚改成2',/厚度/],[pads,'换一个种子',/种子/],
 [old,'网格改为64',/地貌/],[W.parse('台阶'),'板厚改成8',/板厚/]
])assert.throws(()=>updates(obj,text,settings),re,text);
for(const entry of [{key:'__proto__',mode:'set',value:{}},{key:'notSupported',mode:'add',value:2},{key:'stagger',mode:'set',value:'yes'},
 {key:'width',mode:'set',value:Infinity},{key:'direction',mode:'set',value:'-Z'},{key:'dx',mode:'add',value:9000}])
 assert.throws(()=>R.change(pads,opts,{ops:[entry]}));
assert.equal(JSON.stringify(spec),original);
assert.equal(pads.count,4);
console.log('连续追改通过 · 中文与阿拉伯数字、相对与绝对值、单侧与编号、空间参数、保留笔触、拒绝歧义及新建分流');

// Geometry verbs are local even from the main prompt. Require the whole command
// to parse before starting a preview. Never guess a missing copy distance.
for(const s of ['把选中的跳台加厚 16，保持顶部高度不变。','把这几块板子的顶面统一对齐。',
 '沿 X 轴等距复制 8 个，间隔 128。','把选中的墙体向内挖空，壁厚 16。']){
 assert.equal(R.selectionRequest(s),true,s);
 assert.ok(R.read(s),s)
}
assert.equal(R.selectionRequest('在右侧生成墙体，厚 16'),false);
assert.equal(R.selectionRequest('向右 4 个跳台，净距 128'),false);
assert.equal(R.read('把这几块板子的顶面统一对齐。').selectionOp.ref,'first');
for(const [t,ref] of [['顶面对齐到最高','最高'],['上表面对齐到最低','最低'],['顶面对齐到第六个','6']])
 assert.equal(String(R.read(t).selectionOp.ref),ref,t);
assert.equal(R.read('全部顶面对齐到 Z=-24').selectionOp.value,-24);
assert.equal(R.read('向内掏空，壁厚十六个单位').selectionOp.value,16);
assert.equal(R.read('把选中的跳台加厚 16，保持顶部高度不变。').holdTop,true);
assert.deepEqual(R.read('沿 X 轴等距复制 8 个，间隔 128。').selectionOp,{kind:'copy',axis:0,sign:1,count:8,gap:false,value:128});
assert.deepEqual(R.read('沿 Y 轴负方向复制两组，净距六十四').selectionOp,{kind:'copy',axis:1,sign:-1,count:2,gap:true,value:64});
assert.deepEqual(R.read('第2到3个沿 -Z 轴复制三份，步距 64u').indices,[2,3]);
for(const bad of ['向内挖空','向内挖空，壁厚 0','向内挖空，壁厚 2.5','向外挖空，壁厚 16','顶面对齐到','顶面对齐到 Z=4096','把顶面统一对齐顺便复制',
 '沿 X 轴复制 41 个，间隔 16','沿 X 轴复制 0 个，间隔 16','沿 Y 轴复制 3 个','沿 -Z 轴正向复制 3 个，间隔 16',
 '沿 X 轴复制 3 个，步距 0','沿 X 轴复制 3 个，净距 -1','沿 X 轴复制 3 个，净距 18，间隔 20','复制三份','不要复制两个','加厚8并向上移8，保持顶部不变'])
 assert.throws(()=>R.read(bad),undefined,bad);
console.log('选区文字指令通过 · 四个原句、中文数值、方向、间隔与净距、歧义拦截');
