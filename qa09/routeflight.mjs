// Offline Chrome input regression tests. Build UKS.html first.
// node qa09/routeflight.mjs [--no-lock] [path/to/UKS.html]
import {spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const flags=process.argv.slice(2), noLock=flags.includes('--no-lock');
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
const delta=(a,b)=>a.map((v,i)=>v-b[i]),dist=(a,b)=>Math.hypot(...delta(a,b)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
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
 ok(await evaluate('!!UKS.Flight&&!!document.querySelector("#bperspective")'),'flight controls present');
}

async function routeTests(){
 await click('#bclassic');await wait('!document.getElementById("classic").hidden&&view==="top"');
 await evaluate("document.getElementById('draft').click();document.getElementById('center').click();");
 ok(await evaluate("!!document.getElementById('routeFly') && typeof uksBindFlight==='function'"),"route controls installed");
 await evaluate('window.testOrigin=project();window.testCount=records.length;window.pointA=selectBrush().center.slice()');
 const p=await point('#plan'),q=shift(p,54,22);
 await move(p);await down(p);await sleep(75);await move(q,1);await sleep(70);
 ok(await evaluate("held&&!!held.dx&&project()===testOrigin&&records.length===testCount"),'2D drag uses preview only');
 await tap('Escape');await up(q);
 ok(await evaluate("!held&&testOrigin===project()&&selectBrush().center.join()===pointA.join()&&records.length===testCount"),'Esc cancel leaves data intact');
 await drag(p,q);
 ok(await evaluate("!held&&project()!==testOrigin&&records.length===testCount+1"),'drag commits once');
 await tap('z',2);
 ok(await evaluate("testOrigin===project()&&records.length===testCount"),'undo restores original route');
 await evaluate("document.getElementById('center').click()");
 const c=await point('#plan');
 const outside=await point('#plan',1.04,.6);
 await move(c);await down(c);await move(outside,1);await sleep(70);
 ok(await evaluate('!!held&&held.dx>0&&testOrigin===project()'),'drag captured beyond route view');
 await evaluate("window.dispatchEvent(new Event('blur'))");await up(outside);
 ok(await evaluate('!held&&testOrigin===project()&&selectBrush().center.join()===pointA.join()'),'blur rolls back a drag beyond viewport');
 await evaluate("window.flatOrigin={...flat}");await drag(c,shift(c,37,-20),'right');
 ok(await evaluate("!held&&!pan&&flatOrigin.x!==flat.x&&flatOrigin.y!==flat.y&&testOrigin===project()"),'2D pan changes only the camera');
 await click('#three');await wait("view==='three'&&!!routeFlight");
 const gl=await point('#gl');
 const rs=()=>evaluate('({active:routeFlight.active,eye:routeFlight.eye,d:routeFlight.direction,locked:routeFlight.locked})');
 const rInit=await rs();await drag(gl,shift(gl,-36,-20),'middle');
 const r0=await rs();ok(dist(r0.eye,rInit.eye)>1&&dist(r0.d,rInit.d)<.001,'middle drag pans without turning');
 await move(gl);await down(gl,'right');await wait('routeFlight.active');await sleep(100);
 const r1=await rs();if(noLock)ok(!r1.locked,'no-lock fallback');await move(shift(gl,32,15),2);await move(shift(gl,55,28),2);await sleep(100);
 const r2=await rs();
 ok(dist(r2.eye,r1.eye)<.01&&dist(r2.d,r0.d)>.001,'route free-look rotates around eye');
 await key('w',true);await until(async()=>dist((await rs()).eye,r2.eye)>1,'moving');await key('w',false);
 const r3=await rs();await up(gl,'right');await wait('!routeFlight.active');
 ok(dot(delta(r3.eye,r2.eye),r2.d)>1,'route moves forwards');
 await tap('z');await wait('routeFlight.active');await tap('Escape');await wait('!routeFlight.active');
 ok(await evaluate('project()===testOrigin'),'Z / Esc do not edit route state');
 await click('#first');await wait("view==='first'");
 const a=await rs();const realEye=await evaluate('cam3.eye');
 ok(dist(a.eye,realEye)<.001,'first-person angular mapping');
 await key('d',true);await until(async()=>dist((await rs()).eye,a.eye)>2,'first-person direct keyboard');await key('d',false);
 const b=await rs();ok(Math.abs(dot(delta(b.eye,a.eye),a.d))<.01,'first-person strafe independent of forward');
 await tap('z');await wait('routeFlight.active');await key('e',true);await until(async()=>(await rs()).eye[2]>b.eye[2]+2,'first-person rise');await key('e',false);
 const c2=await rs();ok(c2.eye[2]>b.eye[2]+2,'first-person ascend');
 await evaluate("window.dispatchEvent(new Event('blur'))");await wait("!routeFlight.active");
 await click('#prompt');const base=await rs();for(const k of 'zwasdqe')await tap(k,0,true);
 ok(await evaluate("document.getElementById('prompt').value.endsWith('zwasdqe')&&!routeFlight.active")&&dist((await rs()).eye,base.eye)<.01,'typing in route prompt does not fly');
 await click('#seeStamp');await wait("view==='inspect'");
 ok(await evaluate("document.getElementById('routeFly').hidden"),'signature inspector excluded');
 await tap('Escape');await wait("view==='first'");
 const prev=await rs();ok(dist(prev.eye,base.eye)<.01,'inspection returns to same eye');
 await click('#breturn');await wait("document.getElementById('classic').hidden");
 ok(await evaluate('!routeFlight.active&&!UKS.Flight.active'),'route exit clears input')
}
try{
 await start();await routeTests();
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
