// Run node make.js, then launch this test with Electron. Uses only an isolated local profile.
'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'uks-keys-'));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
app.setPath('userData',path.join(folder,'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
console.log('Temporary shortcut QA output',folder);
setTimeout(()=>app.exit(2),60000);
app.whenReady().then(async()=>{
  const errors=[];
  let w;
  const run=s=>w.webContents.executeJavaScript(s,true);
  const shot=async name=>{
    await wait(150);
    fs.writeFileSync(path.join(folder,name+'.png'),(await w.webContents.capturePage()).resize({width:1024}).toPNG());
  };
  const boot=async()=>{
    const old=w;
    w=new BrowserWindow({show:false,width:1024,height:640,useContentSize:true,webPreferences:{backgroundThrottling:false}});
    w.webContents.session.webRequest.onBeforeRequest((d,done)=>{
      const cancel=/^https?:/.test(d.url);
      if(cancel)errors.push(d.url);
      done({cancel});
    });
    w.webContents.on('console-message',e=>{if(e.level==='error')errors.push(e.message)});
    old?.destroy();
    await w.loadFile(path.resolve(__dirname,'../UKS.html'));await wait(320);
    assert(await run(`
      window.pressKey=(key,target=document.body,mod={})=>{
        target.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...mod}));
      };
      window.bindKey=(from,to)=>{
        const b=document.querySelector('[data-tool-key='+from+']');
        b.focus();b.click();pressKey(to,b);
      };
      window.currentKey=k=>document.querySelector('[data-tool-key='+k+'] kbd').textContent;
      window.savedProject=UKS.project();
      window.modeOn=k=>document.querySelector('[data-mode='+k+']').classList.contains('active');
      window.surfaceOn=()=>$('bsurface3').classList.contains('active')&&$('bsurface3').getAttribute('aria-pressed')==='true';
      window.checkLabels=(surface,cut)=>{
        const b=$('bsurface3');
        return [b.title,b.textContent,b.getAttribute('aria-keyshortcuts')].some(label=>label?.includes(surface))&&
          document.querySelector('[data-mode=cut] small').textContent.trim()===cut;
      };
      window.changed=0;
      window.addEventListener('uks-hotkeys-change',()=>changed++);
      !!window.UKS
    `));
  };
  try{
    await boot();
    assert(await run("$('welcomeSkip').click();$('welcomeEnter').click();checkLabels('R','C')&&UKSPrefs.keyLabel('r')==='R'"));
    await run("$('bsettings').click();true");
    const layout=`['settingsHotkeys','hotkeysDialog','toolKeyList','resetToolKeys','saveToolKeys','cancelToolKeys'].every(id=>{
      const n=$(id),r=n.getBoundingClientRect();
      return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&n.scrollWidth<=n.clientWidth+1;
    })&&$('hotkeysDialog').querySelector('.keysBody').scrollHeight<=$('hotkeysDialog').querySelector('.keysBody').clientHeight+1&&
    [...$('toolKeyList').children].every(n=>n.scrollWidth<=n.clientWidth+1)&&$('toolKeyList').children.length===9`;
    for(const theme of ['light','dark','system','red','yellow','blue','green']){
      await run("document.querySelector('[name=uksTheme][value="+theme+"]').click();$('settingsHotkeys').click();true");
      assert(await run(layout),'clipped shortcut controls at 1024 × 640 in '+theme);
      if(theme==='light'||theme==='dark')await shot('keys-'+theme);
      await run("$('cancelToolKeys').click();true");
    }
    assert(await run(`$('settingsHotkeys').click();bindKey('r','c');
      $('saveToolKeys').disabled&&!$('swapToolKey').hidden&&$('toolKeyStatus').textContent.includes('切割')&&checkLabels('R','C')`));
    await shot('keys-conflict');
    assert(await run(`$('swapToolKey').click();currentKey('r')==='C'&&currentKey('c')==='R'&&!$('saveToolKeys').disabled`));
    assert(await run(`$('cancelToolKeys').click();$('settingsHotkeys').click();currentKey('r')==='R'&&currentKey('c')==='C'&&changed===0`));
    assert(await run(`bindKey('r','z');$('saveToolKeys').disabled&&$('swapToolKey').hidden&&$('toolKeyStatus').textContent.includes('飞行')`));
    assert(await run(`pressKey('Escape',document.activeElement);$('hotkeysDialog').open&&currentKey('r')==='R'&&!$('saveToolKeys').disabled`));
    assert(await run(`bindKey('r','n');bindKey('c','l');
      currentKey('r')==='N'&&currentKey('c')==='L'&&checkLabels('R','C')&&changed===0`));
    assert(await run(`$('saveToolKeys').click();$('settingsClose').click();
      checkLabels('N','L')&&changed===1&&UKSPrefs.toolKey({key:'R'})===''&&UKSPrefs.toolKey({key:'C'})===''&&
      UKSPrefs.toolKey({key:'N'})==='r'&&UKSPrefs.toolKey({key:'l'})==='c'&&
      UKSPrefs.toolKey({key:'n',ctrlKey:true})==='n'&&UKSPrefs.toolKey({key:'r',metaKey:true})==='r'`));
    const exercise=async()=>{
      assert(await run(`pressKey('v');pressKey('r');pressKey('c');modeOn('select')&&!surfaceOn()`),'old shortcut still active');
      assert(await run(`$('bprompt').focus();pressKey('n',$('bprompt'));pressKey('l',$('bprompt'));
        $('bprompt').blur();modeOn('select')&&!surfaceOn()`),'typing changed tool');
      assert(await run(`pressKey('n');surfaceOn()`),'N did not start surface drawing');
      assert(await run(`pressKey('v');!surfaceOn()&&modeOn('select')`),'V did not return to selection');
      assert(await run(`pressKey('l');modeOn('cut')`),'L did not switch to cut');
      assert(await run(`pressKey('v');pressKey('X',document.body,{shiftKey:true});modeOn('cut')`),'Shift+X alias lost');
      assert(await run(`pressKey('v');UKS.project()===savedProject&&$('bundo').disabled`),'shortcut preferences modified the project');
    };
    await exercise();
    await boot();
    assert(await run(`!$('welcomeDialog').open&&UKSPrefs.prefs.theme==='green'&&checkLabels('N','L')`),'preferences lost after restart');
    await exercise();
    assert(await run(`$('bsettings').click();$('settingsHotkeys').click();$('resetToolKeys').click();
      currentKey('r')==='R'&&currentKey('c')==='C'&&checkLabels('N','L')`),'reset leaked before apply');
    assert(await run(`$('saveToolKeys').click();$('settingsClose').click();checkLabels('R','C')&&changed===1`));
    await boot();
    assert(await run(`pressKey('v');pressKey('n');pressKey('l');checkLabels('R','C')&&modeOn('select')&&!surfaceOn()`));
    assert(await run(`pressKey('r');surfaceOn()`));
    assert(await run(`pressKey('v');pressKey('c');modeOn('cut')&&UKS.project()===savedProject`));
    assert.deepEqual(errors,[]);
    console.log('PASS seven skins, conflict blocking, swap/cancel, R→N and C→L, input focus, tool hints, restart and reset');
    app.exit(0);
  }catch(e){
    console.error(e,errors);
    if(w&&!w.isDestroyed()){
      console.error(await run(`[document.activeElement?.id,$('toolKeyStatus')?.textContent,$('bmsg')?.textContent,$('bsurface3')?.outerHTML,document.querySelector('[data-mode=cut]')?.outerHTML]`).catch(()=>[]));
      await shot('failure');
    }
    app.exit(1);
  }
}).catch(e=>{console.error(e);app.exit(1)});
