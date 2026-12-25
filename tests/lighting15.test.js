'use strict';
const assert=require('node:assert/strict');
const {K:S,IO:I,Build:B,Lighting15:L,NativeIO:N,Light13,JumpLab}=require('../boot');
const platforms=(...xs)=>{
 const d=[I.ent()];
 for(const x of xs)B.fill(d,[x-48,-48,-32,96,96,32],'KB_TILE');
 return d
};
const spot=(x,kv={},cls='light')=>B.point(cls,[x,0,136],{_light:'255 255 255 580',...kv});
const inspect=(d,ids=null)=>L.inspect(B.flatten(d),ids);
function apply(d,plan){
 assert(plan.canApply);
 return [...d.filter(e=>!plan.remove.has(e)),...plan.add]
}
function checkPoints(scan,plan){
 assert.equal(plan.before.length,scan.route.points.length);
 assert.equal(plan.after.length,plan.before.length);
 assert.equal(plan.darkBefore,plan.before.filter(v=>v<L.threshold).length);
 assert.equal(plan.dark,plan.after.filter(v=>v<L.threshold).length);
 assert(plan.after.every(v=>Number.isFinite(v)&&v>=0));
 const ids=new Set();
 for(const light of plan.created){
  const row=light.entity,tag=row.kv._uks_lightid,p=plan.points[light.target].p;
  assert(tag&&!ids.has(tag));ids.add(tag);
  assert.equal(row.kv.classname,'light');
  assert(plan.add.includes(row));
  assert.deepEqual(row.kv._light.split(' ').map(Number),[...light.rgb,light.intensity]);
  assert(scan.world.free(light.pos));
  assert(!scan.world.ray([p[0],p[1],p[2]+4],light.pos));
  assert(L.contribution(scan.world,p,light)>0)
 }
 for(const m of plan.placed){
  assert(plan.add.includes(m.entity)&&ids.has(m.entity.kv._uks_lightid));
  assert(B.flatten([I.ent(),m.entity]).every(i=>!JumpLab.solid(i)))
 }
}
{
 const d=platforms(0,1050),original=spot(0);
 d.push(original);
 const before=I.rawMap(d),s=inspect(d),p=L.plan(s,{mode:'fill'});
 assert(s.before[0]>=L.threshold&&s.before[1]===0);
 assert.equal(p.created.length,1);assert.equal(p.created[0].target,1);
 assert.equal(p.remove.size,0);assert.equal(p.retained[0].e,original);
 assert(p.after.every((v,j)=>v>=s.before[j]));
 assert.equal(p.dark,0);checkPoints(s,p);
 const filled=apply(d,p),second=L.plan(inspect(filled),{mode:'fill'});
 assert.equal(second.canApply,false);assert.deepEqual(second.add,[]);
 assert.equal(L.plan(inspect(d,[0]),{mode:'fill'}).canApply,false);
 const selected=inspect(d,[1]),local=L.plan(selected,{mode:'fill'});
 assert.equal(local.created.length,1);assert(local.points.every(q=>q.id===1));
 assert.throws(()=>L.plan(selected,{mode:'route'}),/局部|补光/);
 assert.throws(()=>L.plan(selected,{mode:'clear'}),/局部|补光/);
 assert.equal(L.plan(inspect(d,[]),{mode:'fill'}).canApply,false);
 assert.equal(I.rawMap(d),before)
}
{
 // Light behind an opaque brush, below the surface, switched off, and
 // outside a spotlight cone must not make the target look lit.
 const d=platforms(0);
 d.push(spot(100,{_light:'255 255 255 1800'}));
 assert(inspect(d).before[0]>=L.threshold);
 B.fill(d,[48,-96,0,12,192,250]);
 const s=inspect(d,[0]),p=L.plan(s,{mode:'fill'});
 assert.equal(s.before[0],0);assert(p.canApply&&p.created.length===1);
 assert(p.created[0].pos[0]<48);checkPoints(s,p);
 assert(s.world.ray([0,0,4],[100,0,136]));assert(!s.world.free([50,0,84]));
 assert(!s.world.free([4095,0,100]));
 for(const e of [spot(0,{spawnflags:'1'}),B.point('light',[0,0,-8]),spot(0,{pitch:'90',_cone:'18'},'light_spot')]){
  assert.equal(inspect([...platforms(0),e]).before[0],0)
 }
 assert(inspect([...platforms(0),spot(0,{pitch:'-90',_cone:'18'},'light_spot')]).before[0]>L.threshold)
}
{
 // Environment illumination needs a real, unobstructed SKY intersection.
 const d=platforms(0);d.push(spot(0,{pitch:'-90'},'light_environment'));
 assert.equal(inspect(d,[0]).before[0],0);
 B.fill(d,[-256,-256,448,512,512,16],'SKY');
 const outdoors=inspect(d,[0]);
 assert(outdoors.before[0]>L.threshold);
 assert.equal(L.plan(outdoors,{mode:'fill'}).created.length,0);
 B.fill(d,[-128,-128,192,256,256,16],'CLIP');
 assert(inspect(d,[0]).before[0]>L.threshold);
 B.fill(d,[-160,-160,224,320,320,16],'KB_SIDE');
 const interior=inspect(d,[0]);
 assert.equal(interior.before[0],0);assert(L.plan(interior,{mode:'fill'}).created.length>0)
}
{
 const d=platforms(0);
 const protectedLight=spot(1000),plain=spot(0);
 d.push(protectedLight,plain,spot(1200,{targetname:'torch'}),spot(1350,{master:'lever'}),
  spot(1500,{target:'aim'},'light_spot'),spot(1800,{},'light_environment'),
  spot(2000,{},'info_sunlight'),spot(2200,{},'light_surface'),
  B.point('info_target',[0,0,16],{targetname:'aim'}),B.point('env_sprite',[0,0,220]));
 const before=I.rawMap(d),s=inspect(d),keepIds=[s.items.find(i=>i.e===protectedLight).id];
 assert.equal(s.src.sun.length,2);assert.equal(s.src.linked.length,3);assert.equal(s.src.lights.length,8);
 const route=L.plan(s,{mode:'route',keepIds}),keep=L.plan(s,{mode:'clear',keepSun:true,keepLinked:true,keepIds});
 for(const p of [route,keep]){
  assert(!p.remove.has(protectedLight));assert(p.remove.has(plain));
  assert.equal(p.retained.length,6);
  for(const item of [...s.src.linked,...s.src.sun])assert(!p.remove.has(item.e));
  assert.deepEqual(p.retained.map(i=>i.e),s.src.lights.filter(i=>!p.remove.has(i.e)).map(i=>i.e))
 }
 assert(route.canApply&&route.created.length===1);assert.equal(keep.created.length,0);
 const all=L.plan(s,{mode:'clear',keepSun:false,keepLinked:false});
 assert.equal(all.del.length,8);assert.equal(all.remove.size,8);
 assert(all.warnings.some(m=>m.includes('联动')));
 const clean=apply(d,all);
 assert.deepEqual(clean.map(e=>e.kv.classname),['worldspawn','info_target','env_sprite']);
 assert.equal(L.plan(inspect(clean),{mode:'clear'}).canApply,false);
 assert.equal(I.rawMap(d),before);
 const empty=inspect([I.ent(),spot(0)]);
 assert.equal(L.plan(empty,{mode:'route'}).canApply,false);
 assert.equal(L.plan(empty,{mode:'clear'}).canApply,true);
 assert.throws(()=>L.summary(empty,'route','factory'));
 assert.throws(()=>L.summary(s,'clear','factory'))
}
{
 const d=platforms(0);B.fill(d,[-128,-128,224,256,256,16]);
 const s=inspect(d),before=I.rawMap(d),palettes=new Set();
 for(const [preset,name] of Object.entries({jungle:'丛林',camp:'营地',factory:'工厂',mine:'矿洞',ruins:'遗迹',city:'城市',park:'乐园'})){
  assert.equal(L.presets[preset].name,name);
  const plan=L.plan(s,{mode:'route',fixtures:true,preset});
  assert(plan.canApply);assert.equal(plan.created.length,1);assert.equal(plan.placed.length,1);
  assert.equal(plan.dark,0);checkPoints(s,plan);
  assert.deepEqual(plan.created[0].rgb,L.presets[preset].main);palettes.add(plan.created[0].rgb.join());
  const lit=apply(d,plan),from=inspect(lit);
  assert.equal(from.src.fixtures.length,1);
  assert.deepEqual(from.before,plan.after);
  const remove=L.plan(from,{mode:'clear'});
  assert.equal(remove.remove.size,2);assert.equal(remove.fixtures.length,1);
  assert.equal(I.rawMap(apply(lit,remove)),before);
  const keep=L.plan(from,{mode:'clear',keepIds:[from.src.lights[0].id]});
  assert(!keep.canApply);assert.equal(keep.fixtures.length,0);
  const keepFixture=L.plan(from,{mode:'clear',cleanFixtures:false});
  assert.equal(keepFixture.remove.size,1);assert.equal(keepFixture.fixtures.length,0);
  // A manually made model of the same entity class is never paired by proximity.
  const handcrafted=B.copy(plan.placed[0].entity);delete handcrafted.kv._uks_fixture;
  const custom=inspect([...lit,handcrafted]);
  assert(!L.plan(custom,{mode:'clear'}).remove.has(handcrafted));
  const changed=L.plan(from,{mode:'route',preset,fixtures:true});
  assert.equal(changed.fixtures.length,1);assert(changed.remove.has(plan.placed[0].entity));
  assert.notEqual(changed.created[0].entity.kv._uks_lightid,plan.created[0].entity.kv._uks_lightid)
 }
 assert.equal(I.rawMap(d),before);assert.equal(palettes.size,7);
 const custom={main:[201,140,92],accent:[188,207,255],intensity:420,spacing:160};
 const p=L.plan(s,{...custom,mode:'route'});
 assert.deepEqual(p.created[0].rgb,custom.main);assert.equal(p.created[0].intensity,420);
 assert.equal(p.placed.length,0);assert.equal(p.add.length,1);
 for(const opt of [{mode:'unknown'},{preset:'unknown'},{main:[255,-1,200]},{accent:[20,20,20]},{main:[2,5]},
  {intensity:119},{intensity:651},{spacing:95},{spacing:513},{limit:0},{limit:1.5},{limit:193}])assert.throws(()=>L.plan(s,opt))
}
{
 const d=platforms(-1800,-600,600,1800),s=inspect(d);
 const few=L.plan(s,{mode:'route',limit:2});
 assert.equal(few.created.length,2);assert.equal(few.dark,2);
 assert(few.warnings.some(w=>w.includes('预算')));
 assert.equal(L.plan(s,{mode:'route',limit:4}).dark,0);
 for(let i=0;i<1949;i++)d.push(B.point('info_target',[0,0,64]));
 const capped=L.plan(inspect(d),{mode:'fill'});
 assert(!capped.canApply);assert(capped.warnings.some(w=>w.includes('预算')))
}
{
 const d=I.readMAP(S.rebuild(S.initial()).text).all,before=I.rawMap(d),s=inspect(d);
 const summary=L.summary(s,'route','factory');
 assert.equal(summary.bhop,62);assert(summary.slide>0);
 assert.equal(summary.lights,46);assert(summary.points===s.route.points.length&&summary.dark>0&&summary.dark<summary.points);
 assert.deepEqual(Object.keys(summary).sort(),['points','bhop','slide','lights','dark','span','mode','preset'].sort());
 const fill=L.plan(s,{mode:'fill',fixtures:true}),full=L.plan(s,{mode:'route',fixtures:true});
 assert.equal(fill.del.length,0);assert(fill.created.length>0&&fill.dark<fill.darkBefore);
 assert.equal(full.del.length,46);assert(full.placed.length>0);
 assert(full.dark<full.darkBefore&&full.canApply);
 assert(full.points.every((q,i)=>q.kind!=='bhop'||full.after[i]>=L.threshold));
 checkPoints(s,fill);checkPoints(s,full);
 assert.deepEqual(L.plan(s,{mode:'route',fixtures:true}).add,full.add);
 const lit=apply(d,full),verified=inspect(lit);
 assert.deepEqual(verified.before,full.after);
 assert.equal(L.plan(verified,{mode:'fill'}).created.length,0);
 const expected=full.created.map(l=>l.entity.kv._uks_lightid).sort();
 const originalDoors=d.filter(e=>e.kv.classname==='func_door');
 for(const format of ['map','jmf','rmf']){
  const data=format==='map'?new TextEncoder().encode(I.signed(lit).text):N.write(format,lit);
  const reloaded=I.parseFile('lighting.'+format,data).all;
  const list=B.flatten(reloaded),sources=L.sources(list);
  assert.equal(sources.lights.length,full.created.length);assert.equal(sources.fixtures.length,full.placed.length);
  assert.deepEqual(sources.lights.map(i=>i.e.kv._uks_lightid).sort(),expected);
  const pairs=new Map(sources.lights.map(i=>[i.e.kv._uks_lightid,i]));
  for(const e of sources.fixtures)assert(pairs.has(e.kv._uks_lightid));
  for(const l of full.created){
   const item=pairs.get(l.entity.kv._uks_lightid);
   assert.equal(item.e.kv._light,l.entity.kv._light);
   assert(item.g.center.every((v,j)=>Math.abs(v-l.pos[j])<.01))
  }
  const doors=reloaded.filter(e=>e.kv.classname==='func_door');
  assert.equal(doors.length,originalDoors.length);
  assert.deepEqual(doors.map(e=>e.kv.lip),originalDoors.map(e=>e.kv.lip));
  assert.equal(Light13.live(list).count,full.created.length);
  const clear=L.plan(L.inspect(list),{mode:'clear'});
  assert.equal(clear.fixtures.length,full.placed.length);
  assert.equal(apply(reloaded,clear).length,d.length-46)
 }
 assert.equal(I.rawMap(d),before);
 console.log('智能布光通过 · 七种风格、补光、选区、光源保护、清灯、遮挡、天光、预算、灯具关联和 MAP/JMF/RMF 回读。示例 '+summary.points+' 个采样点，补光前后偏暗 '+fill.darkBefore+' → '+fill.dark+'，路线灯 '+full.created.length+' 盏。')
}

{
 const d=platforms(0,220),s=inspect(d);
 const tight=L.plan(s,{mode:'fill',spacing:96}),wide=L.plan(s,{mode:'fill',spacing:280});
 assert.equal(tight.created[0].pos[0],0);
 assert.equal(wide.created[0].pos[0],110);
 assert.equal(wide.created.length,1);
 assert.equal(wide.dark,0)
}
