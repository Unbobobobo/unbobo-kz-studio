// Run node make.js and launch this file with an unpacked Electron.
// A fresh profile is used. No user's map files, settings or API accounts are needed.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-mode-'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const bio=require('../welcome.json');
app.setPath('userData',path.join(folder,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
console.log('Temporary mode QA output',folder);
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}}),c=w.webContents,errors=[];
 c.session.webRequest.onBeforeRequest((d,done)=>{const cancel=/^https?:/.test(d.url);if(cancel)errors.push(d.url);done({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const run=s=>c.executeJavaScript(s,true),shot=async file=>{await wait(200);fs.writeFileSync(path.join(folder,file+'.png'),(await c.capturePage()).resize({width:1024}).toPNG())};
 const boot=async()=>{await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(400);assert(await run("!!window.UKS"))};
 const set=async on=>{
  await run("$('bsettings').click();if($('kzEnhanced').checked!=="+on+")$('kzEnhanced').click();true");
  assert.equal(await run("document.documentElement.dataset.kz"),on?'on':'off');
  if(!on)await shot('ordinary-settings');
  await run("$('settingsClose').click();true");await wait(60);
  await run("$('bsceneMenu16').click();true");
  assert(await run("['bclassic','brefOpen','bjump'].every(k=>($(k).offsetWidth>0)==="+on+"&&$(k).disabled!=="+on+")"));
  for(const [id,buttons] of [['bmakeMenu16',['bmodel','brockify','blandscape']],['bmaterialMenu16',['bmaker','bwad']],['bsmartMenu16',['bvision','bspatial','blayout']]]){
   await run("$('"+id+"').click();true");
   assert(await run(JSON.stringify([...buttons,'bcompile','bprompt'])+".every(k=>$(k).offsetWidth>0)"),id)
  }
  await run("$('bsmartMenu16').click();true");
 };
 try{
  await boot();await shot('welcome');
  const guide=fs.readFileSync(path.resolve(__dirname,'../README.txt'),'utf8').replaceAll('\r\n','\n');
  const entries=[...guide.matchAll(/^  (\d{2})　(.+)$/gm)].map(m=>m.slice(1));
  const chapters=[...guide.matchAll(/^【(\d{2})】(.+)$/gm)].map(m=>m.slice(1));
  assert.deepEqual(entries,chapters);
  assert.deepEqual(entries.slice(0,2),[['01',bio.title],['02','第一次做图']]);
  const intro=guide.split('【01】'+bio.title+'\n')[1].split('【02】')[0].trim().split('\n').slice(1).join('\n');
  assert.equal(intro,[...bio.paragraphs,bio.independence,'联系邮箱　'+bio.email,bio.thanks].join('\n\n'));
  assert.deepEqual(await run("[...$('welcomeCopy').querySelectorAll('p:not([class])')].map(p=>p.textContent)"),bio.paragraphs);
  assert.equal(await run("$('welcomePricing').innerText"),bio.apiPricing);
  assert.equal(await run("$('bvisionSend').querySelector('.vHint div').textContent"),bio.apiPricing);
  assert(await run("$('welcomeCopy').scrollHeight<=$('welcomeCopy').clientHeight+1&&$('welcomeDialog').scrollHeight<=$('welcomeDialog').clientHeight+1"));
  await run("$('welcomeAPI').click();true");
  assert.equal(await run("$('apiPricing').innerText"),bio.apiPricing);
  await run("$('apiClose').click();true");
  assert.equal(await run("$('welcomeCopy').querySelector('.independence').textContent"),bio.independence);
  assert(await run("$('welcomeCopy').textContent.includes('UKS 会持续更新，免费使用。AI 加手搓，难免会出错。欢迎大家指出不足，也欢迎提出建议。')"));
  assert(await run("$('welcomeCopy').textContent.endsWith("+JSON.stringify(bio.thanks)+")"));
  assert(await run("['welcomeAPI','welcomeCompiler','welcomeEnter'].every(id=>$(id).offsetWidth>0)&&$('welcomeCompilerHint').textContent.includes('BSP 需要 VHLT')&&$('welcomeDialog').scrollWidth<=$('welcomeDialog').clientWidth+1"));
  await run("$('welcomeSkip').click();$('welcomeCompiler').click();true");
  assert(await run("$('compilerDialog').open&&$('compilerClose').textContent==='返回欢迎页'&&$('compilerDialog').querySelector('.compilerNotice').textContent.includes('免责声明')"));
  await run("$('compilerClose').click();true");
  assert(await run("$('welcomeDialog').open&&$('welcomeSkip').checked&&!$('settingsDialog').open"));
  await run("$('welcomeSkip').click();true");
  await run("$('welcomeSkip').click();$('welcomeEnter').click();window.demo=UKS.project();true");
  assert(await run("JSON.parse(demo).name==='ubo_hb_lidu'&&UKSPrefs.prefs.kzEnhanced"));
  await run("$('bprompt').value='10 跳，BHOP，交错，岩壁';$('bpreview').click();true");
  assert(await run("$('bplaninfo').dataset.kind==='route'&&!$('bplanRoute').hidden"));
  await set(false);
  assert(await run("UKS.project()===demo&&$('bplaninfo').hidden&&$('bplanRoute').hidden&&$('bprompt').value.includes('BHOP')"));
  assert(await run("$('bclassic').click();$('brefOpen').click();$('bjump').click();$('classic').hidden&&!document.querySelector('dialog[open]')"));
  await run("$('bengine').value='online';$('bpreview').click();true");
  assert(await run("$('bplaninfo').dataset.kind==='error'&&$('bplanDetail').textContent.includes('KZ 地图创作增强')&&$('bplanRoute').hidden"));
  await run("$('bcancel').click();$('bengine').value='local';$('bprompt').value='';$('bnew').click();true");
  assert.equal(await run("[...$('bactions').children].map(x=>x.textContent).join('|')"),'基础房间|完全空白');
  await run("$('bactions').firstElementChild.click();true");await wait(100);
  const ordinary="['info_player_start','info_player_deathmatch'].every(k=>UKS.items.filter(i=>i.cls===k).length===1)&&!UKS.audit().length";
  assert(await run(ordinary),JSON.stringify(await run("UKS.audit()")));
  await shot('ordinary-room');
  assert(await run("$('bfileName').offsetWidth>0&&$('bmodeLabel').offsetWidth>0"));
  assert(await run("['.topb','.subb','.commandBar','.aibar'].every(k=>{const n=document.querySelector('#bench '+k);return n.scrollWidth<=n.clientWidth+1})"));
  assert(await run("JSON.parse(UKS.project()).name==='untitled'&&$('buildPublish').textContent==='资源打包'"));
  const data=await run("window.basic=UKS.project();window.payload0=JSON.stringify(UKS.payload());[...$('bpoint').options].map(o=>o.value)");
  for(const cls of ['info_bomb_target','hostage_entity','info_hostage_rescue','info_vip_start'])assert(data.includes(cls),cls);
  await run("UKS.choose(0);$('bconvert').click();true");
  const solids=await run("[...$('bentityType').options].map(o=>o.value)");
  for(const cls of ['func_bomb_target','func_buyzone','func_hostage_rescue','func_escapezone','func_vip_safetyzone'])assert(solids.includes(cls),cls);
  await run("$('bactions').firstElementChild.click();true");await wait(80);
  await set(true);
  assert(await run("UKS.project()===basic&&JSON.stringify(UKS.payload())===payload0&&$('buildPublish').textContent==='投稿打包'"));
  const issues=await run("UKS.audit().map(x=>x.why).join('|')");
  assert.match(issues,/CT 出生点只有 1 个/);assert.match(issues,/起点按钮/);assert.match(issues,/终点按钮/);
  assert(await run("$('bundo').click();UKS.project()===demo"));assert(await run("$('bredo').click();UKS.project()===basic"));
  await run("$('bvision').click();$('bvisionMode').value='markers';$('bvisionMode').onchange();$('bvisionFocus').value='route';$('bvisionClose').click();true");await wait(60);
  await set(false);
  assert(await run("$('bvisionMode').value==='plan'&&$('bvisionFocus').value==='balanced'&&$('bvisionMode').options[1].disabled&&$('bvisionFocus').options[1].hidden"));
  assert(await run("UKS.choose(UKS.items.find(i=>i.cls==='info_player_deathmatch').id);$('bdelete').click();UKS.audit().some(i=>i.why==='没有 T 出生点')"));
  assert(await run("$('bundo').click();UKS.project()===basic"));
  await run("UKS.choose(null);$('bprompt').value='石拱门，宽 384，高 368';$('bpreview').click();true");
  assert(await run("!!UKS.plan&&$('baccept').offsetWidth>0"));
  await set(true);assert(await run("!!UKS.plan&&UKS.project()===basic"));await run("$('bcancel').click();true");
  await set(false);
  await run("UKS.loadFGD(['@PointClass = info_vip_start : \"VIP\" []']);true");
  await set(true);assert(await run("[...$('bpoint').options].some(o=>o.value==='info_vip_start')"));
  await set(false);
  const next=new BrowserWindow({show:false,width:1280,height:720,useContentSize:true,webPreferences:{backgroundThrottling:false}});
  w.destroy();
  await next.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(420);
  const restart=s=>next.webContents.executeJavaScript(s,true);
  assert(await restart("!$('welcomeDialog').open&&!UKSPrefs.prefs.kzEnhanced&&$('bclassic').hidden&&JSON.parse(UKS.project()).name==='untitled'&&"+ordinary));
  assert(await restart("$('bundo').disabled&&$('bmodeLabel').offsetWidth>0"));
  assert.deepEqual(errors,[]);
  console.log('PASS KZ/ordinary mode, room, FGD palette, route checks, no remote traffic, undo, project/MAP/WAD identity, restart');app.exit(0)
 }catch(e){
  console.error(e,errors);if(!w.isDestroyed()){console.error(await run("[$('bmsg')?.textContent,$('bplanDetail')?.textContent,$('berror')?.textContent]"));await shot('failure')}
  app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
