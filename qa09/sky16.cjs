// Run after node make.js with Electron. Uses real DOM, WebGL and offline File inputs.
'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'uks-sky16-'));
app.setPath('userData',path.join(dir,'profile'));console.log('Temporary UI test',dir);
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
setTimeout(()=>app.exit(2),50000);
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}}),web=win.webContents,errors=[];
 web.session.webRequest.onBeforeRequest((d,cb)=>{const cancel=/^https?:/.test(d.url);if(cancel)errors.push('Network request');cb({cancel})});
 web.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const run=code=>web.executeJavaScript(code,true),check=async code=>assert.ok(await run(code),code);
 const shot=async name=>{await wait(120);fs.writeFileSync(path.join(dir,name+'.png'),(await web.capturePage()).toPNG())};
 const close=async id=>{await run("ss('"+id+"').click();true");await wait(80);await check("!ss('Dialog')?.open")};
 try{
  await win.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(470);
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.ss=k=>$('bsky16'+k);window.startSky=()=>$('bsky16').click();
   window.field=(id,val)=>{const el=ss(id);el.value=val;el.dispatchEvent(new Event(id==='Source'?'change':'input',{bubbles:true}))};
   window.loadSix=(id,list)=>{
    const f=ss(id+'Files'),d=new DataTransfer();for(const row of list)d.items.add(row);
    f.files=d.files;f.dispatchEvent(new Event('change'))
   };
   window.fixture=async(w,h,name)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),grad=g.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,'#224477');grad.addColorStop(1,'#ffd13c');g.fillStyle=grad;g.fillRect(0,0,w,h);
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));return new File([blob],name,{type:'image/png'})
   };
   window.isFit=()=>{const d=ss('Dialog');return d.scrollWidth<=d.clientWidth+2&&d.scrollHeight<=d.clientHeight+2&&
    [...d.querySelectorAll('.sky16Body,.sky16Stage,.sky16Form,.sky16Foot,.sky16Tiles')].every(n=>n.scrollWidth<=n.clientWidth+2&&n.scrollHeight<=n.clientHeight+2)};
   const skyFixture16=[IO.ent()];Build.fill(skyFixture16,[-32,-32,-32,96,96,32]);skyFixture16[0].kv.skyname='desert';
   UKS.importContent([{name:'hills.map',bytes:new TextEncoder().encode(IO.rawMap(skyFixture16))}],true);
   window.beforeSky=UKS.project();startSky();true`);
  await check("ss('Dialog').open&&!ss('Apply').disabled&&ss('Source').value==='dawn'&&isFit()&&UKS.project()===beforeSky");
  await shot('dawn');
  await run("ss('Face4').click();true");await wait(90);
  await check("ss('Heading').textContent.includes('仰角 90°')&&ss('View').getContext('2d').getImageData(21,21,1,1).data[3]===255");
  await check("field('Name','../bad');ss('Apply').disabled&&ss('Export').disabled");
  await check("field('Name','sky_test');field('Source','dusk');ss('Reset').click();field('Name','sky_test');!ss('Apply').disabled&&isFit()");
  await shot('dusk');
  await check("field('Yaw',90);ss('Apply').disabled");await wait(260);
  await check("!ss('Apply').disabled&&UKS.project()===beforeSky");
  await close('Apply');
  await check("window.newSky=UKS.project();UKS.doc[0].kv.skyname==='sky_test'&&UKS.meta.sky16.images.length===6&&UKS.AssetView.info().sky&&UKS.SkyUI16.files('sky_test').length===6&&UKS.SkyUI16.files('other').length===0");
  await check("$('bundo').click();UKS.project()===beforeSky&&!UKS.AssetView.info().sky");
  await check("$('bredo').click();UKS.project()===newSky&&UKS.AssetView.info().sky");
  await check("UKS.importContent([{name:'hills.uks.json',bytes:new TextEncoder().encode(newSky)}],true);UKS.AssetView.info().sky&&UKS.meta.sky16.name==='sky_test'");
  await check("window.beforeDraft=UKS.project();$('bmap16').click();$('bskyChoose16').click();ss('Source').value==='project'&&ss('Yaw').value==='90'&&!ss('Clouds').parentNode.hidden&&isFit()");
  await check("field('Source','night');field('Name','night_test');UKS.project()===beforeDraft");
  await shot('night');await close('Apply');
  await check("$('bmodal').open&&document.querySelector('[data-key16=skyname]').value==='night_test'&&UKS.project()===beforeDraft");
  await run("$('bactions').firstElementChild.click();true");await wait(80);
  await check("!$('bmodal').open&&UKS.project()===beforeDraft");
  await run("$('bmap16').click();$('bskyChoose16').click();field('Source','clear');field('Name','cloud_test');true");
  await close('Apply');await run("$('bactions').lastElementChild.click();true");await wait(100);
  await check("!$('bmodal').open&&UKS.doc[0].kv.skyname==='cloud_test'&&UKS.meta.sky16.name==='cloud_test'&&UKS.AssetView.info().sky");
  await check("window.savedSky=UKS.project();window.six=UKS.SkyUI16.files('cloud_test');startSky();ss('Source').value==='project'&&isFit()");
  await run("loadSix('Six',six.slice(1));true");await wait(80);
  await check("ss('Apply').disabled&&ss('Status').textContent.includes('rt')&&UKS.project()===savedSky");
  await run("loadSix('Six',six.slice().reverse());true");await wait(400);
  await check("ss('Source').value==='upload'&&!ss('Apply').disabled&&ss('Name').value==='cloud_test'&&isFit()");
  await check("(async()=>{loadSix('Pano',[await fixture(128,128,'bad.png')]);return true})()");await wait(180);
  await check("ss('Apply').disabled&&ss('Status').textContent.includes('2:1')");
  await check("(async()=>{loadSix('Pano',[await fixture(512,256,'good.png')]);return true})()");await wait(260);
  await check("!ss('Apply').disabled&&ss('Source').value==='upload'&&ss('Status').textContent.includes('中心')&&UKS.project()===savedSky");
  await shot('pano');
  await check("window.oldsaver=saveBlob;window.exported=null;saveBlob=async(n,b)=>{window.exported={n,zip:KZRead.openZip(new Uint8Array(await b.arrayBuffer()))};return true};ss('Export').click();true");
  await wait(230);
  await check("saveBlob=oldsaver;exported.n.endsWith('-sky.zip')&&exported.zip.files.length===6&&exported.zip.files.every(row=>row.p.startsWith('gfx/env/')&&row.p.endsWith('.tga'))&&UKS.project()===savedSky");
  await close('Cancel');
  await check("(async()=>{const list=six.map(f=>new File([f],f.name.replace('cloud_test','sample')));await UKS.AssetView.load(list);startSky();return UKS.AssetView.skyCatalog()[0].name==='sample'})()");
  await check("field('Source','lib0');ss('Name').value==='sample'&&isFit()");await close('Apply');
  await check("UKS.AssetView.clear();UKS.doc[0].kv.skyname==='sample'&&UKS.SkyUI16.files('sample').length===6&&UKS.AssetView.info().sky");
  await check("$('bundo').click();UKS.project()===savedSky");
  assert.deepEqual(errors,[]);console.log('PASS sky16 UI, 3D sky, draft, import, six-face ZIP, project, undo, library and 1024 × 640 layout');
  win.destroy();app.exit(0)
 }catch(e){
  console.error(e,errors,await run("[$('bmsg')?.textContent,$('bmodal')?.open,$('berror')?.textContent,$('bsky16Dialog')?.innerText.slice(0,700)]").catch(()=>null));
  await shot('fail');win.destroy();app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
