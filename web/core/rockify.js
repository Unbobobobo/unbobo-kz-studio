// Rock shaping is subtractive. First partition the original convex brush, then
// shave its exposed edges. Every candidate is checked from its emitted MAP rows.
const Rockify=(()=>{
 'use strict';
 const A=Advanced,I=IO,E=EditTools,K=SolidKit,{sub,cross,dot,avg}=K,add=Studio.add;
 const len=p=>Math.hypot(...p),mul=(p,v)=>p.map(x=>x*v),unit=p=>mul(p,1/len(p));
 const fail=m=>{throw Error(m)},near=(a,b,e=.001)=>len(sub(a,b))<=e;
 const xyz=[[1,0,0],[0,1,0],[0,0,1]],up=xyz[2];
 const profiles={
  broken:{parts:[2,4,7],cuts:[2,3,5],bite:.45},
  layered:{parts:[2,4,7],cuts:[2,3,4],bite:.33},
  chunk:{parts:[1,2,3],cuts:[2,3,4],bite:.29},
  cliff:{parts:[3,5,8],cuts:[2,3,4],bite:.37}
 };
 const MAX_SOURCES=32,MAX_PARTS=128;
 const reserved=t=>t===Studio.MARK||/^(?:[!*]|CLIP|SKY$|AAATRIGGER$|ORIGIN$|NULL$|SKIP$|HINT$|SOLIDHINT$|BOUNDINGBOX$|BEVEL|CONTENT|CURRENT|TRANSLUCENT$)/i.test(t);
 function settings(raw={}){
  const o={style:'broken',density:'medium',amount:65,protect:true,flat:true,limit:32,seed:1024,texture:'KB_ROCK',...raw};
  if(!Object.hasOwn(profiles,o.style))fail('岩石风格请选择碎裂、层状、块状或峭壁。');
  if(!['low','medium','high'].includes(o.density))fail('请选择低、中或高切割密度。');
  for(const [key,label,a,b] of [['amount','不规则程度',0,100],['limit','固体上限',1,MAX_PARTS],['seed','随机种子',0,999999]]){
   if(!Number.isInteger(o[key])||o[key]<a||o[key]>b)fail(label+'应为 '+a+' 到 '+b+' 的整数。')
  }
  if(typeof o.flat!=='boolean'||typeof o.protect!=='boolean')fail('请选择平顶和落脚面保护设置。');
  if(o.protect)o.flat=true;
  o.texture=I.material(o.texture);
  if(o.texture.length>15||reserved(o.texture))fail('请选择不超过 15 位的普通岩石纹理。');
  return o
 }
 function random(seed){
  let n=seed|0;
  return ()=>{
   n=(n+0x6d2b79f5)|0;
   let x=Math.imul(n^(n>>>15),1|n);
   x^=x+Math.imul(x^(x>>>7),61|x);
   return ((x^(x>>>14))>>>0)/4294967296
  }
 }
 const topOf=g=>g.fs.find(f=>near(f.n,up,1e-6)&&f.poly.every(p=>Math.abs(p[2]-g.hi[2])<.001));
 function sound(g,min=.1){
  if(g.fs.length>32||g.size.some(v=>!Number.isFinite(v)||v<min)||[...g.lo,...g.hi].some(x=>Math.abs(x)>4095.001))return false;
  const pts=E.vertices(g),seen=new Map();
  if(pts.some(p=>g.fs.some(f=>dot(f.n,p)>f.d+.0001)))return false;
  for(const f of g.fs){
   if(f.poly.length<3||!A.validAxes(f.axes,f.n))return false;
   const ids=f.poly.map(p=>pts.findIndex(q=>near(p,q,.001)));
   let area=0;
   for(let i=0;i<ids.length;i++){
    const a=ids[i],b=ids[(i+1)%ids.length];
    if(a<0||b<0||len(sub(pts[a],pts[b]))<min)return false;
    const key=Math.min(a,b)*pts.length+Math.max(a,b);
    seen.set(key,1+(seen.get(key)||0));
    area+=len(cross(sub(pts[a],f.poly[0]),sub(pts[b],f.poly[0])))/2
   }
   if(!Number.isFinite(area)||area<min*min*.5)return false
  }
  return pts.length-seen.size+g.fs.length===2&&[...seen.values()].every(n=>n===2)
 }
 function source(it,o){
  if(!it||it.point||!it.lines||!it.g)fail('请选择普通固体，不要混选点实体。');
  if(!['worldspawn','func_wall','func_door','func_button','func_plat'].includes(it.cls))
   fail('只支持世界固体、func_wall 及可保护落脚面的 func_door、func_button、func_plat。');
  const moving=it.cls!=='worldspawn'&&it.cls!=='func_wall';
  if(moving&&!o.protect)fail('机关行程与外形范围有关，请开启“保护落脚面”。');
  const g=it.g,top=topOf(g);
  if(g.fs.length>20)fail('原固体超过 20 个面，请先切成较简单的部分。');
  if(!sound(g))fail('请先检查平面、贴图轴、短边和编辑边界。');
  if(g.size.some(v=>v<3.999))fail('固体过薄，三个方向至少需要 4 u。');
  if(g.fs.some(f=>reserved(f.tex)&&f.tex!=='NULL'))fail('请勿岩石化天空、碰撞、触发器、原点、液体或其他工具固体。');
  if(g.fs.every(f=>f.tex==='NULL')||(top&&o.protect&&top.tex==='NULL'))fail('保护的落脚面和整块固体不能使用不可见的 NULL 纹理。');
  if(o.flat&&!top)fail('缺少水平顶面。要保留斜坡原样，请取消本次操作。要削成岩石，请关闭落脚面保护和保留平顶。');
  return {it,g,top,moving}
 }
 // Intersect a convex brush with one oriented plane. Input faces that have
 // disappeared are pruned before re-reading the same planes the editor saves.
 function clip(g,pts,inside,texture,anchors=[],floor=1.6){
  const normal=unit(cross(sub(pts[0],pts[1]),sub(pts[2],pts[1])));
  if(!normal.every(Number.isFinite))return null;
  if(dot(normal,inside)<0){pts=[...pts].reverse();for(let i=0;i<3;i++)normal[i]*=-1}
  const d=dot(normal,pts[0]),dist=p=>dot(normal,p)-d;
  if(anchors.some(p=>dist(p)>.00001))return null;
  const rows=g.fs.filter(f=>f.poly.some(p=>dist(p)<-.00001)).map(f=>f.line);
  if(rows.length<3)return null;
  try{
   rows.push(I.line(pts,texture));
   const h=I.geo(rows);
   if(!sound(h,floor))return null;
   if(E.vertices(h).some(p=>g.fs.some(f=>dot(p,f.n)>f.d+.00012)))return null;
   return h
  }catch{return null} // Unusable candidate only. Nothing has been committed.
 }
 function split(g,k,x,texture){
  const p=g.center.map(Math.round);p[k]=x;
  const plane=[p,add(p,mul(xyz[(k+1)%3],64)),add(p,mul(xyz[(k+2)%3],64))];
  const a=clip(g,plane,xyz[k],texture),b=clip(g,plane,mul(xyz[k],-1),texture);
  if(!a||!b)return null;
  const v=A.volume(g),u=A.volume(a),w=A.volume(b);
  if(Math.min(u,w)<v*.085||Math.abs(v-u-w)>Math.max(.001,v*1e-6))return null;
  return [a,b]
 }
 function divide(g,o,limit,rng){
  const parts=[g],long=g.size[0]>=g.size[1]?0:1;
  if(!o.amount||limit<2)return parts;
  // If a complete landing plane is requested, its brush is never split in XY.
  // The remaining stone is free to form vertical flutes and broken chunks.
  if(o.flat&&o.style!=='layered'){
   const h=g.size[2],cap=o.style==='chunk'?.43:.25;
   if(h<12)return parts;
   const p=split(g,2,Math.round(g.hi[2]-Math.max(5,h*cap*(.85+.3*rng()))),o.texture);
   if(!p)return parts;
   parts.splice(0,1,...p)
  }
  while(parts.length<limit){
   const candidates=[];
   for(const [j,cell] of parts.entries()){
    if(o.flat&&o.style!=='layered'&&cell.hi[2]>=g.hi[2]-.001)continue;
    for(let k=0;k<3;k++){
     if(o.style==='layered'&&k!==2||o.style==='cliff'&&k!==long)continue;
     // Very narrow parallel fins create ambiguous collision leaves when
     // VHLT expands each pillar to the player hull. Use broader cliff ribs.
     if(cell.size[k]<(k===2?14:o.style==='cliff'?36:20))continue;
     const bias=o.style==='broken'?.66+.68*rng():.9+.2*rng();
     candidates.push({j,cell,k,score:cell.size[k]*bias})
    }
   }
   let found=false;
   for(const {cell,k,j} of candidates.sort((a,b)=>b.score-a.score)){
    const size=cell.size[k],mid=cell.center[k],spread=o.style==='broken'?.33:.24;
    const at=Math.round(mid+size*spread*(rng()-.5)*o.amount/100);
    const out=split(cell,k,at,o.texture);
    if(!out)continue;
    parts.splice(j,1,...out);found=true;break
   }
   if(!found)break
  }
  return parts
 }
 // Keep a patch of contact on every internal partition. The centroid of the
 // smaller neighbouring cross-section need not lie inside a slanted neighbour,
 // so check actual face polygons against the other convex volume.
 function anchorsFor(parts,cell){
  const anchors=[avg(E.vertices(cell))];
  for(const other of parts)if(other!==cell){
   for(let k=0;k<3;k++){
    const s=Math.abs(cell.hi[k]-other.lo[k])<.0001?1:Math.abs(cell.lo[k]-other.hi[k])<.0001?-1:0;
    if(!s)continue;
    const face=cell.fs.find(f=>near(f.n,mul(xyz[k],s)));
    if(!face)continue;
    let polygon=face.poly;
    for(const f of other.fs){
     const dst=[];
     for(let j=0;j<polygon.length;j++){
      const p=polygon[j],q=polygon[(j+1)%polygon.length],a=dot(p,f.n)-f.d,b=dot(q,f.n)-f.d;
      if(a<=1e-5)dst.push(p);
      if((a>1e-5)!==(b>1e-5))dst.push(add(p,mul(sub(q,p),a/(a-b))))
     }
     polygon=dst;if(polygon.length<3)break
    }
    if(polygon.length<3)continue;
    const c=avg(polygon);
    if(!polygon.some((p,i)=>len(cross(sub(p,c),sub(polygon[(i+1)%polygon.length],c)))>.05))continue;
    for(const p of polygon)anchors.push(add(c,mul(sub(p,c),.23)))
   }
  }
  return anchors
 }
 function edges(g,o,rng){
  const verts=E.vertices(g),result=[];
  const depth=f=>Math.max(...verts.map(p=>f.d-dot(p,f.n)));
  for(const [i,f] of g.fs.entries())for(const h of g.fs.slice(i+1)){
   const shared=f.poly.filter(p=>Math.abs(dot(p,h.n)-h.d)<.0001);
   if(shared.length!==2)continue;
   const [a,b]=shared,along=sub(a,b);
   if(len(along)<1.9||Math.abs(dot(f.n,h.n))>.97)continue;
   const steep=Math.abs(along[2])/len(along),r=rng();
   let score=r;
   if(o.style==='cliff')score+=steep*1.6;
   if(o.style==='layered')score+=1.6*(1-steep);
   if(o.style==='chunk')score+=.5*steep;
   result.push({a,b,f,h,score,df:depth(f),dh:depth(h)})
  }
  return result.sort((a,b)=>b.score-a.score)
 }
 // Bank each exposed wall into a fractured plane. For the top brush, the
 // hinge is exactly the original top edge. Other strata use a different dip
 // at each end of the face, avoiding a row of identical vertical prisms.
 function fracture(cell,result,original,o,anchors,rng,minimum){
  const {g}=original,upper=cell.hi[2]>=g.hi[2]-.0001&&o.protect;
  const extent=E.vertices(cell),rough=o.amount/100;
  const amp={broken:.57,layered:.29,chunk:.33,cliff:.54}[o.style]*rough;
  for(const f of cell.fs){
   if(Math.abs(f.n[2])>.35||!g.fs.some(base=>base.line===f.line))continue;
   const u=unit(cross(up,f.n)),v=cross(f.n,u),xs=f.poly.map(p=>dot(p,u)),ys=f.poly.map(p=>dot(p,v));
   const x=Math.min(...xs),y=Math.min(...ys),X=Math.max(...xs),Y=Math.max(...ys);
   if(X-x<3||Y-y<3)continue;
   const project=(a,b,c)=>add(mul(f.n,f.d-c),add(mul(u,a),mul(v,b)));
   const depth=Math.max(...extent.map(p=>f.d-dot(f.n,p)));
   const bite=amp*Math.min(depth,Math.max(X-x,Y-y)*1.24);
   const n=()=>Math.max(1,Math.round(bite*(.48+.46*rng())));
   const l=rng()<.5?X:x,r=l===X?x:X;
   let points;
   if(upper){
    // A protected landing can be cut on the underside only.
    const delta=Math.min(n(),Math.max(1,Math.round((Y-y)*.86)));
    points=[project(x,Y,0),project(X,Y,0),project(x,y,delta)]
   }else if(o.style==='cliff'){
    const base=n();
    points=[project(l,y,base),project(r,y,0),project(l,Y,base)]
   }else{
    const a=rng()<.5?Y:y,b=a===Y?y:Y;
    points=[project(l,a,n()),project(r,a,0),project(l,b,o.style==='broken'?-Math.round(n()*.34):Math.round(n()*.28))]
   }
   const h=clip(result,points,f.n,o.texture,anchors);
   if(h&&A.volume(h)>minimum)result=h
  }
  return result
 }
 function shape(cell,parts,original,o,rng,profile,idx){
  const {g,top}=original,anchors=anchorsFor(parts,cell);
  const upper=top&&Math.abs(cell.hi[2]-g.hi[2])<.0001;
  if(upper&&o.flat){
   const center=avg(top.poly);
   for(const p of top.poly)anchors.push(o.protect?p:add(center,mul(sub(p,center),.52)))
  }
  let result=cell;
  const validVolume=A.volume(cell)*.29;
  if(upper&&!o.flat){
   // A banked crown replaces the old horizontal cap. Other cuts can clip the
   // high ridge further, but can never add geometry beyond the old bounding box.
   const k=rng()<.5?0:1,s=rng()<.5?1:-1,t=(k+1)%2;
   const p=cell.center.map(Math.round);p[k]=s>0?cell.lo[k]:cell.hi[k];p[2]=cell.hi[2];
   const q=p.slice();q[k]+=s*cell.size[k];q[2]-=Math.max(1,Math.round(cell.size[2]*(.16+.21*rng())*o.amount/100));
   const sloped=clip(result,[p,add(p,mul(xyz[t],64)),q],up,o.texture,anchors);
   if(sloped&&A.volume(sloped)>validVolume)result=sloped
  }
  result=fracture(cell,result,original,o,anchors,rng,validVolume);
  // Each chip is defined by three points on two old side planes. On ordinary
  // axis-aligned blocks they are integral. Parallel chip edges and a small
  // face budget also limit near-coplanar collision planes in VHLT.
  const amount=o.amount/100;
  let count=0;
  for(const {a,b,f,h,df,dh} of edges(cell,o,rng)){
   const c=dot(f.n,h.n),inv=1/(1-c*c);
   const u=mul(sub(f.n,mul(h.n,c)),inv),v=mul(sub(h.n,mul(f.n,c)),inv);
   const width=(d,axis)=>{
    let scale=profile.bite*(.48+.84*rng());
    if(o.style==='layered')scale*=Math.abs(axis[2])>.7?1.25:.64;
    if(o.style==='cliff')scale*=Math.abs(axis[2])>.7?.58:1.08;
    return Math.max(1,Math.round(d*scale*amount))
   };
   const s=width(df,f.n),t=width(dh,h.n);
   const plane=[sub(a,mul(u,s)),sub(a,mul(v,t)),sub(b,mul(u,s))];
   const out=clip(result,plane,add(f.n,h.n),o.texture,anchors);
   if(!out||out.fs.length>Math.max(11,cell.fs.length+3)||A.volume(out)<validVolume)continue;
   if(upper&&o.flat&&!topOf(out))continue;
   result=out;
   if(++count>=profile.cuts[idx])break
  }
  return result
 }
 function make(src,o,limit,seed){
  const {it,g,top,moving}=src,profile=profiles[o.style],idx=['low','medium','high'].indexOf(o.density);
  const rng=random(seed),parts=divide(g,o,Math.min(limit,profile.parts[idx]),rng);
  const pieces=parts.map(part=>{
   const h=o.amount?shape(part,parts,src,o,rng,profile,idx):part;
   return h.fs.map(f=>o.protect&&f.line===top?.line?f.line:I.line(f.points,o.texture,f.axes))
  });
  const solids=pieces.map(rows=>I.geo(rows));
  for(const h of solids){
   if(!sound(h)||E.vertices(h).some(p=>g.fs.some(f=>dot(p,f.n)>f.d+.0005)))
    fail('生成结果超出原轮廓或形成短边。请更换种子或降低切割密度。')
  }
  if(o.flat){
   const caps=solids.map(topOf).filter(f=>f&&Math.abs(f.d-g.hi[2])<.0001);
   if(caps.length!==1)fail('无法完整保留原顶面，请更换风格或降低密度。');
   if(o.protect&&(caps[0].line!==top.line||caps[0].poly.length!==top.poly.length||top.poly.some(p=>!caps[0].poly.some(q=>near(p,q)))))
    fail('本次变化会影响落脚面的轮廓，请更换种子。')
  }
  if(moving){
   const bound=Build.bounds(solids.map(g=>({g})));
   if(!near(g.lo,bound.lo)||!near(g.hi,bound.hi))fail('变化会改变机关行程，请更换种子或降低不规则程度。')
  }
  const before=A.volume(g),after=solids.reduce((s,h)=>s+A.volume(h),0);
  if(!(after>0)||after>before+Math.max(.001,before*1e-6))fail('岩石体积校验失败。请更换种子。');
  if(o.amount&&before-after<.00001)fail('没有足够空间削切。请降低密度或调整原固体。');
  return {it,pieces,solids,before,after}
 }
 function preview(list,opts={}){
  const options=settings(opts);
  if(!Array.isArray(list)||!list.length)fail('请先选择一个或多个要岩石化的固体。');
  if(list.length>MAX_SOURCES)fail('一次最多岩石化 '+MAX_SOURCES+' 块，请分批处理。');
  if(list.length>options.limit)fail('固体上限小于选区数量，请将上限调至至少 '+list.length+'。');
  if(new Set(list.map(i=>i?.lines)).size!==list.length)fail('选区中有重复物体，请重新选择。');
  function inspect(it,fn){
   try{return fn()}catch(e){fail('固体 #'+((it?.id??0)+1)+' · '+e.message)}
  }
  const sources=list.map(it=>inspect(it,()=>source(it,options)));
  for(const [i,a] of sources.entries())for(const b of sources.slice(i+1)){
   if(SpatialIndex.overlap(a.g,b.g))fail('固体 #'+(a.it.id+1)+' 与 #'+(b.it.id+1)+' 已经穿插，请先分开或分批选择。')
  }
  const jobs=[];let parts=0,before=0,after=0,faces=0;
  for(const [j,src] of sources.entries()){
   const budget=Math.ceil((options.limit-parts)/(sources.length-j));
   const job=inspect(src.it,()=>make(src,options,budget,options.seed+Math.imul(j,0x9e3779b1)));
   jobs.push(job);parts+=job.pieces.length;before+=job.before;after+=job.after;
   faces+=job.pieces.reduce((s,r)=>s+r.length,0)
  }
  return {jobs,parts,faces,before,after,protectedCount:options.protect?jobs.length:0,options}
 }
 return {preview,settings,MAX_SOURCES,MAX_PARTS}
})();
