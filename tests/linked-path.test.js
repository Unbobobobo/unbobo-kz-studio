'use strict';
const assert = require('node:assert/strict');
const {
  Construction12: paths, Clip16, IO, K: studio, Build, NativeIO, Diagnostics,
  SpatialIndex, TexLab, SolidKit,
} = require('../boot');

const loop = [[0, 0, 0], [512, 0, 0], [512, 384, 0], [0, 384, 0]];
const config = {
  kind: 'road', closed: true, mat: 'KB_TILE', pts: loop,
  params: {width: 96, height: 16},
  linkedTop: {edge: 'outer', width: 16, height: 192, mat: 'SKY'},
};

function verify(recipe) {
  const before = JSON.stringify(recipe);
  const plan = paths.preview(recipe);
  assert.equal(JSON.stringify(recipe), before);
  const n = plan.blocks.length / 2;
  assert.ok(Number.isInteger(n));
  const base = plan.solids.slice(0, n);
  const upper = plan.solids.slice(n);
  for (const [i, solid] of upper.entries()) {
    assert.ok(solid.fs.every(f => f.tex === recipe.linkedTop.mat));
    for (const point of solid.fs[1].poly) {
      const roof = base[i].fs[0];
      assert.ok(Math.abs(SolidKit.dot(roof.n, point) - roof.d) < .001, 'wall must follow the supporting slope');
      assert.ok(base[i].fs.every(f => SolidKit.dot(f.n, point) <= f.d + .001));
    }
    assert.ok(Math.abs(solid.size[2] - recipe.linkedTop.height -
      (Math.max(...solid.fs[1].poly.map(p => p[2])) - Math.min(...solid.fs[1].poly.map(p => p[2])))) < .001);
  }
  for (const [i, solid] of plan.solids.entries()) {
    assert.ok(!plan.solids.slice(0, i).some(other => SpatialIndex.overlap(solid, other)));
  }
  const doc = [IO.ent()];
  doc[0].solids = plan.blocks;
  const row = paths.record(recipe, plan.blocks.map((_, i) => i), plan.blocks);
  const map = IO.rawMap(doc);
  assert.ok(!map.includes('linkedTop'));
  const items = Build.flatten(IO.readMAP(map).all);
  const [read] = paths.read(JSON.parse(JSON.stringify([row])), items);
  assert.deepEqual(read, row);
  assert.deepEqual(paths.preview(read).blocks, plan.blocks);
  assert.deepEqual(Diagnostics.geometry(items), []);
  for (const ext of ['jmf', 'rmf']) {
    const reopened = IO.parseFile('linked.' + ext, NativeIO.write(ext, doc, {})).all;
    const list = Build.flatten(reopened);
    assert.equal(list.length, plan.blocks.length);
    assert.deepEqual(Diagnostics.geometry(list), []);
    assert.ok(list.slice(n).every(it => it.g.fs.every(f => f.tex === recipe.linkedTop.mat)));
  }
  return {plan, items, row};
}

for (const pts of [loop, loop.toReversed()]) {
  for (const edge of ['inner', 'outer']) {
    const {plan} = verify({...config, pts, linkedTop: {...config.linkedTop, edge}});
    assert.equal(plan.blocks.length, 8);
    const x = plan.topEdge.map(p => p[0]);
    const sign = edge === 'outer' ? 1 : -1;
    assert.equal(Math.min(...x), -48 * sign);
    assert.equal(Math.max(...x), 512 + 48 * sign);
    assert.ok(plan.topEdge.every(p => p[2] === 16));
  }
}
for (const edge of ['left', 'right']) {
  const {plan} = verify({
    ...config, kind: 'wall', closed: false,
    pts: [[0, 0, 0], [256, 0, 64], [256, 320, 32]],
    linkedTop: {...config.linkedTop, edge, mat: 'KB_SIDE'},
  });
  assert.equal(plan.blocks.length, 8);
  assert.equal(plan.topEdge[0][1], edge === 'left' ? 48 : -48);
  assert.equal(plan.topEdge[1][2], 80);
}
const {plan} = verify({...config, params: {width: 16, height: 100}});
assert.equal(plan.topEdge[0][2], 100);
assert.equal(plan.solids.at(-1).hi[2], 292);
assert.deepEqual(paths.text('沿这条路径生成道路，路宽160，路厚24'), {kind: 'road', params: {width: 160, height: 24}});
for (const patch of [{edge: 'left'}, {height: 8191}, {height: 0}, {width: 97}, {width: 0}, {mat: 'CLIP'}, {mat: studio.MARK}]) {
  assert.throws(() => paths.preview({...config, linkedTop: {...config.linkedTop, ...patch}}));
}
assert.throws(() => paths.preview({...config, kind: 'pillar', closed: false}));
assert.throws(() => paths.preview({...config, linkedTop: {...config.linkedTop, height: 4095}}), /4095/);

const source = verify({...config, linkedTop: {...config.linkedTop, mat: 'WALLTOP'}});
const library = new Map(studio.lib([121, 153, 162]).map(t => [t.name, t]));
library.set('WALLTOP', TexLab.rename(library.get('KB_SIDE'), 'WALLTOP'));
const metadata = {groups: [], constructions: [source.row]};
const capture = list => Clip16.capture(list, metadata, name => library.get(name));
const clip = capture(source.items);
const dest = new Map(library);
dest.set('WALLTOP', TexLab.rename(library.get('KB_TILE'), 'WALLTOP'));
const paste = Clip16.plan(clip, [IO.ent()], {groups: []}, name => dest.get(name), dest.keys(), {delta: [400, -128, 72]});
const [row] = paste.paths;
assert.equal(row.linkedTop.mat, 'WALLTOP_P1');
assert.equal(source.row.linkedTop.mat, 'WALLTOP');
assert.deepEqual(row.pts[0], [400, -128, 72]);
assert.deepEqual(paths.preview(row).blocks, paste.world);
assert.deepEqual(capture(source.items.slice(0, 2)).partial, ['road']);
console.log('PASS linked walls, roads, winding, slopes, MAP/JMF/RMF, editable project and cross-map materials');
