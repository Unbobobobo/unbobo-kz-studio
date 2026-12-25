// A temporary tool for the basic entity form. It returns coordinates only.
// Opening another tool or another document must not revive the old form.
const KZPick115=(()=>{
 'use strict';
 let session=null;
 function begin({kind,onPick,onCancel}){
  if(!['landing','light','spawn'].includes(kind)||typeof onPick!=='function'||typeof onCancel!=='function')bad('请先选择回传落点或点光源。');
  if(session)directTool.stop();
  session={kind,onPick,onCancel,doc,revision,ids:selIds.join(),index:SpatialIndex.create(items)};
  try{directTool.open('kzpick')}catch(err){session=null;throw err}
 }
 function create(D){
  const label=el('label','离面'),offset=el('input'),back=wbtn('返回',()=>done());
  offset.type='number';offset.step='any';offset.min='1';offset.max='4095';offset.id='bkzPickOffset';
  offset.setAttribute('aria-label','离面距离（u）');label.append(offset,'u');
  back.id='bkzPickBack';back.title='不采用新坐标，返回基础实体设置 · Esc';
  let sample=null,problem='',pressed=false;
  const spawn=()=>session?.kind==='spawn',landing=()=>spawn()||session?.kind==='landing';
  const valid=()=>session&&doc===session.doc&&revision===session.revision&&selIds.join()===session.ids;
  function done(point,it){
   if(!D.active()||!session)return;
   const saved=session,unchanged=valid();
   if(orbitPointer!=null)endOrbit();
   directTool.stop();
   if(!unchanged){msg('地图或选区已改变，已退出取点。请重新打开基础实体。',true);return}
   if(point)saved.onPick(point.slice(),it);else saved.onCancel()
  }
  function display(){
   if(!session)return;
   const what=spawn()?'出生区中心':landing()?'落点':'灯光';
   const note=landing()?'点水平顶面':'点可见表面';
   const coord=sample?sample.point.join('  '):spawn()?'点静态地板的水平顶面':note+' · Alt 用起面';
   if(spawn())D.controls(back);else D.controls(label,back);D.status(problem||what+' · '+coord,!!problem)
  }
  function clear(){sample=null;pressed=false;problem=''}
  function leave(){
   if(!sample&&!problem&&!pressed)return;
   clear();display();D.repaint()
  }
  function enter(){
   if(!session)return;
   if(!offset.value)offset.value=landing()?4:32;
   display()
  }
  function stop(){session=null;offset.value='';clear()}
  function blocked(point){
   const pad=.01,bounds={lo:point.map(n=>n-pad),hi:point.map(n=>n+pad)};
   return session.index.query(bounds).some(it=>it.g.fs.every(f=>vec.dot(f.n,point)<=f.d+.0001))
  }
  function locate(e){
   const amount=offset.valueAsNumber;
   if(!(amount>=1&&amount<=4095))bad('离面距离须为 1–4095 u。');
   const hit=(spawn()||!e.altKey)&&D.hit(e);
   let f,p;
   if(hit){
    if(spawn()&&hit.it.ei!==0&&!['func_wall','func_detail'].includes(hit.it.cls))bad('请选择静态地板的水平顶面。');
    if(landing()&&(!JumpLab.solid(hit.it)||hit.face.n[2]<.99999))bad('请选择实心块的水平顶面。');
    f=Surface112.frame(hit.face);p=hit.point
   }else{
    if(spawn())bad('请单击静态地板的水平顶面。');
    if(!e.altKey&&items.some(it=>!it.point))bad('未指到可见表面，按住 Alt 可用水平起面。');
    const z=b('level').valueAsNumber;
    if(!Number.isFinite(z)||Math.abs(z)>4095)bad('请将起面设在 ±4095 u 以内。');
    f=Surface112.frame(null,[0,0,z]);p=D.onPlane(e,f)
   }
   // Keep the snapped marker on the face, including small or angled brushes.
   let uv=Surface112.uv(f,p,+b('snap').value),base=Surface112.point(f,uv);
   if(f.edges.some(edge=>vec.dot(edge.inside,vec.sub(base,edge.p))<-.001)){
    uv=Surface112.uv(f,p);base=Surface112.point(f,uv)
   }
   const point=Surface112.point(f,uv,spawn()?0:amount).map(round);
   if(!point.every(n=>Number.isFinite(n)&&Math.abs(n)<=4095))bad('坐标越界，请减小离面距离或重新选点。');
   if(!spawn()&&blocked(point))bad('取点位于实心块内，请调整离面距离或换个位置。');
   return {point,base,it:hit?.it}
  }
  function move(e){
   if(!valid()){directTool.stop();return}
   sample=null;problem='';
   try{
    const [x,y]=loc(e,v3);
    if(x<0||y<0||x>=v3.clientWidth||y>=v3.clientHeight||e.isTrusted&&document.elementFromPoint(e.clientX,e.clientY)!==v3)
     bad('请在 3D 视口内取点。');
    sample=locate(e)
   }catch(err){problem=err.message}
   display();D.repaint()
  }
  function start(e){pressed=true;move(e)}
  function finish(e){
   if(!pressed)return;
   pressed=false;move(e);
   if(sample)done(sample.point,sample.it)
  }
  // Flight consumes its own navigation keys before this capture handler.
  // Other edit actions must not move or delete the selected return brush.
  document.addEventListener('keydown',e=>{
   if(!D.active()||e.isComposing||document.querySelector('dialog[open]'))return;
   const k=UKSPrefs.shortcut(e);
   if(k==='escape'){
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)guard(()=>done());return
   }
   if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target===back&&['enter',' '].includes(k))return;
   if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['a','f','i','z','shift','alt','control','tab'].includes(k))return;
   if(k==='f11')return;
   e.preventDefault();e.stopImmediatePropagation()
  },true);
  offset.oninput=()=>{
   if(!D.active())return;
   sample=null;problem=offset.value&&offset.validity.valid?'':'离面距离须为 1–4095 u。';
   display();D.repaint()
  };
  offset.onfocus=()=>offset.select();
  offset.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();v3.focus({preventScroll:true})}};
  // Switching tools abandons this transient form. Explicit Back and Esc
  // are the only cancellation paths that re-open it.
  document.addEventListener('click',e=>{
   if(!D.active()||e.target===v3||e.target===back||label.contains(e.target))return;
   if(panes[3].mx.contains(e.target)||e.target.closest?.('#bfly,#bshell,#bfit,#bisolate,#bfocus,#blevel,#bsnap,#bdirectMenu'))return;
   directTool.stop()
  },true);
  function draw3(g){
   if(!sample)return;
   const {base,point}=sample,color=landing()?(uksLightCanvas()?0x075aa8:0x6edaff):(uksLightCanvas()?0xbf5d00:0xffdc74);
   const vs=[...base,...point];
   for(let i=0;i<3;i++){
    const a=point.slice(),b=point.slice();a[i]-=12;b[i]+=12;vs.push(...a,...b)
   }
   if(landing()){
    const ring=[[-16,-16],[16,-16],[16,16],[-16,16]].map(([x,y])=>[point[0]+x,point[1]+y,point[2]]);
    ring.forEach((p,i)=>vs.push(...p,...ring[(i+1)%4]))
   }
   const common={depthTest:false,depthWrite:false,transparent:true};
   const lines=new T.LineSegments(geom3(vs),new T.LineBasicMaterial({...common,color}));
   const dot=new T.Points(geom3(point),new T.PointsMaterial({...common,size:8,sizeAttenuation:false,color}));
   lines.renderOrder=80;dot.renderOrder=81;g.add(lines,dot)
  }
  function draw2(v,c){
   if(!sample)return;
   const [a,b]=v.ax,project=p=>xy(v,[p[a],p[b]]),[x,y]=project(sample.point);
   c.save();c.lineWidth=1.6;c.strokeStyle=landing()?(uksLightCanvas()?'#075aa8':'#6edaff'):(uksLightCanvas()?'#bf5d00':'#ffdc74');
   c.beginPath();c.moveTo(...project(sample.base));c.lineTo(x,y);c.moveTo(x-8,y);c.lineTo(x+8,y);c.moveTo(x,y-8);c.lineTo(x,y+8);c.stroke();
   c.beginPath();c.arc(x,y,5,0,2*Math.PI);c.stroke();c.restore()
  }
  return {start,move,finish,enter,cancel:clear,interrupt:leave,leave,stop,draw3,draw2}
 }
 return {begin,create}
})();
