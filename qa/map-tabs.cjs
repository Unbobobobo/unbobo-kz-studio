// Offline integration check through the desktop bridge with in-memory files.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {app, BrowserWindow} = require('electron');
const {IO, Build, NativeIO, K, TexLab} = require('../boot');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'uks-map-tabs-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
setTimeout(() => app.exit(2), 60000);

function createFile(name, x, ext = 'uks.json') {
  const doc = [IO.ent()];
  Build.fill(doc, [x, 0, 0, 96, 96, 32], 'KB_TILE');
  const source = IO.rawMap(doc);
  const project = {editor: 'UKS', schemaVersion: 2, name, source, library: ''};
  const data = ext === 'uks.json' ? JSON.stringify(project) :
    ext === 'map' ? source : NativeIO.write(ext, doc, {});
  return {name: name + '.' + ext, bytes: Buffer.from(data)};
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1280, height: 800, show: false, useContentSize: true,
    webPreferences: {backgroundThrottling: false},
  });
  const wc = win.webContents;
  const page = fs.readFileSync(path.resolve(__dirname, '../UKS.html'), 'utf8').replace('<head>',
    '<head><script>window.runtime={EventsOn(name,callback){window.closeRequest=callback}}</script>' +
    '<meta name="uks-webview-session" content="' + 'b'.repeat(64) + '">');
  const opened = new Map(), saved = [], backups = [], errors = [], quit = [];
  const json = body => new Response(JSON.stringify(body), {headers: {'Content-Type': 'application/json'}});
  let chosen = [], serial = 0, saving, cancelSave = false;
  wc.on('console-message', event => { if (event.level === 'error') errors.push(event.message); });
  wc.session.protocol.handle('https', () => new Response(null, {status: 403}));
  wc.session.protocol.handle('http', async request => {
    const url = new URL(request.url);
    if (url.host !== 'wails.localhost') return new Response(null, {status: 403});
    switch (url.pathname) {
      case '/': return new Response(page, {headers: {'Content-Type': 'text/html; charset=utf-8'}});
      case '/status': return json({ready: false, source: 'none'});
      case '/desktop167/open':
        return json({files: chosen.splice(0).map(input => {
          const ticket = String(++serial);
          opened.set(ticket, input);
          return {ticket, name: input.name, size: input.bytes.length};
        })});
      case '/desktop167/read': return new Response(opened.get(url.searchParams.get('ticket')).bytes);
      case '/desktop167/claim': return json({handle: opened.get((await request.json()).ticket).name});
      case '/desktop167/save-begin':
        saving = await request.json();
        return json(cancelSave ? {ok: false, canceled: true} : {ticket: 'save'});
      case '/desktop167/save-chunk':
        saving.project = JSON.parse(await request.text());
        return json({ok: true});
      case '/desktop167/save-finish':
        saved.push(saving);
        return json({ok: true, handle: saving.handle, filename: saving.name});
      case '/desktop167/quit-state':
        quit.push((await request.json()).dirty);
        return json({ok: true});
      case '/backup': {
        const data = await request.json();
        if (data.Action === 'save') backups.push(data);
        return json({OK: true, List: []});
      }
      default: return json({});
    }
  });
  const run = code => wc.executeJavaScript(code, true);
  const click = async id => { await run("$('" + id + "').click();true"); await wait(100); };
  async function key(keyCode, modifiers = ['control']) {
    for (const type of ['keyDown', 'keyUp']) wc.sendInputEvent({type, keyCode, modifiers});
    await wait(80);
  }
  async function check(test) {
    for (let i = 0; i < 35; i++) {
      if (await run(test)) return;
      await wait(50);
    }
    assert.fail(test);
  }
  try {
    await win.loadURL('http://wails.localhost/');
    await wait(350);
    wc.focus();
    await run(`
      if ($('welcomeDialog').open) $('welcomeEnter').click();
      window.mapName = () => JSON.parse(UKS.project()).name;
      window.dismiss = () => { if ($('bmodal').open) $('bmodal').close(); $('bxyView').focus(); };
      window.activeTab = () => document.querySelector('#bmapTabs .current span').textContent;
      window.clickTab = index => document.querySelectorAll('#bmapTabs .tabName')[index].click();
      window.original = UKS.project();
      true
    `);
    chosen = [createFile('map_first', 0), {name: 'broken.map', bytes: Buffer.from('malformed')}];
    await click('bopen');
    await check("$('bmodal').open && UKS.project()===original && $('bmapTabs').hidden");
    await run('dismiss()');
    chosen = [createFile('map_first', 0), createFile('map_second', 320)];
    await click('bopen');
    await check("mapName()==='map_first' && !$('bmapTabs').hidden && $('bundo').disabled");
    await run(`
      dismiss(); UKS.choose(0); $('bsnap').value=8;
      UKS.views[0].x=147; window.first=UKS.project(); true
    `);
    await key('Right', []);
    await check('UKS.items[0].g.lo[0]===8');
    await run('window.firstEdit=UKS.project(); true');
    await key('C');
    await key('Tab');
    await check("mapName()==='map_second' && $('bundo').disabled && UKS.items.length===1");
    await run("window.second=UKS.project();$('bsnap').value=32;true");
    await key('V', ['control','shift']);
    await check('UKS.items.length===2 && UKS.items[1].g.lo[0]===8');
    await key('Z');
    await check('UKS.project()===second');
    await click('bsave');
    assert.equal(saved[0]?.handle, 'map_second.uks.json');
    assert.equal(saved[0]?.project.name, 'map_second');
    await run('window.closeRequest("second"); true');
    await wait(100);
    assert.deepEqual(quit, [true], 'Inactive map is still dirty');
    await run('clickTab(0); true');
    await check("UKS.project()===firstEdit && activeTab().includes('•') && UKS.views[0].x===147 && $('bsnap').value==='8' && UKS.selected()[0]?.id===0");
    await key('Z');
    await check('UKS.project()===first');
    await key('Y');
    await check('UKS.project()===firstEdit');
    await click('bsave');
    assert.equal(saved[1]?.handle, 'map_first.uks.json');
    assert.equal(saved[1]?.project.name, 'map_first');
    await run('window.closeRequest("first"); true');
    await wait(100);
    assert.deepEqual(quit, [true, false]);
    assert.ok(backups.some(row => row.Name === 'map_first') && backups.some(row => row.Name === 'map_second'));
    assert.ok(backups.every(row => row.Name === row.Project.name));
    chosen = [createFile('third', 800, 'map')];
    await click('bopen');
    await check("$('bmodal').open && $('bdesc').textContent.includes('两张') && UKS.project()===firstEdit");
    await run('dismiss();clickTab(1); true');
    await check("UKS.project()===second && $('bsnap').value==='32'");
    await key('Y');
    await check('UKS.items.length===2');
    cancelSave = true;
    await click('bcloseMap');
    await run("$('bactions').lastElementChild.click();true");
    await check("!$('bmodal').open && !$('bmapTabs').hidden && activeTab().includes('•')");
    cancelSave = false;
    await click('bcloseMap');
    await run("$('bactions').lastElementChild.click();true");
    await check("$('bmapTabs').hidden && UKS.project()===firstEdit");
    const tile = K.lib([121,153,162]).find(t => t.name === 'KB_TILE');
    chosen = [createFile('third', 800, 'map'), {name: 'tile.wad',bytes: Buffer.from(K.wad([TexLab.rename(tile,'NEWTILE')]))}];
    await click('bopenOther');
    await check("mapName()==='third' && JSON.parse(UKS.project()).library.length>0");
    await run('dismiss(); clickTab(0); true');
    await check("UKS.project()===firstEdit && !JSON.parse(UKS.project()).library");
    await run("document.querySelectorAll('#bmapTabs .tabClose')[1].click();true");
    await check("$('bmodal').open && $('bdesc').innerText.includes('third')");
    cancelSave = true;
    await run("$('bactions').lastElementChild.click();true");
    await check("!$('bmodal').open && !$('bmapTabs').hidden && UKS.project()===firstEdit");
    cancelSave = false;
    await run("document.querySelectorAll('#bmapTabs .tabClose')[1].click();true");
    await run("$('bactions').children[1].click();true");
    await check("$('bmapTabs').hidden && UKS.project()===firstEdit");
    await click('bcloseMap');
    chosen = [createFile('native_a',0,'jmf'), createFile('native_b',320,'rmf')];
    await click('bopen');
    await check("mapName()==='native_a' && !$('bmapTabs').hidden");
    await run('dismiss();clickTab(1);true');
    await check("mapName()==='native_b' && UKS.items.length===1");
    await run(`
      const recipe = {kind:'road',pts:[[0,256,0],[352,256,64]],mat:'KB_TILE',
        linkedTop:{edge:'left',width:8,height:128,mat:'SKY'}};
      const blocks = Construction12.preview(recipe).blocks;
      const route = [IO.ent()]; route[0].solids = blocks;
      const members = blocks.map((_,id)=>id);
      const meta = {constructions:[Construction12.record(recipe,members,blocks)]};
      const source = JSON.stringify({editor:'UKS',schemaVersion:2,name:'linked',source:IO.rawMap(route),meta});
      UKS.importContent([{name:'linked.uks.json',bytes:new TextEncoder().encode(source)}],true);
      UKS.choose(members); $('bxyView').focus(); true
    `);
    await key('C');
    await key('Tab');
    await key('V', ['control','shift']);
    await check("mapName()==='native_a' && UKS.meta.constructions[0].linkedTop.mat==='SKY'");
    await run("UKS.choose(1);$('bpathEdit').click();true");
    await check("!$('bpathPanel').hidden && $('bpathTopEdge').value==='left'");
    await run('clickTab(1);true');
    await check("mapName()==='native_a' && !$('bpathPanel').hidden");
    await key('Escape', []);
    await key('Escape', []);
    await run('clickTab(1);true');
    await check("mapName()==='linked' && UKS.meta.constructions[0].linkedTop.mat==='SKY'");
    await run("UKSI18N.set('en');true");
    await check("$('bcloseMap').textContent==='Close Current Map' && $('bopenOther').textContent==='Open in Other Tab…'");
    win.setContentSize(980, 700);
    await wait(150);
    await check(`[...document.querySelectorAll('#bmapTabs, #bmapTabs button')].every(node=>{
      const rect=node.getBoundingClientRect();
      return rect.width>0 && rect.left>=0 && rect.right<=innerWidth && rect.bottom<=$('bviews').getBoundingClientRect().top+1
    })`);
    assert.deepEqual(errors, []);
    console.log('PASS two maps, atomic open, independent handles, histories, selections, camera, backup, WAD, cancel, clipboard, JMF/RMF and close protection');
    app.exit(0);
  } catch (error) {
    console.error(error, errors, await run("[$('bfileName')?.innerText,$('btitle')?.textContent,$('bdesc')?.innerText,$('bmsg')?.textContent,$('berror')?.innerText,document.activeElement?.id]").catch(() => []));
    app.exit(1);
  }
}).catch(error => {console.error(error); app.exit(1);});
