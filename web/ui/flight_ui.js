// +Z is up. Both editors expose an orbit pose, so keep the eye fixed while
// turning and move the pivot with it while travelling. No edit is committed.
window.uksBindFlight=function({canvas,pane,button,hint,available,getPose,setPose,render,cancelDrag,canMenu=()=>false,onMenu,canWalk=()=>false}){
 const movement=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE'];
 const held=new Set(),swallowRepeat=new Set();
 let mode='',pointer=null,locked=false,speed=UKSPrefs.prefs.flightSpeed,frame=0,last=0,oldHint='',lastXY=null,yaw=0,tilt=0;
 let tap=null;
 function forgetTap(){
  if(!tap)return;
  clearTimeout(tap.timer);tap=null
 }
 function startHold(){
  const e=tap?.event;forgetTap();
  if(e&&usable())begin('hold',e)
 }
 const usable=()=>available()&&!document.hidden&&canvas.clientWidth>0&&canvas.clientHeight>0&&!document.querySelector('dialog[open]');
 const typing=n=>n?.isContentEditable||/^(?:INPUT|TEXTAREA|SELECT)$/.test(n?.tagName);
 const forward=p=>{const c=Math.cos(p.pitch);return [-c*Math.cos(p.angle),-c*Math.sin(p.angle),-Math.sin(p.pitch)]};
 const eyeOf=p=>{const d=forward(p);return p.center.map((n,i)=>n-d[i]*p.dist)};
 const boosting=()=>held.has('ShiftLeft')||held.has('ShiftRight')||held.has('ShiftHeld');
 const moving=()=>movement.some(k=>held.has(k));
 const halt=e=>{e.preventDefault();e.stopImmediatePropagation()};
 const code=e=>e.code||(/^[a-z]$/i.test(e.key)?'Key'+e.key.toUpperCase():e.key==='Shift'?'ShiftLeft':e.key);
 function describe(){
  if(!mode)return;
  const speedText=Math.round(speed*(boosting()?3:1))+' u/s';
  hint.textContent='WASD 移动 · Q 降 E 升 · Shift 加速 · 滚轮 '+speedText+(mode==='hold'?' · 松开右键退出':' · Z / Esc 退出');
  pane.classList.toggle('uksLocked',locked);
 }
 window.addEventListener('uks-flight-speed',()=>{speed=UKSPrefs.prefs.flightSpeed;describe()});
 function clearKeys(){
  held.clear();yaw=tilt=0;last=0;lastXY=null;
  if(frame)cancelAnimationFrame(frame);frame=0
 }
 function stop(){
  forgetTap();
  const wasActive=!!mode,oldPointer=pointer;
  mode='';pointer=null;locked=false;clearKeys();
  if(document.pointerLockElement===canvas)document.exitPointerLock?.();
  if(oldPointer!=null&&canvas.hasPointerCapture?.(oldPointer))canvas.releasePointerCapture(oldPointer);
  if(!wasActive)return;
  button.classList.remove('active');button.setAttribute('aria-pressed','false');
  pane.classList.remove('uksFlying','uksLocked');hint.textContent=oldHint
 }
 function schedule(){
  if(!frame){if(!last)last=performance.now();frame=requestAnimationFrame(tick)}
 }
 function integrate(now){
  const dt=last?ct((now-last)/1000,0,.085):0;last=now;
  if(!yaw&&!tilt&&(!moving()||!dt))return;
  const p=getPose(),eye=eyeOf(p),next={...p,angle:p.angle-yaw,pitch:ct(p.pitch+tilt,-1.555,1.555)};
  yaw=tilt=0;
  const d=forward(next),right=[-Math.sin(next.angle),Math.cos(next.angle),0];
  const axis=(a,b)=>Number(held.has(a))-Number(held.has(b));
  const x=axis('KeyW','KeyS'),y=axis('KeyD','KeyA'),z=axis('KeyE','KeyQ');
  const path=d.map((v,i)=>x*v+y*right[i]+(i===2?z:0)),length=Math.hypot(...path);
  const step=length>1e-6?speed*(boosting()?3:1)*dt/length:0;
  next.center=eye.map((n,i)=>n+step*path[i]+next.dist*d[i]);
  setPose(next);render()
 }
 function tick(){
  frame=0;if(!usable()||!mode&&!canWalk()||typing(document.activeElement)){stop();return}
  integrate(performance.now());
  if(moving())schedule();else last=0
 }
 function grab(id){if(id!=null)try{canvas.setPointerCapture(id)}catch{}}
 function begin(source,e){
  if(!usable()||mode)return;
  cancelDrag?.();clearKeys();canvas.focus({preventScroll:true});
  mode=source;oldHint=hint.textContent;
  if(e){pointer=e.pointerId;lastXY=[e.clientX,e.clientY];grab(pointer);if(e.shiftKey)held.add('ShiftHeld')}
  pane.classList.add('uksFlying');button.classList.add('active');button.setAttribute('aria-pressed','true');describe();
  // Pointer capture remains the fallback if the host denies pointer lock.
  try{const request=canvas.requestPointerLock?.();request?.catch(()=>{})}catch{}
 }
 canvas.tabIndex=-1;
 button.setAttribute('aria-pressed','false');
 button.onclick=()=>mode?stop():begin('toggle');
 document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas){
   if(!mode){document.exitPointerLock?.();return}
   locked=true;lastXY=null;describe()
  }else if(locked){
   // Chromium may consume Esc to release pointer lock without a keydown.
   // Intentional button-up / Z releases already cleared locked in stop().
   stop();
   if(canvas===v3&&Preview13?.mode==='baked')Preview13.exit()
  }
 });
 canvas.addEventListener('pointerdown',e=>{
  if(!mode&&(e.button!==2||!usable()))return;
  halt(e);
  if(!mode&&onMenu&&canMenu()){
   forgetTap();canvas.focus({preventScroll:true});grab(e.pointerId);
   tap={event:e,timer:setTimeout(startHold,210)};return
  }
  if(!mode)begin('hold',e);
  else if(!locked){lastXY=[e.clientX,e.clientY];pointer=e.pointerId;grab(pointer)}
 },true);
 function rotate(dx,dy){
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||!mode)return;
  const sensitivity=.003*UKSPrefs.prefs.lookSensitivity/100;
  yaw+=dx*sensitivity;tilt+=dy*sensitivity;schedule()
 }
 // Pointer lock emits relative mouse movement. Without it use canvas-relative
 // coordinates, including captured moves crossing other panes.
 document.addEventListener('mousemove',e=>{
  if(mode&&document.pointerLockElement===canvas)rotate(e.movementX,e.movementY)
 },true);
 window.addEventListener('pointermove',e=>{
  if(tap&&tap.event.pointerId===e.pointerId){
   if(e.isTrusted&&!(e.buttons&2)){forgetTap();return}
   const a=tap.event;
   if(Math.hypot(e.clientX-a.clientX,e.clientY-a.clientY)<=4){halt(e);return}
   startHold()
  }
  if(!mode||e.target!==canvas&&(e.pointerId!==pointer||pointer==null))return;
  halt(e);
  if(locked||document.pointerLockElement===canvas)return;
  if(mode==='hold'&&e.isTrusted&&!(e.buttons&2)){stop();return}
  if(lastXY)rotate(e.clientX-lastXY[0],e.clientY-lastXY[1]);
  lastXY=[e.clientX,e.clientY]
 },true);
 canvas.addEventListener('pointerleave',()=>{if(!locked&&mode==='toggle'&&pointer==null)lastXY=null});
 function release(e){
  if(tap&&e.button===2&&(e.pointerId==null||tap.event.pointerId===e.pointerId)){
   const a=tap.event;forgetTap();halt(e);
   if(usable()&&canMenu()&&Math.hypot(e.clientX-a.clientX,e.clientY-a.clientY)<=4)onMenu(a);
   return
  }
  if(!mode)return;
  if(mode==='hold'&&(e.button===2||e.type==='pointerup'&&!(e.buttons&2))){
   halt(e);if(yaw||tilt)integrate(performance.now());stop();return
  }
  if(e.target===canvas){halt(e);if(mode==='toggle')pointer=null}
 }
 window.addEventListener('pointerup',release,true);
 window.addEventListener('mouseup',release,true);
 canvas.addEventListener('pointercancel',()=>{if(!document.pointerLockElement)stop()},true);
 canvas.addEventListener('lostpointercapture',e=>{if(tap?.event.pointerId===e.pointerId)forgetTap()});
 canvas.addEventListener('dblclick',e=>{if(mode)halt(e)},true);
 canvas.addEventListener('wheel',e=>{
  if(tap)startHold();
  if(!mode)return;halt(e);
  if(e.deltaY){speed=ct(speed*(e.deltaY<0?1.25:.8),30,7680);describe()}
 },{capture:true,passive:false});
 window.addEventListener('keydown',e=>{
  const k=code(e);
  if(tap){
   if(movement.includes(k)||k.startsWith('Shift'))startHold();
   else{forgetTap();if(k==='Escape'){halt(e);return}}
  }
  if(!e.repeat)swallowRepeat.delete(k);
  if(typing(e.target)||e.isComposing||!usable()){
   if(mode||held.size)stop();
   return
  }
  // Preview controls remain available during right-button or Z flight.
  if(mode&&canvas===v3&&Preview13&&(['F5','F6','F7'].includes(k)||
     Preview13.immersive&&['Tab','Home','Escape'].includes(k)))return;
  if(e.repeat&&swallowRepeat.has(k)){halt(e);return}
  const modifier=e.ctrlKey||e.metaKey||e.altKey;
  if(k==='KeyZ'&&!modifier&&!(e.shiftKey&&UKSPrefs.prefs.keyProfile==='jack'&&canvas.id==='bperspective')){
   halt(e);swallowRepeat.add(k);
   if(!e.repeat){if(mode)stop();else begin('toggle')}return
  }
  if(!mode&&(!canWalk()||modifier))return;
  const shift=k==='ShiftLeft'||k==='ShiftRight';
  if(!mode&&!movement.includes(k)&&!shift)return;
  halt(e);
  if(k==='Escape'){stop();return}
  if(modifier||!shift&&!movement.includes(k))return;
  swallowRepeat.add(k);
  if(held.has(k))return;
  if(moving())integrate(performance.now());held.add(k);
  if(e.shiftKey&&!shift&&!boosting()){held.add('ShiftHeld');describe()}
  if(shift)describe();if(moving())schedule()
 },true);
 window.addEventListener('keyup',e=>{
  const k=code(e);swallowRepeat.delete(k);
  if((k==='ShiftLeft'||k==='ShiftRight')&&held.delete('ShiftHeld'))describe();
  if(!held.has(k))return;
  if(usable()&&!typing(e.target))integrate(performance.now());
  held.delete(k);describe();if(!moving())last=0
 },true);
 window.addEventListener('blur',stop);window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.addEventListener('focusin',e=>{if((mode||held.size)&&(typing(e.target)||e.target.closest?.('dialog')))stop()});
 document.addEventListener('pointerdown',e=>{if((tap||mode)&&e.target!==canvas&&e.target!==button)stop()},true);
 new MutationObserver(()=>{if((mode||held.size)&&!usable())stop()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']});
 return Object.freeze({stop,get active(){return !!mode},get locked(){return locked},get speed(){return speed},
  get eye(){return eyeOf(getPose())},get direction(){return forward(getPose())}})
};
const Flight=window.uksBindFlight({
 canvas:v3,pane:panes[3],button:b('fly'),hint:panes[3].querySelector('.viewhint'),
 canMenu:()=>Quick14?.available(),onMenu:e=>guard(()=>Quick14.view(e)),
 available:()=>!Gizmo170?.dragging&&!Quick14?.opened&&!Workbench16.menuOpen&&!$('bench').hidden&&!Preview13?.playing&&!!ren&&!inspection&&!drag&&!boxDrag&&!orbit2&&!FaceDrag.dragging&&!surfaceTool?.dragging&&!directTool?.dragging,
 getPose:()=>pose,setPose:p=>{pose=p},render,
 cancelDrag:()=>{directTool?.navigate();surfaceTool?.navigate();cancelBox();orbit2=null}
});
