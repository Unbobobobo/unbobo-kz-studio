// V1.4. Selection rules only inspect the live editor objects supplied by the
// caller. A shape is the set of outward supporting planes of a convex brush,
// translated to its AABB centre and normalised by one common scale.
const QuickTools14=(()=>{
 'use strict';
 const keyCache=new WeakMap(),near=(a,b)=>Math.abs(a-b)<.001;
 function shape(g){
  if(!keyCache.has(g)){
   const scale=Math.max(...g.size);
   if(!Number.isFinite(scale)||scale<=0)return '';
   const planes=g.fs.filter(f=>f.poly.length>2).map(f=>{
    const d=(f.d-SolidKit.dot(f.n,g.center))/scale;
    return [...f.n,d].map(n=>Math.round(n*1e5)).join(',')
   });
   keyCache.set(g,[...new Set(planes)].sort().join('|'))
  }
  return keyCache.get(g)
 }
 const isDoor=KZ115.independentDoor;
 const labels={size:'相同尺寸',shape:'相同形状',level:'相同顶高',type:'相同实体类型',texture:'相同贴图',bhop:'独立下沉跳台'};
 function choices(it,kz=true){
  if(it.point)return ['type','level'];
  return ['size','shape','level','type','texture',...kz&&isDoor(it)?['bhop']:[]]
 }
 function textures(it,index=-1){
  const first=it.g.fs[index]||it.g.fs.find(f=>f.n[2]>.9999);
  return [...new Set([first?.tex,...it.g.fs.map(f=>f.tex)].filter(Boolean))]
 }
 function find(list,seed,criteria,texture){
  if(!seed||!criteria.length||criteria.some(k=>!choices(seed).includes(k)))return [];
  const g=seed.g,frag=String(texture||'').toUpperCase();
  const checks={
   type:i=>i.cls===seed.cls,
   level:i=>near(i.g.hi[2],g.hi[2]),
   size:i=>i.g.size.every((n,j)=>near(n,g.size[j])),
   shape:i=>shape(i.g)===shape(g),
   texture:i=>!!frag&&i.g.fs.some(f=>f.tex.toUpperCase()===frag),
   bhop:isDoor
  };
  return list.filter(i=>!!seed.point===!!i.point&&criteria.every(k=>checks[k](i))).map(i=>i.id)
 }
 // An internal brush clipboard. Store only immutable MAP lines. No script,
 // entity link or group identifier can be carried into a paste.
 function capture(list){
  if(!list.length||list.some(i=>i.point||i.ei!==0))throw Error('仅可复制普通世界固体。');
  return list.map(i=>i.lines.slice())
 }
 function paste(rows,target,normal,grid=1){
  const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
  if(!finite(target)||!finite(normal)||Math.abs(Math.hypot(...normal)-1)>.0001||!Number.isFinite(grid)||grid<=0)
   throw Error('请指定有效的粘贴平面和网格。');
  const e=IO.ent();e.solids=rows.map(r=>r.slice());
  const list=Build.flatten([e]),box=Build.bounds(list);
  if(!list.length)throw Error('请先复制固体。');
  // Snap tangential axes while keeping the closest vertex on the actual
  // destination plane, including slants and ceilings.
  const delta=target.map((v,j)=>Math.round((v-box.size[j]/2)/grid)*grid-box.lo[j]);
  let floor=Infinity;
  for(const i of list)for(const f of i.g.fs)for(const p of f.poly)
   floor=Math.min(floor,SolidKit.dot(p,normal));
  const gap=SolidKit.dot(target,normal)-floor-SolidKit.dot(delta,normal);
  const shift=delta.map((v,j)=>v+gap*normal[j]);
  if(shift.some((n,j)=>!Number.isFinite(n)||box.lo[j]+n< -4095.00001||box.hi[j]+n>4095.00001))
   throw Error('粘贴会超出 ±4095 u 编辑范围。');
  Build.move(list,shift);
  return e.solids
 }
 return {shape,choices,labels,textures,find,capture,paste,isDoor}
})();
