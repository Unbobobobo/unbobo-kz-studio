'use strict';
const assert=require('node:assert/strict');
const boot=require('../boot');
const {V,B,A,I,E,K,Native}=new Function('module',boot.code+(boot.code.includes('const Vertex107=')?'':'\n'+boot.read('web/core/vertex107.js'))+
 '\nreturn {V:Vertex107,B:Build,A:Advanced,I:IO,E:EditTools,K:SolidKit,Native:NativeIO}')(undefined);
const fail=(fn,re)=>assert.throws(fn,re);
const cube=[0,0,0,128,128,128],xy=[0,1,2],xz=[0,2,1];
const make=(...boxes)=>{const d=[I.ent()];boxes.forEach(box=>B.fill(d,box));return d};
const close=(p,q,t=.001)=>Math.hypot(...K.sub(p,q))<t;
const find=(top,axes,kind,xy)=>V.project(top,axes).find(h=>h.kind===kind&&close(h.pos,xy));
const at=(g,pt)=>E.vertices(g).some(q=>close(q,pt));
const verify=g=>{assert.ok(A.volume(g)>0);for(const f of g.fs)assert.ok(A.validAxes(f.axes,f.n)&&f.poly.length>=3)};
const d=make(cube);
A.applyCuts(A.cut(B.flatten(d),xy,[0,0],[128,128],'KB_SIDE'));
// A third selected brush projects to the same point in XZ but does not share it.
B.fill(d,[0,272,0,128,128,128]);
const before=I.rawMap(d),items=B.flatten(d),top=V.topology(items);
assert.equal(top.nodes.length,16);
const handle=find(top,xz,'point',[128,128]);
assert.ok(handle.options.length>=3);
const nodes=V.pick(top,handle);
assert.equal(nodes.length,1);assert.equal(nodes[0].refs.length,2);
assert.ok(close(nodes[0].p,[128,128,128]));
assert.ok(close(V.pick(top,handle,{altKey:true})[0].p,[128,400,128]));
assert.ok(close(V.pick(top,handle,{shiftKey:true})[0].p,[128,0,128]));
const jobs=V.preview(nodes,[0,0,16]);
assert.equal(jobs.length,2);assert.equal(I.rawMap(d),before);
for(const job of jobs){assert.ok(at(job.g,[128,128,144]));verify(job.g)}
let marked=0;B.onChange=(row,original)=>{marked++;assert.notEqual(row,original)};
V.apply(jobs);delete B.onChange;
assert.equal(marked,2);
const moved=B.flatten(d);
assert.ok(moved.slice(0,2).every(it=>at(it.g,[128,128,144])&&!at(it.g,[128,128,128])));
assert.equal(moved[2].lines,items[2].lines);
fail(()=>V.apply(jobs),/几何已经变化/);
assert.equal(I.readMAP(I.rawMap(d)).count,3);
for(const fmt of ['jmf','rmf']){
 const file=Native.write(fmt,d,{},()=>({w:128,h:128})),r=I.parseFile('vertex.'+fmt,file);
 assert.equal(r.count,3);
 for(const it of B.flatten(r.all).slice(0,2))assert.ok(at(it.g,[128,128,144]))
}
// The first brush could accept the proposed move, but its neighbor collapses.
const invalid=make(cube,[128,0,0,16,128,128]),source=I.rawMap(invalid);
const invalidTop=V.topology(B.flatten(invalid)),corner=V.pick(invalidTop,find(invalidTop,xz,'point',[128,128]));
assert.equal(corner[0].refs.length,2);
assert.equal(V.preview([{...corner[0],refs:corner[0].refs.slice(0,1)}],[16,0,0]).length,1);
fail(()=>V.preview(corner,[16,0,0]),/固体 #2/);
fail(()=>V.preview(corner,[0,0,5000]),/4095/);
fail(()=>V.preview(corner,[0,NaN,1]),/无效/);
assert.equal(I.rawMap(invalid),source);
assert.deepEqual(V.preview(corner,[0,0,0]),[]);
const changed=V.preview(corner,[0,0,16]);
invalid[0].solids[1]=invalid[0].solids[1].slice();
fail(()=>V.apply(changed),/几何已经变化/);
assert.equal(I.rawMap(invalid),source);
// Ordinary projected vertices preserve the previous editor's single-brush behavior.
const one=make(cube),it=B.flatten(one)[0],mesh=V.topology([it]);
assert.equal(mesh.edges.length,12);
for(const axes of [xy,xz,[1,2,0]]){
 const h=find(mesh,axes,'point',[0,0]),edge=find(mesh,axes,'edge',[64,128]);
 assert.equal(V.pick(mesh,h).length,2);
 assert.equal(V.pick(mesh,h,{altKey:true})[0].p[axes[2]],128);
 assert.equal(V.pick(mesh,h,{shiftKey:true})[0].p[axes[2]],0);
 const ends=V.pick(mesh,edge),offset=[0,0,0];offset[axes[1]]=24;
 assert.equal(ends.length,2);
 const job=V.preview(ends,offset)[0];verify(job.g);
 for(const {p} of ends)assert.ok(at(job.g,p.map((v,j)=>v+offset[j])));
 for(const n of mesh.nodes)if(!ends.includes(n))assert.ok(at(job.g,n.p));
 const side=it.g.fs.find(f=>ends.every(e=>Math.abs(K.dot(e.p,f.n)-f.d)<.001)&&f.n[axes[2]]===1);
 const movedSide=job.g.fs.find(f=>f.n[axes[2]]===1);
 for(const e of ends)assert.ok(close(A.uv(movedSide.axes,e.p.map((v,j)=>v+offset[j])),A.uv(side.axes,e.p)))
}
const pair=make(cube,[128,0,0,128,128,128]);const joined=V.topology(B.flatten(pair));
const edgeNodes=V.pick(joined,find(joined,xy,'edge',[128,64]));
assert.equal(edgeNodes.length,2);assert.ok(edgeNodes.every(n=>n.refs.length===2));
const edgeJobs=V.preview(edgeNodes,[0,0,16]);assert.equal(edgeJobs.length,2);
for(const j of edgeJobs)for(const n of edgeNodes)assert.ok(at(j.g,[n.p[0],n.p[1],144]));
// Welding removes exactly the selected excess vertices. Other anchors and original
// face texture ownership are retained, including the four slopes of a pyramid.
const painted=make(cube);painted[0].solids[0]=painted[0].solids[0].map((s,j)=>s.replace('KB_TILE','TEST_'+j));
const brush=B.flatten(painted)[0],pts=E.vertices(brush.g);
const high=pts.flatMap((p,j)=>p[2]===128?[j]:[]),snapshot=I.rawMap(painted);
const w=V.weld(brush,high),pyramid=I.geo(w.rows);
verify(pyramid);assert.equal(w.count,5);assert.ok(close(w.dest,[64,64,128]));
assert.ok(Math.abs(A.volume(pyramid)-128**3/3)<.01);
for(const p of pts.filter(p=>p[2]===0))assert.ok(at(pyramid,p));
const topName=brush.g.fs.find(f=>f.n[2]>.99).tex;
assert.deepEqual(new Set(pyramid.fs.map(f=>f.tex)),new Set(brush.g.fs.map(f=>f.tex).filter(t=>t!==topName)));
const spike=V.weld(brush,high,high[2]);
assert.ok(close(spike.dest,pts[high[2]]));verify(I.geo(spike.rows));
assert.equal(V.weld(brush,high.slice(0,2)).count,7);
fail(()=>V.weld(brush,[0]),/至少/);
fail(()=>V.weld(brush,[0,0]),/至少/);
fail(()=>V.weld(brush,[1,99]),/编号/);
fail(()=>V.weld(brush,[1,2],0),/勾选/);
fail(()=>V.weld(brush,[0,1,2,3,4,5]),/至少/);
fail(()=>V.weld(brush,[0,pts.findIndex(p=>p.every((c,i)=>c+pts[0][i]===128))]),/退化|消失/);
assert.equal(I.rawMap(painted),snapshot);
fail(()=>V.topology([]),/固体/);fail(()=>V.topology([{point:true}]),/点实体/);
console.log('顶点联动通过 · 三视图深度与共点区分、整边平移、UV 与分组回调、焊接、整批拒绝退化与过期预览、MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-vertex-')),name='vertex_seam';
 try{
  const map=make(cube);
  A.applyCuts(A.cut(B.flatten(map),xy,[0,0],[128,128],'KB_SIDE'));
  const t=V.topology(B.flatten(map));
  V.apply(V.preview(V.pick(t,find(t,xz,'point',[128,128])),[0,0,16]));
  B.fill(map,[224,0,0,128,128,128]);
  const em=V.topology([B.flatten(map)[2]]);
  V.apply(V.preview(V.pick(em,find(em,xz,'edge',[288,128])),[0,0,32]));
  B.fill(map,[448,0,0,128,128,128]);
  const cap=B.flatten(map)[3],upper=E.vertices(cap.g).flatMap((p,i)=>p[2]===128?[i]:[]);
  B.change(cap,V.weld(cap,upper).rows);
  B.room(map);
  fs.writeFileSync(path.join(dir,'studio.wad'),boot.K.wad([...boot.K.lib([122,154,180]),boot.K.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(map).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...extra] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const f=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const q=cp.spawnSync(f,['-threads','4',...extra,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(q.error)throw q.error;
   assert.equal(q.status,0,exe+' '+name+' '+q.stdout.slice(-1800)+q.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')),exe+' reported an error');
   assert.doesNotMatch(q.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));assert.equal(data.readInt32LE(0),30);
  assert.ok(data.includes('UKS_UNBOBO')&&data.readInt32LE(8+8*8)>0);
  const start=data.readInt32LE(4+3*8),size=data.readInt32LE(8+3*8),vertices=[];
  for(let i=start;i<start+size;i+=12)vertices.push([0,4,8].map(k=>data.readFloatLE(i+k)));
  for(const expected of [[128,128,144],[224,128,160],[352,128,160],[512,64,128]])
   assert.ok(vertices.some(p=>close(p,expected,.02)),expected+' missing in BSP');
  console.log('VHLT BSP v30 通过 · 共点联动、整边移动、焊接尖顶的坐标、光照与署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
