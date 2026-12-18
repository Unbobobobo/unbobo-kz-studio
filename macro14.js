// UKS V1.4 records a bounded, declarative list of brush edits. No selection
// IDs, source geometry, scripts, file paths or undo snapshots are serialized.
const Macro14=(()=>{
 'use strict';
 const fail=m=>{throw Error(m)},maxSteps=32,maxEntries=32,maxParts=512,maxInputs=64;
 const dirs={xp:[1,0,0],xm:[-1,0,0],yp:[0,1,0],ym:[0,-1,0],top:[0,0,1],bottom:[0,0,-1]};
 const scopeNames={all:'整块',walls:'竖直侧面',top:'顶面',bottom:'底面',xp:'+X 面',xm:'−X 面',yp:'+Y 面',ym:'−Y 面'};
 const modes={top:'顶部四周',vertical:'竖直棱边',face:'指定面'};
 const names={resize:'尺寸',inset:'内缩',bevel:'倒角',extrude:'挤出',push:'推拉',move:'移动',rotate:'旋转',split:'切割',paint:'贴图'};
 const pick=(x,o)=>typeof x==='string'&&Object.hasOwn(o,x)?x:fail('不支持的操作或表面方向。');
 const val=(v,low=1,high=8190)=>Number.isFinite(v)&&v>=low&&v<=high?v:fail('所用数值超出范围。');
 const integer=(v,l,h)=>Number.isInteger(v)?val(v,l,h):fail('请输入有效的整数。');
 const mat=t=>Paint114.allowed(t)?IO.material(t):fail('操作录制只支持普通纹理。');
 const lock=n=>n==null?true:typeof n==='boolean'?n:fail('贴图锁定参数无效。');
 const direction=f=>Object.keys(dirs).find(k=>f?.n&&SolidKit.dot(f.n,dirs[k])>.99999999)||fail('仅支持记录水平面和沿 X、Y 正反方向的面。');
 function step(raw){
  const kind=pick(raw?.kind,names),s={kind};
  if(raw.pick!=null){
   if(!Array.isArray(raw.pick)||!raw.pick.length||raw.pick.length>maxParts||new Set(raw.pick).size!==raw.pick.length)fail('步骤的分块范围无效。');
   s.pick=raw.pick.map(i=>integer(i,0,maxParts-1)).sort((a,b)=>a-b)
  }
  if(kind==='paint'){
   s.scope=pick(raw.scope,scopeNames);s.mat=mat(raw.mat)
  }else if(kind==='resize'){
   s.axis=integer(raw.axis,0,2);s.amount=val(raw.amount);
   s.mode=pick(raw.mode,{min:1,max:1,center:1});s.lock=lock(raw.lock)
  }else if(kind==='move'){
   if(!Array.isArray(raw.delta)||raw.delta.length!==3||!raw.delta.some(Boolean))fail('请填写三轴位移。');
   s.delta=raw.delta.map(x=>val(x,-8190));s.lock=lock(raw.lock)
  }else if(kind==='rotate'){
   s.axis=integer(raw.axis,0,2);s.amount=val(raw.amount,-360000,360000);
   if(! (s.amount%360))fail('请填写非整圈的角度。');
   s.lock=lock(raw.lock)
  }else if(kind==='split'){
   s.axis=integer(raw.axis,0,2);s.mat=mat(raw.mat);
   if(raw.spacing!=null)s.spacing=val(raw.spacing);else s.count=integer(raw.count,2,64)
  }else{
   if(kind==='bevel')s.mode=pick(raw.mode,modes);
   if(!s.mode||s.mode==='face')s.scope=pick(raw.scope,dirs);
   s.amount=val(raw.amount,kind==='push'?-8190:1);
   if(Math.abs(s.amount)<1)fail('距离须至少为 1 u。');
   if(kind!=='push')s.mat=mat(raw.mat);
   if(kind==='push'||kind==='extrude')s.lock=lock(raw.lock)
  }
  return s
 }
 function read(raw){
  if(!Array.isArray(raw)||raw.length>maxSteps)fail('每个动作最多保存 '+maxSteps+' 步。');
  return raw.map(step)
 }
 function entry(value){
  if(!value||typeof value.name!=='string'||!value.name.trim()||[...value.name].length>40||/[\x00-\x1f\x7f]/.test(value.name))fail('请填入 1–40 字的动作名称。');
  const steps=read(value.steps);
  if(!steps.length)fail('请先录制或添加步骤。');
  return {name:value.name.trim(),steps}
 }
 function library(raw){
  if(!Array.isArray(raw)||raw.length>maxEntries)fail('本地动作库最多保存 '+maxEntries+' 个动作。');
  const list=raw.map(entry);
  if(new Set(list.map(v=>v.name)).size!==list.length)fail('动作名重复，请重新命名。');
  return list
 }
 function describe(s){
  const prefix=s.pick?'第 '+s.pick.map(n=>n+1).join('、')+' 块 · ':'';
  const scope=scopeNames[s.scope]||modes[s.mode]||'',axis='XYZ'[s.axis];
  if(s.kind==='paint')return prefix+scope+'贴图 · '+s.mat;
  if(s.kind==='move')return prefix+'移动 '+s.delta.map((x,i)=>x?'XYZ'[i]+(x>0?'+':'')+x:'').filter(Boolean).join(' ')+' u';
  if(s.kind==='resize')return prefix+axis+' 轴尺寸 '+s.amount+' u · '+({min:'固定小坐标端',max:'固定大坐标端',center:'固定中心'})[s.mode];
  if(s.kind==='rotate')return prefix+'绕 '+axis+' 轴旋转 '+s.amount+'°';
  if(s.kind==='split')return prefix+'沿 '+axis+' 轴'+(s.count?'切成 '+s.count+' 段':'每 '+s.spacing+' u 切割');
  return prefix+scope+names[s.kind]+' '+s.amount+' u'
 }
 // Transform private temporary brushes only, without the editor's scene hooks.
 function transform(src,s,center){
  const turn=s.kind==='rotate',M=turn?Advanced.matrix('rotate',s.axis,s.amount):null;
  const rotate=p=>turn?M.map(row=>SolidKit.dot(row,p)):p;
  const point=p=>turn?Studio.add(center,rotate(SolidKit.sub(p,center))):Studio.add(p,s.delta);
  const rows=src.g.fs.map(f=>{
   const pts=f.points.map(point),axes=f.axes.slice();
   if(s.lock)for(const k of [0,4]){
    const old=axes.slice(k,k+3),axis=rotate(old);
    axes.splice(k,3,...axis);
    axes[k+3]+=(SolidKit.dot(old,f.points[0])-SolidKit.dot(axis,pts[0]))/axes[k===0?9:10]
   }
   return IO.line(pts,f.tex,!s.lock&&turn&&!Advanced.validAxes(axes,rotate(f.n))?undefined:axes)
  });
  return [{lines:rows,g:IO.geo(rows)}]
 }
 function operation(src,s,center,counter){
  if(s.kind==='paint'){
   const rows=src.g.fs.map(f=>{
    const hit=s.scope==='all'||(s.scope==='walls'?Math.abs(f.n[2])<1e-5:SolidKit.dot(f.n,dirs[s.scope])>.99999999);
    if(!hit||!Paint114.allowed(f.tex))return f.line;
    counter.faces++;
    return Paint114.face(f,{mode:'keep',mat:s.mat}).line
   });
   return rows.every((r,i)=>r===src.lines[i])?[src]:[{lines:rows,g:IO.geo(rows)}]
  }
  if(s.kind==='resize'){
   const r=Dimension14.preview({...src,bi:0,e:{solids:[src.lines]}},s.axis,s.amount,s.mode,s.lock);
   return r.changed?[{lines:r.rows,g:r.g}]:[src]
  }
  if(s.kind==='move'||s.kind==='rotate')return transform(src,s,center);
  const opts={...s};
  if(s.scope){
   opts.face=src.g.fs.findIndex(f=>SolidKit.dot(f.n,dirs[s.scope])>.99999999);
   if(opts.face<0)fail('固体 #'+(src.id+1)+' 没有'+scopeNames[s.scope]+'。')
  }
  const j=Solid110.preview([src],opts).jobs[0];
  return j.pieces.map((lines,i)=>({lines,g:j.solids[i]}))
 }
 function preview(list,raw,lookup=()=>true){
  const steps=read(raw);
  if(!steps.length)fail('请先录制或添加步骤。');
  if(!Array.isArray(list)||!list.length||list.some(it=>!it?.lines||it.point))fail('请先选择要应用的固体，不能混选点实体。');
  if(list.length>maxInputs||new Set(list.map(it=>it.lines)).size!==list.length)fail('请分批选择，每次最多 '+maxInputs+' 块不同的固体。');
  for(const it of list){
   if(it.e?.solids?.[it.bi]!==it.lines)fail('所选固体已变更，请重新选择。');
   if(it.g.fs.some(f=>!Paint114.allowed(f.tex)&&!/^NULL$/i.test(f.tex)))fail('选区含工具纹理、特殊内容或署名，请仅选择普通固体。')
  }
  let groups=list.map(it=>[it]),work=0;
  const counter={faces:0};
  for(const [idx,s]of steps.entries()){
   try{
    if(s.mat&&!lookup(s.mat))fail('缺少纹理 '+s.mat+'，请先导入相应 WAD。');
    if(s.pick&&groups.some(rows=>s.pick.at(-1)>=rows.length))fail('分块数量与录制时不同，请检查步骤顺序。');
    const wanted=s.pick?new Set(s.pick):null;
    const active=groups.flatMap(parts=>parts.filter((_,i)=>!wanted||wanted.has(i)));
    const center=Build.bounds(active).center;
    let count=0;counter.faces=0;
    groups=groups.map((parts,k)=>parts.flatMap((src,i)=>{
     const n=src.g.fs.length;
     work+=n*n*n;
     if(n>96||work>18000000)fail('几何过于复杂，请减少步骤或分批处理。');
     const pieces=wanted&&!wanted.has(i)?[src]:operation(src,s,center,counter);
     if((count+=pieces.length)>maxParts)fail('结果超过 '+maxParts+' 块，请分批处理。');
     for(const r of pieces){
      if(r===src)continue;
      r.id=list[k].id;r.ei=list[k].ei;
      if([...r.g.lo,...r.g.hi].some(x=>!Number.isFinite(x)||Math.abs(x)>4095.01))fail('结果超出 ±4095 u，请调整位置。');
      if(r.g.fs.some(f=>f.poly.length<3||!Advanced.validAxes(f.axes,f.n)))fail('结果含退化面或无效纹理轴。')
     }
     return pieces
    }));
    if(s.kind==='paint'&&!counter.faces)fail('没有可贴图的'+scopeNames[s.scope]+'。')
   }catch(e){fail('第 '+(idx+1)+' 步 · '+e.message)}
  }
  const jobs=list.map((it,k)=>({it,pieces:groups[k].map(t=>t.lines),solids:groups[k].map(t=>t.g)}));
  const changed=jobs.some(j=>j.pieces.length!==1||j.pieces[0].some((r,i)=>r!==j.it.lines[i]));
  return {jobs,changed,parts:groups.reduce((n,q)=>n+q.length,0),solids:groups.flat().map(t=>t.g)}
 }
 return {step,read,entry,library,preview,direction,describe,scopeNames,maxSteps,maxEntries,maxInputs}
})();
