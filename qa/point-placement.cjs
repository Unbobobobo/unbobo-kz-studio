// Run with a local Electron test host after node make.js. Exercise the real
// tools, native right-click arbitration and entity dialog on a sloped brush.
'use strict';
const {app, BrowserWindow} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {panel} = require('../tests/model_light169.test.js');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'uks-point-')));
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
setTimeout(() => app.exit(2), 60000);
app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 1180, height: 780, show: false, useContentSize: true,
    webPreferences: {backgroundThrottling: false},
  });
  const browser = window.webContents;
  const errors = [];
  browser.on('console-message', event => {
    if (event.level === 'error') errors.push(event.message);
  });
  browser.session.webRequest.onBeforeRequest((request, done) => done({cancel: /^https?:/.test(request.url)}));
  const run = text => browser.executeJavaScript(text, true);
  const click = async ([x, y], button = 'left') => {
    browser.sendInputEvent({type: 'mouseMove', x, y});
    browser.sendInputEvent({type: 'mouseDown', x, y, button, clickCount: 1});
    browser.sendInputEvent({type: 'mouseUp', x, y, button, clickCount: 1});
    await wait(100);
  };
  try {
    await window.loadFile(path.resolve(__dirname, '../UKS.html'));
    await wait(350);
    browser.focus();
    const position = await run(`
      if ($('welcomeDialog').open) $('welcomeEnter').click();
      const map = [IO.ent()];
      Build.fill(map, [-160, -160, -96, 320, 320, 96]);
      Advanced.affine(Build.flatten(map), [[1,0,0],[0,1,0],[.25,0,1]], [0,0,0]);
      UKS.importContent([{name: 'place.map',bytes: new TextEncoder().encode(IO.rawMap(map))}], true);
      UKS.choose(0);
      $('bfocus').click();
      document.querySelector('[data-mode=point]').click();
      $('bpoint').value = 'light';
      window.beforePlace = UKS.project();
      window.vPoint = $('bperspective');
      window.projectPoint = world => {
        const rect = vPoint.getBoundingClientRect();
        const camera = new THREE.PerspectiveCamera(48,rect.width/rect.height,.5,48000);
        camera.up.set(0,0,1);
        camera.position.set(...UKS.Flight.eye);
        camera.lookAt(...Studio.add(UKS.Flight.eye, UKS.Flight.direction));
        camera.updateMatrixWorld(true);
        const point = new THREE.Vector3(...world).project(camera);
        return [Math.round(rect.left+(point.x+1)*rect.width/2),Math.round(rect.top+(1-point.y)*rect.height/2)];
      };
      window.chgClass = name => {
        $('bpointClass').value = name;
        $('bpointClass').dispatchEvent(new Event('change'));
      };
      window.setProp = (name,value) => {
        const control = document.querySelector('#bfields [data-key16='+name+']');
        control.value = value;
        control.dispatchEvent(new Event('input'));
      };
      window.savePoint = () => $('bactions').lastElementChild.click();
      projectPoint([32,16,8])
    `);
    await click(position);
    const [x, , z] = await run("UKS.selected()[0].g.center");
    assert.ok(Math.abs(z - x / 4) < .0001, 'entity must stay on the actual sloped plane');
    assert.ok(await run("UKS.items.length===2 && UKS.selected()[0].cls==='light'"));
    await run("window.afterPlace=UKS.project(); $('bundo').click()");
    assert.ok(await run('UKS.project() === beforePlace'));
    await run("$('bredo').click()");
    assert.ok(await run('UKS.project() === afterPlace'));
    await click(position, 'right');
    assert.ok(await run("$('bmodal').open && $('bpointClass').value==='light' && !UKS.Flight.active"));
    assert.ok(await run(`
      setProp('targetname','lampA');
      chgClass('cycler_sprite');
      $('bpointFile').dispatchEvent(new Event('cancel',{bubbles:true}));
      $('bmodal').open && $('bpointFile').accept==='.mdl,.spr' && UKS.project()===afterPlace
    `));
    await run(`
      const file = new File([Uint8Array.from(atob('${panel().toString('base64')}'), c=>c.charCodeAt(0))],'sign.mdl');
      const transfer = new DataTransfer();
      transfer.items.add(file);
      $('bpointFile').files = transfer.files;
      $('bpointFile').dispatchEvent(new Event('change'));
    `);
    await wait(150);
    assert.equal(await run("document.querySelector('[data-key16=model]').value"), 'models/sign.mdl');
    await run("chgClass('light'); chgClass('cycler_sprite'); savePoint()");
    await wait(80);
    assert.ok(await run(`
      !$('bmodal').open && UKS.selected()[0].cls==='cycler_sprite' &&
      UKS.selected()[0].e.kv.model==='models/sign.mdl' &&
      UKS.selected()[0].e.kv.targetname==='lampA' && !('_light' in UKS.selected()[0].e.kv)
    `));
    await run("$('bundo').click()");
    assert.ok(await run('UKS.project()===afterPlace'));
    await run("$('bredo').click(); $('bprops').click(); setProp('model','sprites/fx/glass.spr');savePoint()");
    await wait(80);
    assert.ok(await run("!$('bmodal').open && UKS.selected()[0].e.kv.model==='sprites/fx/glass.spr'"));
    assert.ok(await run(`
      const beforeDrag = UKS.project();
      const [sx,sy] = projectPoint([0,0,0]);
      const fire = (kind,dx) => vPoint.dispatchEvent(new PointerEvent('pointer'+kind,{
        pointerId: 81, button: 0, buttons: kind==='up'?0:1, bubbles:true, clientX:sx+dx, clientY:sy
      }));
      fire('down',0); fire('move',15); fire('move',0); fire('up',0);
      fire('down',0); fire('cancel',0); fire('up',0);
      UKS.project()===beforeDrag
    `));
    assert.deepEqual(errors, []);
    console.log('PASS 3D sloped point, right-click type/attributes, picker cancel, MDL/SPR, undo, redo, drag and pointer cancellation');
    app.exit(0);
  } catch (error) {
    console.error(error, errors, await run("[$('bmsg')?.textContent, $('berror')?.textContent, $('btitle')?.textContent, UKS.selected().map(item=>item.cls)]").catch(() => null));
    app.exit(1);
  }
}).catch(error => {
  console.error(error);
  app.exit(1);
});
