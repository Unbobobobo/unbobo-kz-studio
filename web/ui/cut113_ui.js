// Direct 3D cutting. All handles live on the originally picked plane, even if
// the pointer crosses another face. Only commit replaces the original brush.
function createCut113(D){
 'use strict';
 const G=Surface112,C=CutPlane113,sides=['both','left','right'],names=['留两侧','留左','留右'];
 let t=null,grab=null,hover=null;
 const buttons=names.map((name,i)=>{
  const button=wbtn(name,()=>side(i));button.id='bcut3'+['Both','Left','Right'][i];
  button.title=['保留切线两侧','按箭头方向保留左侧','按箭头方向保留右侧'][i];
  return button
 });
 const apply=wbtn('切割 ↵',commit,'primary'),discard=wbtn('取消',()=>{cancel();enter();D.repaint();v3.focus({preventScroll:true})});
 apply.id='bcut3Apply';discard.id='bcut3Cancel';
 const gap=(a,b)=>Math.hypot(...S.sub(a,b)),mid=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
 function enter(){
  D.controls();D.status('在一个面上拖线或依次点两处，沿法线切开')
 }
 function cancel(){t=grab=hover=null}
 function leave(){if(hover){hover=null;D.repaint()}}
 function update(){
  if(!t)return;
  const active=sides.indexOf(t.side);
  buttons.forEach((button,i)=>{
   button.classList.toggle('active',i===active);
   button.setAttribute('aria-pressed',String(i===active))
  });
  apply.disabled=!!grab||!t.fixed||!t.plan;
  const tip=t.problem||(!t.fixed&&!grab?'已定起点，单击终点锁定切线':!t.plan?'拖动或单击确定切线终点':
   names[active]+' · '+toolLabel('c')+' 切换 · 拖端点可调 · Enter 确认');
  D.status(tip,!!t.problem);D.repaint()
 }
 function side(index){
  if(!t||grab)return;
  t.side=sides[index];update();v3.focus({preventScroll:true})
 }
 function snapAt(p,f,e){
  if(Snap110UI.enabled){
   let best=7,nearest;
   const points=f.poly.concat(f.poly.map((q,i)=>mid(q,f.poly[(i+1)%f.poly.length])),[SolidKit.avg(f.poly)]);
   for(const q of points){const d=gap(loc(e,v3),D.pixel(q));if(d<best){nearest=q;best=d}}
   if(nearest)return G.uv(f,nearest)
  }
  return G.uv(f,p,+b('snap').value)
 }
 function handle(e){
  if(!t?.fixed)return null;
  const p=loc(e,v3),a=D.pixel(G.point(t.f,t.a)),b=D.pixel(G.point(t.f,t.b));
  const da=gap(p,a),db=gap(p,b),dm=gap(p,mid(a,b));
  if(Math.min(da,db)<=10)return da<=db?'a':'b';
  if(gap(a,b)>34&&dm<=9)return 'shift';
  return null
 }
 function start(e){
  hover=null;
  const pick=handle(e);
  if(pick||t&&!t.fixed){
   const kind=pick||'b';
   grab={kind,a:t.a.slice(),b:t.b.slice(),start:kind==='shift'?G.uv(t.f,D.onPlane(e,t.f)):null};
   if(!pick)adjust(e);
   update();return
  }
  const hit=D.hit(e);
  if(!hit){D.status('请从一个可见的固体表面起笔。',true);D.repaint();return}
  const {it,face,index,point}=hit,f=G.frame(face),a=snapAt(point,f,e);
  const side=t?.side||'both';
  D.select(it,index);
  t={it,index,f,a,b:a.slice(),side,fixed:false,problem:'',plan:null,rev:revision};
  grab={kind:'fresh'};
  D.controls(...buttons,discard,apply);update()
 }
 function compute(){
  // Avoid reconstructing both convex solids on every pixel within a grid cell.
  const stamp=[...t.a,...t.b,mat].join('|');
  if(t.stamp===stamp)return false;
  t.stamp=stamp;t.problem='';t.plan=null;t.texture=mat;
  if(!t.fixed&&gap(t.a,t.b)<.1)return true;
  try{t.plan=C.preview(t.it,t.index,t.a,t.b,t.texture)}
  catch(err){t.problem=err.message}
  return true
 }
 function adjust(e){
  try{
   const point=D.onPlane(e,t.f);
   if(grab?.kind==='shift'){
    const delta=S.sub(G.uv(t.f,point),grab.start).map(snap);
    t.a=S.add(grab.a,delta);t.b=S.add(grab.b,delta)
   }else t[grab?.kind==='a'?'a':'b']=snapAt(point,t.f,e);
   return compute()
  }catch(err){t.stamp=null;t.plan=null;t.problem=err.message;return true}
 }
 function move(e){
  if(t){
   if((grab||!t.fixed)&&adjust(e))update()
   return
  }
  const hit=D.hit(e);
  if(!hit){leave();return}
  const f=hover?.face===hit.face?hover.f:G.frame(hit.face);
  const point=G.point(f,snapAt(hit.point,f,e));
  if(hover?.face===hit.face&&gap(hover.point,point)<.001)return;
  hover={f,face:hit.face,point};D.repaint()
 }
 function finish(e){
  if(!grab||!t)return;
  const first=grab.kind==='fresh';
  adjust(e);grab=null;
  t.fixed=!first||gap(t.a,t.b)>=.1;
  if(t.fixed&&!t.plan&&!t.problem)t.problem='切割线太短，请拉开两个端点。';
  update()
 }
 function materialChanged(){if(t){compute();update()}}
 function commit(){
  if(grab||!t)return;
  if(!t.fixed||!t.plan){D.status(t.problem||'请先确定切割线的两个端点。',true);return}
  const {it,side,rev,plan,texture}=t;
  if(revision!==rev||items[it.id]!==it||it.e.solids[it.bi]!==it.lines||!visibleItem(it)){
   cancel();enter();D.repaint();bad('目标已变化，请重新画切割线。')
  }
  if(texture!==mat){materialChanged();D.status('切面材质已变化，请重新确认。',true);return}
  const job=C.job(plan,side);
  edit(()=>{
   const refs=Advanced.applyCuts([job],inheritTags);
   selIds=pickFrom(refs);fi=-1
  },'已切开一个固体，'+names[sides.indexOf(side)]+'。Ctrl+Z 撤销。');
  v3.focus({preventScroll:true})
 }
 function key(e){
  if(e.metaKey||e.ctrlKey||e.altKey)return false;
  const k=UKSPrefs.toolKey(e);
  if(k!=='c'&&k!=='enter')return false;
  e.preventDefault();if(e.repeat)return true;
  if(k==='enter')commit();
  else if(t)side((sides.indexOf(t.side)+1)%sides.length);
  return true
 }
 function draw3(group){
  if(!t&&!hover)return;
  const basic={depthWrite:false,depthTest:false,transparent:true};
  const add=(mesh,order)=>{mesh.renderOrder=order;group.add(mesh)};
  const line=(points,color,opacity=1)=>add(new T.LineSegments(geom3(points.flat()),new T.LineBasicMaterial({...basic,color,opacity})),82);
  const ring=(poly,color,opacity)=>line(poly.flatMap((p,i)=>[p,poly[(i+1)%poly.length]]),color,opacity);
  const dots=(points,color,size)=>add(new T.Points(geom3(points.flat()),new T.PointsMaterial({...basic,size,color,sizeAttenuation:false})),86);
  function fill(polys,color,opacity){
   const vs=[];
   for(const p of polys)for(let i=1;i<p.length-1;i++)vs.push(...p[0],...p[i],...p[i+1]);
   if(vs.length)add(new T.Mesh(geom3(vs),new T.MeshBasicMaterial({...basic,side:T.DoubleSide,color,opacity})),79)
  }
  const light=uksLightCanvas(),blue=light?0x0e6eae:0x68cfff,gold=light?0xf39813:0xffcd58,red=0xff5049;
  if(!t){ring(hover.f.poly,blue,.8);fill([hover.f.poly],blue,.13);dots([hover.point],blue,7);return}
  const a=G.point(t.f,t.a),b=G.point(t.f,t.b),accent=t.problem?red:gold;
  if(t.plan){
   t.plan.solids.forEach((g,i)=>{
    const kept=C.keep(t.side,i);
    fill(g.fs.map(f=>f.poly),kept?0x17d7ad:red,kept?.14:.34)
   });
   fill([t.plan.section],gold,.4);ring(t.plan.section,gold,1)
  }else ring(t.f.poly,accent,.75);
  line([a,b],accent);dots([a,b],accent,8);
  const px=gap(D.pixel(a),D.pixel(b));
  if(px>38){
   const m=mid(a,b);
   dots([m],accent,6);
   // Draw the arrowhead in camera space so it remains legible on grazing faces.
   const start=new T.Vector3(...a).project(cam2),end=new T.Vector3(...b).project(cam2);
   const w=v3.clientWidth,h=v3.clientHeight,dx=(end.x-start.x)*w/(2*px),dy=(end.y-start.y)*h/(2*px);
   const point=(x,y)=>new T.Vector3(end.x+2*(dx*x-dy*y)/w,end.y+2*(dy*x+dx*y)/h,end.z).unproject(cam2).toArray();
   fill([[point(-5,0),point(-16,5),point(-16,-5)]],accent,1)
  }
 }
 function draw2(v,ctx){
  if(!t)return;
  const [x,y]=v.ax,project=p=>xy(v,[p[x],p[y]]);
  ctx.save();ctx.lineWidth=1.5;ctx.strokeStyle=t.problem?'#e0413d':uksLightCanvas()?'#a95002':'#ffc256';
  if(t.plan){
   ctx.setLineDash([5,3]);ctx.beginPath();
   t.plan.section.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...project(p)));ctx.closePath();ctx.stroke()
  }
  ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(...project(G.point(t.f,t.a)));ctx.lineTo(...project(G.point(t.f,t.b)));ctx.stroke();ctx.restore()
 }
 return {enter,start,move,finish,cancel,draw3,draw2,key,leave,materialChanged,cycle:()=>{if(t)side((sides.indexOf(t.side)+1)%sides.length)},get pending(){return !!t}}
}
