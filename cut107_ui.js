// The split plane is provisional until explicitly accepted. Moving a handle
// recalculates geometry from the unmodified selection, never from a prior split.
const Cut107=(()=>{
 'use strict';
 const labels={both:'保留两侧',left:'保留左侧',right:'保留右侧'};
 const order=['both','left','right'],promptBar=b('prompt').closest('.promptb');
 const bar=el('div',null,'rowb'),info=el('div'),head=el('strong'),note=el('small');
 const sides=order.map(k=>{
  const button=wbtn(labels[k],()=>change(k));button.id='bcut'+k[0].toUpperCase()+k.slice(1);
  button.style.flex='none';const label=()=>button.title='以起点指向终点的方向为准。按 '+toolLabel('c')+' 轮换保留侧。';label();window.addEventListener('uks-hotkeys-change',label);
  return button
 });
 let saved=null,live=null,frame=0,quick=false;
 const activeLine=()=>live||saved,sideOf=(e,def)=>e.shiftKey?'left':e.altKey?'right':def;
 const apply=wbtn('确认切割 ↵',commit,'primary'),cancel=wbtn('取消',dismiss);
 bar.id='bcutBar';bar.hidden=true;apply.id='bcutApply';cancel.id='bcutCancel';head.id='bcutInfo';
 bar.style.cssText='min-height:42px;gap:5px;padding:2px 0;flex-wrap:wrap';
 info.style.cssText='flex:1 1 170px;min-width:0;display:grid;gap:2px;line-height:1.45';
 info.setAttribute('role','status');head.style.cssText='font-size:12px;overflow-wrap:anywhere';
 note.style.cssText='font-size:11px;color:var(--light);overflow-wrap:anywhere';
 info.append(head,note);bar.append(info,...sides,cancel,apply);promptBar.after(bar);
 function refresh(){
  if(frame)cancelAnimationFrame(frame);frame=0;
  draw();highlight()
 }
 function schedule(){
  if(!frame)frame=requestAnimationFrame(refresh)
 }
 function show(line){
  const {side,problem,jobs,src,v,a,end}=line;
  const n=jobs?.length||0,pieces=side==='both'?2*n:n,missed=src.length-n;
  const detail=names[v.ax[0]]+names[v.ax[1]]+'　('+a.map(round).join(', ')+') → ('+end.map(round).join(', ')+')';
  head.textContent=problem||('切中 '+n+' 块 · 生成 '+pieces+' 块'+(missed?' · '+missed+' 块未切中':''));
  head.style.color=problem?'var(--gold)':'var(--mint)';
  note.textContent=detail;
  if(!problem&&n===1){
   const dims=line.jobs[0].pieces.filter((_,i)=>retain(side,i)).map(rows=>I.geo(rows).size.map(round).join('×')).join(' / ');
   note.textContent=detail+' · '+dims+' u'
  }
  for(const [k,button]of sides.entries()){
   const on=side===order[k];button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on))
  }
  apply.disabled=!!problem;bar.hidden=false;promptBar.hidden=true;
  msg('拖端点调整，拖中点或 Ctrl 拖端点平移。'+toolLabel('c')+' 切换保留侧，Enter 确认，Esc 取消。青色保留，红色移除。',!!problem)
 }
 function clear(){
  if(!saved&&!live)return;
  saved=live=null;bar.hidden=true;promptBar.hidden=false;schedule()
 }
 function dismiss(){clear();msg('已取消切割，原固体保持不变。可重新拖线。')}
 function change(k){
  if(!saved||drag)return;
  saved.side=k;show(saved);refresh()
 }
 function retain(side,i){return side==='both'||side===(i===0?'left':'right')}
 function commit(){
  if(!saved||drag)return;
  const {src,rev,side,texture,jobs,problem}=saved;
  if(problem)bad(problem);
  const now=selected();
  if(revision!==rev||src.length!==now.length||src.some((it,k)=>it!==now[k]||it.e.solids[it.bi]!==it.lines)||texture!==mat){
   clear();bad('选区或材质已变化，请重新拖线预览。')
  }
  const todo=jobs.map(({it,pieces})=>({it,pieces:pieces.filter((_,i)=>retain(side,i))}));
  const hit=new Set(jobs.map(j=>j.it)),rest=src.filter(it=>!hit.has(it)).map(it=>it.lines);
  const text='已切开 '+jobs.length+' 块，'+labels[side]+'。'+(rest.length?rest.length+' 块未切中，保持原样。':'')+'Ctrl+Z 整批撤销。';
  edit(()=>{
   const refs=Advanced.applyCuts(todo,inheritTags);selIds=pickFrom(refs.concat(rest));fi=-1
  },text)
 }
 function key(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return false;
  const k=UKSPrefs.toolKey(e),jack=e.shiftKey&&UKSPrefs.shortcut(e)==='x';
  if(jack||k==='c'&&saved){
   e.preventDefault();
   if(!e.repeat){if(saved)change(order[(order.indexOf(saved.side)+1)%3]);else setMode2('cut')}
   return true
  }
  if(!saved)return false;
  if(k==='enter'||k==='escape'){
   e.preventDefault();if(!e.repeat)guard(k==='enter'?commit:dismiss);
   return true
  }
  return false
 }
 const mid=(a,b)=>a.map((v,j)=>(v+b[j])/2);
 function start(e,v,p,d){
  if(pending||!b('planinfo').hidden)invalidatePlan();
  let handle='fresh',base=null;
  if(saved?.v===v){
   const {a,end}=saved;
   const da=Math.hypot(...S.sub(p,xy(v,a))),db=Math.hypot(...S.sub(p,xy(v,end))),dm=Math.hypot(...S.sub(p,xy(v,mid(a,end))));
   if(Math.min(da,db,dm)<=10){
    handle=e.ctrlKey||e.metaKey||dm<Math.min(da,db)?'move':da<=db?'start':'end';base=saved
   }
  }
  drag={...d,type:'cut',handle,base,anchor:d.a,rev:revision,src:selected(),texture:mat};
  live=null
 }
 function plan(d,a,p,e,done){
  const v=d.v,base=d.base,side=sideOf(e,base?.side||SolidUI.side);
  let start=d.anchor,end=a;
  if(base){
   const delta=[snap((p[0]-d.p[0])/v.z),snap((d.p[1]-p[1])/v.z)];
   if(d.handle==='move'){start=S.add(base.a,delta);end=S.add(base.end,delta)}
   else if(d.handle==='start'){start=a;end=base.end}
   else start=base.a
  }
  const tag=[...start,...end].join(',');
  if(d.line?.tag===tag&&(!done||!d.line.defer)){d.line.side=side;return d.line}
  const line={v,a:start,end,tag,side,rev:d.rev,src:d.src,texture:d.texture,jobs:[]};
  if(!done&&d.src.length>160)line.defer=true;
  else try{
   line.jobs=Advanced.cut(d.src,v.ax,start,end,d.texture,'both');
   line.halves=line.jobs.map(j=>j.pieces.map(row=>({g:I.geo(row)})))
  }catch(err){line.problem=err.message}
  d.line=line;return line
 }
 function move(d,a,p,e){
  const prior=live?.side,next=plan(d,a,p,e,false);
  if(next===live&&prior===next.side)return;
  live=next;
  msg(next.problem||'切割预览 · '+labels[next.side]+' · '+(next.defer?'选区较大，松开后计算。':'切中 '+next.jobs.length+' 块。')+(quick?'松开应用。':'松开后可调整。'),!!next.problem);
  schedule()
 }
 function release(){
  live=null;schedule();
  if(saved)show(saved);else msg('可拖线切割，Esc 取消。')
 }
 function finish(d,a,p,e){
  const next=plan(d,a,p,e,true);
  if(d.rev!==revision||d.src.length!==selIds.length||d.src.some((it,k)=>it!==items[selIds[k]])){
   clear();bad('选区已变化，请重新拖线。')
  }
  if(Math.hypot(...S.sub(next.a,next.end))<.01){if(!saved)msg('请拖出一条切割线。',true);return}
  if(quick&&next.problem)bad(next.problem);
  saved=next;
  if(quick){try{commit()}finally{clear()}}
  else{show(saved);refresh()}
 }
 function draw2(v,ctx){
  const line=activeLine();if(!line||mode!=='cut')return;
  const light=uksLightCanvas(),kept=light?'#057e72':'#56edca',other=light?'#c73a3a':'#ff8080';
  const tint=line.problem?other:light?'#ab5700':'#ffc264';
  ctx.save();ctx.lineJoin='round';
  for(const pair of line.halves||[])for(const k of (line.side==='left'?[1,0]:[0,1])){
   const it=pair[k],keep=retain(line.side,k),color=keep?kept:other;
   const polygon=hull(it,v.j);if(!polygon.length)continue;
   ctx.beginPath();polygon.forEach((pt,j)=>ctx[j?'lineTo':'moveTo'](...xy(v,pt)));ctx.closePath();
   ctx.fillStyle=color+(keep?'35':'63');if(v===line.v||keep)ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle=color;ctx.stroke()
  }
  if(line.v===v){
   const p=xy(v,line.a),q=xy(v,line.end),m=mid(p,q);
   const length=Math.hypot(...S.sub(p,q));
   if(length>=1){
    const dir=S.sub(q,p).map(n=>n/length),normal=[-dir[1],dir[0]],r=Math.hypot(v.w,v.h)*2;
    const offset=(point,dist,across=0)=>point.map((x,k)=>x+dir[k]*dist+normal[k]*across);
    ctx.strokeStyle=tint;ctx.lineWidth=1.2;ctx.setLineDash([5,4]);ctx.beginPath();
    ctx.moveTo(...offset(p,-r));ctx.lineTo(...offset(q,r));ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.lineWidth=2.5;ctx.stroke();
    for(const pos of [p,q]){
     ctx.fillStyle=tint;ctx.beginPath();ctx.arc(...pos,5.5,0,Math.PI*2);ctx.fill();
     ctx.strokeStyle=light?'#ffffff':'#19212e';ctx.lineWidth=1.4;ctx.stroke()
    }
    if(length>34){
     ctx.fillStyle=tint;ctx.fillRect(m[0]-4.5,m[1]-4.5,9,9);
     ctx.beginPath();ctx.moveTo(...offset(q,-6));ctx.lineTo(...offset(q,-16,5));ctx.lineTo(...offset(q,-16,-5));ctx.closePath();ctx.fill()
    }
   }
  }
  ctx.restore()
 }
 function draw3(group){
  const line=activeLine();if(!line?.halves||mode!=='cut')return;
  const yes=[],no=[],section=[],edges=[];
  for(const [j,pair]of line.halves.entries())for(const [k,it]of pair.entries()){
   const dest=retain(line.side,k)?yes:no;
   for(const face of it.g.fs){
    const cap=k===0&&!line.jobs[j].it.lines.includes(face.line),ps=face.poly;
    for(let i=1;i<ps.length-1;i++){
     dest.push(...ps[0],...ps[i],...ps[i+1]);if(cap)section.push(...ps[0],...ps[i],...ps[i+1])
    }
    if(cap)ps.forEach((p,i)=>edges.push(...p,...ps[(i+1)%ps.length]))
   }
  }
  const shade=(vs,color,opacity)=>{
   if(!vs.length)return;
   const mesh=new T.Mesh(geom3(vs),new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide}));
   mesh.renderOrder=5;group.add(mesh)
  };
  shade(yes,0x41eabb,.10);shade(no,0xff5151,.26);shade(section,0xffc24f,.46);
  if(edges.length){
   const ring=new T.LineSegments(geom3(edges),new T.LineBasicMaterial({color:0xffbf41,depthWrite:false,depthTest:false,transparent:true}));
   ring.renderOrder=6;group.add(ring)
  }
 }
 const cutButton=q('[data-mode=cut]')[0];
 cutButton.onclick=()=>{if(saved)change(order[(order.indexOf(saved.side)+1)%3]);else setMode2('cut')};
 const options=SolidUI.cutOptions;
 SolidUI.cutOptions=()=>{
  options();
  b('desc').textContent='沿切割线箭头判断左右。按 Shift 松开临时留左，Alt 松开留右。默认先预览，按 Enter 确认切割。';
  const [row,check]=check10('松开鼠标立即切割，跳过确认',quick);
  row.style.cssText='display:flex;align-items:center;gap:7px;margin-top:12px';
  check.id='bcutQuick';b('fields').append(row);
  const ok=b('actions').lastElementChild,old=ok.onclick;
  ok.onclick=async e=>{quick=check.checked;await old.call(ok,e);if(quick)msg('快速切割 · 拖线后松开立即应用。按 Shift 留左、Alt 留右。')}
 };
 return {start,move,release,finish,clear,key,draw2,draw3,get pending(){return !!activeLine()}}
})();
