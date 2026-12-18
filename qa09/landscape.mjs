/*
 * Use Node 22+ to run: node qa09/landscape.mjs [path-to-mac-runner]
 * A copied executable and fresh Chrome profile stay isolated under qa09/.
 * No extra packages, live API traffic, real game install, or CDP TCP port.
 */
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {once} from 'node:events';
const root=path.dirname(fileURLToPath(import.meta.url));
const {productName,version,edition}=JSON.parse(fs.readFileSync(path.join(root,'../desktop/package.json'),'utf8'));
const stage=fs.mkdtempSync(path.join(root,'landscape-'));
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
const stable=()=>evaluate('UKS.project()===window.__baseline');
const empty=()=>evaluate('!UKS.plan');
const capture=()=>evaluate('void(window.__baseline=UKS.project(),window.__count=UKS.items.length)');
const collisionFree=()=>evaluate('!!UKS.plan && SpatialIndex.create(UKS.items).hits(UKS.plan.items).length===0');
const planReport=()=>evaluate("JSON.stringify({profile:UKS.plan?.landscape?.spec.profile,placements:UKS.plan?.spatial?.placements.map(x=>[x.side,x.offset]),total:UKS.plan?.items.length,note:$('bplaninfo').innerText,error:$('berror').innerText})");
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
const hasProfile=profile=>evaluate("UKS.plan?.landscape?.spec.profile==="+JSON.stringify(profile)+" && UKS.plan.items.length>0 && UKS.plan.items.length===UKS.plan.blocks.length");
const isError=()=>evaluate("!UKS.plan && $('bplaninfo').dataset.kind==='error' && $('bplanDetail').textContent.trim().length>0 && !$('bplaninfo').hidden");
const fields=['Profile','Width','Depth','Height','Step','Seed','Canvas','Run','Random','Undo','Redo','Brush','Radius','Strength','Target'];
const profiles=['peak','ridge','valley','mesa','hills','layered','broken'];
const brushes=['orbit','raise','lower','flatten','smooth','restore'];
const listOptions=id=>evaluate("[...$("+JSON.stringify(id)+").options].map(o=>o.value)");
async function canvasDigest(){
 // Test exactly the visible drawing after the cursor has left the canvas, without
 // keeping a CDP handle to any application-owned state.
 await parked();await delay(120);
 const box=await evaluate("(()=>{const r=$('blandCanvas').getBoundingClientRect();return {x:Math.ceil(r.x),y:Math.ceil(r.y),width:Math.floor(r.width)-1,height:Math.floor(r.height)-1,scale:1}})()");
 const snap=await rpc('Page.captureScreenshot',{format:'png',fromSurface:true,clip:box});
 return createHash('sha256').update(snap.data).digest('hex');
}
async function stroke(dx,dy){
 const point=await evaluate("(()=>{const r=$('blandCanvas').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
 const step=(type,x,y,button,buttons)=>rpc('Input.dispatchMouseEvent',{type,x,y,button,buttons,clickCount:type==='mouseMoved'?0:1});
 await step('mouseMoved',point.x,point.y,'none',0);
 await step('mousePressed',point.x,point.y,'left',1);
 for(let i=1;i<=6;i++)await step('mouseMoved',point.x+dx*i/6,point.y+dy*i/6,'left',1);
 await step('mouseReleased',point.x+dx,point.y+dy,'left',0);
 await parked();await delay(130);
}
async function closePanel(){
 await click('#bmodal [data-dismiss]');await waitOpen('#bmodal',false);
}
async function openPanel(button='#blandscape'){
 await click(button);await waitOpen('#bmodal');
 const absent=await evaluate("("+JSON.stringify(fields)+").filter(k=>!$('bland'+k))");
 ok(!absent.length,'workshop controls present (missing: '+absent.join(', ')+')');
 ok(await evaluate("$('bmodal').scrollWidth<=$('bmodal').clientWidth+1"),'workshop fits the window horizontally');
 for(const key of ['Profile','Canvas','Run','Brush'])ok(await visible('#bland'+key),'visible workshop control: '+key);
}
async function previewPanel(){
 await click('#blandRun');
 log('Preview',await planReport());
 await waitOpen('#bmodal',false);
}
async function newProject(){
 await click('#bnew');await waitOpen('#bmodal');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('UKS.selected().length===0&&UKS.items.length===0&&!UKS.plan'),'new project opens without a selection or geometry');
 await capture();
}
async function run(){
 log('Stage',stage);
 await startChrome();await viewport(1280,720);
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 ok(await evaluate("document.querySelector('#welcomeDialog .version')?.innerText.trim()")==='V'+[version,edition].filter(Boolean).join(' '),'welcome identifies V'+version);
 await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 ok(await evaluate('document.title')===productName+' V'+[version,edition].filter(Boolean).join(' '),'the page title matches the desktop release');
 ok(await evaluate("UKS.version==='"+version+"' && JSON.parse(UKS.project()).schemaVersion===2 && JSON.parse(UKS.project()).appVersion==='"+version+"'"),'V'+version+' keeps project schema 2');
 ok(await evaluate("$('bengine').value==='local' && UKS.selected().length===1 && UKS.selected()[0].cls==='func_door'"),'starts offline on the LIDU moving platform');
 await capture();
 ok(await visible('#blandscape'),'workshop is reachable from the editor toolbar');
 await openPanel();await snapshot('01-toolbar');
 const styles=await listOptions('blandProfile'),tools=await listOptions('blandBrush');
 ok(profiles.every(x=>styles.includes(x)),'all seven terrain and cliff profiles are offered');
 ok(brushes.every(x=>tools.includes(x)),'orbit, sculpting and restoration tools are available');
 await closePanel();
 ok(await stable()&&await empty(),'opening and closing the workshop does not edit the sample');
 await newProject();
 const peak='生成一座山峰，宽 768，深 576，高 320，起伏 96，网格 96，种子 47';
 await propose(peak+'，中央留 192×192 的落脚平台，平台高 256');
 ok(await hasProfile('peak')&&await stable()&&await evaluate("UKS.plan.items.some(it=>it.g.fs[0].n[2]>.99999&&Math.abs(it.g.hi[2]-256)<1e-5&&it.g.size[0]>=191.999&&it.g.size[1]>=191.999)"),'center landing is a flat 192 by 192 surface at height 256');
 ok(await evaluate("$('bplanDetail').textContent.includes('192 × 192') && Object.keys(UKS.plan.landscape.spec.edits).length===9"),'a center platform pins nine points and reports its real dimensions');
 await snapshot('01b-platform');await click('#bcancel');
 await propose(peak);
 ok(await hasProfile('peak')&&await stable(),'peak request produces a non-destructive landscape preview');
 ok(await evaluate("(()=>{const s=UKS.plan.landscape.spec;return s.width===768&&s.depth===576&&s.height===320&&s.step===96&&s.amplitude===96&&s.seed===47})()"),'the request keeps dimensions, relief, spacing and seed');
 ok(await evaluate("Build.bounds(UKS.plan.items).size.every((v,i)=>Math.abs(v-[768,576,320][i])<.001)"),'actual peak geometry matches all three requested dimensions');
 ok(await visible('#blandAdjust')&&await visible('#baccept')&&await visible('#bcancel'),'preview supports adjusting, applying and cancelling');
 await evaluate('void(window.__firstPeak=JSON.stringify(UKS.plan.blocks))');
 await snapshot('02-peak');
 await openPanel('#blandAdjust');
 ok(await evaluate("$('blandProfile').value==='peak'&&+$('blandWidth').value===768&&+$('blandDepth').value===576&&+$('blandHeight').value===320&&+$('blandSeed').value===47&&+$('blandStep').value===96"),'workshop reopens with the parsed peak settings');
 await snapshot('03-peak-editor');
 ok(await evaluate("$('blandBrush').value==='orbit'"),'workshop starts with orbit navigation');
 const view=await canvasDigest();await stroke(72,34);
 ok((await canvasDigest())!==view&&await stable(),'orbit rotates the preview without editing the project');
 await setValue('blandBrush','flatten');await setValue('blandRadius',1);await setValue('blandTarget',112);
 ok(await visible('#blandRadius')&&await visible('#blandTarget'),'flatten exposes brush radius and a target value');
 const fresh=await canvasDigest();
 await click('#blandCanvas');
 const pressed=await canvasDigest();
 ok(pressed!==fresh&&await stable()&&await visible('#blandUndo'),'clicking the centre flattens the terrain in the workshop only');
 await snapshot('04-painted');
 await click('#blandUndo');
 ok((await canvasDigest())===fresh&&await visible('#blandRedo'),'workshop undo restores the unpainted surface');
 await click('#blandRedo');
 ok((await canvasDigest())===pressed&&await stable(),'workshop redo restores the painted surface without editing the map');
 await setValue('blandBrush','lower');await setValue('blandStrength',24);
 const beforeDrag=await canvasDigest();await stroke(90,-55);
 ok((await canvasDigest())!==beforeDrag&&await stable(),'dragging the lower brush paints a continuous stroke');
 await click('#blandUndo');
 ok((await canvasDigest())===beforeDrag,'one undo removes the entire drag, preserving the previous flatten stroke');
 await setValue('blandBrush','flatten');
 await click('#blandRandom');
 ok(await evaluate("+$('blandSeed').value!==47")&&(await canvasDigest())!==pressed,'changing the seed regenerates the relief');
 await setValue('blandSeed',2576);
 await setValue('blandSeed',47);
 ok((await canvasDigest())===pressed,'returning to the same seed preserves the sculpted heights');
 await previewPanel();
 ok(await hasProfile('peak')&&await stable(),'the workshop produces a new preview before applying');
 ok(await evaluate("JSON.stringify(UKS.plan.blocks)!==window.__firstPeak && Object.values(UKS.plan.landscape.spec.edits||{}).includes(112)"),'the flattened target reaches the actual generated brushes');
 await evaluate("void(window.__painted=JSON.stringify(UKS.plan.blocks))");
 await openPanel('#blandAdjust');await closePanel();
 ok(await stable()&&await evaluate("JSON.stringify(UKS.plan.blocks)===window.__painted"),'closing adjustment without confirming preserves the painted preview');
 await click('#baccept');
 ok(await evaluate('!UKS.plan && UKS.items.length>0 && UKS.items.length===UKS.selected().length && JSON.stringify(UKS.items.map(i=>i.lines))===window.__painted'),'applying commits the exact preview as selected, editable brushes');
 await evaluate('void(window.__applied=UKS.project())');
 await snapshot('05-applied');
 await click('#bundo');ok(await stable()&&await evaluate('UKS.items.length===0'),'one undo removes the whole generated terrain');
 await click('#bredo');ok(await evaluate('UKS.project()===window.__applied'),'redo restores the complete painted project');
 // Reopen the applied recipe. No geometry should be appended or removed until
 // confirmation, and the replacement should not collide with its old version.
 ok(await visible('#blandEdit'),'the inspector offers reshaping for the applied terrain');
 await openPanel('#blandEdit');
 ok(await evaluate("$('blandProfile').value==='peak' && +$('blandSeed').value===47"),'reshaping restores the profile and original seed');
 await setValue('blandSeed',53);
 await snapshot('05b-reshape');
 await previewPanel();
 ok(await hasProfile('peak')&&await evaluate("UKS.project()===window.__applied && !UKS.plan.blocked && UKS.plan.landscape.spec.seed===53"),'replacement is previewed without writing to or colliding with the old terrain');
 ok(await evaluate("Object.values(UKS.plan.landscape.spec.edits||{}).includes(112) && JSON.stringify(UKS.plan.blocks)!==window.__painted"),'changing the seed preserves sculpted heights while regenerating the other points');
 await evaluate("void(window.__reshaped=JSON.stringify(UKS.plan.blocks))");
 await click('#baccept');
 ok(await evaluate("!UKS.plan && UKS.project()!==window.__applied && JSON.stringify(UKS.items.map(i=>i.lines))===window.__reshaped"),'reshaping replaces all old brushes in place without leaving duplicates');
 await click('#bundo');
 ok(await evaluate("UKS.project()===window.__applied"),'one undo restores the complete previous geometry and recipe');
 // Rebuild a genuinely new document from the serialized UTF-8 project. Select
 // just one member of the terrain instead of retaining the old selection.
 await evaluate("void(UKS.importContent([{name:'peak.uks.json',bytes:new TextEncoder().encode(window.__applied)}],true),UKS.choose(0))");
 ok(await evaluate("JSON.stringify(UKS.items.map(i=>i.lines))===window.__painted")&&await visible('#blandEdit'),'a single terrain brush exposes the saved recipe after reopening the project');
 await evaluate("void(window.__reopened=UKS.project())");
 await openPanel('#blandEdit');
 ok(await evaluate("$('blandProfile').value==='peak' && +$('blandSeed').value===47 && +$('blandHeight').value===320"),'reloaded recipe recovers the original parameters');
 await previewPanel();
 ok(await hasProfile('peak')&&await evaluate("UKS.project()===window.__reopened && JSON.stringify(UKS.plan.blocks)===window.__painted && Object.values(UKS.plan.landscape.spec.edits||{}).includes(112)"),'a round-trip to .uks.json regenerates the exact painted terrain');
 await click('#bcancel');
 await evaluate('void(document.activeElement.blur())');
 for(const type of ['keyDown','keyUp'])await rpc('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
 await delay(180);
 ok(await evaluate('UKS.project()!==window.__reopened')&&!await visible('#blandEdit'),'manual brush edits detach the recipe to prevent accidental overwrite');
 await click('#bundo');
 ok(await evaluate('UKS.project()===window.__reopened')&&await visible('#blandEdit'),'undoing a manual change restores the saved terrain recipe');
 await click('#bundo');
 ok(await evaluate("UKS.project()===window.__applied"),'cancelling a reshape and undoing import preserve the original project');
 await click('#bundo');ok(await stable()&&await empty(),'undo leaves a clean project for the next terrain');
 await viewport(1024,640);
 ok(await visible('#blandscape')&&await visible('#bpreview'),'compact layout keeps editor and text entry points available');
 await openPanel();await snapshot('06-compact-editor');
 const rendered=new Set();
 for(const profile of profiles){
  await setValue('blandProfile',profile);
  rendered.add(await canvasDigest());
  if(profile==='broken')await snapshot('06b-compact-rock');
 }
 ok(rendered.size===profiles.length&&await stable(),'all seven profiles render distinct workshop previews without modifying the map');
 await closePanel();
 ok(await stable()&&await empty(),'cancelling on compact displays leaves the blank project intact');
 await propose('峡谷，宽 640，深 512，高 256，网格 64，种子 25');
 ok(await hasProfile('valley')&&await stable(),'valley is treated as a landscape profile on a clean project');
 ok(await evaluate("(()=>{const s=UKS.plan.landscape.spec;return s.width===640&&s.depth===512&&s.height===256&&s.seed===25&&s.step===64})()"),'valley dimensions and seed retained');
 ok(await visible('#blandAdjust')&&await visible('#baccept')&&await visible('#bcancel'),'compact preview controls all fit in the viewport');
 await snapshot('07-valley');
 await fill('#bprompt','其他指令');
 ok(await empty()&&await stable()&&!await visible('#baccept'),'changing the prompt invalidates the pending valley');
 await propose('生成一座山峰，宽 9000，高 256，种子 99');
 ok(await isError()&&await stable()&&!await visible('#baccept'),'an out-of-range width is rejected without producing a partial map');
 await viewport(1280,720);
 await propose('向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96');
 ok(await evaluate('UKS.plan?.items.length===4')&&await stable(),'ordinary platform construction remains available');
 await click('#baccept');
 ok(await evaluate('UKS.items.length===4&&UKS.selected().length===4'),'the newly created pads are selected');
 await capture();
 await click('#bspatial');await waitOpen('#bmodal');
 await fill('#bspaceText','层状岩壁，高256，起伏64');
 await setValue('bspaceSide','both');await setValue('bspaceGap',80);await click('#bspaceRun');await waitOpen('#bmodal',false);
 ok(await hasProfile('layered')&&await stable()&&await evaluate("UKS.plan.spatial.placements.every(p=>p.width===576&&p.sideGap>=80)"),'the space panel also resolves a terrain workshop profile');
 await click('#bcancel');
 const corridor='沿选中路线两侧生成层状岩壁，高 256，起伏 64，预留 80';
 await propose(corridor);
 ok(await hasProfile('layered')&&await stable()&&await collisionFree(),'layered walls use the existing spatial placement checks');
 ok(await evaluate("UKS.plan?.spatial?.placements.length===2&&['front','back'].every(side=>UKS.plan.spatial.placements.some(p=>p.side===side&&p.sideGap>=80))"),'both sides of the X-oriented selection keep the requested gap');
 ok(await evaluate("(()=>{const a=Build.bounds(UKS.selected());return UKS.plan.items.every(it=>it.g.hi[1]<=a.lo[1]-80+1e-4||it.g.lo[1]>=a.hi[1]+80-1e-4)})()"),'every new wall brush clears the selected route by at least 80 units');
 ok(await evaluate('UKS.plan.spatial.protected===4&&UKS.plan.spatial.links===3'),'protection includes four pads and three links');
 await snapshot('08-corridor');
 await evaluate('void(UKS.choose(0))');
 ok(await empty()&&!await visible('#baccept')&&await stable(),'selection changes invalidate the paired wall preview');
 await evaluate('void([1,2,3].forEach(id=>UKS.choose(id,true)))');
 await propose(corridor);
 await evaluate('void(window.__walls=JSON.stringify(UKS.plan.blocks),window.__pads=JSON.stringify(UKS.items.map(i=>i.lines)))');
 await click('#baccept');
 ok(await evaluate("!UKS.plan&&JSON.stringify(UKS.items.slice(0,4).map(i=>i.lines))===window.__pads&&JSON.stringify(UKS.items.slice(4).map(i=>i.lines))===window.__walls"),'committing the wall pair preserves the original pads and exact preview');
 await snapshot('09-corridor-applied');
 await evaluate('void(window.__paired=UKS.project())');
 await openPanel('#blandEdit');
 ok(await evaluate("$('blandProfile').value==='layered'"),'reshaping a pair restores its layered profile');
 await setValue('blandSeed',812);
 await previewPanel();
 ok(await evaluate("UKS.project()===window.__paired && UKS.plan.spatial?.placements.length===2 && !UKS.plan.blocked && UKS.plan.spatial.placements.every(p=>p.sideGap>=80)"),'paired replacement keeps both sides and route protection without colliding with itself');
 await click('#baccept');
 ok(await evaluate("JSON.stringify(UKS.items.slice(0,4).map(i=>i.lines))===window.__pads&&JSON.stringify(UKS.items.slice(4).map(i=>i.lines))!==window.__walls"),'reshaping a paired component preserves every selected route brush');
 await click('#bundo');
 ok(await evaluate('UKS.project()===window.__paired'),'undo restores the first pair and its recipe');
 await click('#bundo');
 ok(await stable()&&await evaluate('UKS.selected().length===4'),'one undo restores the four pads and selection byte for byte');
 ok(planPosts===0,'the workshop and profile-aware text construction send no planning requests');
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
