'use strict';
const assert=require('node:assert/strict'),{parse}=require('../web/core/diagnostics.js'),fs=require('node:fs');
const quad='-1 2 3\n5 2 3\n5 8 3\n-1 8 3\n';
for(const prefix of ['0 17 -1 -1 4','17 -1 -1 4']){
 const hull=parse('demo.p1',prefix+'\n'+quad+'\n-1 -1 -1 -1 -1\n'+prefix+'\n'+quad);
 assert.equal(hull.records,2);assert.deepEqual(hull.bounds.center,[2,5,3]);assert.equal(hull.lines.length,48)
}
for(const header of ['PRT1\n2\n1\n','2\n1\n1\n1\n']){
 const portal=parse('PRT',header+'3 0 1 (-1 2 3) (4 5 6) (1 2 3)\n');assert.equal(portal.segments,3);
 assert.deepEqual(Array.from(portal.lines.slice(-3)),[-1,2,3])
}
assert.equal(parse('pts','0 1 2\n0 3 4\n0 -1 5').segments,2);
assert.equal(parse('lin','-20 -1 0 - -22 -4 -5\n-30 1 2 - 0 3 4\n').lines.length,12);
for(const [kind,s] of [['prt','3\n1\n1\n2\n'],['p2','0 1 2 3 4\n0 0 0\n'],['p3','7 8 9 -7'],['p0','-1 -1 -1 -1 -1'],['lin','NaN -1 0 - 1 0 0'],['pts','1 1 1'],['pts','0 0 0\n-1 1e99 4'],['pts','0 0 0\n0 0 ' + '1'.repeat(65537)],['log','1 2 3\n1 2 3']])assert.throws(()=>parse(kind,s));
for(const file of process.argv.slice(2)){const r=parse(file,fs.readFileSync(file,'utf8'));console.log(file,r.kind,r.records,r.segments,r.clipped)}
console.log('诊断线框读取与错误提示测试通过。')

const {geometry}=require('../web/core/diagnostics.js'),{IO:I,Build:B}=require('../boot');
const owner=I.ent(),other=I.ent('func_wall');
owner.solids.push(B.block([0,0,0],[128,128,128],'KB_TILE'));
other.solids.push(B.block([0,0,0],[128,128,128],'KB_SIDE'));
const doc=[owner,other,B.point('light',[0,0,256])];
let list=B.flatten(doc);
assert.deepEqual(geometry(list),[],'independent entities are not duplicates');
owner.solids.push(other.solids[0].slice().reverse(),B.block([256,0,0],[256.05,128,128],'KB_SIDE'));
owner.solids.push(B.block([4200,0,0],[4300,100,100],'KB_TILE'));
list=B.flatten(doc);
const before=I.rawMap(doc),warnings=geometry(list);
assert.equal(warnings.length,3);
assert.ok(warnings.some(w=>w.id===1&&w.why.includes('#1')&&w.why.includes('完全重合')));
assert.ok(warnings.some(w=>w.id===2&&w.why.includes('极短边')));
assert.ok(warnings.some(w=>w.id===3&&w.why.includes('超出')));
assert.equal(geometry(list,1).length,1);
assert.equal(geometry(list,0).length,0);
assert.equal(before,I.rawMap(doc),'map audit never changes the source');
const broken=JSON.parse(JSON.stringify(list[0]));
broken.g.fs.push(broken.g.fs[0]);assert.match(geometry([broken])[0].why,/重复平面/);
broken.g.fs.pop();broken.g.fs[0].poly=[[0,0,0],[0,8,0],[0,16,0]];
assert.match(geometry([broken])[0].why,/退化/);
broken.g.fs[0].poly.pop();assert.match(geometry([broken])[0].why,/无效/);
console.log('几何自检通过 · 重合固体、独立实体、重复面、面退化、极短边、边界、结果限额与只读性');
