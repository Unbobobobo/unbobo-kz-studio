/*
 * Use Node 22+ to run: node qa09/flightprefs.mjs [path-to-mac-runner]
 * A copied executable and fresh Chrome profile stay isolated under qa09/.
 * No extra packages, live API traffic, real game install, or CDP TCP port.
 */
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {once} from 'node:events';
const root=path.dirname(fileURLToPath(import.meta.url));
const stage=fs.mkdtempSync(path.join(root,'run-'));
const runner=path.join(stage,'runner');
const original=process.argv.slice(2).find(x=>!x.startsWith('--'))||path.resolve(root,'../maccheck/runner');
fs.copyFileSync(original,runner);
fs.chmodSync(runner,0o755);
const prefs=path.join(stage,'uks-preferences.json');
let server,chrome,ws,seq=0,session,wire='',pending=new Map(),origins=[],failures=[],checkpoint=0;
const env={...process.env,OPENAI_API_KEY:'',NO_PROXY:'127.0.0.1,localhost',no_proxy:'127.0.0.1,localhost'};
const log=(...v)=>{ console.log(...v); fs.appendFileSync(path.join(stage,'report.log'),v.join(' ')+'\n') };
const ok=(test,msg)=>{assert.ok(test,msg);checkpoint++;log('PASS',msg)};
const later=async(fn,reason,timeout=12000)=>{
 const start=Date.now();
 while(Date.now()-start<timeout){ try{if(await fn())return} catch(e){if(!/context was destroyed|Cannot find context|Inspected target navigated/.test(e.message))throw e}await delay(75)}
 throw new Error('Timeout: '+reason)
};
async function stopProc(p){
 if(!p||p.exitCode!==null||p.signalCode!==null)return;
 const waiting=once(p,'exit');p.kill('SIGTERM');
 await Promise.race([waiting,delay(1600)]);
 if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL');
}
async function startServer(){
 if(server)await stopProc(server);
 server=spawn(runner,[],{cwd:stage,env,stdio:['ignore','pipe','pipe']});
 let text='';
 server.stdout.on('data',b=>text+=b.toString());
 server.stderr.on('data',b=>fs.appendFileSync(path.join(stage,'runner.log'),b));
 await later(()=>/http:\/\/127\.0\.0\.1:\d+\/[a-zA-Z0-9]+\//.test(text),'runner URL');
 const address=text.match(/http:\/\/127\.0\.0\.1:\d+\/[a-zA-Z0-9]+\//)[0];
 const origin=new URL(address).origin;
 if(origins.length)ok(origins.at(-1)!==origin,'Restarted with a new listener origin');
 origins.push(origin);
 return address;
}
async function startChrome(){
 const binary=process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const args=['--headless','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--disable-component-update','--disable-sync','--disable-default-apps','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server','--remote-debugging-pipe','--user-data-dir='+path.join(stage,'chrome-profile'),'--window-size=1440,900','about:blank'];
 chrome=spawn(binary,args,{cwd:stage,env,stdio:['ignore','ignore','pipe','pipe','pipe']});
 chrome.stderr.on('data',b=>fs.appendFileSync(path.join(stage,'chrome.log'),b));ws=chrome.stdio[3];chrome.stdio[4].setEncoding('utf8');
 chrome.stdio[4].on('data',s=>{
  wire+=s;
  while(wire.includes('\0')){
   const i=wire.indexOf('\0');const str=wire.slice(0,i);wire=wire.slice(i+1);if(!str)continue;
   const reply=JSON.parse(str);
   if(reply.method==='Runtime.exceptionThrown')failures.push(reply.params?.exceptionDetails?.exception?.description||reply.params?.exceptionDetails?.text||'unknown exception');
   if(!pending.has(reply.id))continue;
   const {accept,reject,timer}=pending.get(reply.id);clearTimeout(timer);pending.delete(reply.id);
   if(reply.error)reject(Error(reply.error.message));else accept(reply.result);
  }
 });
 const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
 session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await rpc('Runtime.enable');await rpc('Page.enable');
 await rpc('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
 await media('dark');
}
function rpc(method,params={},global=false){
 return new Promise((accept,reject)=>{
  const id=++seq;
  const timer=setTimeout(()=>{pending.delete(id);reject(Error('Chrome pipe timeout: '+method))},15000);
  pending.set(id,{accept,reject,timer});
  ws.write(JSON.stringify({id,...(session&&!global?{sessionId:session}:{}),method,params})+'\0');
 });
}
async function evaluate(expression){
 const r=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return r.result?.value;
}
async function uiReady(address){
 await rpc('Page.navigate',{url:address});
 await later(()=>evaluate('location.href==='+JSON.stringify(address)+' && document.readyState==="complete" && !!window.UKS && document.querySelector("#bconn")?.textContent.includes("本机")'),'editor local host ready',20000);
 await delay(180);
}
async function media(value){await rpc('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value}]});await delay(140)}
async function shot(name){await delay(140);const a=await rpc('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(stage,name+'.png'),Buffer.from(a.data,'base64'))}
const el=sel=>'document.querySelector('+JSON.stringify(sel)+')';
async function isOpen(selector){return await evaluate('!!'+el(selector)+'?.open')}
async function waitOpen(s,value=true){await later(async()=>await isOpen(s)===value,s+' open='+value)}
async function click(sel){
 const point=await evaluate('(()=>{const e='+el(sel)+';if(!e)throw Error("Missing control: "+'+JSON.stringify(sel)+');const t=e.labels?.[0]||e.closest("label")||e;t.scrollIntoView({block:"nearest", inline:"nearest"});const r=t.getBoundingClientRect();if(!r.width||!r.height)throw Error("Invisible control: "+'+JSON.stringify(sel)+');return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
 for(const type of ['mouseMoved','mousePressed','mouseReleased'])await rpc('Input.dispatchMouseEvent',{type,...point,button:type==='mouseMoved'?'none':'left',buttons:type==='mousePressed'?1:0,clickCount:type==='mouseMoved'?0:1});
 await delay(110);
}
const theme=()=>evaluate('document.documentElement.dataset.theme');
async function settings(){
 if(!await isOpen('#settingsDialog'))await click('#bsettings');
 await waitOpen('#settingsDialog');
}
async function closeSettings(){
 if(await isOpen('#settingsDialog'))await click('#settingsClose');await waitOpen('#settingsDialog',false);await delay(180);
}
// Disable pointer lock here to isolate exact CSS-pixel movement from host mouse
// acceleration. The companion flight tests also exercise actual pointer lock.
async function checkTurn(id,flight,percentage){
 const point=await evaluate(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
 const dir=()=>evaluate(flight+'.direction');
 const start=await dir();
 const send=(type,dx,button,buttons)=>rpc('Input.dispatchMouseEvent',{type,x:point.x+dx,y:point.y,button,buttons,clickCount:type==='mouseMoved'?0:1});
 await send('mouseMoved',0,'none',0);
 await send('mousePressed',0,'right',2);
 await later(()=>evaluate(flight+'.active'),'right press starts navigation');
 await send('mouseMoved',40,'right',2);
 await send('mouseReleased',40,'right',0);
 await later(()=>evaluate('!'+flight+'.active'),'right release ends navigation');
 const end=await dir();
 const yaw=v=>Math.atan2(v[1],v[0]);
 const delta=yaw(start)-yaw(end);
 const measured=Math.atan2(Math.sin(delta),Math.cos(delta));
 const expected=.003*40*percentage/100;
 ok(Math.abs(measured-expected)<1e-5,flight+' 40 px turn at '+percentage+'% rotates '+expected.toFixed(3)+' radians')
}
async function run(){
 log('Stage',stage);
 fs.writeFileSync(prefs,JSON.stringify({theme:'light',skipWelcome:true}));
 await startChrome();
 await rpc('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(Element.prototype,"requestPointerLock",{configurable:true,value:undefined});'});
 await uiReady(await startServer());
 await rpc('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 await settings();
 const controls=async()=>evaluate("[$('lookSensitivity').valueAsNumber,$('flightSpeed').valueAsNumber,UKS.Flight.speed,$('lookSensitivityValue').value,$('flightSpeedValue').value].join('|')");
 ok(await controls()==='100|480|480|100%|480 u/s'&&await theme()==='light','legacy preferences retain theme and use default navigation');
 const set=async(id,n)=>evaluate("(()=>{const f=$('"+id+"');f.value="+n+";f.dispatchEvent(new Event('input'));f.dispatchEvent(new Event('change'));return f.valueAsNumber})()");
 const disk=()=>JSON.parse(fs.readFileSync(prefs,'utf8'));
 await set('lookSensitivity',175);await set('flightSpeed',840);
 await later(()=>disk().lookSensitivity===175&&disk().flightSpeed===840,'custom settings persisted');
 ok(await controls()==='175|840|840|175%|840 u/s','live speed and labels change immediately');
 ok(await evaluate("document.getElementById('settingsDialog').querySelector('.settingsBody').scrollHeight<=document.getElementById('settingsDialog').querySelector('.settingsBody').clientHeight+1"),'settings fit 1280 x 720');
 await shot('settings-flight');await closeSettings();
 await uiReady(await startServer());await settings();
 ok(await controls()==='175|840|840|175%|840 u/s','both saved controls survive relaunch');
 await closeSettings();
 await checkTurn('bperspective','UKS.Flight',175);
 await click('#bclassic');await click('#three');
 ok(await evaluate("routeFlight.speed===840"),'new route viewport uses saved speed');
 await checkTurn('gl','routeFlight',175);
 await click('#breturn');await settings();await click('#resetFlight');
 await later(()=>disk().lookSensitivity===100&&disk().flightSpeed===480,'reset settings persisted');
 ok(await controls()==='100|480|480|100%|480 u/s'&&await evaluate('routeFlight.speed===480'),'reset returns both existing viewports to defaults');
 await closeSettings();
 await checkTurn('bperspective','UKS.Flight',100);
 await uiReady(await startServer());await settings();
 ok(await controls()==='100|480|480|100%|480 u/s'&&disk().skipWelcome&&disk().theme==='light','reset and previous appearance survive relaunch');
 ok(failures.length===0,'no renderer errors');
}
try{await run();log('PASS TOTAL',checkpoint,'launches',origins.length)}catch(e){
 log('FAILED',e.stack);if(failures.length)log('Uncaught errors',JSON.stringify(failures));
 if(session)try{await shot('failure')}catch{}process.exitCode=1;
}finally{
 if(chrome){try{await rpc('Browser.close',{},true)}catch{}await stopProc(chrome)}
 if(server)await stopProc(server);
}
// Chrome helper descendants may retain inherited pipes after Browser.close.
process.exit(process.exitCode || 0);
