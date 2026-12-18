/*
 * Use Node 22+ to run: node qa09/refine.mjs [path-to-mac-runner]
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
const stage=fs.mkdtempSync(path.join(root,'refine-'));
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
const capture=()=>evaluate('void(window.__baseline=UKS.project())');
const collisionFree=()=>evaluate('!!UKS.plan && SpatialIndex.create(UKS.items).hits(UKS.plan.items).length===0');
const planReport=()=>evaluate("JSON.stringify({profile:UKS.plan?.landscape?.spec.profile,placements:UKS.plan?.spatial?.placements.map(x=>[x.side,x.offset]),total:UKS.plan?.items.length,note:$('bplaninfo').innerText,error:$('brefineError')?.innerText,modal:$('berror').innerText,status:$('bmsg').textContent})");
async function propose(text){
 await fill('#bprompt',text);
 await click('#bpreview');
 log('Input',text,'→',await planReport());
}
async function newProject(){
 await click('#bnew');await waitOpen('#bmodal');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('UKS.selected().length===0&&UKS.items.length===0&&!UKS.plan'),'new project opens without a selection or geometry');
 await capture();
}
// Use --selection for a short focused smoke test without the terrain scenarios.
async function selectionGeometry(){
 await viewport(1024,640);
 const prompt=async(text,main=false)=>{
  const box=main?'bprompt':'brefineInput',button=main?'bpreview':'brefineRun';
  await evaluate("void($('"+box+"').value="+JSON.stringify(text)+")");
  await evaluate("void($('"+button+"').click())");
  log('INPUT',text,await planReport());
 };
 const button=async s=>evaluate("void($('"+s+"').click())");
 await prompt('向前 2 个跳台，宽 64，深 64，每跳升 8，净距 64',true);
 await button('baccept');
 ok(await evaluate('UKS.items.length===2&&UKS.selected().length===2'),'made two brush selection');
 await evaluate("void(document.dispatchEvent(new KeyboardEvent('keydown',{key:'g',code:'KeyG',ctrlKey:true,bubbles:true})))");
 ok(await evaluate('UKS.meta.groups.length===1'),'grouped pads');
 await capture();
 await evaluate("void($('bengine').value='online')");
 await prompt('把选中的跳台加厚 16，保持顶部高度不变。',true);
 ok(await stable()&&await evaluate("UKS.plan?.slots.length===2&&UKS.plan.boxes.every(g=>g.size[2]===40)&&UKS.plan.boxes.map(g=>g.hi[2]).join(',')==='8,16'"),'main prompt local edit bypasses planning API');
 await prompt('把这几块板子的顶面统一对齐。');
 ok(await stable()&&await evaluate('UKS.plan.boxes.every(g=>g.hi[2]===8)'),'align keeps size');
 await prompt('沿 X 轴等距复制 8 个，间隔 128。');
 ok(await stable()&&await evaluate("UKS.plan.slots.length===18&&$('bplanDetail').textContent.includes('净距 64')"),'array count and spacing');
 ok(await visible('#baccept')&&await visible('#brefineRun'),'compact preview controls visible');
 await shot('07-selected-array');
 await prompt('把选中的墙体向内挖空，壁厚 16。');
 ok(await stable()&&await evaluate("UKS.plan.blocks.length===108&&!UKS.plan.blocked"),'inward shell no external collision');
 await prompt('第 3 个抬高 16');
 ok(await stable()&&await evaluate("UKS.plan.boxes[2].hi[2]===24&&UKS.plan.boxes[3].hi[2]===8"),'single shell keeps ordinal');
 await prompt('沿 X 轴复制 2 个，间隔 2');
 ok(await stable()&&await evaluate("!$('brefineError').hidden&&UKS.plan.slots.length===18"),'reject overlapping copies');
 await button('brefineUndo');await button('brefineRedo');
 ok(await stable()&&await evaluate("UKS.plan.boxes[2].hi[2]===24"),'redo recovers preview');
 await button('baccept');
 log('Applied',await planReport());
 ok(await evaluate("!UKS.plan&&UKS.items.length===108&&UKS.selected().length===108"),'one batch committed');
 ok(await evaluate("UKS.meta.groups.length===9&&UKS.meta.groups.every(g=>g.members.length===12)"),'independent cloned groups');
 const after=await evaluate('UKS.project()');
 await button('bundo');ok(await stable(),'undo exact');
 await button('bredo');ok(after===await evaluate('UKS.project()'),'redo exact');
 await button('bundo');await button('brefineSelected');await prompt('沿 X 轴复制 2 组，净距 96');await button('bcancel');ok(await stable(),'discard leaves map unchanged');
 ok(!planPosts&&!failures.length,'no API and no exceptions')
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
 await newProject();
 if(process.argv.includes('--selection'))return selectionGeometry();
 const pads='向右 4 个跳台，宽 72，深 72，每跳升 0，净距 96';
 await propose(pads);
 ok(await stable()&&await evaluate('UKS.plan?.items.length===4'),'four platforms are previewed without editing the blank map');
 await checkControls('1280 × 720');
 const initial=await padState();
 await refine('把第3个跳台抬高16');
 const first=await padState();
 checkPads(initial,first,[0,0,16,0],'targeting the third platform');
 ok(await stable()&&await visible('#brefineUndo'),'the first edit belongs to preview history only');
 await refine('再抬高8',true);
 const second=await padState();
 checkPads(initial,second,[0,0,24,0],'Enter repeats the previous target');
 ok(await stable(),'two follow-ups leave the document byte-identical');
 await snapshot('01-pad-history');
 await click('#brefineHistory');await waitOpen('#bmodal');
 ok(await evaluate("document.querySelectorAll('#bmodal .refineLog button').length===3&&$('bmodal').innerText.includes('再抬高8')"),'history displays the initial proposal and both follow-ups');
 await snapshot('01b-history-list');
 await click('#bmodal .refineLog button:last-child');await waitOpen('#bmodal',false);
 ok((await padState()).raw===initial.raw&&await stable(),'clicking the initial history step recovers the untouched proposal');
 await click('#brefineHistory');await waitOpen('#bmodal');
 await click('#bmodal .refineLog button:first-child');await waitOpen('#bmodal',false);
 ok((await padState()).raw===second.raw&&await stable(),'clicking the newest history step returns to the targeted revision');
 await click('#brefineUndo');
 ok((await padState()).raw===first.raw&&await visible('#brefineRedo'),'preview undo recovers the first revision');
 await click('#brefineUndo');
 ok((await padState()).raw===initial.raw&&await stable(),'another preview undo recovers the original proposal');
 await click('#brefineRedo');
 ok((await padState()).raw===first.raw,'preview redo recovers the first revision exactly');
 await click('#brefineRedo');
 ok((await padState()).raw===second.raw&&await stable(),'preview redo recovers the second revision exactly');
 await refine('删除全部');
 ok(await hasError()&&await stable()&&(await padState()).raw===second.raw,'an unsupported command warns and retains the last valid proposal');
 await snapshot('02-unsupported');
 await click('#baccept');
 ok(await empty()&&await evaluate('UKS.items.length===4&&UKS.selected().length===4')&&await committed(second.raw),'apply commits exactly the four previewed pads, once');
 const committedPads=await evaluate('UKS.project()');
 await click('#bundo');
 ok(await stable()&&await evaluate('UKS.items.length===0'),'one document undo removes the entire chain');
 await click('#bredo');
 ok((await evaluate('UKS.project()'))===committedPads,'document redo returns to the exact applied result');
 await capture();

 // The inspector entry must edit the existing world brushes in place, including
 // when a new selection or cancellation invalidates an in-progress revision.
 ok(await visible('#brefineSelected'),'the selected pads expose a text editing entry');
 await click('#brefineSelected');
 ok(await visible('#brefineInput')&&await stable(),'editing existing pads opens without writing to the project');
 await fill('#brefineInput','第1个抬高32');
 await evaluate("void($('brefineInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true})))");
 ok((await padState()).raw===second.raw&&await stable(),'confirming an IME candidate does not change the selection');
 await refine('把第2到3个跳台抬高8');
 const changed=await padState();
 checkPads(second,changed,[0,8,8,0],'a range of existing pads');
 ok(await stable()&&await evaluate('!UKS.plan.blocked'),'replacement excludes the original pads from collision checks');
 await snapshot('03-selected-preview');
 await click('#baccept');
 ok(await empty()&&await evaluate('UKS.items.length===4')&&await committed(changed.raw),'applying a range replaces in place with no duplicate pads');
 await click('#bundo');
 ok(await stable()&&await evaluate('UKS.selected().length===4'),'document undo restores the original geometry and selection');
 await click('#brefineSelected');await refine('把第3个跳台抬高16');
 await refine('再抬高8');await click('#brefineUndo');
 await refine('再抬高4');
 checkPads(second,await padState(),[0,0,20,0],'a new edit after preview undo');
 ok(!await visible('#brefineRedo')&&await stable(),'branching the draft drops the abandoned redo without changing the map');
 const branch=await padState();
 await fill('#brefineInput','抬高8');await click('#brefineScope');
 ok(await evaluate("$('brefineInput').value==='全部抬高8'"),'the scope chip explicitly targets every selected brush');
 await click('#brefineRun');const all=await padState();
 checkPads(branch,all,[8,8,8,8],'switching from the third pad to the full selection');
 await refine('第1个向右移168');
 ok(await hasError()&&await stable()&&(await padState()).raw===all.raw,'an exact overlap with the next selected brush is rejected without losing any edit');
 await click('#bcancel');
 ok(await stable()&&await empty()&&!await visible('#brefineInput'),'discarding the selected revision preserves the original pads');
 await click('#brefineSelected');await refine('把第3个跳台抬高16');
 await evaluate('void(UKS.choose(0))');
 ok(await stable()&&await empty()&&!await visible('#baccept')&&!await visible('#brefineInput'),'a selection change invalidates the pending replacement and its controls');
 await evaluate('void([1,2,3].forEach(id=>UKS.choose(id,true)))');

 // Compare each side using the generated world-space solids, independently of
 // the plan's parameter display and the order of the two placement records.
 await viewport(1024,640);
 const corridor='沿选中路线两侧生成层状岩壁，高 256，起伏 64，预留 80';
 await propose(corridor);
 ok(await stable()&&await collisionFree()&&await evaluate("UKS.plan?.spatial?.placements.length===2&&['front','back'].every(side=>UKS.plan.spatial.placements.some(p=>p.side===side&&p.sideGap>=80))"),'paired cliffs clear the selected route on +Y and −Y');
 await checkControls('1024 × 640');
 const pair=await walls();
 ok(pair.front.height===256&&pair.back.height===256,'both original cliffs are 256 units tall');
 await refine('只改前方');
 ok((await walls()).raw===pair.raw&&await evaluate("UKS.plan.scope.target==='front'&&$('brefineScope').textContent==='前方'"),'a scope-only instruction changes the target without changing the walls');
 await refine('再高一点');
 ok((await walls()).front.height===272&&(await walls()).back.raw===pair.back.raw&&await stable(),'a one-sided follow-up raises only the chosen wall by 16 units');
 await click('#brefineUndo');await click('#brefineUndo');
 ok((await walls()).raw===pair.raw&&await evaluate("!UKS.plan.scope"),'undo restores the initial geometry and scope');
 await refine('只把前方岩壁加高64');
 const raised=await walls();
 ok(raised.front.height===320&&raised.back.raw===pair.back.raw,'only the +Y cliff grows, preserving the −Y wall byte for byte');
 ok(await stable()&&await collisionFree()&&raised.clear,'the edited pair remains at least 80 units from the unchanged route');
 await snapshot('04-compact-wall');
 await refine('再压低16');
 const lowered=await walls();
 ok(lowered.front.height===304&&lowered.back.raw===pair.back.raw&&lowered.clear,'a relative follow-up still addresses only the +Y wall');
 ok(await collisionFree()&&await stable()&&await visible('#brefineUndo'),'the compact preview has a reachable undo and no route overlap');
 await click('#brefineUndo');
 ok((await walls()).raw===raised.raw,'undo restores both sides of the asymmetric pair exactly');
 await click('#brefineRedo');
 ok((await walls()).raw===lowered.raw,'redo restores the relative wall adjustment exactly');
 await click('#baccept');
 ok(await evaluate('JSON.stringify(UKS.items.slice(0,4).map(i=>i.lines))')===second.raw&&await evaluate('JSON.stringify(UKS.items.slice(4).map(i=>i.lines))')===lowered.raw,'applying the edited pair leaves every original route brush intact');
 await evaluate("void(window.__paired=UKS.project(),UKS.importContent([{name:'walls.uks.json',bytes:new TextEncoder().encode(window.__paired)}],true),UKS.choose(4))");
 ok(await visible('#blandEdit')&&await evaluate("UKS.meta.landscapes[0].variants.front.spec.height===304&&UKS.meta.landscapes[0].variants.back.spec.height===256"),'the saved UKS document reopens with two distinct wall recipes');
 await click('#blandEdit');await waitOpen('#bmodal');
 ok(await visible('#blandSwitch')&&await evaluate("+$('blandHeight').value===304&&$('blandSide').value==='front'"),'the first side is editable in the compact workshop');
 await snapshot('04b-two-sided-workshop');
 await click('#blandSwitch');await waitOpen('#bmodal');
 ok(await evaluate("+$('blandHeight').value===256&&$('blandSide').value==='back'"),'switching sides reopens the original untouched wall settings');
 await click('#blandRun');await waitOpen('#bmodal',false);
 ok((await evaluate('JSON.stringify(UKS.plan.blocks)'))===lowered.raw&&await evaluate('!UKS.plan.blocked'),'both wall geometries survive a .uks.json round trip and workshop edit');
 await click('#bcancel');await click('#bundo');
 ok(await evaluate('UKS.project()===window.__paired'),'undoing import restores the original applied wall project');
 await click('#bundo');
 ok(await stable(),'undo restores the pre-wall project byte for byte');

 await viewport(1280,720);
 await newProject();
 const peak='山峰，宽 768，深 576，高 320，网格 96，中央留 192×192 的落脚平台，平台高 256';
 await propose(peak);
 const mountain=await terrain();
 ok(mountain.pinned===9&&mountain.platform&&await stable(),'the generated 192 × 192 landing at Z 256 has nine pinned heights');
 await refine('起伏改成128');
 const sculpted=await terrain();
 ok(sculpted.amplitude===128&&sculpted.raw!==mountain.raw&&sculpted.edits===mountain.edits&&sculpted.platform,'changing relief regenerates terrain while preserving every pinned landing point');
 await refine('网格改成64');
 const rejected=await terrain();
 ok(await hasError()&&rejected.raw===sculpted.raw&&rejected.edits===sculpted.edits&&rejected.step===96&&await stable(),'a grid change that would erase pins leaves the prior revision intact');
 await snapshot('05-protected-platform');
 await click('#baccept');
 ok(await committed(sculpted.raw)&&await empty(),'the last valid terrain revision remains applicable');
 await evaluate('void(UKS.choose(0))');await capture();
 ok(await visible('#blandEdit'),'one applied terrain member can reopen the full recipe');
 await click('#blandEdit');await waitOpen('#bmodal');
 ok(await evaluate("+$('blandAmplitude').value===128&&+$('blandStep').value===96"),'the workshop reopens with the valid refined settings');
 await click('#blandRun');await waitOpen('#bmodal',false);
 ok((await terrain()).raw===sculpted.raw&&await stable(),'reopening an applied recipe previews the same geometry');
 await refine('起伏改成64');
 const replacement=await terrain();
 ok(await stable()&&replacement.amplitude===64&&replacement.raw!==sculpted.raw&&replacement.edits===sculpted.edits&&replacement.platform,'text editing an existing terrain keeps its landing and leaves the project untouched');
 await snapshot('06-replacement');
 await click('#baccept');
 ok(await empty()&&await committed(replacement.raw),'terrain replacement writes only the previewed solids with no duplicates');
 await click('#bundo');
 ok(await stable(),'one undo restores the previous terrain and its saved recipe');
 await click('#blandEdit');await waitOpen('#bmodal');
 await click('#blandRun');await waitOpen('#bmodal',false);
 await refine('起伏改成80');
 await fill('#bprompt','新的建造指令');
 ok(await stable()&&await empty()&&!await visible('#baccept')&&!await visible('#brefineInput'),'changing the original prompt invalidates all pending revisions');
 ok(planPosts===0,'all local follow-ups send zero planning requests');
 ok(failures.length===0,'the renderer reports no uncaught exceptions');
}
async function checkControls(size){
 for(const selector of ['#brefineInput','#brefineRun','#brefineScope','#brefineHistory','#baccept','#bcancel'])
  ok(await visible(selector),size+' keeps '+selector+' clickable in the viewport');
}
async function refine(text,enter=false){
 await fill('#brefineInput',text);
 if(enter){
  for(const type of ['keyDown','keyUp'])await rpc('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await delay(140);
 }else await click('#brefineRun');
 log('Follow-up',text,'→',await planReport());
}
const hasError=async()=>await visible('#brefineError')&&await evaluate("!!$('brefineError').textContent.trim()");
const committed=async raw=>(await evaluate('JSON.stringify(UKS.items.map(i=>i.lines))'))===raw;
const padState=()=>evaluate('({tops:UKS.plan.items.map(i=>i.g.hi[2]),raw:JSON.stringify(UKS.plan.blocks)})');
function checkPads(original,next,delta,label){
 const old=JSON.parse(original.raw),current=JSON.parse(next.raw);
 ok(next.tops.length===delta.length&&delta.every((d,i)=>Math.abs(next.tops[i]-original.tops[i]-d)<.001),label+' changes the requested elevations');
 ok(current.length===old.length&&delta.every((d,i)=>(JSON.stringify(old[i])===JSON.stringify(current[i]))===(d===0)),label+' preserves the exact brushes outside the target');
}
const walls=()=>evaluate(`(()=>{
 const a=Build.bounds(UKS.selected()),p=UKS.plan;
 const part=sign=>{
  const items=p.items.filter(i=>sign*(i.g.center[1]-a.center[1])>0);
  return {raw:JSON.stringify(items.map(i=>i.lines)),height:Math.round(Build.bounds(items).size[2]*1000)/1000};
 };
 return {front:part(1),back:part(-1),raw:JSON.stringify(p.blocks),clear:p.items.every(i=>i.g.hi[1]<=a.lo[1]-79.9999||i.g.lo[1]>=a.hi[1]+79.9999)};
})()`);
const terrain=()=>evaluate(`(()=>{
 const p=UKS.plan,s=p.landscape.spec;
 return {raw:JSON.stringify(p.blocks),edits:JSON.stringify(s.edits),pinned:Object.keys(s.edits).length,step:s.step,amplitude:s.amplitude,
 platform:p.items.some(it=>it.g.fs[0].n[2]>.99999&&Math.abs(it.g.hi[2]-256)<1e-5&&it.g.size[0]>=191.999&&it.g.size[1]>=191.999)};
})()`);
try{await run();log('PASS TOTAL',checkpoint)}catch(e){
 log('FAILED',e.stack);if(failures.length)log('Uncaught errors',JSON.stringify(failures));
 if(session)try{log('Last state',await planReport());await shot('failure')}catch{}process.exitCode=1;
}finally{
 if(chrome){try{await rpc('Browser.close',{},true)}catch{}await stopProc(chrome)}
 if(server)await stopProc(server);
}
// Chrome helper descendants may retain inherited pipes after Browser.close.
process.exit(process.exitCode || 0);
