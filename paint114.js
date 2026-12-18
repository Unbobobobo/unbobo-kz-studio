// Material strokes change only the texture fields of existing Valve 220 rows.
// A sampled face is a snapshot. A target must still be in its original brush slot.
const Paint114=(()=>{
 'use strict';
 const {dot,sub,cross}=SolidKit,A=Advanced,maxFaces=256,maxTargets=256;
 const fail=m=>{throw Error(m)},mul=(v,k)=>v.map(x=>x*k),round=x=>+x.toFixed(6);
 const special=/^(?:[!*@]|.!LAVA|.!SLIME|CLIP|NOCLIP|SKY|ENV_SKY|AAATRIGGER|ORIGIN|NULL|SKIP|HINT|SOLIDHINT|SPLITFACE|BOUNDINGBOX|BEVEL|CONTENT|CURRENT|TRANSLUCENT)/i;
 const allowed=t=>typeof t==='string'&&/^[!-~]{1,15}$/.test(t)&&!/[()\[\]"\\]/.test(t)&&!t.startsWith('//')&&t.toUpperCase()!==Studio.MARK&&!special.test(t);
 function current(it){
  if(!it||it.point||!it.lines||!it.g?.fs?.length)fail('请在 3D 视口选择一个固体表面。');
  if(it.e?.solids?.[it.bi]!==it.lines)fail('目标固体已变更，请重新涂刷。')
 }
 function check(f){
  if(!f||f.poly.length<3)fail('没有可用的固体表面，请重新选择。');
  if(!allowed(f.tex))fail('此面使用特殊纹理或受保护的纹理，无法涂刷或取样。');
  if(!A.validAxes(f.axes,f.n))fail('原面的纹理轴无效，请先重置纹理轴。')
 }
 function sample(it,index){
  current(it);
  const src=it.g.fs[index];check(src);
  const face={...src,n:src.n.slice(),axes:src.axes.slice(),points:src.points.map(p=>p.slice()),poly:src.poly.map(p=>p.slice())};
  return {it,index,face,tex:face.tex}
 }
 function options(o){
  if(!allowed(o?.mat))fail('请选择普通纹理，工具纹理、水面和署名等受保护。');
  const {mode='keep',texture:t,sample:s}=o,tex=IO.material(o.mat);
  if(mode==='fit'){
   if(!t||![t.w,t.h].every(x=>Number.isInteger(x)&&x>0)||(t.name&&t.name.toUpperCase()!==tex))
    fail('贴合需要当前纹理的尺寸，请先导入对应的 WAD。')
  }else if(mode==='align'){
   if(!s?.face||s.tex!==tex||s.face.tex!==tex)fail('请先在 3D 视口取样，并保持使用取样纹理。');
   check(s.face)
  }else if(mode!=='keep')fail('请选择有效的涂刷方式。');
  return {mode,tex,t,src:s?.face}
 }
 // Only fold around a positive-length common edge. An intersection of two
 // infinite supporting planes (or touching at one vertex) is not a hinge.
 function edge(f,other,dir){
  const on=p=>Math.abs(dot(p,other.n)-other.d)<=.002;
  let lo=Infinity,hi=-Infinity,base;
  for(let j=0;j<f.poly.length;j++){
   const p=f.poly[j],q=f.poly[(j+1)%f.poly.length];
   if(!on(p)||!on(q))continue;
   const a=dot(p,dir),b=dot(q,dir);lo=Math.min(lo,a,b);hi=Math.max(hi,a,b);base=p
  }
  return base&&{lo,hi,base}
 }
 function joint(src,dst){
  const v=cross(src.n,dst.n),l=Math.hypot(...v);
  if(l<1e-6){
   if(dot(src.n,dst.n)>0&&dst.poly.every(p=>Math.abs(dot(p,src.n)-src.d)<=.002)&&
    src.poly.every(p=>Math.abs(dot(p,dst.n)-dst.d)<=.002))return {flat:true};
   return null
  }
  const dir=mul(v,1/l),a=edge(src,dst,dir);if(!a)return null;
  const b=edge(dst,src,dir);if(!b)return null;
  const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
  if(hi-lo<=.002)return null;
  return {anchor:Studio.add(a.base,mul(dir,(lo+hi)/2-dot(a.base,dir)))}
 }
 const unlinked='对齐需要同向共面或有共同边，请先刷过中间的面，或重新取样。';
 function paint(f,o,src,j){
  let a=f.axes;
  if(o.mode==='fit')a=A.fitFace(f,o.t.w,o.t.h);
  if(o.mode==='align'){
   if(!j)fail(unlinked);
   a=j.flat?src.axes.slice():A.wrapAxes(src,f);
   if(j.anchor){
    // Lock phase at the middle of the shared edge after MAP precision rounding.
    a=a.map(round);
    const u=A.uv(src.axes,j.anchor),v=A.uv(a,j.anchor);
    a[3]+=u[0]-v[0];a[7]+=u[1]-v[1]
   }
  }
  if(!A.validAxes(a,f.n))fail('涂刷后纹理轴无效，请调整纹理比例或重新取样。');
  const axes=o.mode==='keep'?a:a.map(round);
  if(!A.validAxes(axes,f.n))fail('贴合比例过小，请换用尺寸更小的纹理。');
  if(o.tex===f.tex&&axes.every((x,i)=>x===f.axes[i]))return f;
  // Preserve the exact point coordinates even for non-canonical imported rows.
  const re=/^((?:\([^)]*\)\s*){3})\S+(\s+)(.*)$/;
  const m=re.exec(f.line);if(!m)fail('目标面的数据不完整，请重新载入地图。');
  let suffix=m[3];
  if(o.mode!=='keep'){const row=IO.line(f.points,o.tex,axes);suffix=row.slice(row.indexOf('['))}
  const line=m[1]+o.tex+m[2]+suffix;
  return {...f,tex:o.tex,axes:axes.slice(),line}
 }
 function face(f,opts){
  check(f);const o=options(opts);
  return paint(f,o,o.src,o.mode==='align'?joint(o.src,f):null)
 }
 function preview(targets,opts){
  if(!Array.isArray(targets)||targets.length>maxTargets)fail('每笔最多选择 '+maxTargets+' 个目标，请分批涂刷。');
  const o=options(opts),owners=new Map(),groups=[],pending=new Set();let total=0,skipped=0;
  for(const {it,index}of targets){
   current(it);
   if(!Number.isInteger(index)||index< -1||index>=it.g.fs.length)fail('目标面已变更，请重新涂刷。');
   if(!owners.has(it.e))owners.set(it.e,new Map());
   const solids=owners.get(it.e);let group=solids.get(it.bi);
   if(!group){group={it,entries:new Map()};solids.set(it.bi,group);groups.push(group)}
   const put=i=>{
    const f=it.g.fs[i];
    if(index!==-1)check(f);
    if(group.entries.has(i))return;
    if(++total>maxFaces)fail('每笔最多处理 '+maxFaces+' 个面，请分批涂刷。');
    if(!allowed(f.tex)){skipped++;group.entries.set(i,null);return}
    check(f);const entry={f,index:i};group.entries.set(i,entry);pending.add(entry)
   };
   if(index===-1)it.g.fs.forEach((_,i)=>put(i));else put(index)
  }
  if(o.mode==='align'){
   // Expand in waves: direct matches always precede alignments via other faces.
   // Include visually unchanged faces as bridges, but omit them from undo jobs.
   const queue=[o.src];
   for(let k=0;k<queue.length&&pending.size;k++){
    const src=queue[k];
    for(const e of pending){
     const j=joint(src,e.f);if(!j)continue;
     e.face=paint(e.f,o,src,j);pending.delete(e);queue.push(e.face)
    }
   }
   if(pending.size)fail(unlinked)
  }else for(const e of pending)e.face=paint(e.f,o);
  const jobs=[],faces=[];
  for(const {it,entries}of groups){
   const rows=it.lines.slice(),fs=it.g.fs.slice();let changed=false;
   for(const e of entries.values()){
    if(!e||e.face===e.f)continue;
    const {index,face}=e;rows[index]=face.line;fs[index]=face;changed=true;
    faces.push({it,index,face})
   }
   // The planes did not change. Reuse their clipped polygons for live previews.
   if(changed)jobs.push({it,rows,g:{...it.g,fs}})
  }
  return {jobs,faces,count:faces.length,skipped}
 }
 function apply(plan){
  for(const {it,rows,g}of plan.jobs){
   current(it);
   if(rows.length!==it.lines.length||rows.some((line,i)=>line!==g.fs[i].line||it.lines[i]!==it.g.fs[i].line))
    fail('涂刷预览已变更，请重新涂刷。');
   IO.geo(rows)
  }
  for(const {it,rows}of plan.jobs)Build.change(it,rows);
  return plan.count
 }
 return {allowed,sample,face,preview,apply,maxTargets,maxFaces}
})();
