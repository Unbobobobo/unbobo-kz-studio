// Stable scene references keep locks attached when unrelated brush indices change.
const Edit16=(()=>{
 'use strict';
 const owner=i=>i.point?i.e:i.lines;
 function tracked(meta,list){
  if(!Array.isArray(meta?.locked16))return [];
  return [...new Set(meta.locked16.filter(n=>Number.isInteger(n)&&n>=0&&n<list.length))]
 }
 function validate(previous,oldItems,list){
  const ids=tracked(previous.meta,oldItems);
  if(!ids.length)return [];
  const now=new Map(list.map(i=>[owner(i),i])),out=[];
  for(const id of ids){
   const before=oldItems[id],after=now.get(owner(before));
   if(!after||before.e!==after.e||before.ei&&JSON.stringify(previous.doc[before.ei].kv)!==JSON.stringify(after.e.kv))
    throw Error('对象 #'+(id+1)+' 已锁定。整批操作已取消，请先解锁或从选区移除。');
   out.push(after.id)
  }
  return out
 }
 function shape(it){
  const g=it.g;
  if(it.point)return;
  const seen=new Set();
  for(const f of g.fs){
   const key=[...f.n,f.d].map(n=>Math.round(n*1e5)).join(',');
   if(seen.has(key)||!Number.isFinite(f.d)||!f.n.every(Number.isFinite)||f.poly.length<3)
    throw Error('固体 #'+(it.id+1)+' 出现重复或无效平面，请检查切割线或顶点。');
   seen.add(key);
   const sum=[0,0,0];
   for(let n=0;n<f.poly.length;n++){
    const p=f.poly[n],q=f.poly[(n+1)%f.poly.length],c=SolidKit.cross(p,q);
    for(let k=0;k<3;k++)sum[k]+=c[k]
   }
   if(!Number.isFinite(Math.hypot(...sum))||Math.hypot(...sum)<.0001)throw Error('固体 #'+(it.id+1)+' 出现退化面，已还原。')
  }
 }
 // Offer a repair only for mathematically redundant constraints. A different
 // UV or material on a coincident plane requires the mapper to choose a face.
 function repair(it){
  if(!it||it.point||it.g.fs.length!==it.lines.length)return null;
  const keep=[],remove=[],normals=[];
  const same=(a,b,t=1e-8)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<=t);
  for(const [i,f] of it.g.fs.entries()){
   const match=normals.find(g=>same(f.n,g.n)&&Math.abs(f.d-g.d)<=1e-7);
   if(match){
    if(match.tex!==f.tex||!same(match.axes,f.axes))return null;
    remove.push(i);continue
   }
   if(!f.poly.length){remove.push(i);continue}
   normals.push(f);keep.push(it.lines[i])
  }
  if(keep.length<4||!remove.length)return null;
  try{
   const next=IO.geo(keep);
   shape({...it,g:next});
   const a=EditTools.vertices(it.g),b=EditTools.vertices(next);
   if(!same(it.g.lo,next.lo)||!same(it.g.hi,next.hi)||a.length!==b.length||
    !a.every(p=>b.some(q=>same(p,q,1e-6)))||!b.every(p=>a.some(q=>same(p,q,1e-6))))return null;
   // A finite set of intersections can still describe an open brush.
   // Every retained edge must be shared by exactly two opposite face loops.
   const edges=new Map();
   for(const f of next.fs){
    const ids=f.poly.map(p=>b.findIndex(q=>same(p,q,1e-6)));
    if(ids.includes(-1)||new Set(ids).size!==ids.length)return null;
    for(let i=0;i<ids.length;i++){
     const from=ids[i],to=ids[(i+1)%ids.length],key=Math.min(from,to)+','+Math.max(from,to);
     if(!edges.has(key))edges.set(key,from);
     else if(edges.get(key)!==to)return null;
     else edges.set(key,-1)
    }
   }
   if([...edges.values()].some(v=>v!==-1)||b.length-edges.size+next.fs.length!==2)return null;
   // A plane that does not contribute vertices must contain the entire
   // resulting solid in its half-space, even near bevels.
   if(remove.some(i=>b.some(p=>SolidKit.dot(p,it.g.fs[i].n)-it.g.fs[i].d>1e-6)))return null;
   return {lines:keep,remove}
  }catch{return null}
 }
 function guard(previous,oldItems,list){
  const prior=new Map(oldItems.map(it=>[owner(it),it]));
  for(const it of list){
   if(it.point){
    // Imported out-of-range points do not block repairs elsewhere. Their kv is mutable.
    const before=prior.get(it.e);
    if(before&&previous.doc[before.ei]?.kv.origin===it.e.kv.origin)continue;
    const p=String(it.e.kv.origin??'0 0 0').trim().split(/\s+/).map(Number);
    if(p.length!==3||p.some(v=>!Number.isFinite(v)||Math.abs(v)>4095.01))throw Error('点实体 #'+(it.id+1)+' 的位置无效或越界，已还原。');
   }else if(prior.has(owner(it)))continue;
   if([...it.g.lo,...it.g.hi].some(n=>!Number.isFinite(n)||Math.abs(n)>4095.01))throw Error('对象 #'+(it.id+1)+' 超出 ±4095 u 编辑范围，已还原。');
   shape(it)
  }
 }
 function page(names,filter,now,size=24){
  const term=filter.trim().toUpperCase(),rows=term?names.filter(n=>n.includes(term)):names;
  const pages=Math.max(1,Math.ceil(rows.length/size)),at=Math.max(0,Math.min(pages-1,Math.trunc(now)||0));
  return {at,pages,total:rows.length,items:rows.slice(at*size,(at+1)*size)}
 }
 function sources(library,existing={}){
  const values=Object.create(null);
  for(const [name,t] of library){
   const src=t.source16||(existing&&Object.hasOwn(existing,name)&&existing[name]);
   if(typeof src==='string'&&src.length>0)values[name]=src.split(/[\\/]/).pop().slice(0,128)
  }
  return values
 }
 return {tracked,validate,guard,page,sources,shape,repair}
})();
