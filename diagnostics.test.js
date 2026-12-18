'use strict';
const assert=require('node:assert/strict'),{parse}=require('./diagnostics.js'),fs=require('node:fs');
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
