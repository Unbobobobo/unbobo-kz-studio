// Preview real Valve 220 planes in an independent orthographic viewport.
// Editing the camera or comparing the original never changes the selection.
const RockStudio=(()=>{
 'use strict';
 const styles=[
  ['broken','碎裂','棱角分明，适合破碎山石。','M3 24 7 12 15 5 19 11 23 7 30 13 34 25 20 28Z M7 12 16 16 19 11 17 22 22 27 M16 16 8 25 M23 7 24 17 30 13 M24 17 34 25'],
  ['layered','层状','横向分层，适合岩层和台地。','M3 23 9 18 5 14 13 6 26 5 33 10 30 15 34 19 32 25 14 28Z M5 14 17 17 30 15 M9 18 16 22 34 19 M13 6 23 10 33 10'],
  ['chunk','块状','轮廓厚实，适合独立石块。','M4 11 13 5 27 6 34 14 31 24 14 28 4 23Z M4 11 15 15 30 12 34 14 M15 15 14 28 M27 6 30 12'],
  ['cliff','峭壁','强调纵向切面，适合高耸岩壁。','M4 26 9 18 12 6 21 4 27 8 29 18 34 24 18 28Z M12 6 17 11 27 8 M17 11 14 20 10 27 M24 9 23 19 26 26']
 ];
 const densities=[['low','低'],['medium','中'],['high','高']];
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const make=(tag,cls,...kids)=>{const n=el(tag,null,cls);n.append(...kids);return n};
 const id=(s,n)=>{n.id='brock'+s;return n};
 const normalTexture=n=>n.length<=15&&n!==S.MARK&&!/^(?:[!{*+-]|ORIGIN$|SKY$|NULL$|AAATRIGGER$|BEVEL|CLIP|HINT$|SOLIDHINT$|SKIP$|BOUNDINGBOX$|CONTENT|CURRENT|TRANSLUCENT$)/i.test(n);
 const stone=n=>/(?:ROCK|STONE|SHALE|SLATE|CLIFF|CAVE|GRANIT|BASALT|CRAG|LAVA|岩|石)/i.test(n);
 function chooseTexture(list,style,textures){
  const matches=n=>textures.includes(n)&&stone(n);
  const existing=list.flatMap(i=>i.g.fs.map(f=>f.tex)).find(matches);
  return existing||[...custom.keys()].find(matches)||({layered:'UKS_SANDSTONE',cliff:'UKS_SHALE',chunk:'KB_ROCK',broken:'KB_ROCK'})[style]||'KB_ROCK'
 }
 function viewer(stage,original,zoomLabel,report=()=>{},fitCurrent=false){
  const ctx=stage.getContext('2d'),raster=LandView.buffer();
  const getPoints=gs=>gs.flatMap(g=>g.fs.flatMap(f=>f.poly));
  let points=getPoints(original);
  let scene,camera,gpu,group,lines,source,disposed=false,frame=0,dragging=null;
  let yaw=.64,pitch=.40,zoom=1,panX=0,panY=0,edges=true;
  const maps=new Map(),tone=new Map();
  function request(){if(!frame&&!disposed)frame=requestAnimationFrame(render)}
  function discard(){
   if(group){
    scene.remove(group);
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    group=lines=null
   }
  }
  function teardown(){
   discard();
   for(const m of maps.values())m.dispose();
   maps.clear();
   if(gpu){gpu.dispose();gpu.forceContextLoss();gpu=null}
  }
  try{
   if(ren){
    const tile=el('canvas'),context=tile.getContext('webgl2',{alpha:true,antialias:true});
    if(context){
     gpu=new T.WebGLRenderer({canvas:tile,context,antialias:true,alpha:true});
     gpu.outputColorSpace=T.SRGBColorSpace;gpu.setClearColor(0x000000,0);
     scene=new T.Scene();camera=new T.OrthographicCamera(-1,1,1,-1,1,60000);
     scene.add(new T.HemisphereLight(0xf0f7ff,0xb1bfce,1.82));
     for(const [color,strength,x,y,z] of [[0xfff1db,2.22,-.54,-.8,1],[0xc4ebff,.85,.86,.24,.42]]){
      const light=new T.DirectionalLight(color,strength);light.position.set(x,y,z);scene.add(light)
     }
    }
   }
  }catch{teardown()}
  function update(solids){
   if(solids===source){request();return}
   source=solids;
   if(fitCurrent)points=getPoints(solids.length?solids:original);
   if(gpu)try{
    discard();group=new T.Group();scene.add(group);
    const batches=new Map(),wire=[];
    for(const g of solids)for(const face of g.fs){
     const {tex,poly,axes}=face,t=material(tex);
     if(!batches.has(tex))batches.set(tex,{vs:[],uv:[],t});
     const batch=batches.get(tex);
     poly.forEach((p,j)=>wire.push(...p,...poly[(j+1)%poly.length]));
     for(let i=1;i<poly.length-1;i++)for(const pt of [poly[0],poly[i],poly[i+1]]){
      const [u,v]=Advanced.uv(axes,pt);
      batch.vs.push(...pt);batch.uv.push(u/(t?.w||128),1-v/(t?.h||128))
     }
    }
    for(const [name,map] of maps)if(!batches.has(name)){map.dispose();maps.delete(name)}
    for(const [name,{vs,uv,t}] of batches){
     if(t&&!maps.has(name)){
      const tex=new T.CanvasTexture(thumb(t));tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;maps.set(name,tex)
     }
     const geometry=geom3(vs);geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeVertexNormals();
     group.add(new T.Mesh(geometry,new T.MeshLambertMaterial({color:t?0xffffff:0x9faebd,map:maps.get(name)||null,polygonOffset:true,polygonOffsetUnits:1,polygonOffsetFactor:1})))
    }
    lines=new T.LineSegments(geom3(wire),new T.LineBasicMaterial({color:0x07202e,opacity:.48,transparent:true,depthWrite:false}));
    lines.renderOrder=2;group.add(lines)
   }catch{teardown()}
   request()
  }
  function approx(name){
   if(!tone.has(name)){
    const t=material(name);let color=[147,163,174];
    if(t)try{
     const sample=el('canvas');sample.width=sample.height=1;const c=sample.getContext('2d');
     c.imageSmoothingQuality='high';c.drawImage(thumb(t),0,0,1,1);
     color=[...c.getImageData(0,0,1,1).data].slice(0,3)
    }catch{}
    tone.set(name,color)
   }
   return tone.get(name)
  }
  function render(){
   frame=0;
   if(disposed||!source||!stage.isConnected||!points.length)return;
   const rect=stage.getBoundingClientRect();if(rect.width<2||rect.height<2)return;
   const dpr=clamp(devicePixelRatio||1,1,2),w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);
   if(stage.width!==w||stage.height!==h){stage.width=w;stage.height=h}
   ctx.clearRect(0,0,w,h);zoomLabel.textContent=Math.round(zoom*100)+'%';
   const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
   const project=([x,y,z])=>[c*x+s*y,sp*(s*x-c*y)-cp*z,cp*(s*x-c*y)+sp*z];
   let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
   for(const p of points){const [x,y]=project(p);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
   const scale=zoom*Math.min(Math.max(w*.45,w-54*dpr)/Math.max(r-l,.1),Math.max(h*.45,h-61*dpr)/Math.max(b-t,.1));
   const cx=(l+r)/2-panX*dpr/scale,cy=(t+b)/2-panY*dpr/scale;
   const bottom=Math.min(h,(b-cy)*scale+h/2);
   ctx.save();ctx.translate(w/2+panX*dpr,bottom-6*dpr);ctx.scale(Math.min(w*.46,(r-l)*scale*.6),Math.max(10*dpr,h*.085));
   const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
   shadow.addColorStop(0,'#03090ec9');shadow.addColorStop(1,'#03090e00');
   ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
   if(gpu)try{
    if(gpu.getContext().isContextLost())throw Error('WebGL');
    if(gpu.domElement.width!==w||gpu.domElement.height!==h)gpu.setSize(w,h,false);
    lines.visible=edges;camera.position.set(20000*s*cp,-20000*c*cp,20000*sp);
    camera.up.set(-s*sp,c*sp,cp);camera.lookAt(0,0,0);
    camera.left=cx-w/(2*scale);camera.right=cx+w/(2*scale);
    camera.top=-cy+h/(2*scale);camera.bottom=-cy-h/(2*scale);camera.updateProjectionMatrix();
    gpu.render(scene,camera);ctx.drawImage(gpu.domElement,0,0)
   }catch{teardown()}
   if(!gpu){
    raster.clear(w,h);
    for(const g of source)for(const f of g.fs){
     if(project(f.n)[2]<1e-8||f.poly.length<3)continue;
     const intensity=.66+.42*Math.max(0,-.42*f.n[0]-.5*f.n[1]+.76*f.n[2]);
     const rgb=approx(f.tex).map(q=>q*intensity);
     const pts=f.poly.map(p=>{const [x,y,z]=project(p);return {x:w/2+scale*(x-cx),y:h/2+scale*(y-cy),z,rgb}});
     for(let i=1;i<pts.length-1;i++)raster.triangle(pts[0],pts[i],pts[i+1],i===1,i===pts.length-2,edges?.45:0)
    }
    raster.display(ctx,w,h)
   }
   report(!!gpu);
  }
  const reset=(a=.64,p=.40)=>{yaw=a;pitch=p;zoom=1;panX=panY=0;request()};
  stage.onpointerdown=e=>{
   if(dragging||e.button>2)return;
   e.preventDefault();stage.setPointerCapture(e.pointerId);stage.style.cursor='grabbing';
   dragging={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,panX,panY,pan:e.button!==0}
  };
  stage.onpointermove=e=>{
   const d=dragging;if(!d||d.id!==e.pointerId)return;
   const x=e.clientX-d.x,y=e.clientY-d.y;
   if(d.pan){panX=d.panX+x;panY=d.panY+y}
   else{yaw=d.yaw-x*.009;pitch=clamp(d.pitch+y*.009,-Math.PI/2,Math.PI/2)}
   request()
  };
  stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=e=>{
   if(dragging?.id===e.pointerId){dragging=null;stage.style.cursor='grab'}
  };
  stage.oncontextmenu=e=>e.preventDefault();stage.ondblclick=()=>reset();
  stage.onwheel=e=>{
   e.preventDefault();const old=zoom,r=stage.getBoundingClientRect();zoom=clamp(zoom*Math.exp(-.0016*e.deltaY),.35,8);
   panX+=(e.clientX-r.left-r.width/2-panX)*(1-zoom/old);
   panY+=(e.clientY-r.top-r.height/2-panY)*(1-zoom/old);request()
  };
  const observer=new ResizeObserver(request);observer.observe(stage);
  return {update,reset,wire(v){edges=v;request()},destroy(){
   disposed=true;observer.disconnect();if(frame)cancelAnimationFrame(frame);
   teardown();tone.clear();raster.clear(1,1);source=null;stage.width=stage.height=1;
   stage.onpointerdown=stage.onpointermove=stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=stage.onwheel=stage.ondblclick=stage.oncontextmenu=null
  }}
 }
 function open(opts={}){
  const list=selected(),rev=revision;
  if(!list.length||list.some(it=>it.point))bad('请先选中一个或多个普通固体，再打开智能岩石化。');
  if(list.length>32)bad('岩石化每次最多处理 32 块固体，请分批选择。');
  const original=list.map(it=>it.g),textures=texNames().filter(normalTexture);
  let style=opts.style??'broken',density=opts.density??'medium';
  let preview=null,solids=null,timer=0,closed=false;
  const stage=id('Preview',el('canvas')),zoom=el('span','100%'),rendererLabel=el('span'),state=el('strong','岩石预览');
  stage.setAttribute('aria-label','旋转检查形状，右键拖动平移，滚轮缩放，双击还原');
  const stageWrap=make('div','rkScene',stage,make('div','rkOverlay',state,zoom),rendererLabel,el('span','左拖旋转　右拖平移　滚轮缩放','rkInstructions'));
  rendererLabel.className='rkMode';
  const [beforeLab,before]=check10('对比原状'),[wireLab,wire]=check10('结构线',true);
  id('Before',before);id('Wire',wire);
  const toolbar=make('div','rkTools',wbtn('轴测',()=>view.reset()),wbtn('俯视',()=>view.reset(0,Math.PI/2)),wbtn('正视',()=>view.reset(0,0)),wbtn('侧视',()=>view.reset(Math.PI/2,0)),el('span',null,'spc'),wireLab,beforeLab);
  const stats=id('Stats',el('strong')),notice=id('Notice',el('span')),summary=make('div','rkSummary',stats,notice);
  summary.setAttribute('role','status');
  const left=make('div','rkLeft',stageWrap,toolbar,summary);
  const buttons=styles.map(([key,name,hint,d])=>{
   const btn=wbtn(name,()=>{style=key;renew()});btn.dataset.rockStyle=key;btn.title=hint;
   btn.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 38 32" aria-hidden="true"><path d="'+d+'" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" fill="currentColor" fill-opacity=".10"/></svg>');
   return btn
  });
  const densitiesUI=densities.map(([key,name])=>{
   const btn=wbtn(name,()=>{density=key;renew()});btn.dataset.rockDensity=key;return btn
  });
  const amount=id('Amount',el('input')),percent=id('Percent',el('strong'));
  amount.type='range';amount.min=0;amount.max=100;amount.step=1;amount.value=String(opts.amount??65);
  amount.setAttribute('aria-label','不规则程度');
  const protectDefault=opts.protect??(opts.flat!==false);
  const [protectLab,protect]=check10('保护完整落脚面',protectDefault),[flatLab,flat]=check10('保留水平顶部',protectDefault||(opts.flat??true));
  flatLab.title='保护完整落脚面时，必须保留水平顶部。';
  id('Protect',protect);id('Flat',flat);
  const protectionHint=el('small'),protection=make('div','rkProtect',make('div','rkChecks',protectLab,flatLab),protectionHint);
  const tex=id('Texture',options10([['','自动匹配'],...textures.map(t=>[t,t])],opts.texture??''));
  tex.setAttribute('aria-label','岩石纹理');
  const chip=id('Chip',el('canvas'));chip.width=chip.height=68;
  const seed=id('Seed',el('input')),limit=id('Limit',el('input'));
  for(const [input,n,min,max,label] of [[seed,opts.seed??1024,0,999999,'随机种子'],[limit,opts.limit??32,1,128,'生成总上限']]){
   input.type='number';input.step=1;input.min=min;input.max=max;input.value=n;input.setAttribute('aria-label',label)
  }
  const shuffle=id('Shuffle',wbtn('换一组',()=>{seed.value=(Math.floor(Math.random()*999999)+1+(seed.valueAsNumber||0))%1000000;renew()}));
  const controls=make('div','rkSettings',
   make('div','rkBlock',el('b','岩石风格'),make('div','rkStyles',...buttons)),
   make('div','rkBlock rkShape',
    make('div','rkMeasure',el('b','不规则程度'),amount,percent),
    make('div','rkMeasure',el('b','切割密度'),make('div','rkDensity',...densitiesUI))),
   protection,
   make('div','rkBlock',el('b','岩石纹理'),make('div','rkTexture',chip,tex)),
   make('div','rkPair',make('div','rkBlock',el('b','随机种子'),make('div','rkShuffle',seed,shuffle)),make('div','rkBlock',el('b','生成总上限'),limit))
  );
  const panel=id('Panel',make('div','',left,controls));
  function validate(){
   if(!preview||timer)bad('请先检查当前预览。');
   if(rev!==revision||list.length!==selIds.length||list.some((it,i)=>it!==items[selIds[i]]||it.e.solids[it.bi]!==it.lines))bad('选区或工程发生变化，请关闭窗口后重新选择。');
   ModelUI.commit(preview.jobs,'岩石化完成 · '+list.length+' 块固体变为 '+solids.length+' 块。按 Ctrl+Z 整批撤销。')
  }
  popup('智能岩石化','选中 '+list.length+' 块固体。向内削切会改变侧面碰撞，请避开用于密封地图的外墙。',[['取消'],['应用到地图',validate]],[panel]);
  const dialog=b('modal'),apply=id('Apply',b('actions').lastElementChild);
  const view=viewer(stage,original,zoom,ok=>{rendererLabel.textContent=ok?'贴图预览':'近似色预览'});
  function compare(){
   const old=!preview||before.checked;
   apply.textContent=before.checked?'应用岩石结果':'应用到地图';
   state.textContent=old?'选区原状':'岩石预览';stageWrap.dataset.before=String(old);
   view.update(old?original:solids)
  }
  function renew(){
   if(timer)clearTimeout(timer);timer=0;if(closed)return;
   for(const [list,key] of [[buttons,style],[densitiesUI,density]])for(const btn of list){
    const on=(btn.dataset.rockStyle||btn.dataset.rockDensity)===key;
    btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on))
   }
   const auto=chooseTexture(list,style,textures),texture=tex.value||auto;
   tex.options[0].textContent='自动匹配 · '+auto;tex.title=texture;
   const mat=material(texture),ctx=chip.getContext('2d');
   ctx.clearRect(0,0,68,68);if(mat)ctx.drawImage(thumb(mat),0,0,68,68);
   protectionHint.textContent=protect.checked?'保持原顶面的高度、边界和贴图。':flat.checked?'保留顶部高度，落脚范围可能缩小。':'允许改变顶部轮廓。请重新检查跳跃路线。';
   flat.disabled=protect.checked;
   before.checked=false;before.disabled=true;apply.disabled=true;preview=solids=null;
   percent.textContent=amount.value+'%';summary.classList.remove('rkWarning');b('error').textContent='';
   try{
    if(!seed.checkValidity()||!Number.isInteger(seed.valueAsNumber))bad('随机种子须为 0–999999 的整数。');
    if(!limit.checkValidity()||!Number.isInteger(limit.valueAsNumber)||+limit.value<list.length)bad('生成总上限须为 '+list.length+'–128 的整数。');
    if(!mat)bad('缺少所选纹理，请更换纹理后重试。');
    const result=Rockify.preview(list,{style,density,protect:protect.checked,flat:flat.checked,amount:+amount.value,limit:+limit.value,seed:+seed.value,texture});
    const parts=result.jobs.flatMap(j=>j.solids||j.pieces.map(rows=>I.geo(rows)));
    if(!parts.length)bad('未生成有效的岩石，请更换参数。');
    const faces=parts.reduce((sum,g)=>sum+g.fs.length,0);
    const ratio=result.before?Math.min(100,result.after/result.before*100):NaN;
    stats.textContent=list.length+' 块 → '+parts.length+' 块　·　'+faces+' 个面'+(Number.isFinite(ratio)?'　·　保留体积 '+ratio.toFixed(1)+'%':'');
    notice.textContent=(protect.checked?'已保护 '+(result.protectedCount??list.length)+' 处落脚面。':flat.checked?'请在俯视图核对新的落脚范围。':'顶部可变形，建议进游戏复核落点。')+(+amount.value===0?'当前只更换纹理。':'');
    preview=result;solids=parts;apply.disabled=false;before.disabled=false
   }catch(err){
    stats.textContent='未应用修改';notice.textContent=err.message;
    summary.classList.add('rkWarning')
   }
   compare()
  }
  function delayed(){
   if(timer)clearTimeout(timer);
   before.disabled=apply.disabled=true;percent.textContent=amount.value+'%';
   timer=setTimeout(renew,75)
  }
  for(const control of [seed,amount,limit]){control.oninput=delayed;control.onchange=renew}
  protect.onchange=()=>{if(protect.checked)flat.checked=true;renew()};
  flat.onchange=tex.onchange=renew;
  before.onchange=compare;wire.onchange=()=>view.wire(wire.checked);
  const cleanup=()=>{
   if(dialog.open&&stage.isConnected)return;
   dialog.removeEventListener('close',cleanup);closed=true;
   clearTimeout(timer);preview=solids=null;view.destroy();
   if(!dialog.open&&panel.parentNode===b('fields'))panel.remove()
  };
  dialog.addEventListener('close',cleanup);renew()
 }
 return {open,viewer}
})();
