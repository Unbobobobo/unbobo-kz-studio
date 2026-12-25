'use strict';
const assert=require('node:assert/strict');
const {Spatial:P,SpatialIndex:X,PlanGeometry:G,Wish:W,K:S,IO:I,Build:B,Advanced:A}=require('../boot');
const texture='KB_ROCK',pad=[-32,-32,-16,64,64,16];
function make(rows=[pad],extras=[]){
 const doc=[I.ent(),...extras];
 for(const row of rows)B.fill(doc,row);
 return B.flatten(doc)
}
function entity(classname,lo,hi){
 return {kv:{classname},solids:[B.block(lo,hi,'KB_TILE')]}
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,a+' != '+b);
const ctxOf=(items,ids=[0],height=128)=>P.context(items,ids.map(i=>items[i]),height);
const read=q=>{const r=P.read(q);assert.ok(r,q);return r};
const build=(ctx,q,over)=>P.place(ctx,read(q),texture,over);
const kinds=(ctx,rect,d)=>P.inspect(ctx,make([rect]),d).zones.map(z=>z.kind);
const one=make(),ctx=ctxOf(one),empty=ctxOf([],[]);
function check(ctx,result){
 assert.ok(result.blocks.length>0);
 assert.equal(result.items.length,result.blocks.length);
 assert.equal(result.spatial.placements.reduce((n,p)=>n+p.count,0),result.blocks.length);
 assert.ok(!P.inspect(ctx,result.items).blocked);
 for(const it of result.items){
  assert.ok(A.volume(it.g)>0);
  assert.ok([...it.g.lo,...it.g.hi].every(v=>Math.abs(v)<=4095.000001));
  assert.ok(it.g.fs.every(f=>f.poly.length>=3&&f.tex===texture))
 }
 const raw=I.rawMap([{kv:{classname:'worldspawn'},solids:result.blocks}]);
 assert.equal(I.readMAP(raw).count,result.items.length)
}
// Ordinary construction stays independent from spatial placement.
assert.equal(P.read('岩壁，宽 640，高 320，起伏 96'),null);
assert.equal(P.read('向右 6 级台阶，每级升高 16'),null);
assert.equal(P.read('石拱门',true).spec.kind,'arch');
const wallText='沿选中跳台右侧生成岩壁，宽 640，高 320，起伏 96，种子 47，避开落脚点';
const parsed=read(wallText);
assert.equal(parsed.spec.kind,'wall');assert.equal(parsed.spec.width,640);
assert.equal(parsed.spec.height,320);assert.equal(parsed.spec.seed,47);
assert.equal(parsed.options.side,'right');assert.equal(parsed.fit,false);
assert.equal(read('给选中台面右侧加一面岩壁，离平台至少64').options.gap,64);
assert.equal(read('沿选区生成岩壁，高256').fit,true);
assert.throws(()=>P.read('在右侧生成岩壁，然后生成跳台'),/先建好跳台/);
assert.equal(read('沿着我选中的这段路线，在左右两侧生成自然的峡谷岩壁').options.side,'both');
assert.equal(read('在所选跳台右侧生成一面岩壁，高 320').options.side,'right');
assert.equal(read('在当前选区的右侧放一面岩壁').spec.kind,'wall');
assert.equal(read('沿着选中的路线两侧自动生成岩壁，预留 96，净空 120').options.height,120);
const normalized=read('沿选区右侧生成岩壁，水平预留四十八，上方净空一百四十四');
assert.equal(normalized.fit,true);
assert.deepEqual(normalized.options,{side:'right',gap:48,height:144});
assert.throws(()=>P.place(ctx,normalized,texture),/净空/);
check(ctxOf(one,[0],144),P.place(ctxOf(one,[0],144),normalized,texture));
assert.throws(()=>build(empty,wallText),/选中|选区/);
assert.throws(()=>P.read('岩壁，右侧 @ 0 32 0'),/多行|坐标/);
assert.throws(()=>P.read('岩壁，左侧，右侧'),/冲突/);
assert.throws(()=>P.read('右侧岩壁，预留 32，水平预留 64'),/冲突/);
assert.throws(()=>P.read('右侧台阶，预留 32',true),/只放置|只支持/);
assert.throws(()=>P.read('向左生成右侧岩壁'),/朝向/);
assert.throws(()=>P.read('关闭自动避让，右侧岩壁'),/保护/);
for(const gap of [-1,513,2.5,NaN])assert.throws(()=>P.place(ctx,parsed,texture,{gap}),/预留/);
for(const h of [71,513,72.5,NaN])assert.throws(()=>ctxOf(one,[0],h),/净空/);
// Explicit sides keep world axes. Actual bounds, not nominal wall thickness,
// determine clearance. Check map re-read and deterministic output as well.
const before=JSON.stringify(one);
for(const [word,side,u,positive] of [['右侧','right',0,true],['左侧','left',0,false],['前方','front',1,true],['后方','back',1,false]]){
 const text=word+'岩壁，宽128，高128，起伏32，预留80';
 const result=build(ctx,text),bounds=B.bounds(result.items);
 check(ctx,result);
 const [p]=result.spatial.placements;
 assert.equal(p.side,side);assert.equal(p.sideGap,80);
 near(positive?bounds.lo[u]:-bounds.hi[u],112);
 near(bounds.center[1-u],0);near(bounds.size[1-u],128);near(bounds.size[2],128);
 assert.deepEqual(build(ctx,text).blocks,result.blocks)
}
assert.equal(JSON.stringify(one),before);
const floor=build(ctx,'右侧地形，宽128，深96，高64，预留0');
check(ctx,floor);
near(B.bounds(floor.items).size[2],64);
assert.ok(floor.spatial.placements[0].sideGap>=16,'zero gap still protects the pad edge');
check(ctx,build(ctx,'在选中的跳台前面建一道拱门，外框宽192，高160，厚64，净空128'));
// Protect the entire selected top and the player half-width outside its edge.
// A face just touching a guard is not a collision.
assert.deepEqual(kinds(ctx,[40,24,2,4,4,2]),['pad']);
assert.deepEqual(kinds(ctx,[48,24,2,4,4,2]),[]);
assert.deepEqual(kinds(ctx,[0,0,128,4,4,4]),[]);
assert.deepEqual(kinds(ctx,[0,0,127,4,4,4]),['pad']);
assert.deepEqual(kinds(ctx,[0,0,0,4,4,4],[49,0,0]),[]);
assert.deepEqual(kinds(ctxOf(one,[0],256),[0,0,175,4,4,4]),['pad']);
const row=make([pad,[224,-32,16,64,64,16]]),line=ctxOf(row,[0,1]);
assert.equal(line.pads.length,2);assert.equal(line.primary,0);
assert.deepEqual(kinds(line,[128,-4,52,8,8,4]),['link']);
assert.deepEqual(kinds(line,[128,16,52,8,8,4]),[]);
assert.deepEqual(kinds(line,[128,-4,159,8,8,4]),['link']);
assert.deepEqual(kinds(line,[128,-4,160,8,8,4]),[]);
assert.equal(P.inspect(line,make([[128,-4,52,8,8,4]])).objects.length,0);
const unselected=ctxOf(row);
assert.equal(unselected.neighbors.length,1);
assert.deepEqual(kinds(unselected,[232,0,40,4,4,4]),['neighbor']);
assert.deepEqual(kinds(unselected,[128,0,52,8,8,4]),[]);
// Query unselected tops beyond the anchor's normal scan radius at the proposed location.
const distant=ctxOf(make([pad,[2048,0,-16,64,64,16]]));
assert.equal(distant.neighbors.length,0);
assert.deepEqual(kinds(distant,[2064,8,64,4,4,4]),['neighbor']);
const bothText='沿选中路线两侧生成岩壁，高128，起伏32，预留64，净空128';
for(const [c,sides] of [[line,['back','front']],[ctxOf(make([pad,[-32,224,-16,64,64,16]]),[0,1]),['left','right']]]){
 const r=build(c,bothText),placements=r.spatial.placements;
 check(c,r);assert.equal(r.spatial.links,1);assert.equal(r.spatial.protected,2);
 assert.deepEqual(placements.map(p=>p.side).sort(),sides);
 assert.ok(placements.every(p=>p.width===320&&p.sideGap>=64));
 assert.equal(X.create(r.items.slice(0,placements[0].count)).hits(r.items.slice(placements[0].count)).length,0)
}
// Triggers, non-solid helpers and lights are never reference solids. Spawn
// locations and teleport destinations remain protected even though they are points.
for(const cls of ['info_player_start','info_player_deathmatch','info_teleport_destination','light']){
 const items=make([pad],[B.point(cls,[116,0,36])]),c=ctxOf(items);
 const isSpawn=cls!=='light';
 assert.equal(c.spawn.length,Number(isSpawn));
 assert.deepEqual(kinds(c,[112,0,4,8,8,4]),isSpawn?['spawn']:[]);
 assert.deepEqual(kinds(c,[132,0,4,8,8,4]),[]);
 assert.equal(P.inspect(c,make([[112,0,4,8,8,4]])).objects.length,0);
 const r=build(c,'右侧地形，宽96，深64，高64，预留64');
 check(c,r);assert.equal(r.spatial.placements[0].sideGap>64,isSpawn);
 assert.throws(()=>build(ctxOf(items,[0,1]),wallText),/点实体|非实心/)
}
for(const cls of ['trigger_teleport','trigger_multiple','func_water','func_illusionary','func_wall','func_door']){
 const items=make([pad],[entity(cls,[80,-128,-16],[88,128,256])]),c=ctxOf(items);
 const physical=['func_wall','func_door'].includes(cls);
 assert.equal(P.inspect(c,make([[84,0,24,8,8,8]])).objects.length,Number(physical));
 if(physical){
  assert.throws(()=>build(c,'右侧地形，宽96，深64，高64，预留64'),/隔开|位置/);
  const r=build(c,'自动选侧地形，宽96，深64，高64，预留64');
  assert.notEqual(r.spatial.placements[0].side,'right');check(c,r)
 }else{
  const r=build(c,'右侧地形，宽96，深64，高64，预留64');check(c,r);
  near(r.spatial.placements[0].sideGap,64);assert.throws(()=>build(ctxOf(items,[0,1]),wallText),/触发|非实心/)
 }
}
// Keep explicit sides and minimum spacing when sliding around local obstacles.
for(const obstacle of [[80,24,0,24,24,96],[100,20,0,24,24,96]]){
 const c=ctxOf(make([pad,obstacle]));
 const r=build(c,'右侧地形，宽96，深64，高64，预留64'),p=r.spatial.placements[0];
 assert.equal(p.side,'right');assert.ok(p.sideGap>=64);assert.ok(p.sideGap>64||p.cross!==0);
 check(c,r)
}
const barrier=ctxOf(make([pad,[-256,80,-16,512,8,256]]));
assert.throws(()=>build(barrier,bothText),/双侧/);
const fallback=build(barrier,'自动选侧岩壁，宽128，高128，起伏32');
assert.notEqual(fallback.spatial.placements[0].side,'front');check(barrier,fallback);
const border=ctxOf(make([[3984,-32,-16,64,64,16]]));
assert.throws(()=>build(border,'右侧岩壁，宽128，高128，预留64'),/4095|边界/);
check(border,build(border,'左侧岩壁，宽128，高128，预留64'));
const long=ctxOf(make([[-1750,-32,-16,64,64,16],[1700,-32,-16,64,64,16]]),[0,1]);
assert.throws(()=>build(long,bothText),/3072|跨度/);
// Reproduce the original author's default selection. The old anchored wall
// blocks the pad; a small automatic wall fits. The large right side is enclosed.
const doc=I.readMAP(S.rebuild(S.initial()).text).all,raw=I.rawMap(doc);
const existing=B.flatten(doc),lidu=ctxOf(existing,[95]),selected=existing[95];
assert.equal(selected.cls,'func_door');assert.equal(lidu.pads.length,1);
assert.ok(lidu.neighbors.length>0&&lidu.spawn.length>0);
const old=G.make(W.parse('岩壁，宽 640，高 320，起伏 96'),[selected],0,texture);
assert.ok(P.inspect(lidu,old.items).zones.some(z=>z.kind==='pad'));
assert.throws(()=>build(lidu,wallText),/#34 隔开（距选区约 22 u）/);
const safe=build(lidu,'岩壁，自动选侧，宽128，高128，起伏32');
check(lidu,safe);assert.ok(safe.spatial.placements[0].sideGap>=64);
assert.equal(I.rawMap(doc),raw);
console.log('空间建造通过，含四向定位、双侧布置、退让、边缘与连线净空、出生点、触发区、编辑边界及 LIDU #96。');
