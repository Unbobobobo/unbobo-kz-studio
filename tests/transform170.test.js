'use strict';
const assert=require('node:assert/strict');
const {Transform170:T,Build:B,Advanced:A,IO:I,EditTools:E,SolidKit:K,K:S,NativeIO:Native}=require('../boot');

const near=(x,y,e=.001)=>assert.ok(Math.abs(x-y)<=e,x+' ≠ '+y);
const vecNear=(a,b,e=.001)=>{assert.equal(a.length,b.length);a.forEach((x,j)=>near(x,b[j],e))};
const add=S.add;
const mapPt=(p,pivot,M)=>add(pivot,M.map(r=>K.dot(r,K.sub(p,pivot))));
const mk=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
const totalSolids=d=>d.reduce((n,e)=>n+e.solids.length,0);
const compareDocs=(a,b,eps)=>{
 const la=B.flatten(a),lb=B.flatten(b);
 assert.equal(la.length,lb.length);
 for(let i=0;i<la.length;i++){
  const x=la[i],y=lb[i];
  assert.equal(!!x.point,!!y.point);
  assert.equal(x.e.kv.classname,y.e.kv.classname);
  if(x.point)vecNear(x.g.center,y.g.center,eps);
  else{
   vecNear(x.g.lo,y.g.lo,eps);
   vecNear(x.g.hi,y.g.hi,eps);
   const va=A.volume(x.g),vb=A.volume(y.g);
   assert.ok(Math.abs(va-vb)<=Math.max(.1,va*.003),va+' ≠ '+vb);
   for(const f of y.g.fs)assert.ok(f.poly.length>=3&&A.validAxes(f.axes,f.n));
  }
 }
};

// Move: preview is side-effect free, preserves order/ids, updates solids and points.
{
 const d=mk([0,0,0,64,64,64],[128,0,0,64,64,64]);
 d.push(B.point('light',[16,32,48],{angles:'0 90 0',_light:'255 240 200 300'}));
 const list=B.flatten(d),originals=list.slice(0,2).map(it=>it.lines),snapshot=I.rawMap(d);
 let calls=0;const handler=()=>calls++;
 B.onChange=handler;
 const p=T.plan(list,{kind:'move',delta:[16,-8,4]});
 assert.equal(calls,0);
 assert.equal(B.onChange,handler);
 assert.equal(I.rawMap(d),snapshot);
 assert.equal(p.items.length,3);
 assert.deepEqual(p.items.map(it=>it.id),list.map(it=>it.id));
 assert.notEqual(p.items[0].lines,list[0].lines);
 assert.notEqual(p.items[0].g,list[0].g);
 vecNear(p.items[0].g.lo,[16,-8,4]);vecNear(p.items[0].g.hi,[80,56,68]);
 vecNear(p.items[1].g.lo,[144,-8,4]);vecNear(p.items[1].g.hi,[208,56,68]);
 assert.equal(p.items[2].point,true);
 vecNear(p.items[2].g.center,[32,24,52]);
 vecNear(p.box.lo,[16,-8,4]);vecNear(p.box.hi,[208,56,68]);
 assert.equal(d[0].solids[0],originals[0]);assert.equal(d[0].solids[1],originals[1]);
 assert.equal(d[1].kv.origin,'16 32 48');
 T.apply(p);
 assert.equal(calls,2);
 assert.equal(B.onChange,handler);
 delete B.onChange;
 const after=B.flatten(d);
 vecNear(after[0].g.lo,[16,-8,4]);vecNear(after[1].g.hi,[208,56,68]);
 assert.equal(after[2].e.kv.origin,'32 24 52');
 assert.equal(after[2].e.kv.angles,'0 90 0');assert.equal(after[2].e.kv._light,'255 240 200 300');
 assert.equal(d.length,2);assert.equal(after[2].e,d[1]);
 assert.throws(()=>T.apply(p),/已经应用|已变更|重新/);
}

// Rotation follows right-handed world axes, default center and custom pivot.
for(const [axis,out] of [
 [0,[[64,0,0],[0,0,64],[0,-64,0]]],
 [1,[[0,0,-64],[0,64,0],[64,0,0]]],
 [2,[[0,64,0],[-64,0,0],[0,0,64]]]
]){
 const d=[I.ent(),B.point('light',[64,0,0],{angles:'0 30 0'}),B.point('light',[0,64,0]),B.point('light',[0,0,64])];
 const p=T.plan(B.flatten(d),{kind:'rotate',axis,amount:90,origin:[0,0,0]});
 out.forEach((v,i)=>vecNear(p.items[i].g.center,v));
}
{
 const d=mk([0,0,0,64,32,16]);
 const list=B.flatten(d),box=B.bounds(list);
 const p=T.plan(list,{kind:'rotate',axis:2,amount:90});
 const q=T.plan(list,{kind:'rotate',axis:2,amount:90,origin:box.center});
 vecNear(p.box.center,box.center);
 vecNear(p.items[0].g.lo,[16,-16,0]);vecNear(p.items[0].g.hi,[48,48,16]);
 vecNear(p.items[0].g.lo,q.items[0].g.lo);vecNear(p.items[0].g.hi,q.items[0].g.hi);
 near(A.volume(p.items[0].g),A.volume(list[0].g));
}
{
 const d=mk([0,0,0,64,64,64]);
 d.push(B.point('light',[128,64,32]));
 const list=B.flatten(d),box=B.bounds(list);
 vecNear(box.center,[64,32,32]);
 const p=T.plan(list,{kind:'rotate',axis:2,amount:180});
 vecNear(p.items[0].g.center,[96,32,32]);
 vecNear(p.items[1].g.center,[0,0,32]);
}

// Scale: default center, custom pivot, positive bounds, thinness and invalid values.
{
 const d=mk([0,0,0,64,32,16]);
 const list=B.flatten(d),box=B.bounds(list),snapshot=I.rawMap(d);
 const p=T.plan(list,{kind:'scale',factors:[.5,1,2]});
 vecNear(p.items[0].g.lo,[16,0,-8]);vecNear(p.items[0].g.hi,[48,32,24]);
 vecNear(p.box.center,box.center);
 const q=T.plan(list,{kind:'scale',factors:[.5,1,2],origin:box.center});
 vecNear(q.items[0].g.lo,p.items[0].g.lo);vecNear(q.items[0].g.hi,p.items[0].g.hi);
 const custom=T.plan(list,{kind:'scale',factors:[2,1,1],origin:[0,0,0]});
 vecNear(custom.items[0].g.lo,[0,0,0]);vecNear(custom.items[0].g.hi,[128,32,16]);
 const one=T.plan(list,{kind:'scale',factors:[1/64,1/32,1/16],origin:[0,0,0]});
 vecNear(one.items[0].g.size,[1,1,1],1e-5);
 assert.throws(()=>T.plan(list,{kind:'scale',factors:[1,1,.01]}),/1\s*u|薄|缩放/);
 for(const factors of [[0,1,1],[-1,1,1],[1,-2,1],[1,1,0]])
  assert.throws(()=>T.plan(list,{kind:'scale',factors}),/大于 0|缩放/);
 assert.throws(()=>T.plan(list,{kind:'scale',factors:[1,NaN,1]}),/有限|缩放/);
 assert.throws(()=>T.plan(list,{kind:'scale',factors:[101,1,1]}),/100|缩放/);
 assert.equal(I.rawMap(d),snapshot);
}
// Existing very thin geometry still rotates/moves; shrink below 1 u is rejected.
{
 const d=[I.ent()];
 d[0].solids.push(B.block([0,0,0],[64,64,.5],'KB_TILE'));
 const list=B.flatten(d),snapshot=I.rawMap(d);
 assert.ok(list[0].g.size[2]<1);
 const moved=T.plan(list,{kind:'move',delta:[8,16,0]});
 vecNear(moved.items[0].g.lo,[8,16,0]);
 const turned=T.plan(list,{kind:'rotate',axis:2,amount:45,origin:[0,0,0]});
 assert.ok(turned.items[0].g.size[2]>.49&&turned.items[0].g.size[2]<.51);
 const grown=T.plan(list,{kind:'scale',factors:[1,1,2],origin:[0,0,0]});
 near(grown.items[0].g.size[2],1,1e-5);
 assert.throws(()=>T.plan(list,{kind:'scale',factors:[1,1,.5],origin:[0,0,0]}),/1\s*u|薄|缩放/);
 assert.equal(I.rawMap(d),snapshot);
}

// Point entities keep angles/angle and are updated only on apply.
{
 const d=[I.ent(),B.point('info_player_start',[64,0,0],{angles:'0 45 0',angle:'180'})];
 const list=B.flatten(d),snapshot=I.rawMap(d);
 const p=T.plan(list,{kind:'rotate',axis:2,amount:90,origin:[0,0,0]});
 assert.equal(I.rawMap(d),snapshot);
 assert.equal(p.items[0].point,true);assert.equal(p.items[0].id,list[0].id);
 vecNear(p.items[0].g.center,[0,64,0]);
 vecNear(p.box.lo,[0,64,0]);vecNear(p.box.hi,[0,64,0]);
 T.apply(p);
 assert.equal(d[1].kv.origin,'0 64 0');
 assert.equal(d[1].kv.angles,'0 45 0');assert.equal(d[1].kv.angle,'180');
 assert.equal(d.length,2);assert.equal(B.flatten(d)[0].g.center[1],64);
 const p2=T.plan(B.flatten(d),{kind:'scale',factors:[2,2,2],origin:[0,0,0]});
 vecNear(p2.items[0].g.center,[0,128,0]);
 T.apply(p2);
 assert.equal(d[1].kv.origin,'0 128 0');
}

// Multi-solid entity ownership, entity metadata and scene change callbacks.
{
 const d=[I.ent()];
 const door={kv:{classname:'func_door',angles:'0 90 0',angle:'90',lip:'8',speed:'120',wait:'3',spawnflags:'32'},solids:[]};
 door.solids.push(B.block([0,0,0],[64,16,64],'KB_TILE'));
 door.solids.push(B.block([0,32,0],[64,48,64],'KB_TILE'));
 const wall={kv:{classname:'func_wall',targetname:'wall_a'},solids:[B.block([128,0,0],[192,64,64],'KB_SIDE')]};
 d.push(door,wall);
 const list=B.flatten(d);
 assert.equal(list.length,3);
 const oldRefs=list.map(it=>it.lines);
 const p=T.plan([list[0],list[1]],{kind:'move',delta:[0,0,16]});
 assert.deepEqual(p.items.map(it=>[it.ei,it.bi,it.id]),[[1,0,0],[1,1,1]]);
 const events=[];
 B.onChange=(rows,old)=>events.push([rows,old]);
 T.apply(p);
 delete B.onChange;
 assert.equal(events.length,2);
 assert.equal(events[0][1],oldRefs[0]);assert.equal(events[1][1],oldRefs[1]);
 assert.equal(door.solids[0],events[0][0]);
 assert.equal(d[1],door);assert.equal(d[2],wall);
 assert.equal(door.solids.length,2);
 assert.equal(wall.solids[0],oldRefs[2]);
 assert.deepEqual(door.kv,{classname:'func_door',angles:'0 90 0',angle:'90',lip:'8',speed:'120',wait:'3',spawnflags:'32'});
 const p2=T.plan(B.flatten(d).slice(0,2),{kind:'rotate',axis:2,amount:90,origin:[0,0,0]});
 T.apply(p2);
 assert.equal(door.kv.angles,'0 90 0');assert.equal(door.kv.angle,'90');
 assert.equal(door.kv.lip,'8');assert.equal(door.kv.spawnflags,'32');
 assert.equal(door.solids.length,2);
 const untouched=door.solids[1];
 const only=B.flatten(d).find(it=>it.e===door&&it.bi===0);
 const p3=T.plan([only],{kind:'move',delta:[8,0,0]});
 T.apply(p3);
 assert.equal(door.solids[0],p3.items[0].lines);
 assert.equal(door.solids[1],untouched);
 assert.equal(d.length,3);assert.equal(d[1],door);
}

// UV lock on/off for movement, rotation and scale, including slanted faces.
{
 const d=mk([0,0,0,64,64,64]);
 const list=B.flatten(d),g0=list[0].g;
 const delta=[17,23,5],top0=g0.fs.find(f=>f.n[2]>.99);
 const locked=T.plan(list,{kind:'move',delta,lock:true});
 const topL=locked.items[0].g.fs.find(f=>f.n[2]>.99);
 for(const p of top0.poly){
  const np=add(p,delta),before=A.uv(top0.axes,p),after=A.uv(topL.axes,np);
  near(after[0],before[0]);near(after[1],before[1]);
 }
 assert.notDeepEqual(topL.axes,top0.axes);
 const free=T.plan(list,{kind:'move',delta,lock:false});
 const topF=free.items[0].g.fs.find(f=>f.n[2]>.99);
 assert.deepEqual(topF.axes,top0.axes);
 const shifted=A.uv(topF.axes,add(top0.poly[0],delta)),base=A.uv(top0.axes,top0.poly[0]);
 assert.ok(Math.abs(shifted[0]-base[0])>.01||Math.abs(shifted[1]-base[1])>.01);
 A.uvLock=false;
 let defaultFree;
 try{defaultFree=T.plan(list,{kind:'move',delta,lock:undefined})}finally{A.uvLock=true}
 assert.deepEqual(defaultFree.items[0].g.fs.find(f=>f.n[2]>.99).axes,top0.axes);
}
{
 const d=mk([0,0,0,64,64,64]);
 const c=B.bounds(B.flatten(d)).center;
 A.affine(B.flatten(d),A.matrix('rotate',2,33),c,true);
 A.affine(B.flatten(d),A.matrix('rotate',0,21),c,true);
 const list=B.flatten(d),g0=list[0].g;
 assert.ok(g0.fs.some(f=>Math.abs(f.n[0])>.05&&Math.abs(f.n[1])>.05&&Math.abs(f.n[2])>.05));
 const pivot=[12,20,18],snapshot=I.rawMap(d);
 const pR=T.plan(list,{kind:'rotate',axis:1,amount:90,origin:pivot,lock:true});
 const gR=pR.items[0].g,MR=A.matrix('rotate',1,90);
 near(A.volume(gR),A.volume(g0),.02);
 for(let j=0;j<g0.fs.length;j++){
  const oldF=g0.fs[j],newF=gR.fs[j];
  for(const p of oldF.poly){
   const q=mapPt(p,pivot,MR),u0=A.uv(oldF.axes,p),u1=A.uv(newF.axes,q);
   near(K.dot(q,newF.n),newF.d,.01);
   near(u1[0],u0[0],.002);near(u1[1],u0[1],.002);
  }
 }
 assert.equal(I.rawMap(d),snapshot);
 T.apply(pR);
 const list1=B.flatten(d),g1=list1[0].g,factors=[1.25,.75,1.5];
 const pS=T.plan(list1,{kind:'scale',factors,origin:pivot,lock:true});
 const gS=pS.items[0].g,MS=[[factors[0],0,0],[0,factors[1],0],[0,0,factors[2]]];
 near(A.volume(gS),A.volume(g1)*factors[0]*factors[1]*factors[2],.1);
 for(let j=0;j<g1.fs.length;j++){
  const oldF=g1.fs[j],newF=gS.fs[j];
  for(const p of oldF.poly){
   const q=mapPt(p,pivot,MS),u0=A.uv(oldF.axes,p),u1=A.uv(newF.axes,q);
   near(K.dot(q,newF.n),newF.d,.02);
   near(u1[0],u0[0],.005);near(u1[1],u0[1],.005);
  }
 }
 T.apply(pS);
 const list2=B.flatten(d),g2=list2[0].g;
 const pM=T.plan(list2,{kind:'move',delta:[7,-3,5],lock:false});
 for(let j=0;j<g2.fs.length;j++)assert.deepEqual(pM.items[0].g.fs[j].axes,g2.fs[j].axes);
 const pRF=T.plan(list2,{kind:'rotate',axis:2,amount:25,lock:false});
 for(let j=0;j<g2.fs.length;j++)assert.deepEqual(pRF.items[0].g.fs[j].axes,g2.fs[j].axes);
}

// Batch validation is atomic and apply checks every reference before writing.
{
 const d=mk([0,0,0,64,64,64],[4000,0,0,64,64,64]);
 d.push(B.point('light',[0,0,0]));
 const list=B.flatten(d),snapshot=I.rawMap(d),original=d[0].solids.slice(),pointOrigin=d[1].kv.origin;
 let calls=0;const handler=()=>calls++;
 B.onChange=handler;
 assert.throws(()=>T.plan(list,{kind:'move',delta:[64,0,0]}),/4095/);
 assert.equal(calls,0);assert.equal(I.rawMap(d),snapshot);
 assert.equal(B.onChange,handler);
 assert.equal(d[0].solids[0],original[0]);assert.equal(d[0].solids[1],original[1]);
 assert.equal(d[1].kv.origin,pointOrigin);
 delete B.onChange;
 const d2=mk([0,0,0,64,64,64],[128,0,0,64,64,64]);
 const list2=B.flatten(d2),snapshot2=I.rawMap(d2);
 assert.throws(()=>T.plan(list2,{kind:'scale',factors:[1,1,.01],origin:[0,0,0]}),/1\s*u|薄|缩放/);
 assert.equal(I.rawMap(d2),snapshot2);
 const d3=mk([0,0,0,64,64,64]);
 d3.push(B.point('light',[4000,0,0]));
 const list3=B.flatten(d3),snapshot3=I.rawMap(d3);
 assert.throws(()=>T.plan(list3,{kind:'move',delta:[100,0,0]}),/4095/);
 assert.equal(I.rawMap(d3),snapshot3);
 assert.throws(()=>T.plan(list3,{kind:'move',delta:[NaN,0,0]}),/有限|无效/);
 assert.throws(()=>T.plan(list3,{kind:'move',delta:[1,2]}),/有限|位移/);
 assert.throws(()=>T.plan(list3,{kind:'rotate',axis:3,amount:30}),/轴|角度/);
 assert.throws(()=>T.plan(list3,{kind:'rotate',axis:1,amount:NaN}),/轴|角度/);
 assert.throws(()=>T.plan(list3,{kind:'scale',factors:[1,2]}),/有限|缩放/);
 assert.throws(()=>T.plan(list3,{kind:'scale',factors:[1,Infinity,1]}),/有限|缩放/);
 assert.throws(()=>T.plan(list3,{kind:'rotate',axis:0,amount:10,origin:[0,NaN,0]}),/中心|有限/);
 assert.throws(()=>T.plan([],{kind:'move',delta:[1,0,0]}),/选择/);
 assert.throws(()=>T.plan([list3[0],list3[0]],{kind:'move',delta:[1,0,0]}),/重复/);
 assert.throws(()=>T.plan(list3,{kind:'shear'}),/不支持|变换/);
 assert.equal(I.rawMap(d3),snapshot3);
}
{
 const d=mk([0,0,0,64,64,64],[128,0,0,64,64,64]);
 d.push(B.point('light',[32,32,32]));
 const list=B.flatten(d),pointOrigin=d[1].kv.origin;
 const p=T.plan(list,{kind:'move',delta:[8,0,0]});
 d[0].solids[1]=d[0].solids[1].slice();
 const first=d[0].solids[0],second=d[0].solids[1];
 let calls=0;B.onChange=()=>calls++;
 assert.throws(()=>T.apply(p),/变更|重新/);
 assert.equal(d[0].solids[0],first);assert.equal(d[0].solids[1],second);
 assert.equal(d[1].kv.origin,pointOrigin);assert.equal(calls,0);
 delete B.onChange;
}
{
 const d=mk([0,0,0,64,64,64]);
 d.push(B.point('light',[32,32,32]));
 const p=T.plan(B.flatten(d),{kind:'move',delta:[8,0,0]});
 const solidRef=d[0].solids[0];
 d[1].kv.origin='1 2 3';
 let calls=0;B.onChange=()=>calls++;
 assert.throws(()=>T.apply(p),/变更|重新/);
 assert.equal(d[0].solids[0],solidRef);
 assert.equal(d[1].kv.origin,'1 2 3');assert.equal(calls,0);
 delete B.onChange;
}
{
 const d=mk([0,0,0,64,64,64]);
 const p=T.plan(B.flatten(d),{kind:'move',delta:[1,0,0]});
 const oldRef=d[0].solids[0];
 p.items[0].lines[0]='bad';
 assert.throws(()=>T.apply(p),/无效|重新/);
 assert.equal(d[0].solids[0],oldRef);
 const d4=mk([0,0,0,64,64,64]);
 const p4=T.plan(B.flatten(d4),{kind:'scale',factors:[2,2,2],origin:[0,0,0]});
 p4.items[0].lines=[...B.block([0,0,0],[64,64,.5],'KB_TILE')];
 const old4=d4[0].solids[0];
 assert.throws(()=>T.apply(p4),/1\s*u|薄|缩放/);
 assert.equal(d4[0].solids[0],old4);
}

// MAP, JMF and RMF readback keep geometry, entity ownership and motion parameters.
{
 const d=mk([0,0,0,64,64,64]);
 const door={kv:{classname:'func_door',angles:'0 90 0',angle:'90',lip:'8',speed:'120',wait:'3'},solids:[]};
 door.solids.push(B.block([128,0,0],[192,16,64],'KB_TILE'));
 door.solids.push(B.block([128,32,0],[192,48,64],'KB_SIDE'));
 d.push(door,B.point('light',[32,32,80],{angles:'0 90 0',_light:'255 240 200 300'}));
 T.apply(T.plan(B.flatten(d),{kind:'move',delta:[16,8,4]}));
 T.apply(T.plan(B.flatten(d),{kind:'rotate',axis:2,amount:30,origin:[0,0,0]}));
 T.apply(T.plan(B.flatten(d),{kind:'scale',factors:[1.25,.75,1],origin:B.bounds(B.flatten(d)).center}));
 const expected=B.flatten(d),expectedCount=totalSolids(d),expectedEntities=d.length;
 assert.equal(expected.filter(it=>it.point).length,1);
 assert.equal(expected[0].e.kv.classname,'worldspawn');
 const doorAfter=d[1];
 assert.equal(doorAfter.kv.angles,'0 90 0');assert.equal(doorAfter.kv.angle,'90');
 assert.equal(doorAfter.solids.length,2);
 const mapDoc=I.readMAP(I.rawMap(d));
 assert.equal(mapDoc.count,expectedCount);
 assert.equal(mapDoc.all.length,expectedEntities);
 compareDocs(d,mapDoc.all,.002);
 const md=B.flatten(mapDoc.all);
 assert.equal(md[0].e.kv.classname,'worldspawn');
 const mdoor=md.find(it=>it.e.kv.classname==='func_door');
 assert.ok(mdoor&&mdoor.e.solids.length===2);
 assert.equal(mdoor.e.kv.angles,'0 90 0');assert.equal(mdoor.e.kv.angle,'90');
 const mpoint=md.find(it=>it.point);
 assert.equal(mpoint.e.kv.angles,'0 90 0');
 assert.equal(mpoint.e.kv._light,'255 240 200 300');
 for(const fmt of ['jmf','rmf']){
  const file=Native.write(fmt,d,{},()=>({w:128,h:128}));
  const readback=I.parseFile('transform170.'+fmt,file);
  assert.equal(readback.count,expectedCount);
  assert.equal(readback.all.length,expectedEntities);
  compareDocs(d,readback.all,.03);
  const rows=B.flatten(readback.all);
  const rdoor=rows.find(it=>it.e.kv.classname==='func_door');
  assert.ok(rdoor&&rdoor.e.solids.length===2);
  assert.equal(rdoor.e.kv.angles,'0 90 0');assert.equal(rdoor.e.kv.angle,'90');
  const rpoint=rows.find(it=>it.point);
  vecNear(rpoint.g.center,[mpoint.g.center[0],mpoint.g.center[1],mpoint.g.center[2]],.03);
  assert.equal(rpoint.e.kv.angles,'0 90 0');
  assert.equal(rpoint.e.kv._light,'255 240 200 300');
 }
}

console.log('UKS V1.70 · Transform170 方向、中心、范围、点实体、多固体实体、UV 锁、批量原子性及 MAP/JMF/RMF 回读通过');
