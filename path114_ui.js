// Path knots and candidate brushes are transient. Only commit() appends MAP
// brushes. Redraw the cursor without re-sampling the whole path on every hover.
function createPath114(D){
 'use strict';
 const inspector=b('inspector'),panel=el('section',null,'cardb'),head=el('div','折线建造','hd'),count=el('small');
 const tabs=el('div',null,'pathTabs'),sizes=el('div',null,'pathSizes'),knots=el('div',null,'pathKnots');
 const coords=el('div',null,'pathCoords'),hint=el('div',null,'pathHint'),pick=el('select');
 const labels={platform:'平台',pillar:'立柱',wall:'连续墙'},modes={},fields={},presets={
  platform:{width:96,depth:96,height:24,spacing:192,rise:0,orient:true},
  pillar:{width:32,depth:32,height:144,spacing:128,rise:0,orient:true},
  wall:{width:16,height:128}
 };
 let kind='platform',pts=[],current=-1,closed=false,stroke=null,hover=null,plan=null,problem='',pointerError='';
 let geometry=null,source=null,index=null,wasExpanded=false;
 const focus=()=>v3.focus({preventScroll:true}),wall=()=>kind==='wall';
 // Keep draft undo separate from the map, including after undoing the first knot.
 const past=[],future=[];
 const snapshot=()=>structuredClone({pts,current,closed,kind,presets});
 function remember(prev){
  if(!prev||(!prev.pts.length&&!pts.length))return;
  const now=snapshot();now.current=prev.current;
  if(JSON.stringify(now)===JSON.stringify(prev))return;
  past.push(prev);if(past.length>100)past.shift();future.length=0;syncHistory()
 }
 function travelDraft(backward){
  if(stroke)return;
  const a=backward?past:future,b=backward?future:past;
  if(!a.length)return;
  b.push(snapshot());
  const state=a.pop();({pts,current,closed,kind}=state);Object.assign(presets,state.presets);
  configure();update();syncHistory();focus()
 }
 function adjust(fn){
  const prev=snapshot();fn();remember(prev)
 }
 function action(id,label,title,fn,cls){
  const n=wbtn(label,()=>{if(D.active()&&!stroke){if(fn===cancel||fn===commit)fn();else adjust(fn);focus()}},cls);
  n.id='bpath'+id;n.title=title;return n
 }
 const back=action('Back','退一点','移除最后一个节点 · Backspace',undoPoint);
 const clear=action('Clear','清空','清空这条路径，保留建造参数',cancel);
 const apply=action('Apply','建造 ↵','把预览写入地图 · Enter',commit,'primary');
 const reverse=action('Reverse','反向','从另一端开始布置',()=>{
  pts.reverse();current=pts.length-1-current;update()
 });
 const close=action('Close','闭合','连接最后一个节点与首点，形成完整的墙体',()=>{closed=!closed;update()});
 const remove=action('Remove','删点','移除当前节点',()=>drop(current));
 const insert=action('Insert','插点','在当前节点与下一点的中间插入节点',()=>{
  if(current<0||(!closed&&current===pts.length-1)||pts.length===64)return;
  const mid=vec.avg([pts[current],pts[(current+1)%pts.length]]);
  pts.splice(++current,0,mid);update()
 });
 panel.id='bpathPanel';panel.hidden=true;panel.setAttribute('aria-label','折线建造参数');
 head.append(count);panel.append(head,tabs,sizes,knots,coords,hint);inspector.prepend(panel);
 for(const [id,label] of Object.entries(labels)){
  modes[id]=action(id[0].toUpperCase()+id.slice(1),label,'沿路径布置'+label,()=>{
   if(id===kind)return;
   kind=id;if(!wall())closed=false;
   configure();update()
  });
  tabs.append(modes[id])
 }
 function number(id,label,box,lo,hi,changed,title){
  const group=el('label'),text=el('span',label),input=el('input');
  input.id='bpath'+id;input.type='number';input.min=lo;input.max=hi;input.step='any';
  group.title=title+'（u）';group.append(text,input);box.append(group);
  let old,origin;
  input.onfocus=()=>{old=input.value;origin=snapshot();input.select()};
  input.onblur=()=>{if(D.active()&&origin&&pts.length)remember(origin);origin=null};
  input.oninput=()=>{if(!D.active()||stroke)return;changed(input.valueAsNumber);validate()};
  input.onkeydown=e=>{
   if(e.isComposing||!['Escape','Enter'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();if(e.repeat)return;
   if(e.key==='Escape'){input.value=old;input.oninput();focus()}
   else{focus();if(pts.length>=2)guard(commit)}
  };
  return {group,text,input}
 }
 for(const [key,label,title] of [['width','宽度','垂直于路线的宽度'],['depth','深度','顺着路线的长度'],['height','高度','从底面向上延伸的高度'],['spacing','中心间距','沿水平折线测量的相邻物件中心距'],['rise','每件升降','在各点高度基础上逐件累加，可填负数']]){
  fields[key]=number(key[0].toUpperCase()+key.slice(1),label,sizes,key==='rise'?-8190:1,8190,n=>presets[kind][key]=n,title)
 }
 const alignLabel=el('label',null,'pathOrient'),orient=el('input');orient.type='checkbox';orient.id='bpathOrient';
 alignLabel.append(orient,'随线转向');sizes.append(alignLabel);
 orient.onchange=()=>adjust(()=>{presets[kind].orient=orient.checked;validate()});
 pick.id='bpathPoint';pick.setAttribute('aria-label','当前路径点');
 pick.onchange=()=>{current=+pick.value;syncPoints();D.repaint();focus()};
 knots.append(pick,insert,remove,reverse,close);
 const axes3=['X','Y','Z'].map((a,j)=>number(a,a,coords,-4095,4095,n=>{
  if(current>=0&&Number.isFinite(n)&&Math.abs(n)<=4095)pts[current][j]=n
 },'当前节点的 '+a+' 坐标').input);
 function configure(){
  for(const [id,btn] of Object.entries(modes)){
   btn.setAttribute('aria-pressed',String(kind===id));btn.classList.toggle('active',kind===id)
  }
  for(const [key,f] of Object.entries(fields)){
   f.group.hidden=!(key in presets[kind]);
   f.input.value=Number.isFinite(presets[kind][key])?presets[kind][key]:''
  }
  fields.width.text.textContent=wall()?'墙厚':'宽度';
  alignLabel.hidden=wall();orient.checked=!!presets[kind].orient;
  close.hidden=!wall();reverse.hidden=wall();
  hint.textContent='拖动节点平移，Shift 拖动升降。'+(wall()?'墙体沿中心线两侧展开。':'间距沿水平折线计算，转角后继续。')
 }
 function syncPoints(){
  const n=pts.length;
  if(n<3)closed=false;
  if(pick.options.length!==Math.max(1,n)||pick.disabled!==!n){
   const list=n?pts.map((_,i)=>new Option('节点 '+(i+1)+' / '+n,String(i))):[new Option('未放点','-1')];
   pick.replaceChildren(...list)
  }
  pick.disabled=!n;pick.value=String(current);
  for(const [i,input] of axes3.entries()){
   input.disabled=!n;input.value=n?pts[current][i]:''
  }
  remove.disabled=!n;reverse.disabled=n<2;close.disabled=n<3;
  close.textContent=closed?'断开':'闭合';close.setAttribute('aria-pressed',String(closed));
  insert.disabled=n>=64||n<2||!closed&&current===n-1;
  back.disabled=clear.disabled=!n;count.textContent=n+' / 64 点　单位 u'
 }
 function display(){
  const reason=pointerError||problem;
  apply.disabled=!!reason||!plan||!!stroke;
  const summary=plan?pts.length+' 点 · '+round(plan.length)+' u · '+plan.blocks.length+' 块':pts.length?'1 点 · 继续放点，拖动可修改':'点选首点 · Alt 使用水平起面';
  D.status(reason||summary,!!reason);
  D.controls(back,clear,apply)
 }
 function check(){
  plan=geometry=null;problem='';
  try{
   if(pts.length&&axes3.some(x=>!Number.isFinite(x.valueAsNumber)||!x.validity.valid))bad('节点坐标须在 ±4095 u 以内。');
   if(!material(mat))bad('缺少 '+mat+'，请先选材或导入 WAD。');
   if(!Paint114.allowed(mat))bad('请选择普通建造纹理。');
   if(pts.length<2)return;
   plan=Path114.preview(closed?[...pts,pts[0]]:pts,{kind,...presets[kind],mat});
   if(items!==source){index=SpatialIndex.create(items);source=items}
   const lines=[],faces=[];
   for(const [i,g] of plan.solids.entries()){
    if(!problem){
     const obstacle=index.query(g).find(it=>SpatialIndex.overlap(g,it.g));
     if(obstacle)problem='第 '+(i+1)+' 块与对象 #'+(obstacle.id+1)+' 穿插，请改点位或尺寸。'
    }
    for(const {poly:p} of g.fs){
     for(let j=1;j<p.length-1;j++)faces.push(...p[0],...p[j],...p[j+1]);
     for(let j=0;j<p.length;j++){
      const a=p[j],b=p[(j+1)%p.length],k=a.findIndex((x,i)=>Math.abs(x-b[i])>1e-6);
      if(k>=0&&a[k]<b[k])lines.push(...a,...b)
     }
    }
   }
   geometry={lines,faces}
  }catch(err){problem=err.message;plan=null}
 }
 function validate(){pointerError='';check();display();D.repaint()}
 function update(){hover=null;syncPoints();validate()}
 function enter(){
  if(panel.hidden){
   wasExpanded=inspector.classList.contains('txExpanded');if(wasExpanded)b('txExpand').click();
   inspector.classList.add('pathEditing');panel.hidden=false;inspector.scrollTop=0;configure()
  }
  syncPoints();check();display()
 }
 function cancel(){
  pts=[];closed=false;current=-1;hover=stroke=null;pointerError='';past.length=future.length=0;syncHistory();
  if(D.active())update()
 }
 function stop(){
  panel.hidden=true;inspector.classList.remove('pathEditing');
  if(wasExpanded&&!inspector.classList.contains('txExpanded'))b('txExpand').click();
  source=index=null
 }
 function interrupt(){
  if(stroke){
   if(stroke.add)pts.pop();else pts[current]=stroke.old;
   current=stroke.previous;stroke=null;update()
  }else leave()
 }
 function drop(i){
  if(i<0||i>=pts.length)return;
  pts.splice(i,1);current=Math.min(i,pts.length-1);update()
 }
 function undoPoint(){if(closed){closed=false;update()}else drop(pts.length-1)}
 function commit(){
  if(stroke||!D.active())return;
  validate();if(!plan||problem)return;
  const batch=plan.blocks,label=labels[kind];
  edit(()=>append(batch),'已沿折线建造 '+batch.length+' 块'+label+'。按 Ctrl+Z 可整批撤销。');
  focus()
 }
 const frame=z=>Surface112.frame(null,[0,0,z]);
 function place(e){
  const h=!pts.length&&!e.altKey&&D.hit(e);
  const z=pts.at(-1)?.[2]??(h?+h.point[2].toFixed(6):b('level').valueAsNumber);
  if(!Number.isFinite(z)||Math.abs(z)>4095)bad('请将起面设在 ±4095 u 以内。');
  const [x,y]=h?h.point:D.onPlane(e,frame(z));
  return bounded([snap(x),snap(y),z])
 }
 function bounded(p){
  if(!p.every(n=>Number.isFinite(n)&&Math.abs(n)<=4095))bad('超出 ±4095 u，请移回地图范围。');
  return p
 }
 function near(e){
  const p=loc(e,v3);let best=9,j=-1;
  for(const [i,q] of pts.entries()){
   if(new T.Vector3(...q).applyMatrix4(cam2.matrixWorldInverse).z>=-cam2.near)continue;
   const [x,y]=D.pixel(q),d=Math.hypot(p[0]-x,p[1]-y);
   if(d<best){best=d;j=i}
  }
  return j
 }
 function start(e){
  hover=null;pointerError='';
  const previous=current,i=near(e),prior=snapshot();
  try{
   if(i<0){
    if(closed)bad('先点「断开」，或选择节点后点「插点」。');
    if(pts.length>=64)bad('一条折线最多 64 点，请分段建造。');
   }
   const old=i<0?place(e):pts[i],f=frame(old[2]),zOnly=i>=0&&e.shiftKey;
   const base=zOnly?null:D.onPlane(e,f);
   const unit=-2*new T.Vector3(...old).applyMatrix4(cam2.matrixWorldInverse).z/(v3.clientHeight*cam2.projectionMatrix.elements[5]);
   if(i<0)pts.push(old);
   current=i<0?pts.length-1:i;
   stroke={old,previous,prior,add:i<0,start:loc(e,v3),f,base,zOnly,unit};
   update()
  }catch(err){pointerError=err.message;display();D.repaint()}
 }
 function dragPoint(e){
  const s=stroke,[x,y]=loc(e,v3),dy=y-s.start[1];let next=s.old.slice();
  try{
   if(Math.hypot(x-s.start[0],dy)>3){
    if(s.zOnly)next[2]+=snap(-dy*s.unit);
    else{
     const p=D.onPlane(e,s.f);
     for(let j=0;j<2;j++)next[j]+=snap(p[j]-s.base[j])
    }
   }
   bounded(next);
   if(!pointerError&&next.every((v,i)=>v===pts[current][i]))return;
   pts[current]=next;update()
  }catch(err){pointerError=err.message;display();D.repaint()}
 }
 function move(e){
  if(stroke){dragPoint(e);return}
  if(e.buttons)return;
  const i=near(e);
  try{
   const p=i>=0?pts[i]:closed?null:place(e);
   if(!pointerError&&hover?.i===i&&p&&hover.p?.every((x,j)=>x===p[j]))return;
   hover=p?{p,i}:null;pointerError=''
  }catch(err){hover=null;pointerError=err.message}
  display();D.repaint()
 }
 function leave(){
  if(!stroke&&(hover||pointerError)){hover=null;pointerError='';display();D.repaint()}
 }
 function finish(e){
  if(!stroke)return;
  dragPoint(e);
  if(pointerError){const note=pointerError;interrupt();msg(note,true);return}
  const prior=stroke.prior;stroke=null;remember(prior);display()
 }
 function key(e){
  const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
  if(mod||e.altKey)return false;
  if(!['enter','backspace','delete'].includes(k))return false;
  e.preventDefault();if(!e.repeat){if(k==='enter')commit();else adjust(k==='backspace'?undoPoint:()=>drop(current))}
  return true
 }
 function segments(){
  const path=[];
  pts.forEach((p,i)=>{if(i)path.push(...pts[i-1],...p)});
  if(closed)path.push(...pts.at(-1),...pts[0]);
  else if(hover&&hover.i<0&&pts.length)path.push(...pts.at(-1),...hover.p);
  return path
 }
 function draw2(v,c){
  if(!pts.length)return;
  const [a,b]=v.ax,plot=ps=>{
   c.beginPath();
   for(let i=0;i<ps.length;i+=6){
    c.moveTo(...xy(v,[ps[i+a],ps[i+b]]));c.lineTo(...xy(v,[ps[i+3+a],ps[i+3+b]]))
   }
   c.stroke()
  };
  c.save();c.strokeStyle=problem?'#ec564d':uksLightCanvas()?'#0864bd':'#6bd6ff';
  if(geometry){c.globalAlpha=.55;plot(geometry.lines);c.globalAlpha=1}
  c.setLineDash([5,3]);c.lineWidth=1.6;plot(segments());c.setLineDash([]);
  pts.forEach((p,i)=>{
   const [x,y]=xy(v,[p[a],p[b]]);
   c.fillStyle=i===current?'#ffb84a':c.strokeStyle;c.fillRect(x-3,y-3,6,6)
  });
  c.restore()
 }
 function draw3(g){
  const p=hover?.p||pts[current],grid=p&&{f:frame(p[2]),a:p};
  const {lines,good}=surfaceTool.guides(g,grid),color=problem||pointerError?0xf35e54:good;
  if(geometry){
   const m=new T.Mesh(geom3(geometry.faces),new T.MeshBasicMaterial({color,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide}));
   m.renderOrder=71;g.add(m);lines(geometry.lines,color,.85)
  }
  function dots(ps,tint,size,order){
   if(!ps.length)return;
   const m=new T.Points(geom3(ps),new T.PointsMaterial({color:tint,size,sizeAttenuation:false,depthTest:false,depthWrite:false,transparent:true}));
   m.renderOrder=order;g.add(m)
  }
  lines(segments(),color);dots(pts.flat(),color,9,76);
  if(current>=0)dots(pts[current],0xffb84a,11,77);
  if(hover)dots(hover.p,hover.i<0?color:0xffffff,7,78)
 }
 return {enter,cancel,stop,interrupt,start,move,finish,leave,key,draw3,draw2,materialChanged:validate,travelDraft,
  get historyState(){return past.length||future.length?{undo:past.length,redo:future.length}:null},
  get pending(){return !!(pts.length||future.length)}}
}
