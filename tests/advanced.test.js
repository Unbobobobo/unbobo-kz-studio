'use strict';
const assert=require('node:assert/strict');
const boot=require('../boot');
const {A,B,I,E,K,S}=new Function('module',boot.code+(boot.code.includes('const Advanced=')?'':'\n'+boot.read('web/core/advanced.js'))+
 '\nreturn {A:Advanced,B:Build,I:IO,E:EditTools,K:SolidKit,S:Studio}')(undefined);
const near=(x,y,eps=.001)=>assert.ok(Math.abs(x-y)<=eps,x+' ≠ '+y);
const vecNear=(a,b,tolerance)=>{assert.equal(a.length,b.length);a.forEach((x,j)=>near(x,b[j],tolerance))};
const mk=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
const xyz=[0,1,2],cube=[0,0,0,64,64,64];
for(const axes of [xyz,[0,2,1],[1,2,0]]){
 const d=mk(cube,cube),list=B.flatten(d);
 for(const side of ['both','left','right']){
  const jobs=A.cut(list,axes,[0,16],[64,16],'UKS_ALLOY',side);
  assert.equal(jobs.length,2);
  for(const {pieces} of jobs){
   assert.equal(pieces.length,side==='both'?2:1);
   if(side==='left')near(I.geo(pieces[0]).lo[axes[1]],16);
   if(side==='right')near(I.geo(pieces[0]).hi[axes[1]],16);
   near(pieces.reduce((s,p)=>s+A.volume(I.geo(p)),0),64**2*(side==='both'?64:side==='left'?48:16));
  }
 }
 assert.throws(()=>A.cut(list,axes,[0,80],[64,80],'KB_SIDE'));
 const jobs=A.cut(list,axes,[0,0],[64,64],'KB_SIDE');
 let tags=0;
 const r=A.applyCuts(jobs,(dst,src)=>{tags++;assert.notEqual(dst,src);assert.ok(list.some(i=>i.lines===src))});
 assert.equal(tags,4);assert.equal(r.length,4);assert.equal(B.flatten(d).length,4);
 for(const piece of B.flatten(d)){assert.equal(piece.g.fs.length,5);near(A.volume(piece.g),64**3/2)}
}
const d=mk(cube,[64,0,0,64,64,64],[128,0,0,64,64,64]),arr=B.flatten(d);
let merge=A.merge(arr);assert.equal(merge.rows.length,6);near(merge.sum,merge.volume);near(merge.volume,64**3*3);
let alt=A.merge([arr[0],arr[2]]);assert.ok(alt.volume>alt.sum);
assert.throws(()=>A.merge([arr[0],B.flatten(mk(cube))[0]]));
const ring=A.applyMerge(arr,merge.rows);assert.equal(B.flatten(d).length,1);vecNear(I.geo(ring).size,[192,64,64]);
const breakDoc=mk(cube,[0,96,0,64,64,64]);const breakList=B.flatten(breakDoc);
assert.equal(A.cut(breakList,xyz,[0,32],[64,32],'KB_SIDE','left').length,1);
const it=B.flatten(mk([16,24,32,128,72,96]))[0];
const pts=E.vertices(it.g),ids=pts.map((_,j)=>j).filter(j=>pts[j][2]===128);
let lines=A.vertices(it,ids,p=>S.add(p,[12,0,24]));
const high=I.geo(lines);assert.equal(high.fs.length,6);near(high.hi[2],152);
near(A.volume(high),128*72*120);
let warped=I.geo(E.vertex(it,[0],[12,12,20]));assert.equal(E.vertices(warped).length,8);
assert.ok(warped.fs.filter(f=>f.poly.length===3).length>=2);
assert.throws(()=>A.vertices(it,[0],()=>pts[1]));
assert.throws(()=>A.vertices(it,[0],()=>it.g.center));
assert.throws(()=>A.vertices(it,[0],()=>[4500,0,0]));
assert.throws(()=>A.matrix('shear',1,90,2));
for(const f of high.fs){
 const orig=it.g.fs.find(t=>f.poly.every(pt=>{
  const was=pt[2]>140?K.sub(pt,[12,0,24]):pt;
  return Math.abs(K.dot(was,t.n)-t.d)<.01
 }));
 assert.ok(orig);for(const pt of f.poly)vecNear(A.uv(f.axes,pt),A.uv(orig.axes,pt[2]>140?K.sub(pt,[12,0,24]):pt));
}
for(const kind of ['rotate','mirror','shear','scale'])for(let i=0;i<3;i++){
 const body=mk([16,24,32,128,72,96]);const list=B.flatten(body),p=list[0].g.center;
 const M=A.matrix(kind,i,kind==='scale'?1.35:33,(i+1)%3);
 const next=I.geo(A.affine(list,M,p,true)[0]);near(A.volume(next),128*72*96*(kind==='scale'?1.35:1),.03);
 for(let j=0;j<next.fs.length;j++){
  const from=list[0].g.fs[j],newFace=next.fs[j];
  for(const v of from.poly){
   const dest=S.add(p,M.map(row=>K.dot(row,K.sub(v,p))));
   near(K.dot(dest,newFace.n),newFace.d,.0001);
   vecNear(A.uv(newFace.axes,dest),A.uv(from.axes,v),.001)
  }
 }
 assert.equal(I.readMAP(I.rawMap(body)).count,1)
}
const rotBody=mk(cube);rotBody.push(B.point('light',[0,64,32]));
A.affine(B.flatten(rotBody),A.matrix('rotate',2,90),[0,0,0]);
vecNear(B.flatten(rotBody)[1].g.center,[-64,0,32]);
A.uvLock=false;
const flat=mk(cube);B.move(B.flatten(flat),[15,16,17]);
assert.deepEqual(B.flatten(flat)[0].g.fs[0].axes,[1,0,0,0,0,-1,0,0,0,1,1]);
A.uvLock=true;
let emitted=0;B.onChange=()=>emitted++;
B.stretch(B.flatten(flat),[0,0,0],[128,128,128]);assert.equal(emitted,1);
vecNear(B.flatten(flat)[0].g.fs[0].axes.slice(9),[2,2]);
delete B.onChange;
const material=t=>t==='KB_TILE'?{w:256,h:128}:{w:64,h:256},list=B.flatten(mk(cube,cube)),f=list[0].g.fs[0];
let fit=A.textures(list,()=>true,{mode:'fit',x:2,y:3},material);
assert.equal(fit.count,12);
for(const {rows}of fit.jobs)for(const face of I.geo(rows).fs){
 const t=face.poly.map(p=>A.uv(face.axes,p));
 for(let j=0;j<2;j++){const vals=t.map(p=>p[j]);near(Math.min(...vals),0);near(Math.max(...vals),j===0?512:384,.002)}
}
for(const wall of list[0].g.fs.slice(2)){
 const wrapped=A.wrapAxes(f,wall);
 for(const p of wall.poly.filter(p=>p[2]===64))vecNear(A.uv(wrapped,p),A.uv(f.axes,p))
}
const ratio=A.textures(list,()=>true,{mode:'replace',from:'KB_TILE',to:'KB_SIDE',keepScale:true},material);
for(const {rows,it}of ratio.jobs)for(const [j,wall] of I.geo(rows).fs.entries()){
 assert.equal(wall.tex,'KB_SIDE');for(const p of wall.poly){
  const after=A.uv(wall.axes,p),before=A.uv(it.g.fs[j].axes,p);near(after[0]/64,before[0]/256);near(after[1]/256,before[1]/128)
 }
}
assert.equal(A.textures(list,face=>face.n[2]<0,{mode:'null'},material).count,2);
assert.throws(()=>A.textures(list,()=>true,{mode:'paste',clip:f},material));
const skew=mk([-80,-80,30,160,160,28]);const pieces=A.cut(B.flatten(skew),xyz,[-90,-40],[96,54],'KB_SIDE');
A.applyCuts(pieces);let sliced=B.flatten(skew);
const vol=sliced.reduce((s,i)=>s+A.volume(i.g),0);near(vol,160*160*28);
A.affine(sliced,A.matrix('shear',0,15,2),[0,0,0]);sliced=B.flatten(skew);
near(sliced.reduce((s,i)=>s+A.volume(i.g),0),vol,.1);
const combined=A.merge(sliced);near(combined.volume,vol,.1);
console.log('UKS V'+require('../desktop/package.json').version+' · 批量分割、凸包合并、非共面分面、仿射变换及 UV 测试通过');
