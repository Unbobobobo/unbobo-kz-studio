// UKS V1.4. Editor lighting, a temporary player simulation and a read-only
// compiled scene share the existing 3D canvas. No preview writes into the MAP.
Preview13=(()=>{
 'use strict';
 const pane=panes[3],viewsRoot=b('views');
 const tab=(id,label,title,fn)=>{
  const n=wbtn(label,fn);n.id='b'+id;n.title=title;n.setAttribute('aria-label',title);return n
 };
 const strip=el('div',null,'pv13Strip');
 const play=tab('play13','试跳 F5','即时试跳 · Shift+F5 从出生点出发',()=>begin(false));
 const spawn=tab('spawn13','↗','从出生点试跳 · Shift+F5',()=>begin(true));
 const retryButton=tab('retry14','重试','回到试跳存点 · Alt+F5',()=>retry());
 retryButton.hidden=true;retryButton.setAttribute('aria-keyshortcuts','Alt+F5');
 const lp=tab('lp13','光照','光照预览与智能布光 · F6 切换，F7 查看编译光照',()=>showMenu(menu.hidden));
 play.setAttribute('aria-keyshortcuts','F5');spawn.setAttribute('aria-keyshortcuts','Shift+F5');
 play.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1.9v12.2L14 8z"/></svg>');
 lp.setAttribute('aria-expanded','false');lp.setAttribute('aria-controls','blpMenu13');
 const lpLabel=el('span','光照');lp.replaceChildren(lpLabel);
 lp.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.6"><circle cx="10" cy="10" r="4"/><path d="M10 0v3m0 14v3M0 10h3m14 0h3M3 3l2 2m10 10 2 2M3 17l2-2M15 5l2-2"/></svg>');
 strip.append(retryButton,play,spawn,lp);pane.classList.add('pv13Host');pane.append(strip);
 const menu=el('section',null,'pv13Menu'),head=el('div',null,'pv13Line'),modes=el('div',null,'pv13Modes');
 const title=el('strong','光照预览'),close=tab('lpClose','×','收起光照预览',()=>showMenu(false));
 menu.id='blpMenu13';menu.hidden=true;menu.setAttribute('aria-label','光照预览');head.append(title,el('span','F6 切换','pv13Muted'),close);
 const labels={edit:'编辑',full:'全亮',live:'实时',baked:'编译光照'},choices={};
 for(const id of ['edit','full','live']){
  const name=labels[id],button=tab('lp'+id[0].toUpperCase()+id.slice(1),name,'切换到'+name+'光照',()=>lighting(id));
  modes.append(button);choices[id]=button
 }
 const detail=el('div',null,'pv13Muted'),range=el('input'),value=el('output','1.00×');
 const slider=el('label',null,'pv13Line');range.type='range';range.min=.25;range.max=3;range.step=.05;range.value=1;range.id='blpExposure';
 slider.append('曝光',range,value);
 const bakeBtn=tab('lpBake','编译并查看光照　F7','用当前 BSP 查看编译光照，缺少结果时编译副本',()=>bake());
 const footer=el('small','F7 读取 BSP 光照，模型按原点下方取光。编译副本仅保存到 builds。','pv13Muted');
 const adjust=el('div',null,'pv13Lamp'),color=el('input'),intensity=el('input'),legend=el('strong'),applyLight=tab('lpApply','应用','写入选中灯光的颜色和亮度，可撤销',()=>commitLamp());
 color.type='color';color.id='blpColor';color.title='当前灯光颜色';
 intensity.type='number';intensity.id='blpIntensity';intensity.min=0;intensity.max=20000;intensity.step=1;intensity.title='灯光亮度 0–20000';
 const lampBar=el('div',null,'pv13Line');lampBar.append(color,intensity,applyLight);adjust.append(legend,lampBar);
 const mdlLine=tab('lpModels','模型受光','查看模型资源或补齐 MDL 与配套贴图',()=>{showMenu(false);AssetView.open()});
 const mdlTitle=el('strong','模型受光'),mdlStatus=el('span'),mdlArrow=el('span','›');
 mdlArrow.setAttribute('aria-hidden','true');mdlLine.hidden=true;
 mdlLine.replaceChildren(mdlTitle,mdlStatus,mdlArrow);
 menu.append(head,modes,detail,slider,adjust,mdlLine,bakeBtn,footer);viewsRoot.append(menu);
 const hud=el('div',null,'pv13Hud');hud.id='bplayHud13';hud.hidden=true;hud.tabIndex=-1;
 const badge=el('div',null,'pv13Status'),heading=el('strong','即时试跳'),source=el('span','本地模拟'),lightingLabel=el('span'),end=tab('playExit13','返回编辑　Esc','退出预览',()=>exit());
 const bakedModels=el('span');bakedModels.id='bcompiledModels169';bakedModels.hidden=true;
 badge.append(heading,source,lightingLabel,bakedModels,end);
 const aim=el('div',null,'pv13Aim'),stats=el('div',null,'pv13Stats'),speed=el('b','0'),motion=el('span'),timer=el('span'),note=el('div',null,'pv13Note'),help=el('div',null,'pv13Help');
 stats.append(speed,el('span','u/s'),motion,timer);hud.append(badge,aim,stats,note,help);pane.append(hud);
 const stopEvent=e=>{e.preventDefault();e.stopImmediatePropagation()};
 let sim=null,player=null,stage=null,kind='edit',gain=1,live=null,lamp=null,baking=false;
 let yaw=0,pitch=0,lookX=0,lookY=0,last=0,frame=0,locked=false,oldMax=-1,oldDist=0,jump=false,use=false,mouse=null,held=new Set(),movingMeshes=[],compare=false;
 let back=null,feedback='',feedbackUntil=0;
 const releasedInEditor=new Set();
 const immersive=()=>!!(sim||stage);
 const canRetry=()=>!!back&&back.project===projectKey14;
 function syncRetry(){
  if(!canRetry())back=null;
  retryButton.hidden=!back;
  if(back){
   const label=(back.mark.saved?'回到试跳存点':'回到本次试跳出发处')+' · Alt+F5';
   retryButton.title=label;retryButton.setAttribute('aria-label',label)
  }
 }
 function lampForSelection(){
  if(selIds.length!==1||!live)return null;
  return live.lights.find(l=>l.id===selIds[0])||null
 }
 function updateModels(stat){
  mdlLine.hidden=!stat?.total;
  if(mdlLine.hidden)return;
  const issue=stat.disabled||stat.missing||stat.untextured||stat.limited;
  mdlLine.classList.toggle('needsAssets',!!issue);
  const summary=stat.disabled?'预览已关闭':stat.limited?'已达预览上限':stat.missing?'补齐资源':stat.untextured?'缺少贴图':
   stat.full===stat.shown?'自发光':kind==='live'?'实时受光':kind==='full'?'全亮对照':'场景资源';
  mdlStatus.textContent=stat.shown+' / '+stat.total+' · '+UKSI18N.translate(summary);
  mdlLine.setAttribute('aria-label',UKSI18N.translate('模型受光')+' · '+mdlStatus.textContent+' · '+UKSI18N.translate('查看模型资源或补齐 MDL 与配套贴图'))
 }
 function compiledSummary(stats){
  if(!stats?.total)return '';
  if(stats.disabled)return UKSI18N.translate('模型预览已关闭');
  const parts=['MDL '+stats.shown+'/'+stats.total];
  if(stats.lit)parts.push(UKSI18N.translate('原点取光估算'));
  if(stats.full)parts.push(UKSI18N.translate('自发光')+' '+stats.full);
  if(stats.noProbe)parts.push(UKSI18N.translate('未取到光')+' '+stats.noProbe);
  if(stats.missing)parts.push(UKSI18N.translate('未载入')+' '+stats.missing);
  if(stats.untextured)parts.push(UKSI18N.translate('缺少贴图')+' '+stats.untextured);
  if(stats.limited)parts.push(UKSI18N.translate('已跳过')+' '+stats.limited);
  return parts.join(' · ')
 }
 window.addEventListener('uks-language-change',()=>updateModels(AssetView.info().studio));
 function sync(){
  syncRetry();
  const current=labels[kind];
  lpLabel.textContent=kind==='edit'?'光照':kind==='live'?'光照 · 实时':kind==='full'?'光照 · 全亮':current;
  lp.classList.toggle('active',kind!=='edit');
  for(const [id,n] of Object.entries(choices)){
   n.classList.toggle('active',kind===id);n.setAttribute('aria-pressed',String(kind===id))
  }
  bakeBtn.textContent=baking?'正在读取…':BuildView.currentLighting()?'查看编译光照　F7':'编译并查看光照　F7';
  bakeBtn.disabled=baking||BuildView.busy;
  slider.hidden=kind!=='live';adjust.hidden=true;
  detail.textContent=kind==='full'?'查看原始贴图颜色，忽略灯光。':kind==='live'?(live?.count?'已使用 '+live.shown+' / '+live.count+' 盏光源。实时近似，不含遮挡和反弹。':'未找到开启的灯光。可用“基础实体”放置点光源。'):'使用编辑器默认的明暗层次，方便辨认几何。';
  bakedModels.hidden=!stage?.studio?.total;
  if(!bakedModels.hidden)bakedModels.textContent=compare?'MDL '+stage.studio.shown+'/'+stage.studio.total:compiledSummary(stage.studio);
  lightingLabel.textContent=stage?(compare?'全亮对照':'VHLT 烘焙'):current+'光照';
  if(kind==='live'&&!menu.hidden){
   const l=lampForSelection();
   if(l){
    adjust.hidden=false;legend.textContent='选中灯光 #'+(l.id+1)+' · 颜色 / 亮度';
    color.value='#'+l.rgb.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
    intensity.value=l.intensity;applyLight.disabled=true
   }
  }
 }
 function showMenu(show){
  if(show&&immersive())return;
  if(!show&&lamp){lamp=null;prepareWorld(true);render()}
  menu.hidden=!show;lp.setAttribute('aria-expanded',String(show));sync()
 }
 function setLamp(){
  const l=lampForSelection();if(kind!=='live'||!l)return;
  if(!intensity.value||!intensity.checkValidity()){applyLight.disabled=true;return}
  const rgb=color.value.slice(1).match(/../g).map(v=>parseInt(v,16));
  lamp={id:l.id,rgb,intensity:intensity.valueAsNumber,revision};
  applyLight.disabled=false;
  Object.assign(l,{rgb,intensity:lamp.intensity});
  // The selected source may be outside the normal nearest-light budget.
  live.pinned=l.id;live.last=null;Light13.focus(live,cam2.position.toArray());render()
 }
 function commitLamp(){
  if(!lamp||lamp.revision!==revision||lamp.id!==lampForSelection()?.id||!intensity.checkValidity())bad('请重新选择灯光。');
  const {id,rgb,intensity:w}=lamp;lamp=null;
  edit(()=>{items[id].e.kv._light=[...rgb,w].join(' ')},'已更新灯光颜色和亮度。Ctrl+Z 可撤销。')
 }
 color.oninput=intensity.oninput=setLamp;
 range.oninput=()=>{gain=+range.value;value.textContent=gain.toFixed(2)+'×';if(live)Light13.exposure(live,gain);render()};
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!lp.contains(e.target))showMenu(false)},true);
 function prepareWorld(restoreOnly=false){
  if(!restoreOnly)movingMeshes=[];
  if(kind==='live'&&!inspection){
   const data=Light13.live(sim?items:items.filter(visibleItem));
   if(restoreOnly&&live){
    // Existing materials hold their own uniform wrappers.
    live.lights=data.lights;live.pinned=null;live.last=null;Light13.focus(live,cam2.position.toArray())
   }else live=data;
   Light13.exposure(live,gain)
  }else live=null;
  lamp=null;sync()
 }
 function surface(mesh,it,name){
  if(live&&!/LIGHT/.test(name))Light13.attach(mesh.material,live);
  if(sim&&player.offsets.has(it.id))movingMeshes.push([mesh,it.id])
 }
 function prepareCamera(cam){
  if(sim)cam.fov=2*Math.atan(1/Math.max(.01,cam.aspect))*180/Math.PI;
  if(live)Light13.focus(live,cam.position.toArray())
 }
 function lighting(next){
  if(!['edit','full','live'].includes(next)||stage)return;
  if(!ren||inspection)bad('请先返回可编辑的 3D 视口。');
  if(drag||orbitPointer!=null||FaceDrag.dragging||directTool?.dragging||surfaceTool?.dragging)bad('请先松开鼠标再切换光照。');
  kind=next;world3();sync();
  if(!sim)msg(kind==='live'?detail.textContent:'3D 视口已切换到'+labels[kind]+'光照。')
 }
 function cycle(){lighting(({edit:'full',full:'live',live:'edit'})[kind])}
 function canEnter(){
  if(!ren||inspection||!$('classic').hidden)bad('请先返回三视图中的 3D 视口。');
  if(drag||orbitPointer!=null||poly||Cut107.pending||directTool?.picking||directTool?.pending||surfaceTool?.pending||FaceDrag.dragging||pending)
   bad('还有未确认的建造或拖动操作，请先完成或取消预览。');
  if(BuildView.busy||window.UKSCompiler?.selecting)bad('请等待编译或目录选择完成。')
 }
 function stageView(type){
  oldMax=isMax;oldDist=pose.dist;Flight.stop();showMenu(false);
  if(isMax!==3)maximize(3);
  viewsRoot.classList.add('pv13Immersive');
  pane.classList.toggle('pv13Playing',type==='play');
  pane.classList.toggle('pv13Baked',type==='baked');
  hud.hidden=false;stats.hidden=aim.hidden=type!=='play';note.textContent='';
  for(const n of $('bench').children)if(n!==viewsRoot&&!n.inert){n.inert=true;n.dataset.pvDisabled='1'}
  resizeAll()
 }
 function exit(reason=''){
  if(!immersive())return;
  const wasPlay=!!sim;
  if(frame)cancelAnimationFrame(frame);frame=0;
  // Auto-repeated movement keys must never become edit shortcuts on exit.
  for(const k of held)releasedInEditor.add(k);
  held.clear();mouse=null;locked=false;player=sim=null;
  if(document.pointerLockElement===hud)document.exitPointerLock?.();
  window.uksDesktop?.previewMovement?.(false);Flight.stop();
  if(stage){
   clearTimeout(stage.noteTimer);world.remove(stage.group);stage.group.traverse(m=>m.geometry?.dispose());
   for(const m of stage.materials)m.dispose();
   for(const t of stage.maps)t.dispose();
   stage.atlas.dispose();stage=null;compare=false;
   model.visible=true;over.visible=true
  }
  hud.hidden=true;viewsRoot.classList.remove('pv13Immersive');pane.classList.remove('pv13Playing','pv13Baked','pv13Locked');
  for(const n of $('bench').querySelectorAll('[data-pv-disabled]')){n.inert=false;delete n.dataset.pvDisabled}
  if(wasPlay){
   const eye=Flight.eye,dir=Flight.direction;
   pose.dist=ct(oldDist,64,360);pose.center=eye.map((v,i)=>v+dir[i]*pose.dist)
  }
  if(oldMax!==isMax)maximize(oldMax<0?3:oldMax);
  resizeAll();world3();v3.focus({preventScroll:true});
  msg(reason||(wasPlay?'已退出即时试跳。地图、选择与撤销记录保持不变。':'已返回编辑。编译光照仅供查看。'),!!reason)
 }
 function requestLock(){
  if(!sim||document.pointerLockElement===hud)return;
  try{hud.requestPointerLock?.()?.catch(()=>{})}catch{}
 }
 function updateHelp(){
  if(!sim)return;
  help.textContent=(locked?'鼠标转向':'按住左键转向')+'　WASD 移动　空格 / 滚轮向下 跳跃　Ctrl 蹲　Shift 慢走　C 存点　V 读点　R 重置　E 计时　F 瞄准改图　F6 光照　Esc 退出'
 }
 function begin(fromSpawn=false){launch(t=>t.start(Flight.eye,Flight.direction,fromSpawn))}
 function startOn(id){launch(t=>t.startOn(id,Flight.direction))}
 function retry(){
  syncRetry();
  if(!back)bad('试跳时按 F 选中准星下的固体，改完再按 Alt+F5 重试。');
  launch(t=>t.resume(back.mark))
 }
 function launch(start){
  if(immersive()||baking)return;
  canEnter();
  const temp=Play13.create(items),initial=start(temp);
  back=null;feedbackUntil=0;
  Flight.stop();directTool?.stop();surfaceTool?.stop();FaceDrag.stop();
  sim=temp;player=initial;held.clear();last=0;jump=use=false;lookX=lookY=0;
  try{
   stageView('play');world3();heading.textContent='即时试跳';source.textContent='近似模拟 · 100 Hz';updateHelp();
   hud.focus({preventScroll:true});window.uksDesktop?.previewMovement?.(true);
   updatePlayer(initial);requestLock();frame=requestAnimationFrame(tick)
  }catch(err){exit();throw err}
 }
 function editTarget(){
  // Use the exact rendered triangle, including the current height of a
  // moving platform. Never select a brush behind a visible model.
  const ray=new T.Raycaster();
  ray.setFromCamera({x:0,y:0},cam2);
  const hit=ray.intersectObjects(model.children.filter(m=>m.userData.ids||m.userData.assetId!=null))[0];
  const ids=hit?.object.userData.ids?.[hit.faceIndex],it=ids&&items[ids[0]];
  if(!it||!it.g.fs[ids[1]]||hiddenItems.has(it.id)){
   feedback=it?'该固体在隐藏组中。先显示分组再编辑。':'请将准星对准要修改的实体块，再按 F。';
   feedbackUntil=performance.now()+2100;note.textContent=feedback;return
  }
  const mark=sim.bookmark(),dz=player.offsets.get(it.id)||0;
  back={project:projectKey14,mark};releasedInEditor.add('KeyF');
  if(isolated&&!isolated.includes(it.id))isolated=null;
  if(hiddenShell&&shell(it)){hiddenShell=false;b('shell').classList.remove('active')}
  exit();
  if(isMax!==-1&&isMax!==3)maximize(3);
  if(mode!=='select')setMode2('select');
  if(boxMode)toggleBox();
  // Keep the camera where the author was standing. Orbit around the hit
  // rather than the old viewport pivot. Doors return to their edit position.
  pose.dist=ct(hit.distance,1,22000);pose.center=hit.point.toArray();pose.center[2]-=dz;
  choose(it.id,false,ids[1]);
  fit2(it.g,true);v3.focus({preventScroll:true});
  msg('已选中 #'+(it.id+1)+' 的第 '+(ids[1]+1)+' 面。修改后点“重试”或按 Alt+F5 回到'+(mark.saved?'存点':'出发处')+'。')
 }
 function placeCamera(p){
  yaw=p.yaw;pitch=ct(p.pitch,-1.55,1.55);
  const dir=[Math.cos(pitch)*Math.cos(yaw),Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch)];
  pose={angle:yaw+Math.PI,pitch:-pitch,dist:96,center:p.eye.map((v,i)=>v+dir[i]*96)};
 }
 function home(){
  Flight.stop();
  try{
   const start=Play13.create(items).start(Flight.eye,Flight.direction,true);
   placeCamera(start);note.textContent=start.message==='从出生点试跳'?'已定位到出生点':start.message;
   render()
  }catch(e){note.textContent=e.message}
  const here=stage;
  clearTimeout(here.noteTimer);
  here.noteTimer=setTimeout(()=>{if(here===stage)note.textContent=''},2500)
 }
 function updatePlayer(p){
  player=p;placeCamera(p);
  for(const [mesh,id] of movingMeshes)mesh.position.z=p.offsets.get(id)||0;
  const set=(n,t)=>{if(UKSI18N.source(n)!==t)n.textContent=t};
  set(speed,String(Math.round(p.speed)));set(motion,(p.duck?'蹲姿':'站姿')+' · '+(p.ground?'地面':'空中')+'　'+p.jumpCount+' 跳');
  set(timer,p.timer==null?'':(p.running?'计时 ':'完成 ')+p.timer.toFixed(2)+' s');
  set(note,performance.now()<feedbackUntil?feedback:p.message||'');render()
 }
 function tick(t){
  frame=0;if(!sim)return;
  try{
   const dt=last?Math.max(0,(t-last)/1000):0;last=t;
   const down=k=>held.has(k),axis=(a,b)=>+down(a)-+down(b);
   const p=sim.step({yaw:yaw-lookX,pitch:ct(pitch-lookY,-1.55,1.55),forward:axis('KeyW','KeyS'),right:axis('KeyD','KeyA'),
    jump:down('Space'),jumpPulse:jump,duck:down('ControlLeft')||down('ControlRight'),walk:down('ShiftLeft')||down('ShiftRight'),use:use||down('KeyE')},dt);
   use=jump=false;lookX=lookY=0;updatePlayer(p);frame=requestAnimationFrame(tick)
  }catch(e){exit('试跳已停止。'+e.message)}
 }
 function turn(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const s=.003*UKSPrefs.prefs.lookSensitivity/100;lookX+=x*s;lookY+=y*s
 }
 hud.onpointerdown=e=>{
  if(!sim||end.contains(e.target))return;
  stopEvent(e);if(!locked){mouse=[e.clientX,e.clientY];try{hud.setPointerCapture(e.pointerId)}catch{}}
 };
 hud.onpointermove=e=>{if(!sim||locked||!mouse||!e.buttons)return;turn(e.clientX-mouse[0],e.clientY-mouse[1]);mouse=[e.clientX,e.clientY]};
 hud.onpointerup=hud.onpointercancel=()=>{mouse=null};
 hud.oncontextmenu=e=>e.preventDefault();
 hud.addEventListener('wheel',e=>{if(sim){stopEvent(e);if(e.deltaY>0)jump=true}},{passive:false});
 document.addEventListener('mousemove',e=>{if(sim&&locked)turn(e.movementX,e.movementY)},true);
 document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===hud){
   if(!sim){document.exitPointerLock?.();return}
   locked=true;mouse=null;pane.classList.add('pv13Locked');updateHelp()
  }else if(locked&&sim)exit()
 });
 window.addEventListener('blur',()=>{if(sim)exit('窗口失焦，已退出试跳。');if(stage&&compare)contrast(false)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&sim)exit()});
 function keyCode(e){return e.code||({Control:'ControlLeft',Shift:'ShiftLeft',' ':'Space'})[e.key]||(/^[a-z]$/i.test(e.key)?'Key'+e.key.toUpperCase():e.key)}
 const blockedTarget=t=>t?.isContentEditable||/^(INPUT|SELECT|TEXTAREA)$/.test(t?.tagName);
 window.addEventListener('keydown',e=>{
  const k=keyCode(e);
  if(!e.repeat)releasedInEditor.delete(k);
  else if(releasedInEditor.has(k)){stopEvent(e);return}
  if(Quick14?.opened||Workbench16.menuOpen)return;
  if(k==='F5')e.preventDefault();
  if(sim){
   stopEvent(e);if(e.repeat||e.isComposing)return;
   if(k==='Escape'||k==='F5'){exit();return}
   if(k==='F6'){cycle();return}
   if(k==='KeyF'&&!e.metaKey&&!e.altKey){editTarget();return}
   if(k==='KeyC'||k==='KeyV'||k==='KeyR'){
    feedbackUntil=0;lookX=lookY=0;
    updatePlayer(k==='KeyC'?sim.save():k==='KeyV'?sim.load():sim.reset());return
   }
   if(k==='KeyE')use=true;
   if(k==='Space')jump=true;
   held.add(k);return
  }
  if(stage){
   if(k==='Escape'||k==='F7'){stopEvent(e);if(!e.repeat)exit();return}
   if(k==='Tab'){stopEvent(e);if(!e.repeat)contrast(true);return}
   if(k==='Home'){stopEvent(e);if(!e.repeat)home();return}
   if(k==='Enter'&&end===document.activeElement){stopEvent(e);exit();return}
   if(!Flight.active&&k!=='KeyZ')stopEvent(e);
   return
  }
  if(!menu.hidden&&k==='Escape'){stopEvent(e);showMenu(false);v3.focus();return}
  if(!['F5','F6','F7'].includes(k)||$('bench').hidden||e.metaKey||e.ctrlKey||(e.altKey&&(k!=='F5'||e.shiftKey))||e.isComposing||blockedTarget(e.target)||document.querySelector('dialog[open]'))return;
  stopEvent(e);if(e.repeat)return;
  guard(()=>k==='F5'?(e.altKey?retry():begin(e.shiftKey)):k==='F6'?cycle():bake())
 },true);
 window.addEventListener('keyup',e=>{
  releasedInEditor.delete(keyCode(e));
  if(sim){held.delete(keyCode(e));stopEvent(e)}
  if(stage&&keyCode(e)==='Tab'){stopEvent(e);contrast(false)}
 },true);
 function contrast(full){
  if(!stage)return;compare=full;
  for(const m of stage.group.children)m.material=full?m.userData.full:m.userData.baked;
  sync();render()
 }
 function bakedScene(data){
  const {width,height,pixels,groups}=data;
  if(width>ren.capabilities.maxTextureSize||height>ren.capabilities.maxTextureSize)bad('当前显卡无法显示这张光照图集。');
  const atlas=new T.DataTexture(pixels,width,height,T.RGBAFormat);
  atlas.flipY=false;atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;
  const group=new T.Group(),materials=new Set(),textures=new Map(),pairs=new Map();
  for(const batch of groups){
   const {name,vs,uv,uv1,kv}=batch;
   if(!vs.length||name===S.MARK)continue;
   const t=material(name);
   let map=textures.get(name);
   if(t&&!map){
    map=new T.CanvasTexture(thumb(t));map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;textures.set(name,map)
   }
   const key=[name,kv?.rendermode,kv?.renderamt].join('|');
   let pair=pairs.get(key);
   if(!pair){
    const alpha=+kv?.rendermode&&kv?.renderamt!=null?ct(+kv.renderamt/255,0,1):1;
    const full=new T.MeshBasicMaterial({map:map||null,color:t?0xffffff:0xd966a4,side:T.FrontSide,transparent:alpha<1,opacity:alpha,depthWrite:alpha>=1,alphaTest:.01});
    const baked=Light13.attachBaked(full.clone(),atlas);
    materials.add(full);materials.add(baked);pair={baked,full};pairs.set(key,pair)
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(vs,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('uksLightUV',new T.BufferAttribute(uv1,2));
   const m=new T.Mesh(g,pair.baked);m.userData=pair;group.add(m)
  }
  const studio=AssetView.studioModels(data.models,{group,mode:'baked',cache:textures,materials,skipped:data.skippedModels});
  return {group,atlas,materials,maps:[...textures.values()],studio}
 }
 async function bake(){
  if(immersive()||baking)return;
  canEnter();showMenu(false);
  if(!host)bad('编译光照需要 UKS 桌面版和 VHLT。全亮和实时光照可直接使用。');
  const rev=revision;
  baking=true;sync();
  try{
   if(!BuildView.currentLighting()){
    await BuildView.openBuild();
    if(!$('build').open||rev!==revision||!features?.ready||BuildView.busy)return;
    const oldInfo=$('buildInfo').textContent;
    $('buildInfo').textContent='光照预览 · 正在编译当前工程副本。本次不会复制到游戏目录。';
    $('build').classList.add('pv13Compiling');
    try{await BuildView.compile(true)}finally{$('build').classList.remove('pv13Compiling');$('buildInfo').textContent=oldInfo}
    if(!$('build').open||!BuildView.currentLighting())return;
    $('build').close()
   }
   const bytes=await BuildView.lightBytes();
   if(rev!==revision||document.querySelector('dialog[open]')||$('bench').hidden)return;
   canEnter();
   const data=Light13.baked(bytes);
   if(data.models.length){
    await Resource16.previewReady();
    if(rev!==revision||document.querySelector('dialog[open]')||$('bench').hidden)return;
    canEnter()
   }
   Flight.stop();directTool?.stop();surfaceTool?.stop();FaceDrag.stop();
   stage=bakedScene(data);
   try{
    stageView('baked');world.add(stage.group);model.visible=false;over.visible=false;
    heading.textContent='编译光照';source.textContent=data.lit+' 个受光面'+(data.styles?' · 静态样式':'');
    help.textContent='按住右键飞行　WASD 移动　Q 降 / E 升　Home 出生点　按住 Tab 对照全亮　Esc 返回编辑';
    v3.focus({preventScroll:true});sync();render()
   }catch(e){exit();throw e}
  }finally{baking=false;sync()}
 }
 return {begin,startOn,retry,get canRetry(){return canRetry()},exit,bake,lighting,prepareWorld,prepareCamera,surface,moving:id=>!!player?.offsets.has(id),
  updateModels,get liveState(){return live},get modelStatus(){return stage?{...stage.studio}:AssetView.info().studio},
  get mode(){return stage?'baked':kind},get state(){return player},get playing(){return !!sim},get immersive(){return immersive()},
  get lightCount(){return live?.count||0},get comparing(){return compare},get busy(){return baking}}
})();
