'use strict';
const assert=require('node:assert/strict');
const {Dimension14:D,Build:B,IO,Advanced:A,NativeIO}=require('../boot');
function sample(){
 const doc=[IO.ent(),IO.ent('func_door'),B.point('light',[123,-45,24])];
 doc[1].kv.speed='127';doc[1].kv.lip='4';
 doc[1].solids.push(B.block([-64,-32,-16],[64,32,16],'KB_SIDE','KB_TILE'),B.block([192,64,0],[256,128,16],'KB_TRIM'));
 return doc
}
const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b);
for(const axis of [0,1,2])for(const [anchor,t]of [['min',0],['center',.5],['max',1]]){
 const doc=sample(),before=IO.rawMap(doc),[it,sibling]=B.flatten(doc),size=100.25;
 const p=D.preview(it,axis,size,anchor);
 assert.equal(before,IO.rawMap(doc),'preview wrote to map');
 assert.equal(p.source,it.lines);assert.equal(p.changed,true);
 assert.equal(D.apply(it,p),true);
 assert.throws(()=>D.apply(it,p),/重新/);
 const [after,other]=B.flatten(doc);
 assert.equal(other.lines,sibling.lines);assert.equal(it.e,after.e);
 assert.deepEqual(after.e.kv,{classname:'func_door',speed:'127',lip:'4'});
 close(after.g.size[axis],size);
 for(const j of [0,1,2]){
  close(after.g.lo[j]+t*after.g.size[j],it.g.lo[j]+t*it.g.size[j]);
  if(j!==axis)close(after.g.size[j],it.g.size[j])
 }
 for(const [i,f] of it.g.fs.entries()){
  const next=after.g.fs[i];
  assert.equal(next.tex,f.tex);
  f.points.forEach((point,k)=>{
   const uv=A.uv(f.axes,point),uvAfter=A.uv(next.axes,next.points[k]);
   uv.forEach((n,j)=>close(n,uvAfter[j]))
  })
 }
 close(B.flatten(IO.readMAP(IO.rawMap(doc)).all)[0].g.size[axis],size)
}
{
 const doc=sample(),[it,other,point]=B.flatten(doc),before=IO.rawMap(doc);
 for(const n of [null,'',NaN,Infinity,0,-1,.25,8191])assert.throws(()=>D.preview(it,0,n),/尺寸/);
 for(const [a,n,s] of [[3,20,'max'],[0,20,'unknown']])assert.throws(()=>D.preview(it,a,n,s));
 assert.throws(()=>D.preview(it,1,8190),/4095/);
 assert.throws(()=>D.preview(point,1,64),/固体/);
 assert.throws(()=>D.apply(other,D.preview(it,1,64)),/改变/);
 assert.equal(D.apply(it,D.preview(it,0,128)),false);
 const p=D.preview(it,0,64,'center',false);
 p.g.fs.forEach((f,k)=>assert.deepEqual(f.axes,it.g.fs[k].axes));
 assert.equal(before,IO.rawMap(doc))
}
{
 const doc=sample();
 A.affine([B.flatten(doc)[0]],A.matrix('rotate',2,33),[0,0,0]);
 const it=B.flatten(doc)[0];
 const p=D.preview(it,1,161.875,'max');
 close(p.g.hi[1],it.g.hi[1]);close(p.g.size[1],161.875);
 assert.equal(p.g.fs.length,it.g.fs.length);assert.ok(p.g.fs.every(f=>A.validAxes(f.axes,f.n)))
}
{
 const doc=sample();B.fill(doc,[-256,-256,-144,512,512,16],'KB_TILE');
 const it=B.flatten(doc)[1];D.apply(it,D.preview(it,2,48,'max'));
 for(const kind of ['jmf','rmf']){
  const bytes=NativeIO.write(kind,doc,{}),parsed=IO.parseFile('dimension.'+kind,bytes);
  const door=B.flatten(parsed.all).find(it=>it.cls==='func_door'&&it.g.center[0]===0);
  assert.ok(door);assert.equal(door.e.kv.speed,'127');close(door.g.hi[2],16);close(door.g.size[2],48)
 }
}
for(const [w,h]of [[302,175],[350,207],[998,550]])for(const [sw,sh]of [[190,26],[218,83]]){
 for(const rect of [{top:100,left:60,right:120,bottom:130},{top:0,left:0,right:w,bottom:h},{top:10,left:-45,right:20,bottom:98}]){
  const [x,y]=D.position(rect,w,h,sw,sh);
  assert.ok(x>=5&&x+sw<=w-5&&y>=45&&y+sh<=h-45)
 }
}
console.log('悬浮尺寸通过 · 三轴三种固定点、非整数与斜面、贴图锁、实体、相邻固体、MAP/JMF/RMF 回读、边界和小视口布局');
