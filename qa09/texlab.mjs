/*
 * Use Node 22+ to run: node qa09/texlab.mjs [path-to-runner] [--tools-dir=/path/to/VHLT/bin]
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
const pricing=JSON.parse(fs.readFileSync(path.join(root,'../welcome.json'),'utf8')).apiPricing;
const stage=fs.mkdtempSync(path.join(root,'texlab-'));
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
let server,chrome,ws,seq=0,session,wire='',pending=new Map(),failures=[],checkpoint=0,aiPosts=0;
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
    if(method==='POST'&&/\/(plan|image)$/.test(u.pathname))aiPosts++;
   }
   if(reply.method==='Page.javascriptDialogOpening'){
    failures.push('Unexpected native prompt: '+reply.params.message.slice(0,140));
    rpc('Page.handleJavaScriptDialog',{accept:false}).catch(()=>{});
   }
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
async function key(key){
 const number={Escape:27,ArrowUp:38,ArrowDown:40,End:35,Home:36}[key];
 for(const type of ['rawKeyDown','keyUp'])await rpc('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:number,nativeVirtualKeyCode:number});
 await delay(100)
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
const capture=()=>evaluate('void(window.__baseline=UKS.project())');
async function newProject(){
 await click('#bnew');await waitOpen('#bmodal');
 await click('#bactions button:last-child');await waitOpen('#bmodal',false);
 ok(await evaluate('UKS.selected().length===0&&UKS.items.length===0&&!UKS.plan'),'new project opens without a selection or geometry');
 await capture();
}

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
// Mock vendor calls and the native save dialog before editor code loads.
// Requests contain synthetic textures only. No API key is ever created.
function installMocks(){
 const native=window.fetch.bind(window);
 const q=window.__texQA={ready:false,requests:[],confirmations:[],files:[],allow:false,replies:[]};
 window.confirm=text=>{q.confirmations.push(String(text));return q.allow};
 window.uksDesktop={save:async(name,bytes)=>{
  if(q.cancelSave)return {ok:false};
  q.files.push({name,bytes:bytes.slice()});return {ok:true}
 }};
 // An intentionally off-center design. The darker left side makes a poor
 // horizontal seam, so an edge blend has a measurable effect after indexing.
 q.make=(variant=0,w=720,h=400)=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),r=g.createLinearGradient(0,0,w,h*.45);
  const palette=[['#382217','#e5b577'],['#102232','#bce2e6'],['#4f5432','#f8e6b8'],['#37243b','#dfa9cb']][variant%4];
  r.addColorStop(0,palette[0]);r.addColorStop(1,palette[1]);g.fillStyle=r;g.fillRect(0,0,w,h);
  g.lineWidth=3;g.strokeStyle='#171b232f';g.fillStyle='#fffbec2e';
  for(let y=0,j=0;y<h;y+=52,j++)for(let x=(j%2?-57:0);x<w;x+=114){
   if((j+Math.floor(x/114))%3===0)g.fillRect(x,y,114,52);
   g.strokeRect(x,y,114,52);
  }
  g.fillStyle='#fff9d6';g.fillRect(w*.08,h*.06,w*.11,h*.12);
  return c
 };
 window.fetch=async(input,init)=>{
  const u=new URL(typeof input==='string'?input:input.url,location.href);
  if(u.origin!==location.origin)throw Error('Unexpected cross-origin request');
  if(u.pathname.endsWith('/plan'))throw Error('The texture workshop has no reason to send a planning request.');
  if(u.pathname.endsWith('/image')){
   const body=JSON.parse(init.body),img=body.image;
   const rec={keys:Object.keys(body),prompt:body.prompt,source:img?.slice(0,8),length:img?.length||0,revision:body.revision};
   const i=q.requests.push(rec);
   if(img){
    const pic=new Image();pic.src='data:image/png;base64,'+img;await pic.decode();
    rec.dim=[pic.naturalWidth,pic.naturalHeight]
   }
   const choice=q.replies.shift()||'ok';
   if(choice==='hold')await new Promise(resolve=>q.release=resolve);
   if(choice==='reject')return Response.json({OK:false,Detail:'测试模型暂时无法完成该张纹理。'});
   if(choice==='broken')return Response.json({image:btoa('not a png'),mime:'image/png'});
   return Response.json({image:q.make(i,352,352).toDataURL('image/png').split(',')[1],mime:'image/png'})
  }
  const response=await native(input,init);
  if(!u.pathname.endsWith('/providers')||!q.ready)return response;
  const data=await response.json();data.image.ready=true;data.image.source='session';
  return Response.json(data)
 };
 // Two independent decoders check the actual bytes handed to the save dialog.
 // Verify directory names, offsets and mip levels before calling the app reader.
 q.inspect=bytes=>{
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=n=>d.getUint32(n,true);
  const text=(i,n)=>new TextDecoder().decode(bytes.subarray(i,i+n)).split('\x00')[0];
  const must=(value,why)=>{if(!value)throw Error('Invalid WAD3 '+why)};
  must(text(0,4)==='WAD3','signature');const count=u(4),dir=u(8),names=new Set();
  must(count>0&&count<=1024&&dir+32*count<=bytes.length,'directory');
  const records=[];
  for(let i=0;i<count;i++){
   const p=dir+32*i,off=u(p),size=u(p+4),name=text(p+16,16),w=u(off+16),h=u(off+20);
   must(off>=12&&off+size<=dir&&size===u(p+8)&&bytes[p+12]===67&&!bytes[p+13],'lump '+i);
   must(name===text(off,16)&&/^[A-Z0-9_]{1,15}$/.test(name)&&name!==Studio.MARK&&!names.has(name),'texture name '+name);
   names.add(name);
   must([64,128,256,512].includes(w)&&[64,128,256,512].includes(h),'dimensions');
   let at=40;
   for(let m=0;m<4;m++){
    must(u(off+24+m*4)===at,'mipmap offset '+m);at+=w*h/(4**m)
   }
   must(at+770<=size&&d.getUint16(off+at,true)===256,'palette');
   const base=off+40,pal=off+at+2;
   const delta=(a,b)=>{
    let sum=0;for(let k=0;k<3;k++)sum+=Math.abs(bytes[pal+bytes[base+a]*3+k]-bytes[pal+bytes[base+b]*3+k]);
    return sum
   };
   let seam=0,hash=2166136261;
   for(let x=0;x<w;x++)seam+=delta(x,(h-1)*w+x);
   for(let y=0;y<h;y++)seam+=delta(y*w,y*w+w-1);
   for(let j=base;j<off+size;j++)hash=Math.imul(hash^bytes[j],16777619)>>>0;
   records.push({name,w,h,seam:seam/(3*(w+h)),hash})
  }
  const decoded=IO.readWAD(bytes);
  must(decoded.skipped===0&&decoded.items.length===count&&decoded.items.every((t,i)=>t.name===records[i].name&&t.w===records[i].w&&t.h===records[i].h),'round trip');
  return records
 };
 q.library=()=>{
  const lib=JSON.parse(UKS.project()).library;
  return lib?q.inspect(Uint8Array.from(atob(lib),c=>c.charCodeAt(0))):[]
 };
 q.last=()=>{const f=q.files.at(-1);return {name:f.name,entries:q.inspect(f.bytes)}};
}
const dlg='#btxDialog',row='#btxList .txItem';
const rows=()=>evaluate("document.querySelectorAll('#btxList .txItem').length");
const picked=()=>evaluate("document.querySelectorAll('#btxList .txItem input[type=checkbox]:checked').length");
const enabled=id=>evaluate('!$('+JSON.stringify(id)+').disabled');
const calls=()=>evaluate('__texQA.requests.length');
const saves=()=>evaluate('__texQA.files.length');
const library=()=>evaluate('__texQA.library()');
const accept=allow=>evaluate('void(__texQA.allow='+JSON.stringify(allow)+')');
const report=()=>evaluate(`(()=>({dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.id),
 status:$('btxStatus')?.textContent,error:$('btxError')?.textContent,workshop:$('btinfo')?.textContent,
 queue:$('btxList')?.innerText.slice(0,650),buttons:[...document.querySelectorAll('dialog[open] button')].filter(x=>x.checkVisibility()).map(x=>x.id+(x.disabled?'*':'')),
 prompts:__texQA.confirmations.slice(-3),requests:__texQA.requests.length,files:__texQA.files.length,notification:$('bmsg')?.textContent}))()`);
async function pictures(names,via='picker',target='btxFile'){
 await evaluate(`(async()=>{
  const files=new DataTransfer(),names=${JSON.stringify(names)};
  // Reuse one small encoded fixture when exercising the count limit.
  const repeated=names.length>8?await new Promise(resolve=>__texQA.make(2,96,80).toBlob(resolve,'image/png')):null;
  for(const [i,name] of names.entries()){
   const type=/\\.jpg$/i.test(name)?'image/jpeg':/\\.webp$/i.test(name)?'image/webp':'image/png';
   const blob=repeated?repeated:name.startsWith('damaged')?new Blob(['malformed picture']):await new Promise(resolve=>__texQA.make(i).toBlob(resolve,type,.94));
   files.items.add(new File([blob],name,{type}))
  }
  if(${JSON.stringify(via)}==='paste'){
   $('btxDrop').dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:files}));
  }else if(['drop','library'].includes(${JSON.stringify(via)})){
   const surface=${JSON.stringify(via)}==='library'?$('btiles'):$('btxDrop');
   surface.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:files}));
  }else{
   const field=$(${JSON.stringify(target)});field.files=files.files;field.dispatchEvent(new Event('change',{bubbles:true}))
  }
 })()`);
 await delay(260);
}
async function openLab(set=false){
 if(await isOpen(dlg)){await click(set?'#btxSet':'#btxBatch');return}
 if(!await isOpen('#btex')){await click('#bmaker');await waitOpen('#btex')}
 await click(set?'#bopenSet':'#bopenBatch');await waitOpen(dlg)
}
async function closeLab(){
 if(await isOpen(dlg)){await click('#btxClose');await waitOpen(dlg,false)}
 if(await isOpen('#btex')){await click('#btex [data-dismiss]');await waitOpen('#btex',false)}
}
async function checkLayout(width,height){
 const info=await evaluate(`(()=>{
  const d=$('btxDialog'),rect=d.getBoundingClientRect(),canvas=$('btxPreview').getBoundingClientRect();
  return {fits:rect.left>=-1&&rect.top>=-1&&rect.right<=innerWidth+1&&rect.bottom<=innerHeight+1,
   overflow:d.scrollWidth-d.clientWidth,canvas:[Math.round(canvas.width),Math.round(canvas.height)]}
 })()`);
 log('Layout',width+' × '+height,JSON.stringify(info));
 ok(info.fits&&info.overflow<=1&&await visible('#btxClose')&&await visible('#btxExport')&&await visible('#btxAdd')&&info.canvas.every(n=>n>50),width+' × '+height+' fits the screen and keeps the populated preview and footer controls usable')
}
async function exportWad(expected){
 const total=await saves();
 await click('#btxExport');await later(async()=>await saves()===total+1,'WAD saved into isolated mock storage');
 const {name,entries}=await evaluate('__texQA.last()');
 ok(/\.wad$/i.test(name)&&entries.length===expected,'batch export creates one valid WAD3 with '+expected+' unique names, palettes and four mipmaps per item');
 return entries
}
async function clearQueue(){
 if(await rows()){
  await accept(true);await click('#btxClear');await accept(false);
  await later(async()=>await rows()===0,'clear queue');
 }
}
async function verifyGrouped(expected){
 const n=await saves();await click('#btxGrouped');
 await later(async()=>await saves()===n+1,'grouped WAD archive');
 const zip=await evaluate(`(async()=>{
  const f=__texQA.files.at(-1),z=KZRead.openZip(f.bytes),index=[],groups=[];
  for(const item of z.files){
   const data=await z.read(item);
   if(/\\.wad$/i.test(item.p))groups.push({path:item.p,entries:__texQA.inspect(data)});
   else index.push(new TextDecoder().decode(data))
  }
  return {name:f.name,groups,index:index.join(' ')}
 })()`);
 ok(/\.zip$/i.test(zip.name)&&zip.groups.length===3&&zip.groups.every(g=>g.entries.length===1),'category export groups the three different materials into three separately readable WAD3 files');
 const grouped=zip.groups.flatMap(g=>g.entries);
 ok(expected.every(t=>grouped.some(g=>g.name===t.name&&g.hash===t.hash))&&expected.every(t=>zip.index.includes(t.name)),'the ZIP preserves indexed pixels and lists every exported material in its index');
}
async function cropClone(original){
 await click('#btxClone');await later(async()=>await rows()===4,'second crop from the same image');
 if(await evaluate("$('btxSource').hidden"))await click('#btxCrop');
 const r=await evaluate("(()=>{const r=$('btxSource').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()");
 assert(r.w>70&&r.h>30,'visible source region for manual cropping');
 const point=(x,y)=>({x:r.x+r.w*x,y:r.y+r.h*y});
 await rpc('Input.dispatchMouseEvent',{type:'mousePressed',...point(.1,.16),button:'left',buttons:1,clickCount:1});
 for(let i=1;i<=5;i++)await rpc('Input.dispatchMouseEvent',{type:'mouseMoved',...point(.1+.1*i,.16+.12*i),button:'left',buttons:1,clickCount:1});
 await rpc('Input.dispatchMouseEvent',{type:'mouseReleased',...point(.6,.76),button:'left',buttons:0,clickCount:1});await delay(260);
 if(await evaluate("!$('btxSource').hidden"))await click('#btxCrop');
 const cropped=await exportWad(4);
 const extra=cropped.find(x=>!original.some(y=>y.name===x.name));
 ok(extra&&extra.hash!==original[0].hash&&original.every(t=>cropped.some(x=>x.name===t.name&&x.hash===t.hash)),'dragging a custom crop on a clone creates a different texture without touching the originals');
 await snapshot('03b-cropped');
 await click('#btxReset');
 const reset=await exportWad(4);
 ok(reset.find(t=>t.name===extra.name)?.hash===original[0].hash,'reset restores the full source pixels of the duplicate');
 await click('#btxRemove');await later(async()=>await rows()===3,'remove the clone');
 assert.deepEqual(await exportWad(3),original,'removing the clone restores the original queue');
}
async function compileTexture(name){
 await click('#btiles button[title="'+name+'"]');
 await fill('#bprompt','向右 3 个跳台，宽 80，深 80，每跳升 8，净距 72');
 await click('#bpreview');await later(()=>evaluate('UKS.plan?.items.length===3'),'three custom-textured jump previews');
 await click('#baccept');
 ok(await evaluate("UKS.items.every(it=>it.g.fs.some(f=>f.tex==="+JSON.stringify(name)+"))"),'the imported texture can be used on editable platforms');
 await click('#broom');
 const raw=await evaluate(`(()=>{
  const entry=IO.readWAD(UKS.pack().wad).items.find(t=>t.name===${JSON.stringify(name)});
  return !!entry&&[entry.w,entry.h]
 })()`);
 ok(raw?.[0]===128&&raw?.[1]===64,'map packaging preserves a non-square custom WAD entry');
 if(toolDir){
  await click('#bcompile');await waitOpen('#build');
  await later(()=>evaluate("!$('compile').disabled"),'external compiler detected');
  await evaluate("void($('install').checked=false)");
  await click('#compile');
  await later(()=>evaluate("!UKS.BuildView.busy&&(!$('downloadBsp').hidden||!$('report').hidden)"),'external compiler completed',75000);
  const info=await evaluate(`(async()=>{
   if($('downloadBsp').hidden)return {error:$('report').innerText.slice(0,420)};
   const buf=await fetch('bsp').then(r=>r.arrayBuffer()),view=new DataView(buf);
   const n=i=>view.getInt32(i,true),textures=n(20),count=n(textures),decoder=new TextDecoder();
   let hit;
   for(let i=0;i<count;i++){
    const off=n(textures+4+i*4);if(off<0)continue;
    const base=textures+off,tex=decoder.decode(buf.slice(base,base+16)).split('\\x00')[0];
    if(tex===${JSON.stringify(name)})hit=[n(base+16),n(base+20),n(base+24)];
   }
   return {version:n(0),lit:n(8+8*8)>0,hit}
  })()`);
  log('BSP',JSON.stringify(info));
  ok(info.version===30&&info.lit&&info.hit?.[0]===128&&info.hit[1]===64&&info.hit[2]>0,'VHLT produced a lit BSP v30 with the generated pixels embedded');
  await click('#close');await waitOpen('#build',false);
 }
 await click('#bundo');await click('#bundo');
 ok(await evaluate("UKS.items.length===0&&UKS.project()===__texQA.savedProject"),'the map test is reversible without losing the imported library')
}
async function testBatch(){
 await newProject();
 ok(await visible('#bmaker'),'the texture workshop remains in the main toolbar');
 await click('#bmaker');await waitOpen('#btex');
 ok(await visible('#bopenBatch')&&await visible('#bopenSet'),'the single-image workshop offers batch and family creation');
 await snapshot('01-workshop');
 await later(()=>enabled('btxSend'),'offline single texture preview');
 await click('#btxSend');await waitOpen(dlg);
 await later(async()=>await rows()===1&&await enabled('btxExport'),'send a single texture into batch');
 ok(await stable()&&await picked()===1&&await calls()===0,'legacy single-image generation can be transferred to the batch queue without applying it');
 await clearQueue();await closeLab();
 await click('#bmaker');await waitOpen('#btex');
 await click('#bopenBatch');await waitOpen(dlg);
 ok(await rows()===0&&!await enabled('btxAdd')&&!await enabled('btxExport'),'empty work queue cannot add or export blank textures');
 await snapshot('02-batch-empty');
 await pictures(['damaged.png']);
 await later(()=>evaluate("!!($('btxError').textContent.trim()||/失败|无法|无效/.test($('btxStatus').textContent))"),'invalid file notice');
 ok(!await calls()&&await stable()&&await rows()===0,'a bad file creates no texture and cannot touch the map');
 await pictures(['private_砖墙.png','private_wood.jpg']);
 await later(async()=>await rows()===2&&await enabled('btxExport'),'PNG / JPEG import');
 await pictures(['private_steel.webp'],'drop');
 await later(async()=>await rows()===3&&await enabled('btxExport'),'WebP drop');
 ok(await stable()&&await picked()===3&&!await calls(),'all three decoded images are initially selected, with no project write or API call');
 await checkLayout(1280,720);await snapshot('03-batch-ready');
 const first=await exportWad(3);
 const tags=first.map(t=>t.name);
 ok(tags.some(s=>s.includes('BRICK'))&&tags.some(s=>s.includes('WOOD'))&&tags.some(s=>s.includes('METAL')),'bilingual file-name cues produce meaningful category names');
 ok(tags.every(n=>!n.includes('PRIVATE')),'generated texture names omit private source file names');
 await verifyGrouped(first);
 await click('#btxSelect');
 ok(await picked()===0&&!await enabled('btxExport')&&!await enabled('btxGrouped')&&!await enabled('btxAdd'),'deselecting all textures disables all output actions');
 await click('#btxSelect');await click(row+':first-child button');
 await key('End');ok(await evaluate("$('btxName').value")===first[2].name,'End moves to the last item');
 await key('ArrowUp');ok(await evaluate("$('btxName').value")===first[1].name,'ArrowUp moves to the previous item');
 await key('Home');ok(await evaluate("$('btxName').value")===first[0].name&&await picked()===3,'Home returns to the first item without changing the checked export set');
 await click('#btxCrop');await key('Escape');
 ok(await isOpen(dlg)&&await evaluate("$('btxSource').hidden&&!$('btxPreview').hidden"),'Esc leaves crop mode while retaining the whole workshop');
 await cropClone(first);await click(row+':first-child button');
 await change('btxWidth',128);await change('btxHeight',64);
 await change('btxFit','stretch');await change('btxSeam','none');
 const unchanged=await exportWad(3);
 ok(unchanged.filter(t=>t.w===128&&t.h===64).length===1&&unchanged[0].seam>10,'single-item processing changes one WAD record only, retaining the original gradient seam');
 await change('btxFit','cover');
 const cropped=await exportWad(3);
 ok(cropped[0].hash!==unchanged[0].hash,'cover and stretch produce distinct pixels on a wide source');
 await change('btxSeam','blend');await change('btxStrength',100);
 const blended=await exportWad(3);
 ok(blended[0].seam<cropped[0].seam*.15,'edge blending visibly reduces measured opposite-edge differences after palette indexing');
 await change('btxSeam','mirror');
 const mirrored=await exportWad(3);
 ok(mirrored[0].hash!==blended[0].hash&&mirrored[0].seam<1,'mirror mode produces distinct, gap-free borders');
 await click('#btxAllApply');
 await later(()=>enabled('btxExport'),'mass application');
 const shared=await exportWad(3);
 ok(shared.every(t=>t.w===128&&t.h===64&&t.seam<1),'all items receive the selected width, height and seam controls');
 const repeat=()=>evaluate("$('btxPreview').toDataURL().slice(-3000)");
 const before=await repeat();await click('#btxRepeat');
 ok(await repeat()!==before,'the 2 × 2 seam-check switch redraws the preview');
 assert.deepEqual(await exportWad(3),shared,'view switching never alters WAD pixels');
 await click('#btxRepeat');await change('btxCategory','stone');
 await fill('#btxPrefix','KTEST');await click('#btxAuto');
 const names=(await exportWad(3)).map(t=>t.name);
 ok(names[0].startsWith('KTEST_STONE')&&names.every(n=>n.startsWith('KTEST_')),'category corrections and prefix apply to automatic names');
 await fill('#btxName','UKS_UNBOBO');await evaluate("$('btxName').blur()");
 ok(!await enabled('btxExport')&&!await enabled('btxAdd')&&await stable(),'the protected signature is rejected before a write');
 await fill('#btxName',names[1]);await evaluate("$('btxName').blur()");
 ok(!await enabled('btxExport')&&!await enabled('btxAdd'),'duplicate names cannot be exported or applied');
 await fill('#btxName','KB_TILE');await evaluate("$('btxName').blur()");
 ok(await enabled('btxExport')&&!await enabled('btxAdd'),'an existing library name may be exported separately but cannot silently replace the project material');
 await fill('#btxName','TEST_MASONRY');await evaluate("$('btxName').blur()");
 await click(row+':last-child input[type=checkbox]');
 const subset=await exportWad(2);
 ok(subset.some(t=>t.name==='TEST_MASONRY')&&!subset.some(t=>t.name===names[2]),'only checked items are exported with their exact valid names');
 const saveCount=await saves();await evaluate('void(__texQA.cancelSave=true)');await click('#btxExport');
 await evaluate('void(__texQA.cancelSave=false)');
 ok(await saves()===saveCount&&await stable()&&await picked()===2,'canceling the save dialog keeps the queue and project unchanged');
 await click('#btxClear');ok(await rows()===3&&await stable(),'canceling a clear operation keeps every item');
 await viewport(1024,640);await media('light');await checkLayout(1024,640);await snapshot('04-compact');
 await click('#btxAdd');await waitOpen(dlg,false);await waitOpen('#btex',false);
 assert.deepEqual(await library(),subset);
 ok(await evaluate("!UKS.project().includes('private_')&&!UKS.project().includes('data:image/')"),'the project stores only the selected indexed textures, not their source photos or paths');
 await evaluate('void(__texQA.savedProject=UKS.project())');
 await click('#bundo');ok(await stable(),'one undo removes the entire batch');
 await click('#bredo');ok(await evaluate('UKS.project()===__texQA.savedProject'),'redo restores every texture byte');
 await evaluate("void(UKS.importContent([{name:'texlab.uks.json',bytes:new TextEncoder().encode(__texQA.savedProject)}],true))");
 assert.deepEqual(await library(),subset);ok(await evaluate('UKS.project()===__texQA.savedProject'),'the saved UKS project reopens with the same custom library');
 await snapshot('05-library');await viewport(1366,768);
 await compileTexture('TEST_MASONRY');
 await newProject();
 await evaluate(`(()=>{
  const f=__texQA.files.at(-1);UKS.importContent([{name:f.name,bytes:f.bytes.slice()}],true);return true
 })()`);
 assert.deepEqual(await library(),subset);ok(true,'a WAD3 exported by the batch dialog imports into an independent blank project');
 await click('#bundo');ok(await stable(),'a standalone WAD import remains one reversible operation');
 ok(await visible('#btxQuick'),'the library exposes the direct picture-to-texture action');
 await click('#btxQuick');await waitOpen(dlg);
 ok(await visible('#btxBatch')&&await stable(),'the direct action opens the batch editor without modifying the project');
 await pictures(['private_clipboard.png'],'paste');
 await later(async()=>await rows()===1&&await enabled('btxExport'),'clipboard import');
 await click('#btxCurrent');
 ok(await rows()===2&&await stable(),'clipboard and current-map inputs create separate draft textures');
 await click(row+':first-child input[type=checkbox]');const beforeClose=await exportWad(1);
 await closeLab();await openLab();
 assert.deepEqual(await exportWad(1),beforeClose);
 ok(await rows()===2&&await picked()===1&&await stable(),'closing and reopening preserves the unfinished queue, selections and exact indexed pixels');
 await click('#btxSelect');
 await pictures(Array.from({length:31},(_,i)=>'private_brick_'+i+'.png'),'drop');
 await later(async()=>await rows()===32&&await enabled('btxExport'),'32-texture limit and partial import',45000);
 ok(await picked()===32&&await evaluate("$('btxPick').disabled&&$('btxCurrent').disabled&&$('btxClone').disabled&&/32/.test($('btxError').textContent)"),'oversized import stops at 32, identifies skipped files and disables further additions');
 await exportWad(32);await snapshot('05a-capacity');
 await click('#btxRemove');
 ok(await rows()===31&&await enabled('btxPick')&&await enabled('btxCurrent')&&await stable(),'removing one item re-enables further imports without touching the project');
 await clearQueue();await closeLab();
 await pictures(['private_木板.png'],'library');await waitOpen(dlg);
 await later(async()=>await rows()===1&&await enabled('btxExport'),'drag onto material library');
 ok(await stable()&&await evaluate("$('btxCategory').value==='wood'"),'dropping a photo on the material library opens batch processing before writing');
 await clearQueue();await closeLab();
 ok(!await calls()&&!aiPosts,'all local crop, palette, WAD and map operations are offline');
}
const selectedRoles=()=>evaluate("[...document.querySelectorAll('#btxRoles input:checked')].map(n=>n.value)");
const roleToggle=id=>click('#btxRoles input[value="'+id+'"]');
const waitSet=async count=>later(async()=>await rows()===count&&await enabled('btxGenerate')&&await enabled('btxExport'),'finish '+count+' textures',30000);
async function testLocalSet(){
 await media('light');await openLab(true);await clearQueue();
 assert.deepEqual(await selectedRoles(),['wall','floor','rock']);
 ok(await evaluate("$('btxEngine').value==='local'"),'the set builder defaults to three offline roles');
 for(const id of ['metal','wood','pad'])await roleToggle(id);
 await snapshot('05b-family-empty');
 await fill('#btxPrompt','青灰色废弃矿井，旧铜铆钉，局部浅色磨损');
 await pictures(['private_reference.png'],'picker','btxRefFile');
 ok(await calls()===0&&await stable(),'selecting roles, style text and an image never sends a model request');
 await click('#btxGenerate');await waitSet(6);
 await checkLayout(1366,768);await snapshot('06-offline-set');
 const entries=await exportWad(6);
 ok(new Set(entries.map(t=>t.hash)).size===6,'six roles yield six independently indexed material designs');
 ok(entries.some(t=>t.name.includes('_PAD')),'the KZ landing texture is easy to locate by its dedicated category name');
 ok(await stable()&&await calls()===0,'the offline set can be exported without changing the project or using a model');
 await click('#btxRefClear');await click('#btxRefUse');
 ok(await visible('#btxRefClear'),'a selected item can be reused as a common style reference');
 await click('#btxRefClear');
 await click('#btxEdit');
 ok(await rows()===6&&await visible('#btxWidth'),'editing a generated material opens batch controls and keeps all six queue entries');
 await clearQueue();await click('#btxSet');
 await click('#btxAllRoles');
 ok(!(await selectedRoles()).length&&!await enabled('btxGenerate'),'no selected purpose means no generation can start');
 for(const id of ['wall','floor','rock'])await roleToggle(id);
 await change('btxEngine','online');
 if(await enabled('btxGenerate'))await click('#btxGenerate');
 ok(await calls()===0&&await stable()&&await rows()===0&&await evaluate("/配置|密钥|API Key/.test($('btxDialog').innerText)"),'unconfigured image generation explains setup and cannot send a request');
 await closeLab();
}
async function testOnline(){
 await media('dark');await evaluate('void(__texQA.ready=true)');
 await click('#bsettings');await waitOpen('#settingsDialog');await click('#settingsAPI');await waitOpen('#apiDialog');
 await later(()=>evaluate("!$('apiSave').disabled&&$('apiImageStatus').dataset.ready==='yes'"),'image-provider metadata');
 await click('#apiClose');await waitOpen('#apiDialog',false);
 if(await isOpen('#settingsDialog'))await click('#settingsClose');
 await openLab(true);await clearQueue();await change('btxEngine','online');
 await fill('#btxPrompt','青灰色废弃矿井，暗铜饰面');await pictures(['family_private.png'],'picker','btxRefFile');
 const target=['wall','floor','rock'];
 for(const id of ['wall','floor','rock','metal','wood','pad'])if((await selectedRoles()).includes(id)!==target.includes(id))await roleToggle(id);
 assert.deepEqual(await selectedRoles(),target);
 ok(await calls()===0&&await stable()&&await enabled('btxGenerate'),'selecting an image provider and source is never consent to send');
 const n=await evaluate('__texQA.confirmations.length');
 await click('#btxGenerate');
 ok(await evaluate('__texQA.confirmations.length')===n+1&&!await calls()&&!await rows(),'canceling the online confirmation prevents every request');
 ok((await evaluate("__texQA.confirmations.at(-1)")).includes(pricing),'batch confirmation names the provider as the source of prices');
 ok(await evaluate("/3/.test(__texQA.confirmations.at(-1))&&/费用|花费/.test($('btxDialog').innerText+__texQA.confirmations.at(-1))"),'online mode shows the number of requested assets and warns about possible charges');
 await accept(true);
 await evaluate("void(__texQA.replies=['ok','ok','reject'])");await click('#btxGenerate');
 await later(async()=>await calls()===3&&await rows()===2&&await visible('#btxRetry'),'retain partial online success',30000);
 const requests=await evaluate('__texQA.requests');
 ok(requests.every(r=>r.keys.every(k=>['prompt','image','strength','revision'].includes(k))&&r.prompt.includes('废弃矿井')&&!r.prompt.includes('family_private')),'the model receives a common art direction and no local file names or map properties');
 ok(requests.every(r=>r.source==='iVBORw0K'&&r.dim[0]===r.dim[1]&&r.dim[0]<=1024),'image-to-image generation uses a locally cropped, bounded PNG on every request');
 ok(new Set(requests.map(r=>r.prompt)).size===3&&await stable(),'each role gets a different prompt while the project remains untouched');
 await snapshot('07-partial-success');
 const partial=await exportWad(2);
 await evaluate("void(__texQA.replies=['ok'])");await click('#btxRetry');await waitSet(3);
 ok(await calls()===4&&await evaluate('__texQA.requests[3].prompt===__texQA.requests[2].prompt'),'retry sends only the failed role with the same style instructions');
 const complete=await exportWad(3);
 ok(partial.every(t=>complete.some(x=>x.name===t.name&&x.hash===t.hash)),'successful earlier roles remain byte-identical after retry');
 await snapshot('08-online-set');
 await clearQueue();await click('#btxRefClear');await accept(true);
 await evaluate("void(__texQA.replies=['hold'])");await click('#btxGenerate');
 await later(()=>evaluate("typeof __texQA.release==='function'"),'first in-flight request');
 ok(await visible('#btxDismiss')&&await evaluate('__texQA.requests.at(-1).length===0'),'text-only generation omits the cleared reference and can be stopped');
 await click('#btxDismiss');await evaluate("void(__texQA.release());delete __texQA.release");await delay(400);
 ok(await calls()===5&&!await rows()&&await stable(),'stopping a generation ignores a late image and prevents subsequent requests');
 await accept(false);await closeLab();
 ok(!aiPosts,'interception prevented image and planning traffic to the local worker or any external vendor')
}
async function run(){
 log('Stage',stage);await startChrome();await viewport(1280,720);
 await uiReady(await startServer());await waitOpen('#welcomeDialog');
 await click('#welcomeEnter');await waitOpen('#welcomeDialog',false);
 ok(await evaluate('document.title')===productName+' V'+version+(edition?' '+edition:''),'editor title matches the current desktop version');
 await testBatch();await testLocalSet();await testOnline();
 ok(!failures.length,'no unexpected network calls, unhandled exceptions or native prompts');
}
try{await run();log('PASS TOTAL',checkpoint)}catch(e){
 log('FAILED',e.stack);if(failures.length)log('Uncaught errors',JSON.stringify(failures));
 if(session)try{log('Last state',JSON.stringify(await report()));await shot('failure')}catch{}process.exitCode=1;
}finally{
 if(chrome){try{await rpc('Browser.close',{},true)}catch{}await stopProc(chrome)}
 if(server)await stopProc(server);
}
// Headless Chrome helper descendants may retain inherited pipes after exit.
process.exit(process.exitCode || 0);
