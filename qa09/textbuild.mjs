/*
 * Use Node 22+ to run: node qa09/textbuild.mjs [path-to-mac-runner]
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
const stage=fs.mkdtempSync(path.join(root,'textbuild-'));
const runner=path.join(stage,'runner');
const original=process.argv.slice(2).find(x=>!x.startsWith('--'))||path.resolve(root,'../maccheck/runner');
fs.copyFileSync(original,runner);
fs.chmodSync(runner,0o755);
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
   if(reply.method==='Page.javascriptDialogOpening')rpc('Page.handleJavaScriptDialog',{accept:false}).catch(()=>{});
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
const heights=()=>evaluate('UKS.plan?.items.map(it=>Math.round(it.g.hi[2]-window.__padZ))');
async function propose(text){
 await fill('#bprompt',text);
 await click('#bpreview');
 log('Input',text,'→',await evaluate("UKS.plan?.desc || $('bmsg').textContent"));
}
async function run(){
 log('Stage',stage);
 await startChrome();await viewport(1280,720);
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 ok(await evaluate("$('bengine').value==='local' && UKS.selected().length===1"),'offline planner on default sample with a single selected object');
 await evaluate('void(window.__baseline=UKS.project(),window.__padZ=UKS.selected()[0].g.hi[2],window.__count=UKS.items.length)');
 await propose('向右生成 6 级台阶，每级升高 4');
 assert.deepEqual(await heights(),[4,8,12,16,20,24]);
 ok(await stable()&&await visible('#baccept')&&await visible('#bcancel'),'six 4-unit rises previewed above pad without touching project');
 await snapshot('01-stairs');
 await click('#bcancel');
 ok(await empty()&&await stable(),'discard leaves original project unchanged');
 await propose('四个跳台，每跳下降16');
 assert.deepEqual(await heights(),[-16,-32,-48,-64]);
 ok(await stable()&&await visible('#baccept'),'Chinese count and descending platforms correctly previewed');
 await snapshot('02-descent');
 ok(await evaluate("UKS.plan.blocked && UKS.plan.warning.includes('#34')")&&await stable(),'the new geometry intersects LIDU solid #34');
 await click('#baccept');await waitOpen('#bmodal');
 ok(await stable()&&await evaluate("$('bactions').lastElementChild.textContent==='仍然应用'"),'explicit review is required before applying through a wall');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('!UKS.plan && UKS.items.length===window.__count+4 && UKS.selected().length===4 && UKS.project()!==window.__baseline'),'explicit apply adds and selects exactly four brushes');
 await click('#bundo');
 ok(await stable()&&await evaluate('UKS.items.length===window.__count'),'one undo restores original project byte for byte');
 await propose('向右生成八个跳台，净距 112');
 ok(await evaluate('UKS.plan?.items.length===8'),'Chinese numeral eight parsed');
 await fill('#bprompt','将第3个跳台抬高8');
 ok(await empty()&&!await visible('#baccept'),'editing a prompt invalidates the previous preview immediately');
 await click('#bpreview');
 ok(await empty()&&!await visible('#baccept')&&await stable(),'edit intent cannot append three new platforms');
 await snapshot('03-edit-intent');
 await propose('在岩壁中间开门洞');
 ok(await empty()&&!await visible('#baccept')&&await stable(),'unsupported door opening does not build a solid wall');
 await snapshot('04-unsupported');
 await propose('岩壁，宽 640，高 320，起伏 96');
 ok(await evaluate("UKS.plan?.blocked===true && $('bplaninfo').dataset.kind==='warn'")&&await stable(),'the wall over the selected landing centre triggers an obstruction warning');
 await snapshot('04b-landing-warning');
 await click('#baccept');await waitOpen('#bmodal');
 ok(await stable()&&await visible('#bactions button:first-child')&&await visible('#bactions button:last-child'),'blocked preview cannot apply without a second decision');
 await snapshot('04c-landing-confirm');
 await click('#bactions button:first-child');await waitOpen('#bmodal',false);
 ok(await stable()&&!await empty()&&await visible('#bcancel'),'return to preview retains pending geometry without applying it');
 await click('#bcancel');
 ok(await empty()&&await stable(),'discarding the obstructed preview preserves the underlying map');
 await propose('地形，宽 640，深 448，高 512，起伏 96');
 ok(await evaluate('Math.abs(Math.max(...UKS.plan.items.map(i=>i.g.hi[2]))-window.__padZ-512)<1e-4')&&await stable(),'requested terrain height reaches exactly 512 above the local base');
 await snapshot('04d-terrain');
 await click('#bcancel');
 await propose('三级台阶，每级升 16，间距 32');
 ok(await evaluate('UKS.plan?.items.length===3 && UKS.plan.items.slice(1).every((item,i)=>item.g.lo[0]-UKS.plan.items[i].g.hi[0]===32)'),'explicit staircase gap changes geometry');
 await click('#bcancel');
 await propose('四个跳台，深 64，厚 32，每跳升 0');
 ok(await evaluate('UKS.plan?.items.length===4 && UKS.plan.items.every(it=>it.g.size[2]===32&&it.g.size[1]===64&&it.g.hi[2]===window.__padZ)'),'platform thickness and depth are distinct, zero rise stays level');
 await click('#bcancel');
 await click('#blayout');await waitOpen('#bmodal');
 ok(await evaluate("$('blayoutMode').value==='local'"),'combination starts offline');
 const first='向右 6 级台阶，每级升高 4 @ 0 0 0';
 await fill('#blayoutText',first+'\n在岩壁中间开门洞 @ 0 224 0');
 await click('#blayoutPreview');
 const err=await evaluate("$('berror').textContent");
 log('Row validation',err);
 ok(await isOpen('#bmodal')&&/(?:第\s*2\s*[行组]|[行组]\s*2)/.test(err)&&await empty()&&await stable(),'invalid second row reports its position, no partial preview or edit');
 await snapshot('05-row-error');
 await fill('#blayoutText',first+'\n四个跳台，每跳下降16 @ 0 224 0');
 await click('#blayoutPreview');await waitOpen('#bmodal',false);
 assert.deepEqual(await heights(),[4,8,12,16,20,24,-16,-32,-48,-64]);
 ok(await stable()&&await visible('#baccept'),'two-row combination uses the same parser');
 ok(await evaluate('Math.abs(UKS.plan.items[6].g.center[1]-UKS.plan.items[0].g.center[1]-224)<=1'),'second row uses an explicit offset from the original selection');
 await snapshot('06-combination');
 ok(await evaluate("UKS.plan.blocked && UKS.plan.warning.includes('#34')")&&await stable(),'the new geometry intersects LIDU solid #34');
 await click('#baccept');await waitOpen('#bmodal');
 ok(await stable()&&await evaluate("$('bactions').lastElementChild.textContent==='仍然应用'"),'explicit review is required before applying through a wall');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('UKS.items.length===window.__count+10 && !UKS.plan'),'combination adds all ten objects together');
 await click('#bundo');
 ok(await stable(),'combination is undone as one change');
 // The route editor ships with the very same BHOP example. Replace it first
 // so the assertion below cannot pass if the transfer button merely switches tabs.
 await click('#bclassic');await fill('#prompt','7 跳，攀爬，台宽 96');
 await evaluate('void(window.__oldRoute=scene.text)');
 await click('#breturn');
 const route='10 跳，BHOP，台宽 72，净距 96，交错，岩壁';
 await propose(route);
 ok(await empty()&&!await visible('#baccept')&&await visible('#bplanRoute')&&await stable(),'a BHOP route with rock scenery offers a route hand-off, not a lone wall');
 await snapshot('07-route-offer');
 await viewport(1024,640);
 ok(await visible('#bplanRoute'),'route hand-off remains reachable at 1024 by 640');
 await snapshot('08-compact-route');
 await viewport(1280,720);await click('#bplanRoute');
 ok(await evaluate("!$('classic').hidden && $('bench').hidden && $('prompt').value.normalize('NFKC')==="+JSON.stringify(route.normalize('NFKC'))+" && scene.text===window.__oldRoute")&&await stable(),'hand-off transfers only the prompt and does not replace either scene');
 await snapshot('09-route-prompt');
 await click('#undo');
 ok(await evaluate("$('prompt').value==='7 跳，攀爬，台宽 96' && scene.text===window.__oldRoute"),'undo restores the previous ungenerated route prompt');
 await click('#redo');
 ok(await evaluate("$('prompt').value==="+JSON.stringify(route)+" && scene.text===window.__oldRoute"),'redo restores the transferred prompt without generating');
 await click('#generate');
 ok(await evaluate("valid && st.mode==='draft' && st.draft.route.length===12 && scene.entities.filter(e=>e.attrs.classname==='func_door').length===10"),'route page generates ten moving platforms after explicit confirmation');
 ok(await evaluate("st.draft.route.slice(1,-1).every(p=>p.w===72 && p.type==='bhop') && st.draft.rock")&&await stable(),'route width, rock and BHOP coexist without overwriting the main map');
 await snapshot('10-route-generated');
 await click('#breturn');
 ok(await empty()&&await stable()&&await visible('#bpreview'),'return to the editor preserves the sample');
 await propose('四跳 BHOP 和六跳 Slide');
 ok(await empty()&&!await visible('#bplanRoute')&&await stable(),'mixed segments do not silently fall back to a single route');
 await propose('6级台阶，每级升高4');
 await evaluate("void($('blevel').dispatchEvent(new Event('input')))");
 ok(await empty()&&!await visible('#baccept')&&await stable(),'editing the base plane invalidates the previous preview');
 await fill('#bprompt','八个跳台');
 await evaluate("void($('bprompt').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Enter',isComposing:true})))");
 ok(await empty()&&await stable(),'IME candidate confirmation never submits the instruction');
 ok(failures.length===0,'no uncaught renderer exceptions');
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
