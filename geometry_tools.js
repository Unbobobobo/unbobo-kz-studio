const EditTools=(()=>{
 const S=Studio,I=IO,K=SolidKit,B=Build,sub=K.sub,dot=K.dot,fail=s=>{throw Error(s)},length=p=>Math.hypot(...p),unit=p=>p.map(n=>n/length(p));
 function vertices(g){
  let pts=[];for(const p of g.fs.flatMap(f=>f.poly))if(!pts.some(a=>length(sub(a,p))<.01))pts.push(p);return pts
 }
 function vertex(it,ids,delta){
  if(typeof Advanced!=='undefined')return Advanced.vertices(it,ids,p=>S.add(p,delta));
  const prev=vertices(it.g),pts=prev.map((p,j)=>ids.includes(j)?S.add(p,delta):p);
  if(pts.length>32)fail('顶点过多。请先将这块几何切成较小的部分，每部分最多 32 个顶点。');
  if(pts.some((p,j)=>pts.some((q,k)=>k<j&&length(sub(p,q))<.05)))fail('两个顶点重合。请保留间距，或使用切割工具。');
  const out=[],ns=[];
  for(let a=0;a<pts.length-2;a++)for(let b=a+1;b<pts.length-1;b++)for(let c=b+1;c<pts.length;c++){
   let tri=[pts[a],pts[b],pts[c]],n=K.cross(sub(tri[0],tri[1]),sub(tri[2],tri[1]));if(length(n)<.0001)continue;n=unit(n);
   let d=dot(n,tri[0]),offsets=pts.map(p=>dot(p,n)-d);
   if(Math.max(...offsets)>.005){if(Math.min(...offsets)<-.005)continue;n=n.map(x=>-x);d=-d;tri.reverse()}
   if(ns.some(q=>Math.abs(q.d-d)<.005&&dot(n,q.n)>.99999999))continue;
   let nearest=it.g.fs.reduce((f,q)=>dot(f.n,n)>dot(q.n,n)?f:q);
   const st=nearest.axes,axisNormal=K.cross(st.slice(0,3),st.slice(4,7));
   out.push(I.line(tri,nearest.tex,Math.abs(dot(n,axisNormal))<.05?I.axes(tri):st));ns.push({n,d})
  }
  let g=I.geo(out),v=vertices(g);
  if(out.length<4||g.fs.some(f=>f.poly.length<3)||v.length!==pts.length||pts.some(p=>!v.some(q=>length(sub(p,q))<.1)))fail('移动会导致顶点消失、面退化或形成凹体。请缩短位移，或先切开这一块。');
  return out
 }
 function half(rows,plane,inside,tex){
  const g=I.geo(rows),c=plane.points.slice(),dist=vertices(g).map(p=>(dot(p,plane.n)-plane.d)*(inside?1:-1));
  if(Math.max(...dist)<=.02)return rows;
  if(Math.min(...dist)>=-.02)return null;
  if(!inside)c.reverse();
  let n=S.brush(rows.concat(I.line(c,tex))),r=n.fs.filter(f=>f.poly.length>=3).map(f=>f.line);
  I.geo(r);return r
 }
 function subtract(it,cutter,tex){
  if(it.point||cutter.point)fail('请选择两个有体积的 Brush。');
  let remaining=it.lines,outer=[];
  for(let p of cutter.g.fs){
   let outside=half(remaining,p,false,tex);if(outside)outer.push(outside);
   remaining=half(remaining,p,true,tex);if(!remaining)fail('切刀没有进入目标物体内部，请检查所在视图与坐标。')
  }
  if(!outer.length)fail('切刀完全覆盖了物体，已保留原物体。');if(outer.length>48)fail('切刀面数过多，请简化切刀。');
  return outer
 }
 function hole(it,axes,a,b,tex){
  let [u,v,w]=axes,lo=it.g.lo.slice(),hi=it.g.hi.slice();lo[w]-=8;hi[w]+=8;[u,v].forEach((j,k)=>{lo[j]=Math.min(a[k],b[k]);hi[j]=Math.max(a[k],b[k])});
  if(hi[u]-lo[u]<1||hi[v]-lo[v]<1)fail('请拖出有宽度和高度的开口。');
  return subtract(it,{g:I.geo(B.block(lo,hi,tex))},tex)
 }
 function hollow(it,t,tex){
  if(!Number.isFinite(t)||t<1)fail('请输入大于零的壁厚。');
  const rows=it.g.fs.map(f=>I.line(f.points.map(p=>sub(p,f.n.map(x=>x*t))),tex));
  let g;try{g=I.geo(rows)}catch{fail('所选几何放不下这个壁厚，请减小数值。')}
  if(g.fs.some(f=>f.poly.length<3))fail('内壁会退化，请减小壁厚。');
  return subtract(it,{g},tex)
 }
 function readFGD(text){
  if(text.length>4e6)fail('单个 FGD 最大 4 MB。');
  text=text.replace(/\/\/[^\r\n]*/g,'');let roots=[],warnings=[];
  let re=/@(PointClass|SolidClass|BaseClass)\b([^=]*?)=\s*([\w.-]+)([^[\]]*)\[/gi;
  function match(src,i){let level=1,quoted=false;for(let j=i;j<src.length;j++){
   if(src[j]==='"'&&src[j-1]!=='\\')quoted=!quoted;
   if(!quoted){if(src[j]==='[')level++;if(src[j]===']'&&!--level)return j}
  }fail('FGD 中的方括号没有闭合。')}
  let m;while(m=re.exec(text)){
   let end=match(text,re.lastIndex),body=text.slice(re.lastIndex,end);re.lastIndex=end+1;
   let entry={kind:m[1].toLowerCase(),name:m[3],bases:(m[2].match(/base\s*\(([^)]+)\)/i)?.[1]||'').split(',').map(s=>s.trim()).filter(Boolean),desc:m[4].match(/"([^"]+)"/)?.[1]||'',fields:[]};
   let prop=/(?:^|\n)\s*([_a-z][\w.#]*)\s*\(\s*(\w+)\s*\)\s*(?:readonly\s*)?([^=\r\n\[]*)/gi,k;
   while(k=prop.exec(body)){
    let [,key,kind,attrs]=k;if(['constructor','__proto__','prototype','classname'].includes(key))continue;
    let a=attrs.match(/^\s*:\s*(?:"([^"]*)"|([^:]*?))\s*(?::\s*(?:"([^"]*)"|([^:\s]+)))?/);
    let f={key,type:kind.toLowerCase(),label:a?.[1]||a?.[2]?.trim()||key,def:a?.[3]||a?.[4]||'',options:[]};
    if(['flags','choices'].includes(f.type)){let p=body.indexOf('[',prop.lastIndex);
     if(p>=0&&/^\s*=?\s*$/.test(body.slice(prop.lastIndex,p))){let e=match(body,p+1),opts=body.slice(p+1,e),rr=/(?:^|\n)\s*(?:"([^"]*)"|([^\s:]+))\s*:\s*"([^"]*)"(?:\s*:\s*(\d+))?/g,t;
      while(t=rr.exec(opts))f.options.push([t[1]??t[2],t[3],t[4]==='1']);prop.lastIndex=e+1;
      if(f.type==='flags')f.def=String(f.options.reduce((n,[k,,on])=>on?n|Number(k):n,0))
     }}
    entry.fields.push(f)
   }
   roots.push(entry)
  }
  if(/@include\b/i.test(text))warnings.push('检测到 @include，请同时选择引用的 FGD 文件。');
  return {roots,warnings}
 }
 return {vertices,vertex,subtract,hole,hollow,readFGD}
})();
