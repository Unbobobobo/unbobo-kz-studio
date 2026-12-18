/*
 * Use Node 22+ to run: node qa09/vision.mjs [path-to-runner] [--tools-dir=/path/to/VHLT/bin]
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
const {productName,version,edition}=JSON.parse(fs.readFileSync(path.join(root,'../desktop/package.json'),'utf8'));
const stage=fs.mkdtempSync(path.join(root,'vision-'));
const toolDir=process.argv.find(s=>s.startsWith('--tools-dir='))?.slice('--tools-dir='.length);
if(toolDir){
 const folder=path.resolve(toolDir);
 assert(!/[\r\n"]/.test(folder));
 for(const name of ['hlcsg','hlbsp','hlvis','hlrad'])fs.accessSync(path.join(folder,name),fs.constants.X_OK);
 fs.writeFileSync(path.join(stage,'paths.ini'),'VHLT="'+folder+'"\n');
}
const runner=path.join(stage,'runner');
const original=process.argv.slice(2).find(x=>!x.startsWith('--'))||path.resolve(root,'../maccheck/runner');
fs.copyFileSync(original,runner);
fs.chmodSync(runner,0o755);
let server,chrome,ws,seq=0,session,wire='',pending=new Map(),failures=[],checkpoint=0,planPosts=0;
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
   if(reply.method==='Network.requestWillBeSent'){
    const {url,method}=reply.params.request,u=new URL(url);
    if(/^https?:$/.test(u.protocol)&&u.hostname!=='127.0.0.1')failures.push('Unexpected remote request');
    if(method==='POST'&&/\/(plan|image)$/.test(u.pathname))planPosts++;
   }
   if(reply.method==='Page.javascriptDialogOpening')rpc('Page.handleJavaScriptDialog',{accept:false}).catch(()=>{});
   if(reply.method==='Runtime.exceptionThrown')failures.push(reply.params?.exceptionDetails?.exception?.description||reply.params?.exceptionDetails?.text||'unknown exception');
   if(!pending.has(reply.id))continue;
   const {accept,reject,timer}=pending.get(reply.id);clearTimeout(timer);pending.delete(reply.id);
   if(reply.error)reject(Error(reply.error.message));else accept(reply.result);
  }
 });
 const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
 session=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Network.enable');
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
 await rpc('Page.addScriptToEvaluateOnNewDocument',{source:'('+installMocks.toString()+')()'});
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
 const point=await evaluate('(()=>{const e='+el(sel)+';if(!e)throw Error("Missing control: "+'+JSON.stringify(sel)+');const t=e.getBoundingClientRect().width?e:e.closest("label")||e;t.scrollIntoView({block:"nearest", inline:"nearest"});const r=t.getBoundingClientRect();if(!r.width||!r.height)throw Error("Invisible control: "+'+JSON.stringify(sel)+');return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
 for(const type of ['mouseMoved','mousePressed','mouseReleased'])await rpc('Input.dispatchMouseEvent',{type,...point,button:type==='mouseMoved'?'none':'left',buttons:type==='mousePressed'?1:0,clickCount:type==='mouseMoved'?0:1});
 await delay(110);
}
async function fill(sel,value){
 await evaluate('(()=>{const x='+el(sel)+';x.focus();x.select()})()');
 await rpc('Input.insertText',{text:value});
 assert.equal(await evaluate(el(sel)+'.value'),value,'input round trip '+sel);
}
const parked=()=>rpc('Input.dispatchMouseEvent',{type:'mouseMoved',x:6,y:6,button:'none',buttons:0});
async function snapshot(name){await parked();await shot(name)}
async function viewport(width,height){
 await rpc('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 await delay(150);
}
async function visible(sel){
 return evaluate('(()=>{const e='+el(sel)+';if(!e||!e.checkVisibility()||e.disabled)return false;const r=e.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()');
}
const stable=()=>evaluate('UKS.project()===window.__baseline');
const empty=()=>evaluate('!UKS.plan');
const capture=()=>evaluate('void(window.__baseline=UKS.project())');
async function newProject(){
 await click('#bnew');await waitOpen('#bmodal');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('UKS.selected().length===0&&UKS.items.length===0&&!UKS.plan'),'new project opens without a selection or geometry');
 await capture();
}

// These fixtures run in the isolated test page before any editor script loads.
// The API-key environment is empty. No provider credentials are supplied.
// The plan endpoint is intercepted before any request can reach the runner.
function installMocks(){
 const transport=window.fetch.bind(window);
 const qa=window.__visionQA={requests:[],ready:false,reply:'ok'};
 window.fetch=async(input,init)=>{
  const u=new URL(typeof input==='string'?input:input.url,location.href);
  if(u.origin!==location.origin)throw Error('Unexpected cross-origin request');
  if(u.pathname.endsWith('/image'))throw Error('Texture API must not be called by the vision test');
  if(u.pathname.endsWith('/plan')){
   const body=JSON.parse(init.body),source=body.image;
   const n=qa.requests.push({keys:Object.keys(body),layout:body.layout,revision:body.revision,
    prompt:body.prompt,vision:body.vision,type:source?.slice(0,8),size:source?.length});
   if(source){
    const img=new Image();img.src='data:image/png;base64,'+source;
    await img.decode();
    qa.requests[n-1].pixels=[img.naturalWidth,img.naturalHeight];
   }
   const response=qa.reply;
   if(response==='hold')await new Promise(resolve=>qa.release=resolve);
   if(response==='reject')return Response.json({OK:false,Detail:'测试模型不支持视觉输入，请更换模型。'});
   const row={kind:'platforms',direction:'+X',count:3,width:80,depth:96,height:128,stagger:false,rise:8,gap:96,amplitude:32,seed:47,x:-280,y:-128,z:0};
   const ops=[row,{...row,kind:'stairs',count:5,width:112,depth:32,x:-80,y:144,gap:0,rise:16}];
   if(response==='bad')ops[1].kind='invalid';
   return Response.json({OK:true,plan:{operations:ops}});
  }
  const r=await transport(input,init);
  if(!u.pathname.endsWith('/providers')||!qa.ready)return r;
  const state=await r.json();
  state.plan.ready=true;state.plan.source='session';
  return Response.json(state)
 };
}
const dlg='#bvisionDialog',results='#bvisionResults input[type=checkbox]';
const calls=()=>evaluate('__visionQA.requests.length');
const error=()=>evaluate("$('bvisionError').textContent.trim()");
const planReport=()=>evaluate("JSON.stringify({plan:UKS.plan?.items.length,stage:$('bplaninfo').innerText,error:$('bvisionError')?.innerText,state:$('bvisionStatus')?.innerText,visible:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),modal:$('berror').innerText,report:$('report')?.innerText.slice(0,280)})");
const waitRun=()=>later(()=>evaluate("$('bvisionDialog').open&&!$('bvisionRun').disabled"),'image recognition producing available geometry');
async function change(id,value){
 const accepted=await evaluate(`(()=>{
  const e=$( ${JSON.stringify(id)} );
  if(!e||e.disabled||!e.getClientRects().length)return false;
  e.value=${JSON.stringify(String(value))};
  e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));
  return e.value
 })()`);
 assert.equal(accepted,String(value),'set '+id);await delay(145);
}
async function picture(kind,via='picker'){
 // A centered square for pointer toggling, an L and a courtyard with a hole.
 // The 1600×960 canvas also exercises bounded image processing and API scaling.
 await evaluate(`(async()=>{
  const kind=${JSON.stringify(kind)},c=document.createElement('canvas');c.width=1600;c.height=960;
  const g=c.getContext('2d');g.fillStyle='#fafafa';g.fillRect(0,0,1600,960);
  if(kind==='plan'){
   g.fillStyle='#28384b';g.fillRect(100,140,150,660);g.fillRect(100,640,390,160);
   g.fillStyle='#28594e';g.fillRect(650,330,300,300);
   g.fillStyle='#65362b';g.fillRect(1100,110,390,720);g.fillStyle='#fafafa';g.fillRect(1200,230,190,480);
  }
  if(kind==='markers'){
   g.fillStyle='#e32b21';
   for(const [x,y] of [[140,690],[450,390],[825,530],[1150,300],[1450,200]]){
    g.beginPath();g.arc(x,y,40,0,Math.PI*2);g.fill()
   }
  }
  if(kind==='height'){
   const grad=g.createRadialGradient(800,480,60,800,480,660);
   grad.addColorStop(0,'#fff');grad.addColorStop(.7,'#666');grad.addColorStop(1,'#000');
   g.fillStyle=grad;g.fillRect(0,0,1600,960)
  }
  const contents=kind==='broken'?new Blob(['invalid png']):await new Promise(resolve=>c.toBlob(resolve,'image/png'));
  const file=new File([contents],'reference-private-name.png',{type:'image/png'}),list=new DataTransfer();
  list.items.add(file);
  const via=${JSON.stringify(via)},field=$('bvisionFile'),zone=$('bvisionDrop');
  if(via==='paste'){
   zone.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:list}));
  }else if(via==='drop'){
   zone.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:list}));
  }else{
   field.files=list.files;field.dispatchEvent(new Event('change',{bubbles:true}))
  }
 })()`);
 await delay(310)
}
async function openVision(){
 await click('#bvision');await waitOpen(dlg);
}
async function preview(){
 await waitRun();await click('#bvisionRun');await waitOpen(dlg,false);
 await later(()=>evaluate('!!UKS.plan?.items.length'),'preview staged');
 ok(await stable()&&await visible('#baccept')&&await visible('#bcancel'),'staging a nonempty preview leaves the document byte-identical');
 return evaluate('({count:UKS.plan.items.length,blocked:UKS.plan.blocked,box:Build.bounds(UKS.plan.items),tops:UKS.plan.items.map(i=>i.g.hi[2])})')
}
async function refineGroup(label){
 const previous=await calls();
 await evaluate('void(window.__draft={geometry:JSON.stringify(UKS.plan.blocks),coords:UKS.plan.items.map(i=>i.g.center)})');
 await fill('#brefineInput','整体向右移 32，抬高 16');await click('#brefineRun');
 const moved=()=>evaluate('UKS.plan.items.every((it,i)=>it.g.center.every((v,k)=>Math.abs(v-__draft.coords[i][k]-[32,0,16][k])<.0001))');
 ok(await moved()&&await visible('#bvisionAdjust')&&await stable(),label+' supports further local movement while retaining reference-image controls');
 await click('#brefineUndo');
 ok(await evaluate('JSON.stringify(UKS.plan.blocks)===__draft.geometry')&&await stable(),label+' preview undo restores the initial geometry without touching the map');
 await click('#brefineRedo');
 ok(await moved()&&await stable()&&await calls()===previous,label+' preview redo is local and deterministic');
 const movedGeometry=await evaluate('JSON.stringify(UKS.plan.blocks)');
 await click('#bvisionAdjust');await waitOpen(dlg);
 ok(await evaluate("$('bvisionOrigin').textContent.includes('32 / 0 / 16')"),label+' shows the retained offset in reference-image settings');
 await preview();
 ok(await moved()&&movedGeometry===await evaluate('JSON.stringify(UKS.plan.blocks)')&&await calls()===previous,label+' rebuilding the same reference retains one exact copy of its translation');
}
async function commitAndUndo(label,bsp=true){
 ok(await evaluate(`(window.__planned=JSON.stringify(UKS.plan.blocks),!UKS.plan.blocked)`),label+' has no existing-map conflicts in an empty project');
 await click('#baccept');
 ok(await empty()&&await evaluate('JSON.stringify(UKS.items.map(i=>i.lines))===window.__planned&&UKS.items.length===UKS.selected().length'),label+' applies exactly the editable proposed solids');
 ok(await evaluate("!UKS.project().includes('reference-private-name')&&!UKS.project().includes('data:image/png')"),label+' saves geometry without embedding the private input photo');
 const saved=await evaluate('UKS.project()');
 if(toolDir&&bsp){
  await click('#broom');await click('#bcompile');await waitOpen('#build');
  await later(()=>evaluate("!$('compile').disabled"),'external compiler detected');
  await evaluate("void($('install').checked=false)");
  await click('#compile');
  await later(()=>evaluate("!UKS.BuildView.busy&&(!$('downloadBsp').hidden||!$('report').hidden)"),'external compiler completed',75000);
  const info=await evaluate(`(async()=>{
   if($('downloadBsp').hidden)return {error:$('report').innerText.slice(0,600)};
   const buf=await fetch('bsp').then(r=>r.arrayBuffer()),view=new DataView(buf);
   const n=i=>view.getInt32(i,true);
   const entities=new TextDecoder().decode(buf.slice(n(4),n(4)+n(8)));
   return {version:n(0),faces:n(8+7*8)/20,lighting:n(8+8*8)>0,spawns:entities.split('info_player_start').length-1}
  })()`);
  log(label,'BSP',JSON.stringify(info));
  ok(info.version===30&&info.faces>0&&Number.isInteger(info.faces)&&info.lighting&&info.spawns===16,label+' compiles to a lit GoldSrc BSP v30 with 16 spawn points');
  await click('#close');await waitOpen('#build',false);await click('#bundo');
  ok(saved===await evaluate('UKS.project()'),label+' can remove the test shell independently');
 }
 await click('#bundo');ok(await stable()&&await empty(),label+' is undone in a single step');
 await click('#bredo');ok(saved===await evaluate('UKS.project()'),label+' redo restores the exact map');
 await click('#bundo');assert(await stable());
}
async function checkDialog(size){
 const box=await evaluate(`(()=>{
  const d=$('bvisionDialog'),r=d.getBoundingClientRect();
  return {fits:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
   scrollX:d.scrollWidth-d.clientWidth,width:Math.round(r.width),height:Math.round(r.height)}
 })()`);
 log('Layout',size,JSON.stringify(box));
 ok(box.fits&&box.scrollX<=1&&await visible('#bvisionClose')&&await visible('#bvisionRun'),size+' keeps the preview and close buttons reachable');
}
async function testLocal(){
 await newProject();
 ok(await visible('#bvision'),'reference build entry is visible in the main toolbar');
 await openVision();
 ok(await evaluate("$('bvisionMode').value==='plan'&&$('bvisionMode').getClientRects().length>0"),'the first visit defaults to offline plan recognition');
 ok(await evaluate("$('bvisionRun').disabled&&$('bvisionImage').hidden"),'no reference input means no generated preview');
 await snapshot('01-empty');
 await picture('broken');await later(error,'damaged image rejection');
 ok(await stable()&&await empty()&&!await calls(),'an invalid PNG cannot touch the project or trigger the API');
 await picture('plan');await waitRun();
 ok(await evaluate("$('bvisionPalette').childElementCount>=3"),'the offline palette is extracted from actual image colors');
 await click('#bvisionOnline');
 ok(await evaluate("$('bvisionAnalyze').disabled&&$('bvisionProvider').textContent.includes('未配置')")&&await visible('#bvisionSetup')&&await calls()===0,'without an API key the request action stays off and configuration remains reachable');
 await click('#bvisionLocal');await waitRun();
 await change('bvisionWidth',127);
 await later(error,'invalid image dimensions');
 ok(await stable()&&await empty()&&await isOpen(dlg)&&await evaluate("$('bvisionRun').disabled")&&/128/.test(await error()),'a width below 128 immediately disables staging and leaves the map untouched');
 await change('bvisionWidth',1280);await change('bvisionHeight',112);
 await change('bvisionMaterial','match');
 await checkDialog('1280 × 720');await snapshot('02-plan');
 const first=await preview();
 ok(first.count>=4&&Math.abs(first.box.size[2]-112)<.0001,'floor plan preserves multiple shapes and the requested extrusion');
 await click('#bvisionAdjust');await waitOpen(dlg);
 ok(await evaluate("+$('bvisionWidth').value===1280&&+$('bvisionHeight').value===112"),'adjust reopens the image with its dimensions intact');
 await click('#bvisionOverlay');await click('#bvisionImage');
 ok(await evaluate("!$('bvisionOverlay').checked&&$('bvisionRestore').hidden&&$('bvisionStatus').textContent.includes('3 / 3')"),'hiding the overlay also disables region toggling');
 await click('#bvisionOverlay');
 await click('#bvisionImage');
 const excluded=await preview();
 ok(excluded.count<first.count&&excluded.count>0,'clicking the center island excludes only its solids');
 await click('#bvisionAdjust');await waitOpen(dlg);
 await click('#bvisionImage');
 await change('bvisionWidth',960);
 const restored=await preview();
 ok(restored.count===first.count&&Math.abs(restored.box.size[0]/first.box.size[0]-.75)<.02,'reselecting the island and changing image scale updates the geometry');
 await snapshot('03-plan-preview');
 await refineGroup('Plan');
 await commitAndUndo('Plan');
 await viewport(1024,640);await media('light');
 ok(await visible('#bvision'),'small-window toolbar keeps the image action clickable');
 await openVision();await click('#bvisionLocal');await change('bvisionMode','markers');
 await click('#bvisionExample');await waitRun();await checkDialog('1024 × 640');
 await snapshot('04-marker-example');
 await picture('markers','paste');await change('bvisionWidth',1536);await waitRun();
 await change('bvisionOrder','-x');await change('bvisionStep',12);await change('bvisionSize',80);
 const marks=await preview();
 ok(marks.count===5,'five red dots pasted from the clipboard produce five separate jump brushes');
 ok(await evaluate("UKS.plan.items.every((it,i,a)=>Math.abs(it.g.hi[0]-it.g.lo[0]-80)<.0001&&(!i||it.g.center[0]<a[i-1].g.center[0]&&Math.abs(it.g.hi[2]-a[i-1].g.hi[2]-12)<.0001))"),'platforms follow the chosen direction with 80-unit sides and 12-unit rises');
 await snapshot('05-marker-preview');
 await commitAndUndo('Markers');
 await viewport(1366,768);await openVision();await click('#bvisionLocal');await change('bvisionMode','height');
 await click('#bvisionExample');await waitRun();await snapshot('06-height-example');
 await picture('height','drop');await change('bvisionWidth',1024);await change('bvisionHeight',256);
 const hill=await preview();
 ok(hill.count>8&&new Set(hill.tops).size>3&&hill.box.size[2]<=256,'grayscale terrain creates a varying bounded height field');
 await snapshot('07-height-preview');
 await commitAndUndo('Height');
 await openVision();await click('#bvisionLocal');await click('#bvisionExample');await waitRun();
 await click('#bvisionRemove');
 ok(await evaluate("$('bvisionRun').disabled&&$('bvisionImage').hidden&&$('bvisionResults').childElementCount===0"),'removing the photo also clears generated results');
 await click('#bvisionClose');await waitOpen(dlg,false);
 ok(await calls()===0&&planPosts===0,'all offline actions, adjustment and compilation made zero planning calls');
}
async function testOnline(){
 await media('dark');
 // A provider metadata fixture enables the interface. No API key is created.
 await evaluate('void(__visionQA.ready=true)');
 await click('#bsettings');await waitOpen('#settingsDialog');await click('#settingsAPI');await waitOpen('#apiDialog');
 await later(()=>evaluate("!$('apiSave').disabled&&$('apiPlanStatus').dataset.ready==='yes'"),'provider metadata');
 await click('#apiClose');await waitOpen('#apiDialog',false);
 if(await isOpen('#settingsDialog'))await click('#settingsClose');
 await openVision();await click('#bvisionOnline');
 ok(await evaluate("$('bvisionImage').hidden&&$('bvisionAnalyze').disabled")&&await calls()===0,'a configured model still requires an explicit photo before analysis');
 await picture('plan');
 await change('bvisionWidth',1536);await change('bvisionView','top');await change('bvisionFocus','route');
 await fill('#bvisionPrompt','保留左侧通道，生成三块跳台和右侧台阶。');
 ok(await calls()===0&&await stable(),'only selecting a photo and editing online preferences sends nothing');
 await snapshot('08-online-ready');
 await evaluate("void(__visionQA.reply='reject')");await click('#bvisionAnalyze');await later(error,'mock error shown');
 ok(await calls()===1&&await stable()&&await empty()&&/模型|视觉/.test(await error()),'a rejected model request keeps the photo and the map untouched');
 const req=await evaluate('__visionQA.requests[0]');
 assert.deepEqual(req.vision,{view:'top',focus:'route',width:1536});
 ok(req.layout===true&&req.prompt.includes('左侧通道')&&req.keys.every(k=>['layout','prompt','image','revision','vision'].includes(k)),'the vision request contains only the description, photo, view settings and revision');
 ok(req.type==='iVBORw0K'&&req.pixels[0]<=1024&&Math.abs(req.pixels[0]/req.pixels[1]-1600/960)<.005,'the uploaded image is a downscaled PNG with the original aspect ratio');
 await evaluate("void(__visionQA.reply='ok')");await click('#bvisionAnalyze');
 await later(()=>evaluate('document.querySelectorAll('+JSON.stringify(results)+').length===2'),'two recognized groups');await waitRun();
 ok(await calls()===2&&await stable()&&await empty(),'successful online analysis only lists the proposed groups');
 await snapshot('09-online-groups');
 await click(results);
 await click('#bvisionResults .vGroup:last-child input[type=checkbox]');
 ok(await evaluate("$('bvisionRun').disabled")&&await stable()&&await calls()===2,'disabling all proposed groups prevents an empty preview');
 await click('#bvisionResults .vGroup:last-child input[type=checkbox]');
 await click('#bvisionResults .vGroup:last-child button');
 const z='#bvisionResults .vGroup:last-child .vOffsets label:last-child input';
 await fill(z,'8191');
 if(await visible('#bvisionRun'))await click('#bvisionRun');
 await later(error,'out-of-bounds group offset');
 ok(await isOpen(dlg)&&await stable()&&await empty()&&await calls()===2,'an invalid group offset leaves the selected proposal available for correction');
 await fill(z,'64');
 const chosen=await preview();
 ok(chosen.count===5&&await calls()===2,'deselecting the platform group stages the five stairs without another API request');
 ok(chosen.tops.every((v,i)=>Math.abs(v-[80,96,112,128,144][i])<.0001),'a 64-unit group offset moves the five stair tops by the requested amount');
 await click('#bvisionAdjust');await waitOpen(dlg);
 ok(await evaluate('Array.from(document.querySelectorAll('+JSON.stringify(results)+')).map(x=>x.checked).join()==="false,true"'),'returning to online results preserves selected groups');
 await click(results);
 const both=await preview();
 ok(both.count===8&&await calls()===2,'reusing the same online results previews both groups locally');
 ok(both.tops.every((v,i)=>Math.abs(v-[8,16,24,80,96,112,128,144][i])<.0001),'group offsets survive adjustments and leave the other group unchanged');
 await refineGroup('Online groups');
 await commitAndUndo('Online groups',false);
 await openVision();await click('#bvisionOnline');
 await change('bvisionFocus','terrain');
 const cleared=()=>evaluate("$('bvisionGroups').hidden&&$('bvisionResults').childElementCount===0&&$('bvisionRun').disabled");
 ok(await cleared()&&await calls()===2&&await stable(),'changing the construction focus invalidates previous model output without resending');
 await picture('plan');
 await fill('#bvisionPrompt','只做主体结构');
 await evaluate("void(__visionQA.reply='bad')");await click('#bvisionAnalyze');
 await later(error,'rejection of unknown model operation');
 ok(await calls()===3&&await cleared()&&await stable()&&await empty(),'a malformed second operation rejects the full model output before any geometry is offered');
 await evaluate("void(__visionQA.reply='hold')");await click('#bvisionAnalyze');
 await later(()=>evaluate("typeof __visionQA.release==='function'"),'response waiting for an input change');
 await fill('#bvisionPrompt','只做主体结构，保留右侧空地');
 await evaluate('void(__visionQA.release());delete __visionQA.release');await delay(250);
 ok(await calls()===4&&await isOpen(dlg)&&await cleared()&&await stable()&&await empty(),'editing the prompt invalidates the in-flight response and never resends automatically');
 await evaluate("void(__visionQA.reply='hold')");await click('#bvisionAnalyze');
 await later(()=>evaluate("typeof __visionQA.release==='function'"),'deferred response');
 await click('#bvisionClose');await waitOpen(dlg,false);
 await evaluate('void(__visionQA.release())');await delay(350);
 ok(await calls()===5&&await stable()&&await empty()&&!await isOpen(dlg),'a late response cannot reopen the panel, stage brushes or change the document');
 ok(!planPosts,'no planning or image API request reached the local worker or any vendor');
}
async function run(){
 log('Stage',stage);
 await startChrome();await viewport(1280,720);
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 const welcome=await evaluate("$('welcomeDialog').innerText");
 ok(await evaluate("document.querySelector('#welcomeDialog .version')?.innerText.trim()")==='V'+[version,edition].filter(Boolean).join(' '),'welcome identifies V'+version);
 const pricing=JSON.parse(fs.readFileSync(path.join(root,'../welcome.json'),'utf8')).apiPricing;
 ok(/参考图|图片|识别/.test(welcome)&&welcome.includes(pricing),'welcome explains reference images and API provider pricing');
 ok((await evaluate("$('bvisionSend').textContent")).includes(pricing),'visual analysis uses the same notice');
 await snapshot('00-welcome');
 await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 ok(await evaluate('document.title')===productName+' V'+[version,edition].filter(Boolean).join(' '),'editor matches the current desktop release');
 await testLocal();await testOnline();
 ok(!failures.length,'no uncaught exceptions or unexpected remote requests');
}
try{await run();log('PASS TOTAL',checkpoint)}catch(e){
 log('FAILED',e.stack);if(failures.length)log('Uncaught errors',JSON.stringify(failures));
 if(session)try{log('Last state',await planReport());await shot('failure')}catch{}process.exitCode=1;
}finally{
 if(chrome){try{await rpc('Browser.close',{},true)}catch{}await stopProc(chrome)}
 if(server)await stopProc(server);
}
// Chrome helper descendants may retain inherited pipes after Browser.close.
process.exit(process.exitCode || 0);
