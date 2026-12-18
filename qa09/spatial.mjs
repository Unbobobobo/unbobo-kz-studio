/*
 * Use Node 22+ to run: node qa09/spatial.mjs [path-to-mac-runner]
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
const stage=fs.mkdtempSync(path.join(root,'spatial-'));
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
   if(reply.method==='Network.requestWillBeSent'&&reply.params.request.method==='POST'&&new URL(reply.params.request.url).pathname.endsWith('/plan'))planPosts++;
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
// Redo may be disabled until the first undo, but its icon must still be visible.
async function iconVisible(sel){
 return evaluate('(()=>{const svg='+el(sel+' svg')+';if(!svg?.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;const r=svg.getBoundingClientRect(),box=svg.closest("button").getBoundingClientRect();return r.width>=10&&r.height>=10&&r.left>=Math.max(0,box.left)-1&&r.top>=Math.max(0,box.top)-1&&r.right<=Math.min(innerWidth,box.right)+1&&r.bottom<=Math.min(innerHeight,box.bottom)+1})()');
}
const stable=()=>evaluate('UKS.project()===window.__baseline');
const empty=()=>evaluate('!UKS.plan');
const capture=()=>evaluate('void(window.__baseline=UKS.project(),window.__count=UKS.items.length)');
const collisionFree=()=>evaluate('!!UKS.plan && SpatialIndex.create(UKS.items).hits(UKS.plan.items).length===0');
const fields=['#bspaceText','#bspaceSide','#bspaceGap','#bspaceHeight','#bspaceRun'];
const sides=['auto','left','right','front','back','both'];
const planReport=()=>evaluate("JSON.stringify({placements:UKS.plan?.spatial?.placements.map(x=>[x.side,x.offset]),total:UKS.plan?.items.length,note:$('bplaninfo').innerText,error:$('berror').innerText})");
async function propose(text){
 await fill('#bprompt',text);
 await click('#bpreview');
 log('Input',text,'→',await planReport());
}
async function setValue(id,value){
 const k=JSON.stringify(id),v=JSON.stringify(String(value));
 await evaluate("(()=>{const e=$("+k+");e.value="+v+";for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))})()");
 assert.equal(await evaluate("$("+k+").value"),String(value),id);
}
async function openPanel(button='#bspatial'){
 await click(button);await waitOpen('#bmodal');
 for(const selector of fields)ok(await visible(selector),selector+' is reachable in the spatial panel');
 ok(await evaluate("$('bmodal').scrollWidth<=$('bmodal').clientWidth+1"),'dialog fits without horizontal scrolling');
}
async function closePanel(){
 await click('#bmodal [data-dismiss]');await waitOpen('#bmodal',false);
}
const isError=()=>evaluate("!UKS.plan && $('bplaninfo').dataset.kind==='error' && $('bplanDetail').textContent.trim().length>0 && !$('bplaninfo').hidden");
const coords=()=>evaluate("UKS.plan?.spatial?.placements.every(x=>Array.isArray(x.offset)&&x.offset.length===3&&x.offset.every(Number.isFinite))");
const sideMatches=(side,axis,sign,gap)=>evaluate("(()=>{if(!UKS.plan?.spatial)return false;const a=Build.bounds(UKS.selected()),b=Build.bounds(UKS.plan.items);return UKS.plan.spatial.placements.length===1 && UKS.plan.spatial.placements[0].side==="+JSON.stringify(side)+" && "+(sign>0?"b.lo["+axis+"]-a.hi["+axis+"]":"a.lo["+axis+"]-b.hi["+axis+"]")+">="+gap+"-1e-4})()");
async function run(){
 log('Stage',stage);
 await startChrome();await viewport(1280,720);
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 ok(await evaluate('document.title')===productName+' V'+[version,edition].filter(Boolean).join(' '),'the page title matches the desktop release');
 ok(await evaluate("UKS.version==='"+version+"' && JSON.parse(UKS.project()).schemaVersion===2 && JSON.parse(UKS.project()).appVersion==='"+version+"'"),'V'+version+' keeps project schema 2');
 ok(await evaluate("$('bengine').value==='local' && UKS.selected().length===1 && UKS.selected()[0].cls==='func_door'"),'starts offline on the LIDU moving platform');
 await capture();
 ok(await visible('#bspatial'),'space-aware construction is reachable from the bottom bar');
 await openPanel();
 const defaults=await evaluate("({gap:+$('bspaceGap').value,height:+$('bspaceHeight').value,sides:[...$('bspaceSide').options].map(o=>o.value)})");
 ok(defaults.gap===64&&defaults.height===128&&sides.every(s=>defaults.sides.includes(s)),'default clearance and directional choices');
 await snapshot('01-lidu-panel');await closePanel();
 ok(await stable()&&await empty(),'opening and closing the panel does not edit the sample');
 // The default pad is just 22 units from a long wall on +X. Explicitly
 // requesting the right side must not put scenery behind the wall or on -X.
 const blocked='在选中跳台右侧生成岩壁，宽 320，高 192，起伏 48，避开落脚点，预留 64';
 await propose(blocked);
 ok(await isError()&&await stable()&&!await visible('#baccept')&&await visible('#bspaceAdjust'),'blocked side reports a conflict without tunnelling or silently switching sides');
 await snapshot('02-lidu-blocked');
 await click('#bspaceAdjust');await waitOpen('#bmodal');
 ok(await evaluate("$('bspaceSide').value==='right' && +$('bspaceGap').value===64"),'retry retains the requested direction and gap');
 await click('#bspaceRun');
 ok(await isOpen('#bmodal')&&await stable()&&await empty()&&await evaluate("$('berror').textContent.trim().length>0"),'impossible panel preview stays open and can be adjusted');
 await snapshot('03-lidu-retry');
 await fill('#bspaceText','岩壁，宽 128，高 128，厚 16，起伏 8');
 await setValue('bspaceSide','left');await setValue('bspaceGap',48);
 await click('#bspaceRun');log('Left retry',await planReport());await waitOpen('#bmodal',false);
 ok(await sideMatches('left',0,-1,48)&&await coords()&&await collisionFree()&&await stable(),'narrow wall fits on the free left side without altering any LIDU object');
 await snapshot('04-lidu-left');
 ok(await evaluate("(()=>{const t=$('bprompt').value,r=Spatial.read(t);return r?.options.side==='left'&&r.options.gap===48&&r.spec.width===128&&r.spec.depth===16})()"),'adjusted wall dimensions, side and gap are reflected in the bottom prompt');
 await evaluate('void(window.__adjusted=JSON.stringify(UKS.plan.blocks))');
 await click('#bpreview');
 ok(await sideMatches('left',0,-1,48)&&await stable()&&await evaluate('window.__adjusted===JSON.stringify(UKS.plan.blocks)'),'replaying the adjusted bottom prompt reproduces every brush exactly');
 await click('#bcancel');
 ok(await stable()&&await empty(),'cancelling the shifted preview is non-destructive');
 // Start from an actual empty project and build a four-pad baseline through
 // the shipped UI. No pre-filled project or scene mutation shortcuts.
 await click('#bnew');await waitOpen('#bmodal');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('UKS.selected().length===0&&UKS.items.length===0'),'empty project has no anchor');
 await capture();await propose(blocked);
 ok(await isError()&&await stable()&&!await visible('#baccept'),'a missing anchor does not silently turn into world origin');
 await propose('向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96');
 ok(await evaluate('UKS.plan?.items.length===4')&&await stable(),'offline regular construction remains available');
 await click('#baccept');
 ok(await evaluate('UKS.items.length===4&&UKS.selected().length===4'),'all four new platforms are selected');
 await capture();
 await viewport(1024,640);
 ok(await visible('#bspatial')&&await visible('#bpreview'),'compact toolbar keeps both entry points reachable');
 for(const id of ['#bundo','#bredo','#bhelp'])ok(await iconVisible(id),id+' icon stays visible at 1024 × 640');
 await openPanel();await snapshot('05-compact-panel');
 await fill('#bspaceText','岩壁，宽 320，高 192，起伏 48');
 await setValue('bspaceSide','right');await setValue('bspaceGap',96);await setValue('bspaceHeight',160);
 await click('#bspaceRun');log('Free placement',await planReport());await waitOpen('#bmodal',false);
 ok(await sideMatches('right',0,1,96)&&await coords()&&await stable()&&await collisionFree(),'right placement uses whole selection edge and requested clearance');
 ok(await evaluate('UKS.plan.spatial.options.height===160 && UKS.plan.spatial.options.gap===96'),'panel applies independent vertical and horizontal clearances');
 ok(await visible('#baccept')&&await visible('#bcancel'),'compact placement preview supports apply and discard');
 await snapshot('06-compact-preview');
 await evaluate('void(UKS.choose(0))');
 ok(await empty()&&!await visible('#baccept')&&await stable(),'changing the selection invalidates a pending placement');
 await evaluate('void([1,2,3].forEach(id=>UKS.choose(id,true)))');
 await viewport(1280,720);
 await propose('沿选区生成岩壁，高 256，起伏 64');
 ok(await evaluate("UKS.plan?.spatial?.request.fit===true && UKS.plan.spatial.placements.length===1 && UKS.plan.spatial.placements[0].width===576")&&await stable(),'default panel wording also fits the entire selection in the bottom prompt');
 await click('#bcancel');
 const corridor='沿选中路线两侧生成岩壁，高 256，起伏 64，预留 80';
 await propose(corridor);
 ok(await evaluate("UKS.plan?.spatial?.placements.length===2 && ['front','back'].every(side=>UKS.plan.spatial.placements.some(p=>p.side===side))"),'two sides follow the long X axis of the selected route');
 ok(await evaluate('UKS.plan.spatial.protected===4 && UKS.plan.spatial.links===3'),'all four pads and three links contribute protected space');
 ok(await coords()&&await stable()&&await collisionFree(),'two finite offsets and zero intersections with the map');
 ok(await evaluate("(()=>{const a=Build.bounds(UKS.selected());return UKS.plan.items.every(it=>it.g.hi[1]<=a.lo[1]-80+1e-4||it.g.lo[1]>=a.hi[1]+80-1e-4)})()"),'every wall brush lies at least 80 units outside the selected corridor');
 ok(await evaluate("(()=>{const a=Build.bounds(UKS.selected());return [1,-1].every(sign=>{const row=UKS.plan.items.filter(it=>(it.g.center[1]-a.center[1])*sign>0);if(!row.length)return false;const r=Build.bounds(row);return r.lo[0]<=a.lo[0]+1e-4&&r.hi[0]>=a.hi[0]-1e-4})})()"),'automatically sized walls span the full four-pad route');
 await snapshot('07-corridor');
 await evaluate('void(window.__expected=UKS.plan.blocks.map(a=>JSON.stringify(a)),window.__pads=UKS.items.map(it=>JSON.stringify(it.lines)))');
 await click('#baccept');
 ok(await evaluate('!UKS.plan && UKS.items.length===window.__count+window.__expected.length && UKS.selected().length===window.__expected.length'),'both sides are committed together and the new objects selected');
 ok(await evaluate('window.__pads.every((v,i)=>v===JSON.stringify(UKS.items[i].lines))&&window.__expected.every((v,i)=>v===JSON.stringify(UKS.items[i+window.__count].lines))'),'unchanged original pads and exact preview geometry after apply');
 await snapshot('08-applied');
 await click('#bundo');
 ok(await stable()&&await evaluate('UKS.selected().length===4'),'single undo restores the project and selection byte for byte');
 await click('#bredo');ok(await evaluate('UKS.items.length===window.__count+window.__expected.length'),'redo restores both walls');
 await click('#bundo');ok(await stable(),'second undo remains lossless');
 await propose('在选中跳台左侧生成地形，宽 256，深 192，高 128，避开落脚点，预留 48');
 ok(await stable()&&await sideMatches('left',0,-1,48)&&await collisionFree(),'terrain honors selected side and clearance');
 await snapshot('09-terrain');
 await fill('#bprompt','其他指令');
 ok(await empty()&&!await visible('#baccept')&&await stable(),'editing the instruction clears a spatial preview');
 await propose('在选中跳台旁边放置石拱门，宽 256，高 192，预留 64');
 ok(await evaluate("UKS.plan?.spatial?.options.side==='auto' && UKS.plan.spatial.request.spec.kind==='arch' && UKS.plan.spatial.placements.length===1 && UKS.plan.spatial.placements[0].sideGap>=64")&&await collisionFree()&&await stable(),'automatic placement resolves a single free side for an arch');
 await snapshot('10-arch');
 await click('#bcancel');
 ok(await empty()&&await stable(),'cancelling auto placement leaves all four pads intact');
 ok(planPosts===0,'spatial generation makes no online planning requests');
 ok(failures.length===0,'no uncaught renderer exceptions');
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
