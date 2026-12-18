// Local, deterministic light planning. All references belong to a single
// Build.flatten snapshot. Only the workbench may commit a returned plan.
const Lighting15=(()=>{
 'use strict';
 const fail=m=>{throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const dot=SolidKit.dot,sub=SolidKit.sub,dist=(p,q)=>Math.hypot(...sub(p,q));
 const styles={
  jungle:['丛林','林隙日光 · 青绿漫射',[222,249,199],[129,218,185],355,284,180],
  camp:['营地','暖黄篝火 · 琥珀边光',[255,205,144],[255,157,94],405,232,132],
  factory:['工厂','冷白顶灯 · 安全橙',[219,236,255],[255,181,95],385,288,186],
  mine:['矿洞','钨丝暖光 · 冷色引路',[255,211,153],[132,207,255],315,192,116],
  ruins:['遗迹','砂岩余晖 · 浅青石色',[255,229,182],[160,216,208],345,250,166],
  city:['城市','银蓝街灯 · 暖白橱窗',[195,218,255],[255,206,143],390,268,172],
  park:['乐园','柔白主光 · 粉蓝点缀',[255,220,244],[113,221,255],372,212,146]
 };
 const presets=Object.fromEntries(Object.entries(styles).map(([key,[name,desc,main,accent,intensity,spacing,height]])=>[key,{preset:key,name,desc,main,accent,intensity,spacing,height}]));
 function style(options){
  const base=presets[options.preset||'factory'];if(!base?.main)fail('请选择有效的光照风格。');
  const s={...base};
  for(const key of ['main','accent']){
   const a=options[key]??s[key];
   if(!Array.isArray(a)||a.length!==3||a.some(v=>!Number.isInteger(v)||v<0||v>255)||Math.max(...a)<40)fail('请使用有效的 RGB 灯色，至少一个通道应达到 40。');
   s[key]=a.slice()
  }
  for(const [key,min,max] of [['intensity',120,650],['spacing',96,512]]){
   const v=options[key]??s[key];
   if(!Number.isInteger(v)||v<min||v>max)fail(key==='spacing'?'参考间距应为 96–512 u。':'亮度应为 120–650 的整数。');
   s[key]=v
  }
  return s
 }
 const classes=new Set(['light','light_spot','light_environment','light_surface','info_sunlight']);
 const isLight=i=>i.point&&classes.has(i.cls);
 const linked=i=>!!String(i.e.kv.targetname||'').trim()||!!String(i.e.kv.target||'').trim()||!!String(i.e.kv.master||'').trim();
 const env=i=>i.cls==='light_environment'||i.cls==='info_sunlight';
 const fixture=i=>i.cls==='func_illusionary'&&i.e.kv._uks_fixture==='1'&&!!i.e.kv._uks_lightid;
 function sources(items){
  const lights=items.filter(isLight);
  return {lights,sun:lights.filter(env),linked:lights.filter(linked),fixtures:[...new Set(items.filter(fixture).map(i=>i.e))]}
 }
 // Clip a segment against each convex brush, retaining the first surface.
 // A ray to a sun must reach an actual sky face, not just leave the map.
 function scene(items){
  const index=SpatialIndex.create(items,i=>JumpLab.solid(i)&&!i.g.fs.every(f=>/^(CLIP|PLAYERCLIP|MONSTERCLIP|ORIGIN|SKIP|HINT|BEVEL)$/i.test(f.tex)));
  function ray(a,b){
   const v=sub(b,a),lo=a.map((x,j)=>Math.min(x,b[j])-.01),hi=a.map((x,j)=>Math.max(x,b[j])+.01);
   let best=1,hit=null;
   outer:for(const it of index.query({lo,hi})){
    let min=0,max=best,enter=null;
    for(const f of it.g.fs){
     const diff=f.d-dot(f.n,a),rate=dot(f.n,v);
     if(Math.abs(rate)<1e-8){if(diff<-.0001)continue outer;continue}
     const t=diff/rate;
     if(rate<0){if(t>min){min=t;enter=f}}else max=Math.min(max,t);
     if(min>=max-1e-7)continue outer
    }
    if(min<best&&max>1e-7){hit={it,face:enter,t:min};best=min}
   }
   return hit
  }
  const free=p=>{
   if(p.some(x=>!Number.isFinite(x)||Math.abs(x)>4093))return false;
   const box={lo:p.map(x=>x-2),hi:p.map(x=>x+2)};
   return !index.query(box).some(i=>SpatialIndex.overlap(box,i.g))
  };
  return {ray,free}
 }
 const above=p=>[p[0],p[1],p[2]+4];
 // Perceptual relative estimate in editor units, not lux, engine lightmaps,
 // or an API decision. Do not assume sky, bounce or texture illumination.
 function contribution(world,p,l){
  const lum=(.2126*l.rgb[0]+.7152*l.rgb[1]+.0722*l.rgb[2])/255;
  const eye=above(p);
  if(l.type==='sun'){
   if(l.dir[2]>=-.01)return 0;
   const hit=world.ray(eye,eye.map((v,j)=>v-14000*l.dir[j]));
   return hit?.face?.tex==='SKY'?lum*l.intensity/250*(-l.dir[2]):0
  }
  const delta=sub(l.pos,eye),d=Math.hypot(...delta);
  if(delta[2]<=0||d>830||!d)return 0;
  let scale=1;
  if(l.type==='spot'){
   const cos=-dot(l.dir,delta)/d,outer=Math.cos(l.outer*Math.PI/180);
   if(cos<=outer)return 0;
   scale=clamp((cos-outer)/Math.max(.0001,Math.cos(l.inner*Math.PI/180)-outer),0,1)
  }
  const score=scale*lum*(l.intensity/325)*1.55*(delta[2]/d)/(1+d*d/51000);
  if(score<.035||world.ray(eye,l.pos))return 0;
  return score
 }
 const threshold=.48;
 function inspect(items,ids=null){
  const route=Route15.scan(items,{ids}),world=scene(items),src=sources(items),live=Light13.live(items).lights;
  const points=route.points;
  const samples=points.map(q=>{const values=new Map();for(const l of live){
   const v=contribution(world,q.p,l);if(v>0)values.set(l.id,v)
  }return values});
  const sum=map=>[...map.values()].reduce((a,b)=>a+b,0);
  return {items,ids,route,world,src,live,samples,before:samples.map(sum)}
 }
 function summary(scan,mode,preset){
  const pts=scan.route.points;
  if(!pts.length||!['route','fill'].includes(mode))fail('先选择有落脚点的布光范围。');
  return {points:pts.length,bhop:pts.filter(x=>x.kind==='bhop').length,slide:pts.filter(x=>x.kind==='slide').length,
   lights:scan.src.lights.length,dark:scan.before.filter(s=>s<threshold).length,
   span:[0,1,2].map(j=>{const a=pts.map(x=>x.p[j]);return +clamp(Math.max(...a)-Math.min(...a),0,8192).toFixed(1)}),mode,preset}
 }
 function plan(scan,opt={}){
  const {items,world,route,src,live,before,samples}=scan,{points,edges}=route;
  const mode=opt.mode||'fill',s=style(mode==='clear'?{}:opt),scope=!!scan.ids;
  if(!['route','fill','clear'].includes(mode))fail('请选择布光方式。');
  if(scope&&mode!=='fill')fail('局部范围只能补光。请切回全图后再移除灯光。');
  const keep=new Set(opt.keepIds||[]),warnings=[...route.warnings];
  const del=mode==='fill'?[]:src.lights.filter(i=>!keep.has(i.id)&&!((opt.keepSun??mode==='route')&&env(i))&&!((opt.keepLinked??mode==='route')&&linked(i)));
  const remove=new Set(del.map(i=>i.e)),deleted=new Set(del.map(i=>i.id));
  const retained=src.lights.filter(i=>!remove.has(i.e));
  const preserved=new Set(retained.map(i=>i.e.kv._uks_lightid).filter(Boolean));
  const lost=new Set(del.map(i=>i.e.kv._uks_lightid).filter(Boolean));
  const fixtures=src.fixtures.filter(e=>!preserved.has(e.kv._uks_lightid)&&
   (mode==='clear'||lost.has(e.kv._uks_lightid))&&opt.cleanFixtures!==false);
  for(const e of fixtures)remove.add(e);
  const after=samples.map(row=>{let v=0;for(const [id,amount] of row)if(!deleted.has(id))v+=amount;return v});
  const left=items.filter(i=>!remove.has(i.e)),held=live.filter(l=>!deleted.has(l.id)),add=[],placed=[],created=[];
  const claimed=new Set(items.map(i=>i.e.kv._uks_lightid).filter(Boolean));
  const budget=opt.limit??96;
  if(!Number.isInteger(budget)||budget<1||budget>192)fail('每次新增光源上限可设置为 1–192。');
  const entities=new Set(left.map(i=>i.e)),models=new Set(left.filter(i=>!i.point&&i.ei).map(i=>i.e));
  let serial=1;
  const nextId=()=>{while(claimed.has('uks15_'+serial))serial++;return 'uks15_'+serial++};
  const result=()=>{
   const darkBefore=before.filter(v=>v<threshold).length,dark=after.filter(v=>v<threshold).length;
   if(mode!=='clear'&&dark)warnings.push('仍有 '+dark+' 处估算偏暗。可调整灯色、亮度或单独补光。');
   if(del.some(linked))warnings.push('将删除 '+del.filter(linked).length+' 盏联动灯。请复查开关及目标名称。');
   if(mode!=='clear'&&opt.fixtures&&created.length>placed.length)warnings.push((created.length-placed.length)+' 盏未找到合适安装面或达到灯具上限，仅添加光源。');
   if(mode!=='clear'&&!points.length)warnings.unshift('没有识别到可用落脚点，请选中平台后使用智能补光。');
   if(mode==='clear'&&src.lights.length===0&&!fixtures.length)warnings.unshift('没有可清除的光源实体。');
   if(src.lights.some(i=>i.cls==='light_surface'))warnings.push('估算不含贴图发光，请用 F7 复核。');
   if(mode==='route'&&(!points.length||!created.length)&&remove.size)warnings.unshift('未能生成替代光源。为保留原灯，已禁用应用。');
   return {mode,style:s,remove,del,fixtures,retained,add,placed,created,before,after,darkBefore,dark,warnings:[...new Set(warnings)],
    canApply:(!!remove.size||!!add.length)&&(mode!=='route'||!!created.length),
    lightsBefore:live,lightsAfter:[...held,...created],points,edges}
  };
  if(mode==='clear'||!points.length)return result();
  const deg=points.map(()=>[]);for(const [a,b]of edges){deg[a].push(b);deg[b].push(a)}
  const special=(q,j)=>{
   if(['start','finish','landing','spawn'].includes(q.kind))return true;
   if(deg[j].length!==2)return false;
   const [a,b]=deg[j].map(i=>sub(points[i].p,q.p));
   return dot(a,b)>-.5*Math.hypot(...a)*Math.hypot(...b)
  };
  const order=points.map((q,index)=>({q,index,accent:special(q,index)}))
   .sort((a,b)=>b.q.priority-a.q.priority||Number(b.accent)-Number(a.accent)||after[a.index]-after[b.index]||a.index-b.index);
  const nearest=(pos,limit)=>created.some(l=>dist(l.pos,pos)<limit&&!world.ray(pos,l.pos));
  function safe(pos,p){
   return world.free(pos)&&!world.ray(above(p),pos)&&!nearest(pos,44)&&!held.some(l=>l.type!=='sun'&&dist(l.pos,pos)<18&&!world.ray(pos,l.pos))
  }
  for(const {q,index,accent} of order){
   const p=q.p;
   if(mode==='fill'&&after[index]>=threshold)continue;
   if(mode==='route'&&after[index]>=threshold&&(after[index]>=1.05||nearest([p[0],p[1],p[2]+s.height],s.spacing)))continue;
   if(created.length>=budget||entities.size+add.length>=1950){warnings.push('已到本次灯光预算，未覆盖的区域可分批补光。');break}
   let pos;
   const shifts=[[0,0],[32,0],[-32,0],[0,32],[0,-32]];
   // If two neighbouring dark landings can share a light, try their midpoint
   // first. Never move light through a wall merely to meet the requested pitch.
   if(mode==='fill'&&!accent){
    const other=deg[index].map(j=>({j,p:points[j].p})).filter(t=>after[t.j]<threshold&&
     Math.abs(t.p[2]-p[2])<56&&dist(t.p,p)<=s.spacing).sort((a,b)=>after[a.j]-after[b.j])[0];
    if(other){
     const pair=other.p.map((v,k)=>Math.round((v+p[k])*.5));pair[2]+=s.height;
     const tryLight={pos:pair,type:'point',rgb:s.main,intensity:s.intensity};
     if(safe(pair,p)&&[index,other.j].every(j=>after[j]+contribution(world,points[j].p,tryLight)>=threshold))
      shifts.unshift([pair[0]-p[0],pair[1]-p[1]])
    }
   }
   search:for(const h of [...new Set([s.height,Math.round(s.height*.72),88,56,32])])for(const [dx,dy] of shifts){
    const v=[Math.round(p[0]+dx),Math.round(p[1]+dy),Math.round(p[2]+h)];
    if(safe(v,p)){pos=v;break search}
   }
   if(!pos)continue;
   const id=nextId(),useAccent=accent||created.length%4===3;
   const rgb=useAccent?s.accent:s.main;
   const power=(v)=>clamp(Math.round(s.intensity*(accent?1.08:1)*clamp((v[2]-p[2])/s.height,.63,1.26)),80,830);
   const make=v=>({pos:v,type:'point',dir:[0,0,-1],inner:30,outer:45,intensity:power(v),rgb,id:-(created.length+1)});
   let light=make(pos),mount=null;
   if(opt.fixtures&&models.size+placed.length<380&&placed.length<64&&entities.size+add.length<1949){
    const cand=Lamp15.fit(left,pos,p,s.preset,{id,placed});
    if(cand&&safe(cand.pos,p)&&cand.pos[2]>p[2]+24&&
       contribution(world,p,make(cand.pos))>=Math.min(threshold,contribution(world,p,light)*.85)){
     mount=cand;light=make(cand.pos)
    }
   }
   if(contribution(world,p,light)<.04)continue;
   const row=Build.point('light',light.pos,{_light:[...rgb,light.intensity].join(' '),_uks_lightid:id});
   add.push(row);created.push({...light,entity:row,target:index});
   if(mount){placed.push(mount);add.push(mount.entity)}
   for(let j=0;j<points.length;j++)after[j]+=contribution(world,points[j].p,light)
  }
  return result()
 }
 return {presets,style,scene,contribution,threshold,isLight,fixture,sources,inspect,summary,plan}
})();
