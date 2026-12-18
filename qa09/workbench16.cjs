// Render actual menus, edit a real MAP, and use native Electron keyboard / pointer events.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-workbench16-'));
console.log('Workbench QA',temp);
app.setPath('userData',path.join(temp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=n=>new Promise(ok=>setTimeout(ok,n));
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1440,height:900,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,errors=[],run=s=>c.executeJavaScript(s,true);
 c.session.webRequest.onBeforeRequest((r,cb)=>{const cancel=/^(?:https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error'){errors.push(e.message);console.error(e.message,e.lineNumber)}});
 const click=async(s,button='left')=>{
  const [x,y]=await run('mid('+s+')');
  for(const type of ['mouseMove','mouseDown','mouseUp']){c.sendInputEvent({type,x,y,button:type==='mouseMove'?'none':button,clickCount:1});await wait(32)}
  await wait(80)
 };
 const key=async(keyCode,modifiers=[])=>{for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode,modifiers});await wait(80)};
 const snap=async n=>{c.invalidate();await wait(220);fs.writeFileSync(path.join(temp,n+'.png'),(await c.capturePage()).toPNG())};
 const chk=async(s,text)=>assert.ok(await run(s),text);
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(420);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.mid=n=>{const r=n.getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]};
   window.kfocus=()=>{$('bxyView').focus();getSelection()?.removeAllRanges();return true};
   window.one16=n=>document.querySelector(n);
   window.layout=()=>['.topb','.subb'].map(s=>{const n=one16(s);return [n.clientWidth,n.scrollWidth]});
   window.hit16=n=>{const [x,y]=mid(n);return n.contains(document.elementFromPoint(x,y))};
   window.colors=()=>new Set([...document.querySelectorAll('.subb [data-mode]')].map(n=>getComputedStyle(n).color)).size;
   window.action=a=>$('bquick14').querySelector('[data-action='+a+']');
   window.open16=()=>{
    const d=[IO.ent()];for(const x of [-320,128])Build.fill(d,[x,-64,-32,128,128,32],'KB_TILE');
    const t=Studio.lib([121,153,162]).find(t=>t.name==='KB_TILE');
    const wad=(name,count)=>({name:name+'.wad',bytes:Studio.wad(Array.from({length:count},(_,i)=>TexLab.rename(t,name.toUpperCase()+String(i).padStart(2,'0'))))});
    UKS.importContent([{name:'tester.map',bytes:new TextEncoder().encode(IO.rawMap(d))},wad('rock',50),wad('tile',3)],true);
    UKS.choose(1);kfocus();return true
   };
   document.documentElement.dataset.theme='dark';dispatchEvent(new Event('uks-theme'));true
  `);
  await snap('wide');console.log('wide',await run('[layout(),colors()]'));
  await chk("hit16($('bprompt'))&&hit16($('bpreview'))&&colors()>=4&&layout().every(([w,s])=>s<=w+1)",'Wide layout and tool colors');
  await click("$('bfileMenu16')");await chk("$('bopen').offsetWidth>0&&$('bsaveAs').offsetWidth>0&&$('bmenuSave166').offsetWidth>0&&hit16($('bsave'))",'Open, save and save as');
  await key('Down');await chk("document.activeElement===$('bopen')",'Keyboard menu movement');await key('Escape');
  await chk("!$('bopen').offsetWidth&&document.activeElement===$('bfileMenu16')",'Menu Escape restores focus');
  await run("window.menuSave166=0;$('bsave').addEventListener('click',e=>{e.stopImmediatePropagation();menuSave166++},{capture:true,once:true});true");
  await click("$('bfileMenu16')");await click("$('bmenuSave166')");
  await chk("menuSave166===1",'Menu and toolbar share the save action');
  await run("open16();window.originalClipboard166=UKS.project();window.clipLo166=UKS.items[1].g.lo;true");
  const editMenu=()=>click("$('beditMenu16')");
  await editMenu();await chk("!$('bmenuCopy166').disabled&&!$('bmenuCut166').disabled&&$('bmenuPaste166').disabled",'Clipboard availability before copying');
  await click("$('bmenuCopy166')");
  await chk("UKS.project()===originalClipboard166",'Copy leaves project unchanged');
  await editMenu();await click("$('bmenuPaste166')");
  await chk("UKS.items.length===3&&UKS.selected()[0].g.lo.every((n,i)=>n===clipLo166[i]+(i<2?16:0))",'Menu paste offsets the clipboard by one grid');
  await editMenu();await click("$('bmenuUndo166')");
  await chk("UKS.project()===originalClipboard166",'Menu undo shares history');
  await editMenu();await click("$('bmenuRedo166')");
  await chk("UKS.items.length===3",'Menu redo shares history');
  await editMenu();await click("$('bmenuUndo166')");
  await run("UKS.choose(1);true");await editMenu();await click("$('bmenuCut166')");
  await chk("UKS.items.length===1",'Menu cut shares clipboard');
  await editMenu();await click("$('bmenuPasteHere166')");
  await chk("UKS.items.length===2&&UKS.selected()[0].g.lo.join()===clipLo166.join()",'Menu paste in place recovers original coordinates');
  await editMenu();await key('Backspace');
  await chk("UKS.items.length===2&&$('beditMenu16Menu').hidden",'Backspace closes the menu without deleting');
  await run("UKSPrefs.prefs.keyProfile='jack';dispatchEvent(new Event('uks-hotkeys-change'));true");
  await chk("!$('bsaveAs').dataset.shortcut&&!$('block16').dataset.shortcut&&!$('bmenuUngroup166').dataset.shortcut&&!$('bdup').title.includes('Ctrl+D')",'JACK menu does not advertise conflicting keys');
  await run("UKSPrefs.prefs.keyProfile='uks';dispatchEvent(new Event('uks-hotkeys-change'));$('bgeometry').click();true");
  await chk("['切割与布尔','3D 建造','选区编辑'].join()===[...document.querySelectorAll('.geometryTitle166')].map(n=>n.textContent).join()&&!/快速建模|智能岩石化|组合建造|3D 材质刷/.test($('bfields').innerText)",'Geometry categories leave other tools in their own menus');
  await run("$('bmodal').close();true");
  await click("$('bmaterialMenu16')");
  await chk("$('bmaterialBrush166').offsetWidth&&$('bmaterialMenu16Menu').contains($('buvPlus'))&&$('bmaterialMenu16Menu').contains($('bfaceUV166'))",'Texture tools share a material library menu');
  await key('Escape');
  await click("$('bsceneMenu16')");
  await chk("$('bsky16').nextElementSibling===$('bsky')&&$('bsky').offsetWidth>0",'Sky materials and sky wall are adjacent');
  await key('Escape');
  await click("$('bsceneMenu16')");await click("$('bmap16')");
  await chk("$('bmodal').open&&$('bskyChoose16').offsetWidth&&$('btitle').textContent.includes('地图属性')",'Map properties');
  await run("$('bmodal').close();open16()");await wait(200);
  await run("window.zooms=UKS.views.map(v=>v.z);kfocus()");await key('E',['control']);
  await chk("UKS.views.every((v,i)=>v.x===UKS.items[1].g.center[v.ax[0]]&&v.y===UKS.items[1].g.center[v.ax[1]]&&v.z===zooms[i])",'Ctrl+E preserves viewport scales');
  await key('3',['control']);await chk("$('bmsg').textContent.includes('3D 视图已定位')&&!UKS.Flight.active",'Ctrl+3 to 3D');
  await key('[');await chk("$('bsnap').value==='8'",'Grid step down');
  await key(']');await chk("$('bsnap').value==='16'",'Grid step up');
  await key(']',['shift']);await chk("UKS.views.every(v=>Math.abs(v.z-zooms[0]*1.25)<1e-6)",'Synchronized zoom');
  await key('[',['shift']);await chk("UKS.views.every(v=>Math.abs(v.z-zooms[0])<1e-6)",'Restore zoom');
  await run("$('bsearch').focus();true");await key('[');await chk("$('bsnap').value==='16'",'Bracket in search protected');
  await run(`window.source16=k=>{$('bsource16').value=k;$('bsource16').dispatchEvent(new Event('change'));return true};
    window.find16=k=>{$('bsearch').value=k;$('bsearch').dispatchEvent(new Event('input'));return true};
    window.titles16=()=>[...$('btiles').querySelectorAll('button')].map(x=>x.title);
    find16('');source16('file:rock.wad')`);
  await chk("titles16().length===24&&$('bpage16').textContent==='1 / 3'&&$('bprev16').disabled",'First WAD page');
  await run("$('bnext16').click();$('bnext16').click();true");
  await chk("titles16().join()==='ROCK48,ROCK49'&&$('bnext16').disabled",'Final WAD page');
  await chk("find16('rock1')&&titles16().length===10&&$('bpage16').textContent==='1 / 1'",'Search in entire selected WAD');
  await chk("find16('')&&source16('file:tile.wad')&&titles16().length===3",'Second WAD');
  await chk("source16('used')&&titles16().join()==='KB_TILE'",'Used materials only');
  await run("source16('file:rock.wad');UKS.choose(1);$('bfocus').click();kfocus()");await wait(120);
  await click("$('bperspective')",'right');await chk("!!action('brushInfo')",'3D context menu');
  await click("action('brushInfo')");
  await chk("$('btitle').textContent.includes('基础固体')&&$('bbrushInfo16').textContent.includes('KB_TILE')",'World brush identity and texture');
  await run("$('bactions').lastElementChild.click();true");await wait(120);
  await chk("$('bentityType')&&[...$('bentityType').options].some(o=>o.value==='func_detail')",'Convert to detail');
  await run("$('bentityType').value='func_detail';$('bentityType').dispatchEvent(new Event('change'));$('bentityKV').value+='\\ncustom16=original';$('bactions').lastElementChild.click();true");await wait(160);
  await chk("UKS.items[1].cls==='func_detail'&&$('bclass').textContent.includes('实体固体')",'Brush entity label');
  await click("$('bxyView')",'right');await chk("!!action('brushInfo')",'Orthographic context menu');
  await click("action('brushInfo')");
  await chk("$('btitle').textContent.includes('func_detail')&&$('bbrushInfo16').textContent.includes('custom16 = original')&&!!one16('[data-key16=zhlt_noclip]')",'Raw and FGD properties');
  await run("$('bbrushInfo16').querySelector('details').open=true;true");await snap('properties');
  await run("$('bmodal').close();kfocus()");await key('L',['control']);
  await chk("UKS.Locked16.has(1)&&$('bn00').disabled",'Lock current item');
  await key('Enter',['alt']);await chk("$('bmodal').open&&$('btitle').textContent.includes('只读')&&one16('[data-key16=zhlt_noclip]').disabled",'Read-only properties via shortcut');
  await run("$('bmodal').close();kfocus()");
  await run("window.locked=UKS.project();$('bdelete').click();true");
  await chk("UKS.project()===locked&&$('bmsg').textContent.includes('锁定')",'Blocked deletion leaves project intact');
  await run("UKS.choose(0);$('bdelete').click();true");await chk("UKS.items.length===1&&UKS.Locked16.has(0)",'Lock follows reordering');
  await run("$('bundo').click();true");await chk("UKS.Locked16.has(1)&&UKS.project()===locked",'Restore locks and metadata on undo');
  await run("$('bredo').click();window.json16=UKS.project();UKS.importContent([{name:'test.uks.json',bytes:new TextEncoder().encode(json16)}],true);true");
  await chk("UKS.Locked16.has(0)&&source16('file:rock.wad')&&titles16().length===24&&$('bpage16').textContent==='1 / 3'",'WAD source and locks after project reopen');
  w.setContentSize(980,620);await wait(280);
  await run("document.documentElement.dataset.theme='light';dispatchEvent(new Event('uks-theme'));one16('.subb [data-mode=point]').click();true");
  await snap('compact');console.log('compact',await run('[layout(),colors()]'));
  await chk("hit16($('bprompt'))&&hit16($('bpreview'))&&colors()>=4&&layout().every(([w,s])=>s<=w+1)&&$('bfileName').offsetWidth>0&&$('bpoint').offsetWidth>0",'Compact entity layout');
  await click("$('beditMenu16')");await click("$('bunlock16')");await chk("!UKS.Locked16.count",'Unlock all via edit menu');
  await click("$('bsceneMenu16')");await snap('compact-menu');
  await chk("$('bsky16').offsetWidth>0&&$('bsceneMenu16Menu').getBoundingClientRect().bottom<=innerHeight",'Compact menu fits');
  await key('Escape');
  await run(`
   window.pDoc16=[IO.ent(),Build.point('light',[0,0,96],{spawnflags:'128',custom16:'  keep = me  '})];
   UKS.importContent([{name:'light.map',bytes:new TextEncoder().encode(IO.rawMap(pDoc16))}],true);
   UKS.choose(0);window.preProps16=UKS.project();$('bprops').click();
   window.kv16=one16('#bfields textarea');
   window.setKV16=s=>{kv16.value=s;kv16.dispatchEvent(new Event('input'));return true};
   window.submitProps16=()=>{$('bactions').lastElementChild.click();return true};
   window.prop16=k=>one16('#bfields [data-key16='+k+']');
   setKV16(kv16.value.replace('spawnflags=128','spawnflags=256'));
   one16('#bfields .flaglist input').click();true
  `);
  await chk("prop16('spawnflags').value==='257'&&kv16.value.includes('spawnflags=257')&&prop16('custom16').value==='  keep = me  '",'FGD flags preserve unknown bits and advanced values');
  await run("window.edits16=kv16.value;setKV16(edits16+'\\ncustom16=extra');submitProps16()");await wait(60);
  await chk("$('bmodal').open&&$('berror').textContent.includes('重复')&&UKS.project()===preProps16",'Duplicate key keeps draft open');
  await run("setKV16(edits16.replace('origin=0 0 96','origin=5000 0 0'));submitProps16()");await wait(60);
  await chk("$('bmodal').open&&$('berror').textContent.includes('4095')&&UKS.project()===preProps16",'Bad origin rejected without mutation');
  await run("prop16('origin').value='96 64 128';prop16('origin').dispatchEvent(new Event('input'));submitProps16()");await wait(60);
  await chk("!$('bmodal').open&&UKS.doc[1].kv.origin==='96 64 128'&&UKS.doc[1].kv.spawnflags==='257'&&UKS.doc[1].kv.custom16==='  keep = me  '",'Retry after invalid edit commits values');
  await chk("window.edited16=UKS.project();$('bundo').click();UKS.project()===preProps16",'Property undo');
  await chk("$('bredo').click();UKS.project()===edited16",'Property redo');
  await chk("UKS.importContent([{name:'light.uks.json',bytes:new TextEncoder().encode(edited16)}],true);UKS.doc[1].kv.custom16==='  keep = me  '&&UKS.doc[1].kv.spawnflags==='257'&&UKS.doc[1].kv.origin==='96 64 128'",'Reopen preserves FGD and values with spaces');
  assert.deepEqual(errors,[]);console.log('PASS menu, dark and light UI, keyboard, 3D/2D brush and entity properties, WAD paging, lock/history and reopen');app.exit(0)
 }catch(e){
  console.error(e,errors,await run(`[layout(),$('bmsg')?.textContent,$('btitle')?.textContent,$('bquick14')?.innerText,document.activeElement?.id,$('bpage16').textContent,$('bsnap').value]`).catch(()=>null));await snap('failure').catch(()=>{});app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
