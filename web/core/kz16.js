// UKS V1.65. A spawn is specified at the centre of the standing player.
// A teleport destination uses the feet plus 1 u, matching Play13.teleport.
// The planning and audit functions read the entire map, including hidden solids.
const KZ16=(()=>{
 'use strict';
 const CT='info_player_start',T='info_player_deathmatch',LAND='info_teleport_destination',HEAL='trigger_hurt';
 const fail=s=>{throw Error(s)},round=n=>+n.toFixed(5);
 const valid=p=>p?.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=4095);
 const centerOf=it=>{
  const p=String(it.e.kv.origin??'').trim().split(/\s+/).map(Number);
  if(!valid(p))return null;
  if(it.cls===LAND)p[2]+=37;
  return p
 };
 const player=p=>({lo:[p[0]-16,p[1]-16,p[2]-36],hi:[p[0]+16,p[1]+16,p[2]+36]});
 const pos=it=>it.point&&[CT,T,LAND].includes(it.cls);
 const fixed=it=>(it.ei===0||['func_wall','func_detail'].includes(it.cls))&&JumpLab.solid(it);
 const obstacle=it=>JumpLab.solid(it)&&!(it.cls==='func_door'&&(+it.e.kv.spawnflags&8));
 const overlap=(idx,g)=>idx.query(g).find(it=>SpatialIndex.overlap(g,it.g));
 const occupied=items=>items.filter(pos).flatMap(it=>{
  const p=centerOf(it);return p?[{...it,g:player(p)}]:[]
 });
 const healing=k=>['func_healthcharger','item_healthkit'].includes(k.classname)||
  ['func_door','trigger_hurt','game_player_hurt'].includes(k.classname)&&Number.isFinite(+k.dmg)&&+k.dmg<0;
 function audit(doc,items=Build.flatten(doc),{kz=true,limit=80}={}){
  const result=[];
  if(limit<1)return result;
  const add=(it,title,detail)=>{if(result.length<limit)result.push({title,detail,id:it?.id})};
  const points=occupied(items),others=SpatialIndex.create(points,()=>true);
  const solids=SpatialIndex.create(items,fixed);
  const tele=SpatialIndex.create(items,it=>it.cls==='trigger_teleport'&&!it.point);
  for(const it of items){
   if(result.length>=limit)break;
   if(!pos(it))continue;
   const landing=it.cls===LAND,what=landing?'回传落点':(it.cls===CT?'CT':'T')+' 出生点',p=centerOf(it);
   if(!p){
    if(!landing||!it.e.kv.origin||String(it.e.kv.origin).trim().split(/\s+/).every(s=>Number.isFinite(+s)))
     add(it,what+'坐标无效','请检查位置并将 X、Y、Z 设在 ±4095 u 内。');
    continue
   }
   const g=player(p);
   // Report each overlapping pair once, with a direct reference to both objects.
   const other=others.query(g).find(t=>t.id<it.id);
   if(other){
    const name=other.cls===LAND?'回传落点':'出生点';
    add(it,what===name?name+'位置重叠':what+'与'+name+'重叠','站立空间与 #'+(other.id+1)+' 重叠。'+(landing||other.cls===LAND?'若为有意共用区域，请在多人环境复核。':'请错开出生位置，避免玩家互相阻挡。'))
   }
   const hit=overlap(solids,g);
   if(hit){
    // KZCheck115 already reports a destination origin embedded in a solid.
    if(!landing||!hit.g.fs.every(f=>SolidKit.dot(f.n,it.g.center)<f.d-.01))
     add(it,what+'站立净空不足','站立范围与固体 #'+(hit.id+1)+' 相交。请留足 32 × 32 × 72 u，检查两侧、头顶和脚下。');
    continue
   }
   if(!valid(g.lo)||!valid(g.hi))add(it,what+'过于靠近地图边界','请给整个站立范围留出空间。');
   const loop=tele.query(g).find(t=>(!landing||t.e.kv.target===it.e.kv.targetname)&&SpatialIndex.overlap(g,t.g));
   if(loop)add(it,what+(landing?'可能循环回传':'位于回传区内'),'玩家站立时会碰到回传区 #'+(loop.id+1)+'，请核对位置和触发条件。');
   const dist=landing?128:64,end=[p[0],p[1],p[2]-dist];
   const below={lo:[g.lo[0],g.lo[1],g.lo[2]-dist-.01],hi:[g.hi[0],g.hi[1],g.lo[2]+.01]};
   let nearest=null;
   for(const obj of solids.query(below)){
    const q=JumpLab.sweep(obj.g,p,end,36);
    if(q&&!q.inside&&(!nearest||q.t<nearest.t-1e-6||Math.abs(q.t-nearest.t)<1e-6&&q.normal[2]>nearest.normal[2]))nearest=q
   }
   if(!nearest||nearest.normal[2]<.7)
    add(it,what+'下方未找到稳定地面','脚下 '+dist+' u 内未检测到可站立的静态面。若此处需要下落或依赖机关，请进游戏复核。')
  }
  if(kz&&result.length<limit){
   const candidates=items.filter(it=>healing(it.e.kv)&&(it.point||it.bi===0));
   if(!candidates.length)add(null,'未识别补血设施','投稿前请核对补血。可选触发体后在“基础实体”设置回血区，或按社区要求准备无补血通关录像。');
   for(const it of candidates){
    if(result.length>=limit)break;
    if(it.cls!==HEAL)continue;
    const k=it.e.kv;
    if(it.point)add(it,'回血区缺少实体固体','请用单独的世界固体建立触发区。');
    else if(+k.spawnflags&8)add(it,'回血区排除了玩家','当前标志不允许玩家触发，请检查 spawnflags。');
    else if(+k.spawnflags&2)add(it,'回血区初始关闭','确认已有其他实体负责开启，或取消初始关闭标志。')
   }
  }
  return result
 }
 function spawn(doc,items,floor,{target=16,step=48,yaw=0,anchor=null}={}){
  if(!floor||floor!==items[floor.id]||floor.e!==doc[floor.ei]||!fixed(floor)||floor.lines!==floor.e.solids[floor.bi])
   fail('请选择一块静态地板，或点“3D 选面”指定位置。');
  const top=JumpLab.platform(floor);
  const face=floor.g.fs.find(f=>f.n[2]>.99999&&f.poly.length>=3);
  if(!face||/^(SKY|CLIP|ORIGIN|AAATRIGGER|HINT|SKIP)$/i.test(face.tex))fail('请选择可见的普通地板顶面。');
  if(!Number.isInteger(target)||target<1||target>32)fail('CT 总数请填 1–32 的整数。');
  if(!Number.isFinite(step)||step<32||step>256)fail('中心间距请填 32–256 u。');
  if(!Number.isFinite(yaw))fail('请填写有效的朝向。');
  if(anchor!=null&&(!valid(anchor)||Math.abs(anchor[2]-top.z)>.01))fail('请重新选择地板顶面。');
  const origin=anchor?anchor.slice(0,2):top.center;
  const existing=items.filter(t=>t.point&&t.cls===CT).length;
  if(existing>=target)fail('已有 '+existing+' 个 CT 出生点，已达目标。调整总数可继续补充，原有点位不会移动。');
  const need=target-existing;
  if(items.length+need>45000)fail('补齐后超出编辑对象上限，请先整理地图。');
  const index=SpatialIndex.create(items,it=>obstacle(it)||!it.point&&it.cls==='trigger_teleport');
  const people=SpatialIndex.create(occupied(items),()=>true);
  const skip=[],places=[],entities=[],candidates=[];
  const odd=Math.ceil(Math.sqrt(need))%2,offset=odd?0:.5;
  // A bounded local search keeps very large floors responsive. Start near
  // the marker and expand in square rings, leaving the original spawns alone.
  for(let u=-12;u<=12;u++)for(let v=-12;v<=12;v++){
   const dx=u+offset,dy=v+offset;
   candidates.push({dx,dy,ring:Math.max(Math.abs(dx),Math.abs(dy)),d:dx*dx+dy*dy})
  }
  candidates.sort((a,b)=>a.ring-b.ring||a.d-b.d||a.dy-b.dy||a.dx-b.dx);
  const angle=round((yaw%360+360)%360)%360;
  for(const {dx,dy} of candidates){
   const p=[round(origin[0]+dx*step),round(origin[1]+dy*step),round(top.z+40)],g=player(p);
   if(!valid(g.lo)||!valid(g.hi)||top.planes.some(q=>q.n[0]*p[0]+q.n[1]*p[1]>q.d-q.r+1e-5))continue;
   // Include the 4 u drop from the authored origin to the top surface.
   g.lo[2]=top.z;
   if(overlap(index,g)||overlap(people,g)){skip.push(p);continue}
   places.push(p);
   entities.push(Build.point(CT,p,{angles:'0 '+angle+' 0'}));
   if(entities.length===need)break
  }
  const why=entities.length===need?'':'附近只能新增 '+entities.length+' 个，目标还差 '+(need-entities.length)+' 个。请调小间距、调整总数或另选地板。';
  return {existing,need,entities,remove:[],places,skip,origin,top,why,notice:'已新增 '+entities.length+' 个 CT 出生点，全图共 '+target+' 个。'}
 }
 function heal(doc,list,strength=100,above=false){
  if(!Number.isInteger(strength)||strength<1||strength>9999)fail('回血强度请填 1–9999 的整数。');
  if(!list.length||list.length>256)fail('请选择 1–256 块专用触发体。');
  const seen=new Set(),zones=[];
  if(above)for(const e of doc)if(e.kv.classname===HEAL&&healing(e.kv))for(const b of e.solids)zones.push(IO.geo(b));
  const entities=list.map(it=>{
   const old=it.e?.kv;
   if(it.point||doc[it.ei]!==it.e||it.e?.solids[it.bi]!==it.lines||seen.has(it.lines))fail('选区有重复或已发生变化，请重新选择固体。');
   seen.add(it.lines);
   if(above){
    if(!fixed(it))fail('在顶面新建时，请选择一块静态地板。');
    const face=it.g.fs.find(f=>f.poly.length>=3&&f.n[2]>.99999999&&f.poly.every(p=>Math.abs(p[2]-it.g.hi[2])<.0001));
    if(!face||/^(SKY|CLIP|ORIGIN|AAATRIGGER|HINT|SKIP)$/i.test(face.tex))fail('请选带有水平顶面的普通地板。');
    const bottom=face.poly.map(([x,y])=>[x,y,it.g.hi[2]]),top=bottom.map(([x,y,z])=>[x,y,z+24]);
    if(top.some(p=>!valid(p)))fail('回血区域超出地图坐标范围。');
    const side=bottom.map((p,i)=>[p,bottom[(i+1)%bottom.length],top[i]]);
    const lines=IO.fromPolys([bottom,top,...side].map(v=>({v,t:'AAATRIGGER',legacy:[]})));
    const g=IO.geo(lines);
    if(zones.some(area=>SpatialIndex.overlap(g,area)))fail('与已有或本批其他回血区重叠，请取消重复位置。');
    zones.push(g);
    return {kv:{classname:HEAL,spawnflags:'0',damagetype:'0',dmg:String(-strength)},solids:[lines]}
   }
   if(it.ei&&(it.cls!==HEAL||!healing(old)||it.e.solids.length!==1))
    fail('请选择专用世界固体或单块回血区。其他机关不会被改写。');
   if(it.ei&&(+old.spawnflags&10))fail('所选回血区初始关闭或排除了玩家，请先在实体属性里复核标志。');
   const lines=it.lines.map(s=>s.replace(/^((?:\([^)]*\)\s*){3})\S+/,'$1AAATRIGGER'));
   if(IO.geo(lines).fs.some(f=>f.tex!=='AAATRIGGER'))fail('无法设置触发区纹理，请检查所选固体。');
   return {kv:{...(it.ei?old:{classname:HEAL,spawnflags:'0',damagetype:'0'}),dmg:String(-strength)},solids:[lines]}
  });
  if(list.every((it,n)=>it.ei&&it.e.kv.dmg===entities[n].kv.dmg&&it.g.fs.every(f=>f.tex==='AAATRIGGER')))
   fail('所选回血区已经使用这些参数。');
  return {entities,remove:above?[]:list.slice(),notice:'已设置 '+entities.length+' 个回血区，请进游戏检查实际回血效果。'}
 }
 return {spawn,heal,healing,audit}
})();
