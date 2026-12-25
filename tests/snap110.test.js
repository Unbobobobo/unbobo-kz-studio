'use strict';
const assert=require('node:assert/strict');
const {Build:B,Advanced:A,IO:I,Snap110:Snap,Solid110:Solid}=require('../boot');
const map=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
const v=(a,b,eps=.00001)=>assert.ok(a.every((x,k)=>Math.abs(x-b[k])<=eps),a+' ≠ '+b);
const xy=[0,1,2],xz=[0,2,1],yz=[1,2,0];
{
 const d=map([5,7,-32,128,64,72],[156,8,32,128,64,64]);
 d.push(B.point('light',[240,192,64]));
 const list=B.flatten(d),index=Snap.create(list),before=I.rawMap(d);
 for(const [ax,p,kind,q]of [
  [xy,[3,6],'vertex',[5,7]], [xy,[67,5],'mid',[69,7]],
  [xy,[67,39],'face',[69,39]], [xy,[38,9],'edge',[38,7]],
  [xz,[7,40],'vertex',[5,40]], [xz,[68,40],'mid',[69,40]],
  [xz,[42,-31],'edge',[42,-32]], [yz,[37,2],'face',[39,4]],
  [yz,[72,-34],'vertex',[71,-32]], [yz,[23,-33],'edge',[23,-32]]
 ]){
  const hit=index.nearest(ax,p,5);assert.equal(hit?.kind,kind,ax+' / '+p);
  v(hit.pos,q);assert.equal(hit.it,list[0])
 }
 assert.equal(index.nearest(xy,[5,7],4,it=>it.id!==0),null);
 assert.equal(index.nearest(xy,[5,16],2,it=>it.id!==0),null);
 assert.equal(index.nearest(xy,[240,192],8),null);
 assert.equal(index.nearest(xy,[25,44],8),null);
 assert.equal(index.nearest(xy,[73,8],2)?.kind,'edge');
 assert.equal(index.nearest(xy,[68,7],0),null);
 assert.equal(index.nearest(xy,[68,NaN],2),null);
 assert.equal(I.rawMap(d),before)
}
{
 const d=map([0,0,0,128,128,64]);
 A.applyCuts(A.cut(B.flatten(d),xy,[0,0],[128,128],'KB_TILE','right'));
 const index=Snap.create(B.flatten(d));
 const h=index.nearest(xy,[29,31],6);assert.equal(h.kind,'edge');v(h.pos,[30,30]);
 const mid=index.nearest(xy,[65,63],6);assert.equal(mid.kind,'mid');v(mid.pos,[64,64])
}
{
 const d=map([0,0,0,64,64,16],[8,8,80,48,48,16],[0,64,84,64,64,16],
  [200,200,82,64,64,16],[16,16,-28,32,32,6]);
 const [src,...others]=B.flatten(d),top=src.g.fs[0],idx=Snap.create([src,...others]);
 assert.equal(idx.distance(src,top,65,4),64);
 assert.equal(idx.distance(src,top,65,4,it=>it.id!==1),68);
 assert.equal(idx.distance(src,top,66,4,it=>it.id===3),null,'a remote coincident plane cannot attract');
 assert.equal(idx.distance(src,top,79,4),80);
 assert.equal(idx.distance(src,top,65,0),null);
 assert.equal(idx.distance(src,top,64,0),64);
 assert.equal(idx.distance(src,src.g.fs[1],20,3),22);
 assert.equal(idx.distance(src,top,64,5,()=>false),null);
 assert.equal(idx.distance(src,top,-16,4),null,'exclude other faces of the same solid');
 assert.equal(idx.distance(src,top,-1,8),null);
 assert.equal(idx.distance(src,top,65,-1),null);
 assert.equal(idx.distance(src,top,NaN,5),null);
 const same=Solid.preview([src],{kind:'extrude',face:0,amount:idx.distance(src,top,65,4)});
 assert.equal(same.jobs[0].solids[1].hi[2],80)
}
for(const angle of [15,30,45,75]){
 const d=map([0,0,0,64,64,16],[8,8,80,48,48,16],[150,150,83,32,32,8]);
 A.affine(B.flatten(d),A.matrix('rotate',1,angle),[0,0,0],true);
 const list=B.flatten(d),idx=Snap.create(list),face=list[0].g.fs[0];
 assert.ok(Math.abs(idx.distance(list[0],face,62,4)-64)<.001);
 assert.equal(idx.distance(list[0],face,67,4,it=>it.id===2),null);
 A.affine([list[1]],A.matrix('rotate',0,4),list[1].g.center,true);
 const next=B.flatten(d);assert.equal(Snap.create(next).distance(next[0],next[0].g.fs[0],62,4),null,'non-parallel faces cannot attract')
}
{
 const d=map([0,0,0,16,16,16]),seed=B.flatten(d)[0];
 const solids=Array.from({length:4096},(_,id)=>{
  const offset=[id%64*64,Math.floor(id/64)*64,0];
  const shift=v=>v.map((x,i)=>x+offset[i]);
  return {id,g:{lo:shift(seed.g.lo),hi:shift(seed.g.hi),center:shift(seed.g.center),size:seed.g.size,
   fs:seed.g.fs.map(f=>({...f,poly:f.poly.map(shift)}))}}
 });
 let visited=0;
 const r=Snap.create(solids).nearest(xy,[4034,4034],8,()=>{visited++;return true});
 assert.equal(r.it.id,4095);assert.equal(visited,1,'spatial query should skip distant brushes');
 v(r.pos,[4032,4032])
}
console.log('智能吸附通过 · 三视图顶点、边中点、斜边和面中心，平行面距离、屏蔽隐藏物体与选区自身、4096 块空间查询');
