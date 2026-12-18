/*
 * Use Node 22+ to run: node qa09/skins.mjs [path-to-mac-runner]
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
const stage=fs.mkdtempSync(path.join(root,'skins-'));
const runner=path.join(stage,'runner');
const original=process.argv.slice(2).find(x=>!x.startsWith('--'))||path.resolve(root,'../maccheck/runner');
fs.copyFileSync(original,runner);
fs.chmodSync(runner,0o755);
const prefs=path.join(stage,'uks-preferences.json');
let server,chrome,ws,seq=0,session,wire='',pending=new Map(),origins=[],failures=[],checkpoint=0;
const env={...process.env,OPENAI_API_KEY:'',NO_PROXY:'127.0.0.1,localhost',no_proxy:'127.0.0.1,localhost'};
for(const key of Object.keys(env))if(/_API_KEY$|^UKS_/i.test(key))delete env[key];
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
 const args=['--headless','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--disable-component-update','--disable-sync','--disable-default-apps','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1','--remote-debugging-pipe','--user-data-dir='+path.join(stage,'chrome-profile'),'--window-size=1440,900','about:blank'];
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
const colors=['red','yellow','green','blue'];
const presets=['dark','light','system',...colors];
const radio=value=>'#settingsDialog input[name=uksTheme][value="'+value+'"]';
const skin=()=>evaluate('document.documentElement.dataset.skin');
const disk=()=>JSON.parse(fs.readFileSync(prefs,'utf8'));
const parked=()=>rpc('Input.dispatchMouseEvent',{type:'mouseMoved',x:6,y:6,button:'none',buttons:0});
const viewport=async(width,height)=>{
 await rpc('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 await delay(150);
};
async function selectSkin(value){
 await click(radio(value));await parked();
 await later(()=>fs.existsSync(prefs)&&disk().theme===value,'saved '+value);
 await later(()=>evaluate('$("settingsStatus").textContent.includes("已保存")'),'saved status '+value);
}
async function inspectLayout(width,height){
 await viewport(width,height);
 const layout=await evaluate(`(()=>{
  const dialog=$('settingsDialog'),body=dialog.querySelector('.settingsBody');
  body.scrollTop=0;
  const box=dialog.getBoundingClientRect();
  const controls=[...dialog.querySelectorAll('input[name=uksTheme]')].map(e=>e.labels[0]);
  controls.push($('kzEnhanced'),$('settingsClose'),$('settingsAbout'));
  const hidden=controls.filter(el=>{
   const r=el.getBoundingClientRect(), x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
   return !r.width||!r.height||!el.contains(document.elementFromPoint(x,y));
  }).map(e=>e.textContent.trim());
  return {hidden,fits:box.x>=0&&box.y>=0&&box.right<=innerWidth&&box.bottom<=innerHeight,
   overflowX:body.scrollWidth-body.clientWidth,overflowY:body.scrollHeight-body.clientHeight};
 })()`);
 log('Layout',width,height,JSON.stringify(layout));
 ok(layout.fits&&layout.overflowX<=1&&!layout.hidden.length,'settings and all seven choices accessible at '+width+' × '+height);
 if(height>=720)ok(layout.overflowY<=1,'settings at 720p fit without scrolling');
}
// Render CSS colors into a single pixel so modern functional colors and
// translucent controls are measured against their actual ancestor fills.
async function palette(){
 return evaluate(`(()=>{
  const c=document.createElement('canvas');c.width=c.height=1;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  function rgb(color,parents){
   ctx.clearRect(0,0,1,1);
   for(const fill of [...parents,color]){ctx.fillStyle=fill;ctx.fillRect(0,0,1,1)}
   return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
  }
  function lum(values){
   const [r,g,b]=values.map(x=>x/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));
   return .2126*r+.7152*g+.0722*b;
  }
  function sample(e){
   const style=getComputedStyle(e),parents=[];
   for(let p=e.parentElement;p;p=p.parentElement)parents.unshift(getComputedStyle(p).backgroundColor);
   const bg=rgb(style.backgroundColor,parents),fg=rgb(style.color,[...parents,style.backgroundColor]);
   const [low,high]=[lum(bg),lum(fg)].sort((a,b)=>a-b);
   return {bg,fg,contrast:+((high+.05)/(low+.05)).toFixed(2)};
  }
  return Object.fromEntries(Object.entries({
   title:$('settingsTitle'),status:$('settingsStatus'),close:$('settingsClose'),api:$('settingsAPI'),
   checked:document.querySelector('input[name=uksTheme]:checked').labels[0],
   compile:$('bcompile'),preview:$('bpreview'),route:$('bsend'),top:document.querySelector('#bench .topb')
  }).map(([k,e])=>[k,sample(e)]));
 })()`);
}
async function run(){
 log('Stage',stage);
 await startChrome();await viewport(1280,720);
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 ok(await skin()==='system'&&await theme()==='dark','first launch follows a dark OS and shows the introduction');
 const about=JSON.parse(fs.readFileSync(path.join(root,'../welcome.json'),'utf8'));
 ok(await evaluate("document.querySelector('#welcomeCopy .independence').textContent==="+JSON.stringify(about.independence)+"&&$('welcomeCopy').textContent.endsWith("+JSON.stringify(about.thanks)+")"),'author statement precedes final acknowledgments');
 const kz=()=>evaluate("[UKSPrefs.prefs.kzEnhanced,$('kzEnhanced').checked,document.documentElement.dataset.kz].join('|')");
 ok(await kz()==='true|true|on','KZ enhancements start enabled');
 await click('#welcomeSkip');await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 await later(()=>fs.existsSync(prefs)&&disk().skipWelcome,'welcome preference saved');
 await media('light');
 ok(await skin()==='system'&&await theme()==='light','system choice tracks a live OS change');
 await settings();
 const choices=await evaluate(`Array.from(document.querySelectorAll('#settingsDialog input[name=uksTheme]'),e=>[e.value,e.type,e.labels[0].textContent.trim()])`);
 log('Choices',JSON.stringify(choices));
 ok(choices.length===7&&presets.every(k=>choices.some(([v,type,label])=>v===k&&type==='radio'&&label))&&await evaluate("!document.querySelector('#settingsDialog input[type=color]')"),'only seven named presets, no custom picker');
 await inspectLayout(1280,720);
 await evaluate('void(window.__originalMap=UKS.project(), window.__originalPayload=UKS.payload())');
 await shot('system-light-settings');
 ok(await evaluate('document.activeElement===document.querySelector("input[name=uksTheme]:checked")'),'keyboard focus opens on the selected skin');
 for(const [key,code,value] of [['ArrowRight',39,'red'],['ArrowLeft',37,'system']]){
  for(const type of ['keyDown','keyUp'])await rpc('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code});
  await later(()=>disk().theme===value,'keyboard choice '+value);
  ok(await skin()===value&&await evaluate(el(radio(value))+'.checked'),'keyboard changes skin to '+value);
 }
 await evaluate(`for(const [id,n] of [['lookSensitivity',175],['flightSpeed',840]]){const f=$(id);f.value=n;f.dispatchEvent(new Event('input'));f.dispatchEvent(new Event('change'))}`);
 await later(()=>disk().lookSensitivity===175&&disk().flightSpeed===840,'flight settings saved');
 const palettes={},contrastIssues=[];
 for(const name of ['dark','light',...colors]){
  await selectSkin(name);
  const base=await theme();
  ok((colors.includes(name)?['dark','light'].includes(base):base===name)&&await skin()===name&&
    await evaluate('document.documentElement.hasAttribute("data-color-skin")')===colors.includes(name)&&
    await evaluate(el(radio(name))+'.checked'),name+' applied to the root and selected in settings');
  await media(base==='light'?'dark':'light');
  ok(await skin()===name&&await theme()===base,name+' unaffected by OS appearance');
  const p=palettes[name]=await palette();
  log(name,JSON.stringify(p));
  await shot(name+'-settings');
  const poor=Object.keys(p).filter(id=>p[id].contrast<4.5);
  if(poor.length){log('Low contrast',name,poor.join(', '));contrastIssues.push(name+' '+poor.join(', '))}
  else ok(true,name+' sampled text and primary actions meet 4.5:1 contrast');
  await closeSettings();await parked();await shot(name+'-editor');await settings();
 }
 for(const id of ['close','compile','preview','route']){
  ok(new Set(colors.map(k=>palettes[k][id].bg.join(','))).size===4,id+' shows all four color presets');
 }
 await inspectLayout(1024,640);await parked();await shot('blue-compact-settings');
 await closeSettings();await parked();await shot('blue-compact-editor');
 await viewport(1280,720);await settings();
 await evaluate(`for (const k of ['red','green','yellow','dark','red','light','green','blue','red']) document.querySelector('input[name=uksTheme][value='+k+']').click()`);
 await later(()=>evaluate('$("settingsStatus").textContent.includes("已保存")'),'rapid changes settled');
 ok(await skin()==='red'&&disk().theme==='red'&&disk().skipWelcome&&disk().lookSensitivity===175&&disk().flightSpeed===840,'rapid switching saves the final choice only and preserves all other settings');
 ok(await evaluate('UKS.Flight.speed===840 && UKS.project()===window.__originalMap'),'switches preserve 3D navigation and serialized project bytes');
 ok(await evaluate('(()=>{ const p=UKS.payload();return p.MapName===__originalPayload.MapName && p.Map===__originalPayload.Map && p.Wad===__originalPayload.Wad })()'),'MAP and WAD build inputs remain byte-for-byte identical after switching');
 await closeSettings();await click('#bclassic');await parked();await shot('red-route');
 await click('#breturn');await settings();await click('#settingsAPI');await waitOpen('#apiDialog');await parked();await shot('red-api');
 await click('#apiClose');await waitOpen('#apiDialog',false);await settings();await click('#settingsAbout');await waitOpen('#welcomeDialog');await parked();await shot('red-intro');
 await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 await settings();await click('#kzEnhanced');await later(()=>disk().kzEnhanced===false,'standard mode persisted');
 ok(await kz()==='false|false|off'&&await evaluate('UKS.project()===window.__originalMap'),'standard editing mode preserves the open project');
 await closeSettings();
 for(const value of colors){
  if(await skin()!==value){await settings();await selectSkin(value);await closeSettings()}
  await uiReady(await startServer());await settings();
  ok(await kz()==='false|false|off'&&disk().kzEnhanced===false,value+' restores standard editing mode');
  ok(!await isOpen('#welcomeDialog')&&await skin()===value&&await evaluate(el(radio(value))+'.checked && UKS.Flight.speed===840 && $("lookSensitivity").valueAsNumber===175'),value+' restored on relaunch, intro and camera settings retained');
  await closeSettings();
 }
 for(const bad of ['custom','#ff0000','purple','',null,123]){
  const initial=fs.readFileSync(prefs,'utf8');
  const r=await evaluate("api('preferences',"+JSON.stringify({...disk(),theme:bad})+")");
  ok(r.OK===false&&fs.readFileSync(prefs,'utf8')===initial,'invalid skin '+JSON.stringify(bad)+' rejected without altering disk settings');
 }
 await settings();await selectSkin('system');await media('light');await closeSettings();
 await uiReady(await startServer());await media('dark');
 ok(await skin()==='system'&&await theme()==='dark'&&!await evaluate('document.documentElement.hasAttribute("data-color-skin")'),'switching back to system clears the preset and survives restart');
 fs.writeFileSync(prefs,JSON.stringify({theme:'light',skipWelcome:true}));
 await uiReady(await startServer());
 ok(await kz()==='true|true|on'&&await skin()==='light'&&await theme()==='light'&&!await isOpen('#welcomeDialog')&&await evaluate('UKS.Flight.speed===480'),'two-field legacy preferences still work');
 fs.writeFileSync(prefs,JSON.stringify({theme:'#abcdef',skipWelcome:true}));
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 ok(await skin()==='system'&&await theme()==='dark','invalid preference file falls back to safe system defaults');
 ok(failures.length===0,'no uncaught renderer exceptions');
 if(contrastIssues.length)throw Error('Contrast below 4.5:1 in '+contrastIssues.join(' / '));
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
