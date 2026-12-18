'use strict';
// Run this file with an unpackaged Electron runtime on macOS after building
// maccheck/runner. Optional --tools-dir=/path/to/bin uses an explicitly supplied
// local toolchain for a real BSP build. --expect-code=jpeg (or png) asserts
// the offline image format. Never decodes QR contents or visits payment URLs.
// --personal uses maccheck/runner-personal and requires --tools-dir. It stages
// the tools beside the worker, leaving paths.ini empty for first-run checks.
const {app,dialog,shell}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {setTimeout:pause}=require('node:timers/promises');
const root=path.resolve(__dirname,'..');
const source=process.argv.find(v=>v.startsWith('--tools-dir='))?.slice('--tools-dir='.length);
const personal=process.argv.includes('--personal');
if(personal)assert.ok(source,'--personal requires --tools-dir=/path/to/bin');
const expectedCode=process.argv.find(v=>v.startsWith('--expect-code='))?.slice('--expect-code='.length);
if(expectedCode)assert.ok(['jpeg','png','none'].includes(expectedCode),'Expected jpeg, png or none');
const output=fs.mkdtempSync(path.join(__dirname,personal?'personal-':'external-'));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-external-'));
const home=path.join(temp,'maccheck'),ini=path.join(home,'paths.ini');
const choice=path.join(temp,'地图工具 V34'),complete=path.join(choice,'tools'),partial=path.join(temp,'工具不全');
const names=['hlcsg','hlbsp','hlvis','hlrad'];
const url='https://github.com/twhl-community/VHLT-V34/releases/tag/V34';
const initial='\uFEFF; original comment\r\nVHLT=  ; keep this comment\r\nHalfLife="my games/CS 1.6"\r\nOtherOption=old\r\n';
const readIni=()=>fs.readFileSync(ini,'utf8');
let checks=0,chosen=null,opened=0,failed=false;
const links=[],errors=[];
const log=(...values)=>{
 console.log(...values);fs.appendFileSync(path.join(output,'report.log'),values.join(' ')+'\n')
};
const check=(test,message)=>{assert.ok(test,message);log('PASS',++checks,message)};
const die=err=>{
 if(failed)return;
 failed=true;log('FAILED',err.stack||String(err));app.exit(1)
};
const timeout=setTimeout(()=>die(Error('Test exceeded 120 seconds')),120000);
app.once('quit',()=>{clearTimeout(timeout);fs.rmSync(temp,{recursive:true,force:true,maxRetries:2})});
for(const key of Object.keys(process.env))if(/_API_KEY$|^UKS_/i.test(key))delete process.env[key];
fs.mkdirSync(home);fs.mkdirSync(complete,{recursive:true});fs.mkdirSync(partial);
fs.cpSync(path.join(root,'desktop'),path.join(temp,'desktop'),{recursive:true});
fs.copyFileSync(path.join(root,personal?'maccheck/runner-personal':'maccheck/runner'),path.join(home,'runner'));
fs.chmodSync(path.join(home,'runner'),0o755);
fs.writeFileSync(ini,initial);
for(const [k,name] of names.entries()){
 const dest=path.join(complete,name);
 if(source)fs.copyFileSync(path.resolve(source,name),dest);
 else fs.writeFileSync(dest,'Tool locator fixture only. Never run.');
 fs.chmodSync(dest,0o755);
 if(k<3)fs.copyFileSync(dest,path.join(partial,name))
}
const embedded=path.join(home,'tools');
if(personal)fs.cpSync(complete,embedded,{recursive:true});
app.setPath('userData',path.join(temp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
dialog.showErrorBox=(title,message)=>die(Error(title+' '+message));
dialog.showOpenDialog=async(...args)=>{
 assert(args.at(-1).properties.includes('openDirectory'),'Expected a native folder picker');
 opened++;return {canceled:!chosen,filePaths:chosen?[chosen]:[]}
};
shell.openExternal=async uri=>{links.push(uri)};
log('Output',output);
app.on('browser-window-created',(_,w)=>{
 const wc=w.webContents,run=js=>wc.executeJavaScript(js,true);
 let remoteRequests=0;
 wc.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_details,done)=>{
  remoteRequests++;done({cancel:true})
 });
 const checkCode=async()=>{
  const state=await run(`(async()=>{
   const d=$('supportDialog'),imgs=d.querySelectorAll('img'),img=imgs[0];
   if(imgs.length!==1||!img||!$('supportStatus').contains(img))return {};
   const type=['jpeg','png'].find(m=>img.currentSrc.startsWith('data:image/'+m+';base64,'));
   if(!type||img.closest('a,button,form,[role=link],[onclick]')||d.querySelector('a[href],form,iframe,canvas,object,embed,video'))return {};
   try{await img.decode()}catch{return {}}
   const r=img.getBoundingClientRect(),view=d.querySelector('.supportBody').getBoundingClientRect();
   return {type,loaded:img.complete&&img.naturalWidth>=100&&img.naturalHeight>=100,
    visible:r.width>=100&&r.height>=100&&r.left>=view.left-1&&r.right<=view.right+1&&r.top>=view.top-1&&r.bottom<=view.bottom+1,
    aspect:getComputedStyle(img).objectFit==='contain'||Math.abs(r.width/r.height-img.naturalWidth/img.naturalHeight)<.03}
  })()`);
  check(state.loaded&&!!state.type&&(!expectedCode||state.type===expectedCode),'a single non-clickable offline '+(expectedCode||'QR')+' image loads from embedded bytes');
  check(state.visible&&state.aspect,'the full image is visible at its original aspect ratio');
 };
 const wait=async(test,msg,ms=8000)=>{
  const until=Date.now()+ms;
  do{if(await test())return;await pause(70)}while(Date.now()<until);
  throw Error('Timed out waiting for '+msg)
 };
 const ready=(js,msg=js,ms)=>wait(()=>run(js),msg,ms);
 const click=async id=>{
  const rect=await run(`(()=>{
   const btn=document.getElementById(${JSON.stringify(id)});
   if(!btn||btn.disabled)return null;
   btn.scrollIntoView({block:'nearest',inline:'nearest'});
   const r=btn.getBoundingClientRect(),x=Math.round((r.left+r.right)/2),y=Math.round((r.top+r.bottom)/2);
   if(!r.width||!r.height||!btn.contains(document.elementFromPoint(x,y)))return null;
   return {x,y}
  })()`);
  assert.ok(rect,'Button not reachable: #'+id);
  wc.sendInputEvent({type:'mouseMove',...rect});
  for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,...rect,button:'left',clickCount:1});
  await pause(130)
 };
 const snapshot=async name=>{
  await pause(140);
  const image=await wc.capturePage();
  assert(!image.isEmpty());
  fs.writeFileSync(path.join(output,name+'.png'),image.resize({width:w.getContentSize()[0]}).toPNG())
 };
 const status=()=>run("api('status')");
 const select=async(id,file)=>{
  const before=opened;chosen=file;
  await click(id);
  await wait(()=>opened===before+1,'native directory picker');
  await ready('!document.getElementById('+JSON.stringify(id)+').disabled','picker ready');
  await pause(160)
 };
 const settings=async()=>{
  if(!await run("$('settingsDialog').open"))await click('bsettings');
  await ready("$('settingsDialog').open")
 };
 const checkLink=async id=>{
  const n=links.length;
  await click(id);await wait(()=>links.length>n,'mock upstream link');
  check(links.length===n+1&&links[n]===url,id+' opens only the upstream V34 release')
 };
 let noticeText='';
 const checkNotice=async(where,build=false)=>{
  const selector=build?'#buildCompilerSetup .compilerNotice':'#compilerDialog .compilerBox #compilerPrograms + .compilerNotice';
  const notice=await run(`(()=>{
   const node=document.querySelector(${JSON.stringify(selector)});
   if(!node)return {};
   const r=node.getBoundingClientRect(),link=node.querySelector('a');
   const pane=node.closest('.compilerBody,dialog').getBoundingClientRect();
   return {text:node.innerText.trim(),href:link?.href,linkText:link?.innerText,
    visible:r.width>0&&r.height>0&&r.top>=pane.top-1&&r.bottom<=pane.bottom+1&&
     r.left>=pane.left-1&&r.right<=pane.right+1&&node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}
  })()`);
  check(notice.visible&&notice.text.length<=100&&/免责声明/.test(notice.text)&&/第三方/.test(notice.text)&&
    /不保证/.test(notice.text)&&/许可条款/.test(notice.linkText)&&
    notice.href==='https://github.com/twhl-community/VHLT-V34/blob/master/src/Terms%20of%20Use.txt'&&
    (!noticeText||notice.text===noticeText),where+' shows the same concise, visible disclaimer with upstream terms');
  noticeText=notice.text
 };
 const compileBsp=async label=>{
  await run("$('install').checked=false;true");await click('compile');
  await ready("!UKS.BuildView.busy&&(!$('downloadBsp').hidden||!$('report').hidden)",'BSP build',60000);
  check(await run("!$('downloadBsp').hidden&&fetch('bsp').then(r=>r.arrayBuffer()).then(b=>new DataView(b).getInt32(0,true)===30)"),label+' produce a valid BSP v30 header')
 };
 wc.on('console-message',({level,message})=>{if(level==='error')errors.push(String(message).slice(0,180))});
 wc.once('did-finish-load',async()=>{
  try{
   await ready("!!window.UKS&&!!window.uksDesktop&&$('welcomeDialog').open");
   await pause(250);if(w.isMaximized())w.unmaximize();await pause(100);
   w.setContentSize(1280,800);w.focus();wc.focus();await pause(220);
   check(await run("typeof window.uksDesktop.chooseCompiler==='function'"),'native directory picker is available');
   check(await run("! /可乐|支持作者|赞助/.test($('welcomeDialog').innerText)"),'welcome has no support promotion');
   const compilerHint=await run("$('welcomeCompilerHint').innerText");
   check(/BSP/.test(compilerHint)&&(personal?/内置 VHLT V34 已就绪/:/请先配置 VHLT/).test(compilerHint),'welcome describes the detected VHLT state');
   await snapshot('00-welcome');
   const pricing=JSON.parse(fs.readFileSync(path.join(root,'welcome.json'),'utf8')).apiPricing;
   check(await run("$('welcomePricing').innerText")===pricing,'welcome shows the API provider pricing notice');
   await click('welcomeAPI');await ready("$('apiDialog').open&&!$('apiSave').disabled");
   check(await run("$('apiPricing').innerText")===pricing,'provider setup shows the same pricing notice');
   await snapshot('00-api');
   await click('apiClose');await ready("!$('apiDialog').open&&$('welcomeDialog').open");
   await click('welcomeCompiler');await ready("$('compilerDialog').open");
   await checkNotice('welcome compiler check');
   check(await run("$('compilerClose').innerText==='返回欢迎页'&&!$('settingsDialog').open"),'compiler check knows its parent');
   await click('compilerClose');await ready("!$('compilerDialog').open&&$('welcomeDialog').open");
   check(readIni()===initial&&!opened&&!links.length,'checking VHLT from the welcome panel has no side effects');
   await click('welcomeEnter');await ready("!$('welcomeDialog').open");
   check(await run("! /可乐|支持作者|赞助/.test(document.body.innerText)"),'editor has no support promotion');
   const project=await run('UKS.project()');
   const first=await status();
   if(personal){
    check(first.personal===true&&first.ready&&first.source==='embedded'&&first.compilers.length===4&&!first.missing.length&&
     fs.realpathSync(first.tools)===fs.realpathSync(embedded)&&readIni()===initial,'personal build automatically selects all four embedded tools without changing paths.ini')
   }else{
    check(!first.personal&&!first.ready&&first.source==='none'&&first.missing.length===4,'public build starts with no bundled VHLT')
   }
   check(links.length===0&&opened===0,'no automatic browser, payment or picker on startup');
   await settings();await snapshot('01-settings');
   check(await run("$('settingsDialog').contains($('settingsSupport'))&&document.querySelectorAll('#settingsSupport').length===1"),'one support entry, only under settings');
   await click('settingsSupport');await ready("$('supportDialog').open");await snapshot('02-support');
   const support=await run(`(()=>{
    const d=$('supportDialog'),a=$('supportAmount');
    return {title:d.innerText,amount:a.innerText||a.textContent,status:$('supportStatus').innerText,
     editable:!!d.querySelector('input:not([type=hidden]),textarea,select,[contenteditable=true]'),
     actions:[...d.querySelectorAll('a[href],button:not([disabled])')].filter(n=>n.getClientRects().length).map(n=>n.innerText.trim()),
     qr:[...d.querySelectorAll('img,canvas')].filter(n=>n.getClientRects().length).length}
   })()`);
   check(/可乐/.test(support.title)&&/^(?:[¥￥]\s*)?5(?:\.0{1,2})?\s*元?$/.test(support.amount.trim()),'support shows a single fixed 5 CNY amount');
   check(!support.editable&&links.length===0,'amount is read-only and opening the panel never starts payment');
   if(!support.qr){
    check((!expectedCode||expectedCode==='none')&&/暂未|未配置|尚未|未开通|未启用|未开放|暂不|暂时/.test(support.status)&&!support.actions.some(t=>/收款|赞助|付款|支付|扫码|支持作者/.test(t)),'unconfigured support shows no usable payment action or QR code')
   }else{
    check(support.qr===1&&support.actions.length===1&&/返回|关闭/.test(support.actions[0]),'the only support action is dismissing the dialog');
    await checkCode()
   }
   check(remoteRequests===0&&links.length===0,'viewing support makes no remote requests and opens no external pages');
   await click('supportClose');await settings();await click('settingsClose');
   if(personal){
    await click('bcompile');await ready("$('build').open&&!$('compile').disabled");
    check(await run("!$('buildFilePick').disabled&&$('buildCompilerSetup').hidden"),'personal build opens ready to compile, without a download prompt');
    await snapshot('03-personal-build');
    await compileBsp('embedded compilers');
    check(readIni()===initial&&opened===0,'first real build needs no path configuration or directory pick');
    await click('close');w.setContentSize(1024,640);await pause(180);
    await settings();await click('settingsCompiler');await ready("$('compilerDialog').open&&/内置/.test($('compilerStatus').innerText)");
    check(await run("$('compilerClose').innerText==='返回设置'"),'compiler panel remembers the settings entry point');
    await checkNotice('personal embedded tool check');await snapshot('04-personal-compiler');
    await select('compilerChoose',partial);
    check((await status()).source==='embedded'&&readIni()===initial,'an incomplete override preserves the working embedded toolchain');
    await select('compilerChoose',choice);
    const alternate=await status();
    check(alternate.personal===true&&alternate.source==='configured'&&alternate.tools===complete&&alternate.ready&&
     readIni().includes(complete),'a valid manual override takes priority over the embedded tools');
    await checkNotice('personal external tool check');await snapshot('05-personal-override');
    check(await run("$('welcomeCompilerHint').textContent.includes('外部 VHLT 已就绪')"),'welcome reflects the new external override');
    const picks=opened;
    await click('compilerRestore');
    await ready("$('compilerDialog').open&&/内置/.test($('compilerStatus').innerText)");
    const restored=await status(),after=readIni();
    check(restored.personal===true&&restored.source==='embedded'&&restored.ready&&
     fs.realpathSync(restored.tools)===fs.realpathSync(embedded)&&opened===picks,
     'restore switches directly back to all four embedded tools');
    check(!after.includes(complete)&&after.startsWith('\uFEFF; original comment\r\n')&&after.includes('; keep this comment')&&
     after.includes('HalfLife="my games/CS 1.6"\r\nOtherOption=old\r\n'),
     'restore clears only the compiler override and retains paths.ini encoding, game location and comments');
    await checkNotice('restored embedded tool check');await snapshot('06-personal-restored');
    check(await run("$('welcomeCompilerHint').textContent.includes('内置 VHLT V34 已就绪')"),'welcome reflects restored embedded tools');
    check(await run('UKS.project()')===project,'personal build and manual override keep the project unchanged');
    check(!links.length&&!remoteRequests,'personal build makes no HTTP requests and opens no external pages');
    check(!errors.length,'renderer errors: '+(errors.join(' | ')||'none'));
    log('PASS TOTAL',checks);clearTimeout(timeout);w.destroy();return
   }
   await click('bcompile');await ready("$('build').open&&$('compile').disabled");
   check(await run("/VHLT/.test($('build').innerText)&&! /可乐|支持作者|赞助/.test($('build').innerText)"),'compile panel explains external VHLT without a payment prompt');
   await checkNotice('first build prompt',true);
   await snapshot('03-build-missing');await checkLink('buildCompilerLink');
   await select('buildCompilerChoose',null);
   check(readIni()===initial&&await run("$('compile').disabled"),'cancelling preserves settings and leaves compile unavailable');
   await click('close');await settings();await click('settingsCompiler');await ready("$('compilerDialog').open");
   await checkNotice('unconfigured tool check');
   await checkLink('compilerLink');
   await select('compilerChoose',partial);
   await ready("/hlrad/i.test($('compilerFeedback').innerText)");
   check(readIni()===initial&&!(await status()).ready,'an incomplete directory names the missing program and never overwrites paths');
   await checkNotice('incomplete tool check');
   await snapshot('04-compiler-incomplete');
   const direct=await run(`fetch('compiler',{method:'POST',headers:{'Content-Type':'application/json','X-UKS':'local'},body:JSON.stringify({directory:${JSON.stringify(complete)}})}).then(r=>r.status)`);
   check(direct===403&&readIni()===initial,'the renderer cannot bypass the native picker by posting a path');
   await select('compilerChoose',choice);
   await wait(async()=>(await status()).ready,'validated toolchain');
   const configured=await status(),saved=readIni();
   check(configured.tools===complete&&configured.source==='configured'&&configured.compilers.length===4&&!configured.missing.length,'parent folder selection discovers all four tools in the nested tools directory');
   check(saved.includes(complete)&&saved.includes('; original comment')&&saved.includes('; keep this comment')&&saved.includes('HalfLife="my games/CS 1.6"')&&saved.includes('OtherOption=old'),'paths.ini preserves game path, extra options and comments');
   await checkNotice('ready tool check');await snapshot('05-compiler-ready');
   check(await run("$('welcomeCompilerHint').textContent.includes('外部 VHLT 已就绪')"),'welcome reflects configured external tools');
   await select('compilerChoose',partial);
   check(readIni()===saved&&(await status()).tools===complete,'a subsequent invalid choice leaves the valid toolchain intact');
   await click('compilerClose');if(await run("$('settingsDialog').open"))await click('settingsClose');
   await click('bcompile');await ready("$('build').open&&!$('compile').disabled");
   await snapshot('06-build-ready');
   check(await run("!$('buildFilePick').disabled&&$('buildCompilerSetup').hidden"),'both build actions become available without restarting, and the setup prompt disappears');
   const rad=path.join(complete,'hlrad');
   fs.renameSync(rad,rad+'.moved');await click('refresh');await ready("$('compile').disabled");
   check((await status()).missing.join(',')==='hlrad'&&readIni()===saved,'refresh detects a relocated tool without rewriting user settings');
   check(await run("$('welcomeCompilerHint').textContent.includes('VHLT 目录不可用')"),'welcome stops promising BSP compilation after losing a tool');
   fs.renameSync(rad+'.moved',rad);await select('buildCompilerChoose',complete);
   await ready("!$('compile').disabled");
   check((await status()).tools===complete&&await run('UKS.project()')===project,'direct selection restores the build panel and leaves the project untouched');
   if(source)await compileBsp('user-selected external compilers');
   await click('close');
   w.setContentSize(1024,640);await pause(180);
   await settings();await click('settingsSupport');await ready("$('supportDialog').open");
   await snapshot('07-support-small');if(support.qr)await checkCode();
   const fits=()=>run(`[...document.querySelectorAll('dialog[open]')].every(d=>{
    const r=d.getBoundingClientRect();
    return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&d.scrollWidth<=d.clientWidth+1
   })`);
   check(await fits(),'settings and support fit at 1024 × 640 with no horizontal scrolling');
   await click('supportClose');await settings();await click('settingsCompiler');await ready("$('compilerDialog').open");
   await checkNotice('small-window tool check');await snapshot('08-compiler-small');
   check(await fits(),'compiler selection fits at 1024 × 640 with no horizontal scrolling');
   await click('compilerClose');if(await run("$('settingsDialog').open"))await click('settingsClose');
   check(await run('UKS.project()')===project,'closing the panels and building do not change the editable project');
   check(links.length===2&&links.every(link=>link===url),'only the two explicit upstream links were requested, both intercepted');
   check(remoteRequests===0,'the editor made no HTTP or HTTPS requests');
   check(!errors.length,'renderer errors: '+(errors.join(' | ')||'none'));
   log('PASS TOTAL',checks);clearTimeout(timeout);w.destroy()
  }catch(e){
   try{
    log('Last dialog',await run("[...document.querySelectorAll('dialog[open]')].at(-1)?.innerText.slice(-620)"));
    await snapshot('failure')
   }catch{}
   die(e)
  }
 })
});
require(path.join(temp,'desktop/main.cjs'));
