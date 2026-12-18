// Offline Chrome input regression tests. Build UKS.html first.
// node qa09/flight.mjs [--no-lock] [--drag-only] [path/to/UKS.html]
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const flags=process.argv.slice(2), noLock=flags.includes('--no-lock'), dragOnly=flags.includes('--drag-only');
const base=fileURLToPath(new URL('../',import.meta.url));
const html=path.resolve(flags.find(x=>!x.startsWith('--'))||path.join(base,'UKS.html'));
assert(fs.existsSync(html),'First assemble UKS.html');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-flight-'));
const chromePath=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const env={...process.env};
for (const k of Object.keys(env))if(/API_?KEY|ACCESS_?TOKEN|^UKS_|^OPENAI|GEMINI|GOOGLE_API|DEEPSEEK|MINIMAX|DOUBAO|SEEDREAM|ANTHROPIC|CLAUDE|MOONSHOT|DASHSCOPE|QWEN|KIMI|VOLCENGINE|ARK_/i.test(k))delete env[k];
const chrome=spawn(chromePath,['--headless','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-sync','--disable-default-apps','--disable-background-networking','--disable-component-update','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND','--remote-debugging-pipe','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+temp,'--window-size=1440,900','about:blank'],{cwd:temp,env,stdio:['ignore','ignore','ignore','pipe','pipe']});
const errors=[],pending=new Map();
let session,target,serial=0,wire='',checked=0;
chrome.stdio[4].setEncoding('utf8');
chrome.stdio[4].on('data',chunk=>{
 wire+=chunk;
 while(wire.includes('\0')){
  const end=wire.indexOf('\0'),raw=wire.slice(0,end);wire=wire.slice(end+1);
  if(!raw)continue;
  const msg=JSON.parse(raw);
  if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description||msg.params.exceptionDetails.text);
  if(msg.method==='Page.javascriptDialogOpening')rpc('Page.handleJavaScriptDialog',{accept:true}).catch(()=>{});
  const p=pending.get(msg.id);if(!p)continue;
  clearTimeout(p.timer);pending.delete(msg.id);if(msg.error)p.reject(new Error(msg.error.message));else p.resolve(msg.result);
 }
});
function rpc(method,params={},global=false){
 return new Promise((resolve,reject)=>{
  const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('Timeout '+method))},15000);
  pending.set(id,{resolve,reject,timer});
  chrome.stdio[3].write(JSON.stringify({id,...(session&&!global?{sessionId:session}:{}),method,params})+'\0');
 })
}
async function evaluate(expression){
 const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result.value
}
const ok=(v,s)=>{assert.ok(v,s);console.log('PASS',++checked,s)};
const until=async(fn,s,ms=6000)=>{
 const t=Date.now();while(Date.now()-t<ms){if(await fn())return;await sleep(45)}throw Error('Timeout: '+s)
};
const wait=(x,s=x,ms)=>until(()=>evaluate(x),s,ms);
const node=sel=>'document.querySelector('+JSON.stringify(sel)+')';
async function point(sel,fx=.5,fy=.5){
 const elem=typeof sel==='number'?'UKS.views['+sel+'].c':node(sel);
 const r=await evaluate('(()=>{const r='+elem+'.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()');
 if(!r[2]||!r[3])throw Error('Not visible: '+sel);
 return {x:Math.round(r[0]+r[2]*fx),y:Math.round(r[1]+r[3]*fy)}
}
const shift=(p,dx,dy)=>({x:p.x+dx,y:p.y+dy});
const mouse=(type,p,button='none',buttons=0,extra={})=>rpc('Input.dispatchMouseEvent',{type,...p,button,buttons,clickCount:type==='mouseMoved'||type==='mouseWheel'?0:1,...extra});
const move=(p,mask=0)=>mouse('mouseMoved',p,({1:'left',2:'right',4:'middle'})[mask]||'none',mask);
const down=(p,button='left')=>mouse('mousePressed',p,button,{left:1,right:2,middle:4}[button]);
const up=(p,button='left')=>mouse('mouseReleased',p,button,0);
async function click(sel){
 const p=typeof sel==='object'?sel:await point(sel);await move(p);await down(p);await up(p);await sleep(80)
}
async function drag(a,b,button='left'){
 await move(a);await down(a,button);const mask={left:1,right:2,middle:4}[button];
 for(let i=1;i<=4;i++)await move({x:Math.round(a.x+(b.x-a.x)*i/4),y:Math.round(a.y+(b.y-a.y)*i/4)},mask);
 await up(b,button);await sleep(75)
}
async function key(k,pressed,modifiers=0,typing=false){
 const special={Escape:['Escape',27],Shift:['ShiftLeft',16],Control:['ControlLeft',17]};
 const [code,vk]=special[k]||['Key'+k.toUpperCase(),k.toUpperCase().charCodeAt(0)];
 const data={type:pressed?(typing?'keyDown':'rawKeyDown'):'keyUp',key:k,code,windowsVirtualKeyCode:vk,modifiers};
 if(pressed&&typing)data.text=k;
 return rpc('Input.dispatchKeyEvent',data);
}
async function tap(k,modifiers=0,typing=false){await key(k,true,modifiers,typing);await key(k,false,modifiers);await sleep(55)}
const state=()=>evaluate('(()=>{const f=UKS.Flight;return {active:f.active,eye:f.eye,dir:f.direction,speed:f.speed,locked:f.locked,mode:document.querySelector("#bench [data-mode].active")?.dataset.mode,sel:UKS.selected().map(i=>i.id)}})()');
const delta=(a,b)=>a.map((v,i)=>v-b[i]),dist=(a,b)=>Math.hypot(...delta(a,b)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const lookSel='#bperspective';
const waitFly=(v)=>wait('UKS.Flight.active==='+v,'flight '+v);
async function start(){
 target=(await rpc('Target.createTarget',{url:'about:blank'})).targetId;
 session=(await rpc('Target.attachToTarget',{targetId:target,flatten:true})).sessionId;
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Page.bringToFront');
 await rpc('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 if(noLock)await rpc('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(Element.prototype,"requestPointerLock",{configurable:true,value:undefined});'});
 await rpc('Page.navigate',{url:pathToFileURL(html).href});
 await wait('document.readyState==="complete"&&!!window.UKS','editor startup',20000);
 if(await evaluate('document.querySelector("#welcomeDialog")?.open'))await click('#welcomeEnter');
 await wait('!document.querySelector("dialog[open]")&&UKS.views[0].w>100');
 ok(await evaluate('UKS.webgl&&UKS.items.length>0'),'WebGL and demo map available');
 if(!dragOnly)ok(await evaluate('!!UKS.Flight&&!!document.querySelector("#bperspective")'),'flight controls present');
 await evaluate('window.qaBaseline=UKS.project();window.qaSaves=0;document.querySelector("#bsave").addEventListener("click",()=>window.qaSaves++);true')
}
async function input(){
 const p=await point(lookSel);
 const initial=await state();
 await click('#bprompt');
 for(const k of 'zwasdqe')await tap(k,0,true);
 const typed=await state();
 ok(await evaluate('document.querySelector("#bprompt").value.endsWith("zwasdqe")')&&!typed.active&&typed.mode===initial.mode&&dist(typed.eye,initial.eye)<.00001,'typing Z/WASD/QE in prompt only enters text');
 await move(p);await down(p,'right');await waitFly(true);await sleep(120);
 let a=await state();console.log('INFO pointer lock',a.locked?'active':'fallback');
 if(noLock)ok(!a.locked,'pointer-capture fallback active');
 const q=shift(p,47,19);
 await move(shift(p,13,5),2);await move(q,2);await sleep(140);
 let b=await state();
 ok(dist(b.dir,a.dir)>.001&&dist(b.eye,a.eye)<.05,'right drag turns camera without orbiting the eye');
 await key('w',true);await until(async()=>dist((await state()).eye,b.eye)>1,'RMB W motion');await key('w',false);
 const turned=await state();
 ok(dot(delta(turned.eye,b.eye),b.dir)>0,'holding right button and W moves forward');
 await up(q,'right');await waitFly(false);
 await wait('!document.pointerLockElement');
 const released=await state();await sleep(145);
 ok(!released.active&&dist((await state()).eye,released.eye)<.001,'right button release stops free look and movement');
 await move(p);await tap('z');await waitFly(true);await sleep(100);
 const first=await state();
 ok(first.active,'Z enables persistent flight');
 await mouse('mouseWheel',p,'none',0,{deltaX:0,deltaY:-100});
 await until(async()=>(await state()).speed>first.speed,'wheel speed');
 ok((await state()).speed>first.speed,'wheel increases navigation speed');
 for(const k of 'wasdqe'){
  const base=await state(),forward=base.dir,right=[forward[1],-forward[0],0];
  await key(k,true);await until(async()=>dist((await state()).eye,base.eye)>.7,k+' travel');await key(k,false);
  const end=await state(),d=delta(end.eye,base.eye);
  const orientation={w:dot(d,forward),s:-dot(d,forward),a:-dot(d,right),d:dot(d,right),q:-d[2],e:d[2]}[k];
  ok(end.active&&orientation>.1&&end.mode===first.mode&&JSON.stringify(end.sel)===JSON.stringify(first.sel),k.toUpperCase()+' moves on intended axis without changing tools or selection')
 }
 // Compare physical distance over a measured interval, not frame counts.
 async function travelRate(boost){
  if(boost)await key('Shift',true,8);
  const before=await state(),start=performance.now();
  await key('w',true,boost?8:0);await sleep(420);await key('w',false,boost?8:0);
  const elapsed=(performance.now()-start)/1000,after=await state();
  if(boost)await key('Shift',false);
  return dist(after.eye,before.eye)/elapsed
 }
 const regular=await travelRate(false),fast=await travelRate(true);
 console.log('INFO measured u/s',Math.round(regular),Math.round(fast));
 ok(regular>0&&fast>regular*1.35,'Shift accelerates actual camera travel');
 await tap('s',2);ok(await evaluate('window.qaSaves===0'),'Ctrl+S does not trigger save while flying');
 await tap('z');await waitFly(false);
 ok(!(await state()).active,'second Z exits continuous flight');
 await move(p);await tap('z');await waitFly(true);await key('w',true);await sleep(85);await tap('Escape');await waitFly(false);
 const stopped=await state();await sleep(170);
 ok(dist(stopped.eye,(await state()).eye)<.001&&JSON.stringify(stopped.sel)===JSON.stringify(initial.sel),'Escape stops a held key and preserves selection');
 await key('w',false);
 await click('#bfly');await waitFly(true);await key('d',true);await sleep(90);
 await evaluate('window.dispatchEvent(new Event("blur"));true');await waitFly(false);
 const out=await state();await sleep(150);await key('d',false);
 ok(dist(out.eye,(await state()).eye)<.001,'window blur clears held keys and exits flight');
 await click('#bfly');await waitFly(true);
 const reentry=await state();await sleep(150);
 ok(dist(reentry.eye,(await state()).eye)<.001,'reentering flight never inherits stale motion');
 await evaluate('document.querySelector("#bsettings").click();true');await wait('document.querySelector("#settingsDialog").open');await waitFly(false);
 await tap('z');ok(!(await state()).active,'opening settings exits flight and blocks hotkeys');
 await click('#settingsClose');await wait('!document.querySelector("dialog[open]")');
 const orbit=await state();await drag(p,shift(p,-35,11));const rotated=await state();
 ok(dist(rotated.dir,orbit.dir)>.001&&!rotated.active,'ordinary left orbit remains available');
 await drag(p,shift(p,29,5),'middle');const middle=await state();
 ok(dist(middle.eye,rotated.eye)>1&&dist(middle.dir,rotated.dir)<.001,'middle drag pans the 3D view');
 ok(await evaluate('window.qaBaseline===UKS.project()'),'camera actions leave project bytes intact');
}
async function drawing(){
 await click('#bnew');await wait('document.querySelector("#bmodal").open');await click('#bactions button:last-child');
 await wait('!document.querySelector("dialog[open]")&&UKS.items.length===0');
 ok(await evaluate('document.querySelector("#bench [data-mode].active").dataset.mode==="block"'),'new blank project enters brush mode');
 const start=await point(0,.33,.31),end=await point(0,.66,.68);
 await drag(start,end);
 ok(await evaluate('UKS.items.length===1&&UKS.selected().length===1&&UKS.items[0].g.size.every(x=>x>0)'),'left drag creates one selected solid');
 const geo=()=>evaluate('UKS.items[0]?.g.center');
 const center=await geo();
 await tap('v');await wait('document.querySelector("#bench [data-mode].active")?.dataset.mode==="select"');
 const projectCenter=()=>evaluate('(()=>{const v=UKS.views[0],r=v.c.getBoundingClientRect(),g=UKS.items[0].g.center;return {x:Math.round(r.left+(g[0]-v.x)*v.z+v.w/2),y:Math.round(r.top+(v.y-g[1])*v.z+v.h/2)}})()');
 const mid=await projectCenter();await drag(mid,shift(mid,87,0));const moved=await geo();
 ok(moved[0]>center[0]&&moved[1]===center[1]&&moved[2]===center[2],'select drag translates along snapped X axis');
 await tap('z',2);
 ok(dist(await geo(),center)<.001&&await evaluate('UKS.selected().length===1'),'Ctrl+Z restores exact geometry and selection');
 const before=await evaluate('UKS.project()');
 await move(mid);await down(mid);await move(shift(mid,80,8),1);
 await evaluate('window.dispatchEvent(new Event("blur"));true');await up(shift(mid,80,8));await sleep(80);
 ok(before===await evaluate('UKS.project()'),'blur cancels an uncommitted brush drag');
 await move(mid);await down(mid);await move(shift(mid,-85,8),1);
 await tap('Escape');await up(shift(mid,-85,8));await sleep(65);
 ok(before===await evaluate('UKS.project()')&&await evaluate('UKS.selected().length===1'),'Escape cancels an uncommitted brush drag and leaves selection intact');
 for(const i of [0,1,2]){
  const p=await point(i,.48,.52),q=await point(i,1.08,.49),position=()=>evaluate('(()=>{const v=UKS.views['+i+'];return [v.x,v.y]})()');
  const initial=await position();await drag(p,q,'right');const after=await position();await move(p);await sleep(50);
  ok(dist(initial,after)>.2&&dist(after,await position())<.001,['XY','XZ','YZ'][i]+' pan crosses pane, releases outside, stays released')
 }
 ok(before===await evaluate('UKS.project()'),'panning does not change map bytes');
 await click('#bfit');await sleep(90);
 const p3=await point(dragOnly?'#bviews .pane:nth-child(2) canvas':lookSel);await click(p3);
 ok(await evaluate('UKS.selected().length===1&&document.querySelector("#bclass").textContent.includes("面")'),'3D face click selects the solid after editing');
 await click('#bbox3');
 const boxCanvas=dragOnly?'#bviews .pane:nth-child(2) canvas':lookSel;
 const upper=await point(boxCanvas,.25,.27),lower=await point(boxCanvas,.75,.78);
 await drag(upper,lower);
 ok(await evaluate('UKS.selected().length===1&&document.querySelector("#bmsg").textContent.includes("已框选")'),'3D rectangular selection still works');
 await tap('Escape');await click('#bundo');ok(await evaluate('UKS.items.length===0'),'undo creation still works after camera gestures')
}
try{
 await start();if(!dragOnly)await input();await drawing();
 ok(errors.length===0,'no uncaught renderer exceptions');console.log('PASS TOTAL',checked,noLock?'no-lock':'default')
}catch(e){
 console.error('FAILED after '+checked,e.stack);if(errors.length)console.error(errors);
 try{console.error(await evaluate('JSON.stringify({focus:document.activeElement?.id,mode:document.querySelector("#bench [data-mode].active")?.dataset.mode,active:window.UKS?.Flight?.active,locked:!!document.pointerLockElement,items:window.UKS?.items?.length,message:document.querySelector("#bmsg")?.textContent,modal:document.querySelector("dialog[open]")?.id})'))}catch{}
 process.exitCode=1
}finally{
 if(chrome.exitCode===null&&chrome.signalCode===null){try{await rpc('Browser.close',{},true)}catch{}}
 if(chrome.exitCode===null&&chrome.signalCode===null){const stopped=once(chrome,'exit');chrome.kill('SIGTERM');await Promise.race([stopped,sleep(1200)])}
 if(chrome.exitCode===null&&chrome.signalCode===null)chrome.kill('SIGKILL');
 fs.rmSync(temp,{recursive:true,force:true,maxRetries:3});
}
process.exit(process.exitCode||0)
