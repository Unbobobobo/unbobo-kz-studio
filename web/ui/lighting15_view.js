// Independent preview camera and renderer. Nothing is inserted into the
// editable scene, so changing the comparison never dirties a map or selection.
function lightingView15(host15,sheet,view,caption,report){
 'use strict';
 const L=Lighting15;
 let plan=null,old=false,three=false,mark=-1,scale=1,offset=[0,0],transform=null,dragging=null,drawFrame=0;
 let gl=null,cam=null,scene=null,live=null,groups=null,eye,yaw,pitch,textures=new Map(),baseRef=null;
 const colour=rgb=>'rgb('+rgb.join(',')+')',length=(a,b)=>Math.hypot(...vec.sub(a,b));
 const names15={bhop:'下沉台',platform:'平台',slide:'坡面',floor:'地面',spawn:'出生区',start:'起点',finish:'终点',landing:'回传落点'};
 const fixName=i=>{const q=plan.points[i];return names15[q.kind]+' #'+(q.id+1)+'　Z '+Math.round(q.p[2])+' u'};
 function schedule(){if(!drawFrame)drawFrame=requestAnimationFrame(()=>{drawFrame=0;paint()})}
 const observe=new ResizeObserver(schedule);observe.observe(host15);
 const size=()=>[Math.max(1,host15.clientWidth),Math.max(1,host15.clientHeight)];
 function paint(){
  if(!plan||!host15.isConnected||!host15.clientWidth)return;
  const [w,h]=size();
  if(three){
   try{render3(w,h);return}catch(err){three=false;report('无法显示 3D，已返回俯视图。'+err.message)}
  }
  sheet.hidden=false;view.hidden=true;
  const ratio=Math.min(2,devicePixelRatio||1);
  sheet.width=Math.floor(w*ratio);sheet.height=Math.floor(h*ratio);
  const ctx=sheet.getContext('2d');ctx.scale(ratio,ratio);
  const pts=plan.points,lights=old?plan.lightsBefore:plan.lightsAfter,values=old?plan.before:plan.after;
  const bounds=pts.length?pts.map(x=>x.p):[...plan.lightsBefore,...plan.lightsAfter].map(l=>l.pos);
  let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  for(const p of bounds)for(let i=0;i<2;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}
  if(!bounds.length){lo=[-128,-128];hi=[128,128]}
  const z=Math.min((w-100)/Math.max(200,hi[0]-lo[0]),(h-102)/Math.max(200,hi[1]-lo[1]))*scale;
  const x=w/2+offset[0]-(hi[0]+lo[0])*z/2,y=h/2+offset[1]+(hi[1]+lo[1])*z/2;
  const xy=p=>[x+p[0]*z,y-p[1]*z];transform=xy;
  const dot=(p,r,fill,stroke,width=1.2)=>{
   ctx.beginPath();ctx.arc(p[0],p[1],r,0,Math.PI*2);
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  };
  const step=2**Math.ceil(Math.log2(25/Math.max(.001,z)))*z;
  ctx.strokeStyle='#7293a51c';ctx.lineWidth=1;ctx.beginPath();
  if(step>0){
   for(let i=x%step;i<w;i+=step){ctx.moveTo(i,0);ctx.lineTo(i,h)}
   for(let j=y%step;j<h;j+=step){ctx.moveTo(0,j);ctx.lineTo(w,j)}
  }
  ctx.stroke();
  const outlines=new Set(pts.map(x=>x.id));
  for(const id of outlines){
   const it=items[id];if(!it||it.point)continue;
   const shape=hull(it,0);ctx.beginPath();for(const p of shape)ctx.lineTo(...xy(p));ctx.closePath();
   ctx.fillStyle='#82aecc14';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#739bb348';ctx.stroke()
  }
  const lines=pts.map(q=>xy(q.p));
  ctx.lineWidth=1.3;ctx.strokeStyle='#8bcad48c';ctx.beginPath();
  for(const [a,b]of plan.edges){ctx.moveTo(...lines[a]);ctx.lineTo(...lines[b])}ctx.stroke();
  for(const light of lights.slice(0,1600)){
   if(light.type==='sun')continue;
   const [a,b]=xy(light.pos);
   if(a< -70||a>w+70||b< -70||b>h+70)continue;
   const r=ct(z*155,10,70),g=ctx.createRadialGradient(a,b,1,a,b,r);
   g.addColorStop(0,'rgba('+light.rgb.join(',')+',.32)');g.addColorStop(1,'rgba('+light.rgb.join(',')+',0)');
   dot([a,b],r,g);dot([a,b],6,null,colour(light.rgb),1.4)
  }
  for(const [i,p]of lines.entries()){
   const dark=values[i]<L.threshold;
   dot(p,pts[i].kind==='floor'?2.5:3.6,dark?'#ff946d':'#77f3cf','#13212c',.9);
   if(i===mark)dot(p,11,null,'#fff',2)
  }
  ctx.font='bold 11px system-ui';ctx.textBaseline='middle';
  for(const [i,p]of lines.entries()){
   const kind=pts[i].kind;if(!['start','finish'].includes(kind))continue;
   const text=UKSI18N.translate(names15[kind]),bw=Math.ceil(ctx.measureText(text).width)+10;
   const a=ct(p[0]+8,3,w-bw-3),b=ct(p[1]-22,3,h-23);
   ctx.fillStyle='#0d2437eb';ctx.fillRect(a,b,bw,19);ctx.fillStyle='#fff';ctx.fillText(text,a+5,b+9.5)
  }
  caption.textContent=mark<0?'点击落脚点查看 3D　·　拖动平移　滚轮缩放':fixName(mark)
 }
 function clearGroup(g){
  if(!g)return;g.removeFromParent();g.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
 }
 function dispose(){
  if(groups)for(const g of Object.values(groups))clearGroup(g);
  groups=null;baseRef=null;for(const t of textures.values())t.dispose();textures.clear();
  if(gl)gl.renderLists.dispose()
 }
 function batch(list){
  const g=new T.Group(),chunks=new Map();
  for(const i of list){
   if(i.point||isTrigger(i))continue;
   for(const f of i.g.fs){
    if(f.poly.length<3||/^(?:SKY|CLIP|HINT|SKIP|NULL|AAATRIGGER|ORIGIN)$/i.test(f.tex))continue;
    let a=chunks.get(f.tex);
    if(!a){a={t:material(f.tex),vs:[],uv:[]};chunks.set(f.tex,a)}
    const m=f.axes,u=m.slice(0,3),v=m.slice(4,7);
    for(let k=1;k<f.poly.length-1;k++)for(const p of [f.poly[0],f.poly[k],f.poly[k+1]]){
     a.vs.push(...p);a.uv.push((vec.dot(p,u)/m[9]+m[3])/(a.t?.w||128),1-(vec.dot(p,v)/m[10]+m[7])/(a.t?.h||128))
    }
   }
  }
  for(const [name,{vs,uv,t}] of chunks){
   const geo=geom3(vs);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
   if(t&&!textures.has(t)){
    const map=new T.CanvasTexture(thumb(t));map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;textures.set(t,map)
   }
   const mat=new T.MeshBasicMaterial({color:t?0xffffff:0xb3b3b3,map:textures.get(t)||null,side:T.FrontSide});
   if(!/LIGHT/.test(name))Light13.attach(mat,live);
   g.add(new T.Mesh(geo,mat))
  }
  scene.add(g);return g
 }
 function render3(w,h){
  if(!gl){
   gl=new T.WebGLRenderer({canvas:view,antialias:true,alpha:false});gl.setPixelRatio(Math.min(1.5,devicePixelRatio));
   cam=new T.PerspectiveCamera(73,1,.5,24000);cam.up.set(0,0,1);scene=new T.Scene();scene.background=new T.Color(0x263c4c)
  }
  if(!groups){
   live=Light13.live([]);groups={base:batch(items.filter(i=>!L.fixture(i)))};
   AssetView.studioModels(items,{group:groups.base,mode:'live',live,cache:textures})
  }
  if(baseRef!==plan){
   clearGroup(groups.old);clearGroup(groups.next);
   const lamps=items.filter(L.fixture);
   groups.old=batch(lamps);groups.next=batch(lamps.filter(i=>!plan.remove.has(i.e)).concat(B.flatten([I.ent(),...plan.placed.map(p=>p.entity)])));
   baseRef=plan
  }
  const lights=old?plan.lightsBefore:plan.lightsAfter;
  if(live.lights!==lights){
   live.lights=lights;live.shown=live.uniforms.uksCount.value=Math.min(16,lights.length);live.last=null
  }
  groups.old.visible=old;groups.next.visible=!old;
  Light13.focus(live,eye);cam.position.set(...eye);cam.aspect=w/h;
  cam.lookAt(eye[0]+Math.cos(yaw)*Math.cos(pitch),eye[1]+Math.sin(yaw)*Math.cos(pitch),eye[2]+Math.sin(pitch));
  cam.updateProjectionMatrix();gl.setSize(w,h,false);gl.render(scene,cam);
  view.hidden=false;sheet.hidden=true;
  caption.textContent=(mark>=0?fixName(mark):'编辑视角')+'　·　拖动环视　滚轮前进或后退'
 }
 function focus(i){
  mark=i;three=true;
  if(i>=0){
   const p=plan.points[i].p;
   const links=plan.edges.filter(e=>e.includes(i)).map(([a,b])=>a===i?b:a);
   const next=links.find(j=>plan.points[j].kind==='bhop')??links[0];
   const t=plan.points[next]?.p;
   eye=[p[0],p[1],p[2]+62];yaw=t?Math.atan2(t[1]-p[1],t[0]-p[0]):0;pitch=t?ct(Math.atan2(t[2]-eye[2],Math.max(1,length(p,t))),-1.15,.22):-.58
  }else{
   eye=Flight.eye.slice();const d=Flight.direction;yaw=Math.atan2(d[1],d[0]);pitch=Math.asin(ct(d[2],-1,1))
  }
  schedule()
 }
 function set3(v){three=v;if(three&&!eye)focus(-1);schedule()}
 function reset(){scale=1;offset=[0,0];mark=-1;eye=null;if(three)focus(-1);schedule()}
 function target(reverse=false,dark=false){
  if(!plan?.points.length)return;
  const n=plan.points.length,vals=old?plan.before:plan.after;
  for(let j=1;j<=n;j++){
   const i=((mark<0&&reverse?0:mark)+(reverse?-j:j)+n)%n;
   if(!dark||vals[i]<L.threshold){focus(i);return}
  }
 }
 function near(e){
  if(!plan||!transform)return -1;
  const [x,y]=loc(e,sheet);let best=13,i=-1;
  plan.points.forEach((q,j)=>{const [a,b]=transform(q.p),d=Math.hypot(a-x,b-y);if(d<best){best=d;i=j}});
  return i
 }
 for(const c of [sheet,view]){
  c.oncontextmenu=e=>e.preventDefault();
  c.onpointerdown=e=>{if(e.button!==0)return;c.setPointerCapture(e.pointerId);dragging={p:loc(e,c),id:e.pointerId,moved:0}};
  c.onpointermove=e=>{
   if(!dragging){if(!three&&plan){const i=near(e);sheet.title=i<0?'':fixName(i)}return}
   if(dragging.id!==e.pointerId)return;
   const p=loc(e,c),[x,y]=vec.sub(p,dragging.p);dragging.p=p;dragging.moved+=Math.hypot(x,y);
   if(three){yaw-=x*.006;pitch=ct(pitch+y*.006,-1.53,1.53)}
   else offset=[offset[0]+x,offset[1]+y];schedule()
  };
  c.onpointerup=e=>{
   if(!three&&dragging?.moved<4){const i=near(e);if(i>=0)focus(i)}
   dragging=null
  };
  c.onpointercancel=c.onlostpointercapture=()=>{dragging=null};
  c.onwheel=e=>{
   e.preventDefault();
   if(three){
    const d=-Math.sign(e.deltaY)*24;eye=Studio.add(eye,[d*Math.cos(yaw)*Math.cos(pitch),d*Math.sin(yaw)*Math.cos(pitch),d*Math.sin(pitch)])
   }else{
    const k=ct(scale*(e.deltaY>0?.82:1.22),.4,15)/scale;
    const p=loc(e,c),wh=size();offset=offset.map((x,j)=>x*k+(p[j]-wh[j]/2)*(1-k));scale*=k
   }
   schedule()
  }
 }
 return {set(data,compare){if(plan&&data.points!==plan.points)reset();plan=data;old=compare;schedule()},
  reset,set3,target,focus,release(){plan=null;dragging=null;dispose();three=old=false;reset()},
  get three(){return three},get mark(){return mark}}
}
