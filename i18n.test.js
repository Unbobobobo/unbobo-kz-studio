'use strict';
const assert=require('node:assert/strict');
const {catalog,embed}=require('./locale.cjs');
const {createCatalog}=require('./i18n.js');
const {UKSCommands:C,Wish,K,Spatial,ModelText,Construction12,Refine,LandscapeText,Build}=require('./boot');
const rows=catalog(),{translate:t,message:m,langs}=createCatalog(rows);
const dict=new Map(rows.map(row=>[row[0],row]));
assert.deepEqual(langs,['zh-CN','en','ru']);
assert.ok(rows.length>6000);
assert.equal(dict.size,rows.length);
assert.deepEqual(JSON.parse(embed()),rows);
assert.ok(!embed().includes('<'));
let templates=0;
for(const [source,en,ru] of rows){
 assert.equal(t(source,'zh-CN'),source);
 assert.equal(t(source,'en'),en,source);
 assert.equal(t(source,'ru'),ru,source);
 // Only the author's signature and credited names retain Han characters.
 for(const value of [en,ru]){
  assert.ok(!/[\u3400-\u9fff]/.test(value.replaceAll('波宝','').replaceAll('大萌新奈奈','')),value);
  assert.ok(!value.includes('\ufffd'),value)
 }
 if(!/\{\d+\}/.test(source))continue;
 templates++;
 const slots=Array.from({length:32},(_,i)=>'U'+i+'KS');
 const fill=s=>s.replace(/\{(\d+)\}/g,(_,n)=>slots[n]);
 for(const [i,lang] of langs.entries()){
  const expected=fill([source,en,ru][i]);
  assert.equal(t(fill(source),lang),expected,source+' / '+lang);
  assert.equal(m(source,lang,...slots),expected,source+' / '+lang)
 }
}
assert.ok(templates>800);
assert.equal(t('  设置\n','en'),'  Settings\n');
assert.equal(t('地图属性','ru'),'Свойства карты');
assert.equal(t('纹理生成　OpenAI · 未配置','en'),'Textures · OpenAI · Not configured');
assert.equal(t('测试规划','ru'),'Проверить план');
assert.equal(t('测试生图','en'),'Test Images');
for(const lang of ['en','ru']){
 const done=t('已按识别出的参数生成。共 10 个中间台。蓝图不保证能连跳，请在游戏中复测。',lang);
 assert.ok(!/[一-龥]/.test(done)&&done.includes('10'),done)
}
const steps='向右 6 级台阶 · 每级上升 16 · 级间距 32 · 进深 64';
assert.match(t(steps,'en'),/Rise per step 16/);
assert.match(t(steps.replace('上升','下降'),'ru'),/Спуск на ступень 16/);
assert.equal(t('已打开 保存.map','en'),'Opened 保存.map');
assert.equal(t('已保存到 C:\\地图\\工坊.wad','en'),'Saved to C:\\地图\\工坊.wad');
assert.equal(m('已打开 {0}','en','地图检查'),'Opened 地图检查');
for(const raw of ['我的地形工坊','C:\\地图\\保存.wad','textures/地形/工厂.wad','工具屋甲','func_detail','_light','KZ_Тест','海风与松树','用户的自定义光源','Карта 1','root/开门.map',null,10]){
 for(const lang of langs)assert.equal(t(raw,lang),raw);
}
assert.equal(t('设置','unknown'),'设置');
const huge='untrusted '.repeat(18000)+'王小明';
assert.equal(t(huge,'ru'),huge);
for(const [key,...localized] of rows.filter(r=>/^(?:10 跳，BHOP|12 跳，攀爬|6 跳，Slide|16 跳，综合)/.test(r[0]))){
 for(const text of localized){
  const local=C.route(text);
  assert.equal(Wish.routeIssue(local),'');
  assert.deepEqual(K.ideas(local),K.ideas(key));
  assert.deepEqual(K.generate(local),K.generate(key));
  assert.equal(Wish.intent(C.build(text)),'route')
 }
}
for(const key of ['岩壁，宽 128，高 128，厚 16，起伏 8','地形，宽 256，深 192，高 128，起伏 48','拱门，宽 256，高 224，厚 48']){
 for(const text of dict.get(key).slice(1))assert.deepEqual(Wish.parse(C.build(text)),Wish.parse(key))
}
const combo=rows.find(([key])=>key.startsWith('岩壁，宽 640，高 320，起伏 96 @'));
const layout=s=>s.split('\n').map(line=>{const [spec,offset]=line.split('@');return [Wish.parse(C.build(spec)),offset.trim()]});
for(const text of combo.slice(1))assert.deepEqual(layout(text),layout(combo[0]));
for(const text of ['6 steps right, rise 16','6 ступеней вправо, подъём 16']){
 assert.deepEqual(Wish.parse(C.build(text)),Wish.parse('向右 6 级台阶，每级升高 16'))
}
for(const text of ['Build cliffs on both sides of the selected route, height 256, clearance 80','Создать скалы с обеих сторон выбранного маршрута, высота 256, отступ 80']){
 const source=Spatial.read('沿选中路线两侧生成岩壁，高 256，预留 80');
 const cmd=Spatial.read(C.build(text));
 assert.deepEqual(cmd.options,source.options);assert.deepEqual(cmd.spec,source.spec)
}
for(const text of ['Build fractured cliffs on both sides of this path, height 256, clearance 80','Создать расколотые скалы с обеих сторон пути, высота 256, зазор 80']){
 const local=C.build(text);assert.ok(Construction12.requested(local));
 assert.deepEqual(Construction12.text(local),Construction12.text('沿这条路径两侧生成碎裂岩壁，高 256，预留 80'))
}
for(const text of ['Raise platform 3 by 16','Поднять площадку 3 на 16'])assert.deepEqual(Refine.read(C.build(text)),Refine.read('把第 3 个抬高 16'));
for(const text of ['Extrude 32','Выдавить на 32'])assert.deepEqual(ModelText.parse(C.build(text)),ModelText.parse('向外挤出 32'));
for(const text of ['Blocks 1–7, raise 8, top KB_TILE','Блоки 1–7, поднять на 8, верх KB_TILE']){
 const p=C.batch(text).replaceAll(' ','');
 assert.match(p,/1–7.*抬高8.*顶面KB_TILE/);
}
const ridge=LandscapeText.read('山脊，宽 896，深 512，高 256，网格 64');
for(const lang of langs){
 const desc=C.describe(LandscapeText.describe(ridge.spec,ridge.opts),lang);
 const parsed=LandscapeText.read(C.build(desc));
 assert.deepEqual(parsed.spec,ridge.spec);
 assert.deepEqual(parsed.opts,ridge.opts);
}
assert.throws(()=>Wish.parse(C.build('6 steps right, rise 16, unknown')));
assert.throws(()=>Wish.parse(C.build('Не создать скалу')));
assert.ok(Wish.routeIssue(C.route('10 jumps, BHOP, gap 999')));
assert.equal(C.texture('красный кирпич'),'红 砖');
assert.deepEqual(Build.procedural(C.texture('красный кирпич'),31),Build.procedural('红 砖',31));
console.log('PASS offline locales · '+rows.length+' entries · '+templates+' templates · protected fields, routes, commands, geometry and materials');
