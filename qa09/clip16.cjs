// Test real shortcuts, browser focus isolation and the rendered quick menu.
// Run using a local Electron after building UKS.html. No network or user files.
'use strict';
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),os=require('node:os');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-clip16-'));
app.setPath('userData',path.join(tmp,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait=n=>new Promise(ok=>setTimeout(ok,n));
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
 const w=new BrowserWindow({width:1330,height:860,show:false,useContentSize:true,webPreferences:{backgroundThrottling:false}});
 const c=w.webContents,run=s=>c.executeJavaScript(s,true),errors=[];
 c.session.webRequest.onBeforeRequest((r,cb)=>{const cancel=/^(?:https?|wss?):/.test(r.url);if(cancel)errors.push(r.url);cb({cancel})});
 c.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
 const key=async(keyCode,shift=false)=>{
  for(const type of ['keyDown','keyUp'])c.sendInputEvent({type,keyCode,modifiers:shift?['control','shift']:['control']});
  await wait(80)
 };
 const chk=async(s,txt)=>assert.ok(await run(s),txt);
 try{
  await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(350);c.focus();
  await run(`
   if($('welcomeDialog').open)$('welcomeEnter').click();
   window.keyboard16=()=>{$('bxyView').focus();getSelection()?.removeAllRanges();return true};
   window.load16=(name,source)=>{
    const doc=[IO.ent()];
    Build.fill(doc,[source?0:-224,0,0,96,96,16],source?'SPECIAL16':'KB_TILE');
    if(source)doc.push({kv:{classname:'trigger_teleport',target:'back'},solids:[Build.block([0,0,-32],[96,96,-28],'AAATRIGGER')]});
    doc.push(Build.point('info_teleport_destination',[48,48,64],{targetname:'back'}));
    const files=[{name:name+'.map',bytes:new TextEncoder().encode(IO.rawMap(doc))}];
    if(source){
     const t=Studio.lib([121,153,162]).find(x=>x.name==='KB_TILE');
     files.push({name:'source.wad',bytes:Studio.wad([TexLab.rename(t,'SPECIAL16')])})
    }
    UKS.importContent(files,true);keyboard16();return true
   };
   window.restore16=text=>UKS.importContent([{name:'restored.uks.json',bytes:new TextEncoder().encode(text)}],true);
   load16('source',true);restore16(UKS.project());UKS.choose(0);UKS.choose(1,true);UKS.choose(2,true);keyboard16()
  `);
  await key('G');await chk('UKS.meta.groups.length===1','Group three items');
  await run(`window.first16=UKS.project();keyboard16()`);
  await key('C');await chk('UKS.project()===first16','Copy without changing source or selection');
  await run(`load16('destination',false);window.dest16=UKS.project();keyboard16()`);
  await key('V',true);
  await chk(`UKS.items.length===5&&UKS.selected().length===3&&UKS.meta.groups.length===1&&UKS.meta.groups[0].members.join()==='1,3,4'`,'Mixed-group paste, after existing world geometry and entities');
  await chk(`UKS.doc[2].kv.target==='back_copy1'&&UKS.doc[3].kv.targetname==='back_copy1'&&UKS.items[1].g.lo.join()==='0,0,0'&&UKS.pack().wad.length>0`,'Preserve coordinates, remap links, transfer WAD');
  await chk(`UKS.meta.texSources16.SPECIAL16==='source.wad'&&[...$('bsource16').options].some(o=>o.value==='file:source.wad')`,'Reopened source WAD labels survive transfer');
  await run('window.paste16=UKS.project();keyboard16()');await key('Z');await chk('UKS.project()===dest16','Undo restores previous entities and texture library');
  await key('Z',true);await chk('UKS.project()===paste16','Redo restores complete group');
  await key('X');await chk(`UKS.items.length===2&&UKS.doc[1].kv.targetname==='back'`,'Cut removes only the pasted group');
  await key('Z');await chk('UKS.project()===paste16','One undo restores cut');
  await key('V');await chk(`UKS.items.length===8&&UKS.selected().length===3&&UKS.meta.groups.length===2`,'Paste after undo');
  await key('Z');
  await run(`$('bsearch').focus();$('bsearch').value='example';$('bsearch').select();true`);
  await key('V');await chk('UKS.project()===paste16','Form editing never modifies the map');
  await run(`keyboard16();UKS.choose(1);true`);
  await key('L');await run('window.locked16=UKS.project();keyboard16()');
  await key('X');await chk(`UKS.project()===locked16&&$('bmsg').textContent.includes('锁定')`,'Locked items reject cut');
  await key('C');await key('V',true);await chk('UKS.items.length===8','Locked items still allow copy');
  await run(`load16('fresh',false);keyboard16()`);
  const [x,y]=await run(`(()=>{const r=$('bxyView').getBoundingClientRect();return [Math.round(r.left+r.width*.74),Math.round(r.top+r.height*.57)]})()`);
  c.sendInputEvent({type:'mouseMove',x,y});await wait(40);await key('V');
  await chk(`UKS.items.length===5&&UKS.selected().length===3&&UKS.items[1].g.lo[0]!==0`,'Ctrl+V uses current orthographic cursor');
  await key('Z');
  for(const type of ['mouseDown','mouseUp'])c.sendInputEvent({type,button:'right',x,y,clickCount:1});
  await wait(100);
  await chk(`UKS.Quick14.opened&&!!$('bquick14').querySelector('[data-action="paste"]')&&!!$('bquick14').querySelector('[data-action="pasteInPlace"]')`,'Right-click offers both placement modes');
  await run(`$('bquick14').querySelector('[data-action="pasteInPlace"]').click();true`);
  await chk('UKS.items.length===5&&UKS.items[1].g.lo.join()==="0,0,0"','Right-click paste in place');
  await run(`
   window.prepareRoute16=doors=>{
    const config={kind:'platform',pts:[[0,0,96],[384,0,96]],mat:'KB_TILE',...(doors?{binding:'bhop'}:{})};
    const blocks=Construction12.preview(config).blocks,d=[IO.ent()],members=blocks.map((_,i)=>i);
    if(doors){
     for(const [i,lines] of [...blocks.entries()].reverse())
      d.push({kv:{classname:'func_door',angles:'90 0 0',speed:String(420+i),lip:String(3+i),wait:'0.25',authorKey:'original-'+i},solids:[lines]});
     members.reverse()
    }else d[0].solids=blocks;
    const record=Construction12.record(config,members,blocks);
    restore16(JSON.stringify({editor:'UKS',schemaVersion:2,name:'route',source:IO.rawMap(d),meta:{groups:[],constructions:[record]}}));
    for(const [i,id] of members.entries())UKS.choose(id,i>0);
    Advanced.uvLock=true;keyboard16();return true
   };
   window.routeRecord16=()=>UKS.meta.constructions?.[0];
   window.routeKeys16=()=>JSON.stringify(routeRecord16().members.map(id=>UKS.items[id].e.kv));true
  `);
  for(const doors of [false,true]){
   await run('prepareRoute16('+doors+');window.originalKeys16=routeKeys16();true');
   await key('C');await run("load16('target',false);true");
   // Outside all viewports, keyboard paste has a deterministic +1 grid step.
   c.sendInputEvent({type:'mouseMove',x:25,y:21});await wait(50);await key('V');
   await chk(`routeRecord16()?.pts[0][0]===16&&routeKeys16()===originalKeys16`,'Translated complete path keeps owners and keys');
   await run(`restore16(UKS.project());window.beforeEdit16=UKS.project();UKS.choose(routeRecord16().members[0]);$('bpathEdit').click();true`);
   await chk(`!$('bpathPanel').hidden&&!$('bpathApply').disabled&&$('bpathApply').textContent.includes('更新')`,'Reopen translated path after saving');
   await run(`$('bpathWidth').value='112';$('bpathWidth').dispatchEvent(new Event('input',{bubbles:true}));$('bpathApply').click();keyboard16()`);
   await chk(`routeRecord16().params.width===112&&routeKeys16()===originalKeys16&&routeRecord16().members.every(id=>UKS.items[id].g.size[1]===112)`,'Edit after paste preserves door settings');
   await key('Z');await chk('UKS.project()===beforeEdit16','One undo restores complete path and keys');
   await key('Z',true);await chk('routeRecord16().params.width===112&&routeKeys16()===originalKeys16','Redo translated path edit')
  }
  assert.deepEqual(errors,[]);console.log('PASS internal cross-project clipboard, ordinary and Bhop path re-edit, reopened WAD labels, shortcuts, both placement modes, grouping, entity links, lock, cut, undo/redo and input focus');app.exit(0)
 }catch(e){
  console.error(e,errors,await run(`[UKS.items.length,UKS.selected().map(i=>i.id),UKS.meta.groups,$('bmsg')?.textContent,$('bquick14')?.innerText,document.activeElement?.id]`).catch(()=>null));app.exit(1)
 }
}).catch(e=>{console.error(e);app.exit(1)});
