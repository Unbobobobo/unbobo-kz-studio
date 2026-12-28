'use strict';
const assert = require('node:assert/strict');
const {Build, Advanced, IO, EditTools, NativeIO, Surface112, SolidKit, UKSTypedCore, read} = require('../boot');
const {surfaceAnchor, changeClass} = UKSTypedCore.pointPlacement;
const definitions = EditTools.readFGD(read('UKS-KZ.fgd')).roots;
const entity = definitions.find(def => def.name === 'cycler_sprite');
assert.equal(entity.kind, 'pointclass');
for (const key of ['model', 'framerate', 'scale', 'body', 'skin']) {
  assert.ok(entity.fields.some(field => field.key === key), key);
}

const doc = [IO.ent()];
Build.fill(doc, [-64, -64, -64, 128, 128, 128]);
Advanced.affine(Build.flatten(doc), [[1, 0, 0], [0, 1, 0], [.25, 0, 1]], [0, 0, 0]);
const brush = Build.flatten(doc)[0];
for (const face of brush.g.fs) {
  const frame = Surface112.frame(face);
  const hit = SolidKit.avg(face.poly);
  const {base} = surfaceAnchor(frame, hit, 0, Surface112);
  assert.ok(Math.abs(SolidKit.dot(face.n, base) - face.d) < 1e-6);
  assert.ok(Math.hypot(...SolidKit.sub(base, hit)) < 1e-6);
}
const tiny = IO.geo(Build.block([1, 1, 0], [3, 3, 4], 'KB_TILE'));
const top = Surface112.frame(tiny.fs.find(face => face.n[2] === 1));
assert.deepEqual(surfaceAnchor(top, [2, 2, 4], 16, Surface112).base, [2, 2, 4]);
assert.throws(() => surfaceAnchor(top, [12, 50, 4], 0, Surface112), /超出/);

const light = {classname: 'light', targetname: 'warm', target: 'relay', origin: '2 1 4', _light: '0 0 0 10'};
const changed = changeClass(light, 'cycler_sprite', {skin: '0', framerate: '1'});
assert.equal(changed.origin, light.origin);
assert.equal(changed.targetname, light.targetname);
assert.equal(changed.target, light.target);
assert.equal(changed.skin, '0');
assert.equal(changed._light, undefined);
assert.deepEqual(changeClass(changed, 'light', {}, light), light);
for (const [source, model] of [['cycler', 'models/library/torch.mdl'], ['env_sprite', 'sprites/library/glow.spr']]) {
  const point = changeClass({classname: source, model, origin: '4 6 8'}, 'cycler_sprite', {});
  assert.equal(point.model, model);
  const map = [...doc, {kv: point, solids: []}];
  const loaded = [IO.readMAP(IO.rawMap(map)).all];
  for (const extension of ['rmf', 'jmf']) {
    loaded.push(IO.parseFile('entity.' + extension, NativeIO.write(extension, map, {})).all);
  }
  for (const entities of loaded) {
    const restored = entities.find(item => item.kv.classname === 'cycler_sprite');
    assert.equal(restored.kv.model, model);
    assert.equal(restored.kv.origin, '4 6 8');
  }
}
console.log('PASS point placement on slopes, narrow faces, point class drafts and MDL/SPR through MAP/RMF/JMF');
