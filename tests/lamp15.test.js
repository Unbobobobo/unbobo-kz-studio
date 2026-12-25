'use strict';
const assert=require('node:assert/strict');
const {K:S,Build:B,IO:I,Lamp15:L,Advanced:A,SpatialIndex:SI,Diagnostics:D,NativeIO:N,KZ115:K,Starter,JumpLab,Light13}=require('../boot');
const world=(...blocks)=>{const d=[I.ent()];for(const [b,t]of blocks)B.fill(d,b,t);return d};
const roof=[[-256,-256,192,512,512,16]],ground=[[-256,-256,-32,512,512,32]],side=[[-160,-160,0,32,320,224]];
const p=[0,0,140],target=[0,0,0],ceiling=world(ground,roof),items=B.flatten(ceiling),before=I.rawMap(ceiling);
const verify=(site,list)=>{
 assert.ok(site);
 const {pos,entity,base,normal,hostId}=site,host=list.find(i=>i.id===hostId);
 assert.equal(entity.kv.classname,'func_illusionary');
 assert.equal(entity.kv._uks_fixture,'1');
 assert(entity.solids.length>=2&&entity.solids.length<=4);
 assert(host&&host.g.fs.some(f=>f.n.every((n,j)=>Math.abs(n-normal[j])<1e-5)&&Math.abs(f.d-f.n.reduce((a,x,j)=>a+x*base[j],0))<1e-4));
 const chunks=B.flatten([I.ent(),entity]);
 assert.deepEqual(D.geometry(chunks),[]);
 assert(chunks.every(i=>!JumpLab.solid(i)));
 assert(chunks.some(i=>i.g.fs.some(f=>f.tex==='UKS_LIGHT')));
 assert(chunks[0].g.fs.some(f=>f.n.every((n,j)=>Math.abs(n+normal[j])<1e-5)&&Math.abs(f.d-f.n.reduce((a,x,j)=>a+x*base[j],0))<1e-4));
 for(const [j,a] of chunks.entries()){
  assert(!list.some(i=>!i.point&&JumpLab.solid(i)&&SI.overlap(a.g,i.g)));
  assert(!chunks.slice(0,j).some(i=>SI.overlap(a.g,i.g)));
  assert(a.g.fs.some(f=>f.n.reduce((d,n,j)=>d+n*pos[j],0)>f.d+1))
 }
};
const materials=[...S.lib([121,153,162]),...Starter.library(),S.sealTexture],known=new Set(materials.map(t=>t.name));
const styles=['jungle','camp','factory','mine','ruins','city','park'];
for(const style of styles){
 const own={id:'uks15_'+style},result=L.fit(items,p,target,style,own);
 verify(result,items);
 assert.equal(result.kind,'ceiling');assert.equal(result.drop,0);
 assert.equal(result.entity.kv._uks_lightid,own.id);
 assert.deepEqual(L.fit(items,p,target,style,own),result);
 assert(B.flatten([I.ent(),result.entity]).every(i=>i.g.fs.every(f=>known.has(f.tex))));
 assert.equal(L.fit(items,p,target,style,{placed:[result]}),null);
 assert.equal(L.fit(B.flatten([...ceiling,result.entity]),p,target,style),null)
}
assert.equal(I.rawMap(ceiling),before);
assert.equal(L.fit(items,p,target,'jungle',{id:'tag"bad'}),null);
assert.equal(L.fit(items,[NaN,0,128],target,'city'),null);
assert.equal(L.fit(items,[0,0,4100],target,'factory'),null);
assert.equal(L.fit(items,p,[0,0,4096],'park'),null);
const fit=doc=>L.fit(B.flatten(doc),p,target,'factory');
assert.equal(fit(world(ground)),null);
for(const t of ['SKY','NULL','CLIP','AAATRIGGER','UKS_LIGHT'])assert.equal(fit(world([roof[0],t])),null);
assert.equal(fit(world([[-8,-16,192,16,32,16]])),null);
assert.equal(L.fit(B.flatten(world([[-256,-256,96,512,512,16]])),[0,0,80],target,'factory')?.kind,'ceiling');
assert.equal(L.fit(B.flatten(world([[-256,-256,80,512,512,16]])),[0,0,65],target,'city'),null);
assert.equal(fit(world(roof,[[-64,-64,60,128,128,8],'SKY'])),null);
assert.equal(fit(world(roof,[[-32,-32,182,64,64,10],'NULL'])),null);
const door={kv:{classname:'func_door',angles:'90 0 0'},solids:world(side)[0].solids};
assert.equal(fit([I.ent(),door]),null);
const wall=world(side),wallItems=B.flatten(wall),sconce=fit(wall);
verify(sconce,wallItems);assert.equal(sconce.kind,'wall');assert.deepEqual(sconce.base,[-128,0,140]);
A.affine(wallItems,A.matrix('rotate',2,31),[0,0,0]);
const diagonal=fit(wall);verify(diagonal,B.flatten(wall));assert(Math.abs(diagonal.normal[1])>.4);
const high=[[-512,-256,480,1024,512,16]],floor=[[-512,-256,-16,1024,512,16]];
const hall=world(floor,high,[[-528,-272,-16,16,544,512]],[[512,-272,-16,16,544,512]],
 [[-512,-272,-16,1024,16,512]],[[-512,256,-16,1024,16,512]]);
const hallItems=B.flatten(hall),placed=[];
for(const [i,[x,y,style,color]]of [[-210,0,'factory','255 55 16 480'],[210,0,'park','15 45 255 480'],[0,-170,'camp','255 226 177 350']].entries()){
 const id='uks15_'+(i+1),pos=[x,y,148],aim=[x,y,0];
 const o=L.fit(hallItems,pos,aim,style,{id,placed});
 verify(o,hallItems);
 if(i<2){
  assert(o.drop>=256);assert.equal(o.kind,'ceiling');
  assert.equal(L.fit(hallItems,pos,aim,style,{id,pendant:false}),null)
 }else assert.equal(o.kind,'wall');
 placed.push(o);hall.push(o.entity,B.point('light',o.pos,{_light:color,_uks_lightid:id}))
}
hall.push(B.point('info_player_start',[0,64,40]));
for(const format of ['map','rmf','jmf']){
 const imported=(format==='map'?I.readMAP(I.signed(hall).text):I.parseFile('lit.'+format,N.write(format,hall))).all;
 for(const lamp of placed){
  const id=lamp.entity.kv._uks_lightid,paired=imported.filter(e=>e.kv._uks_lightid===id);
  assert.equal(paired.length,2);
  assert(paired.some(e=>e.kv.classname==='light'));
  assert(paired.some(e=>e.kv.classname==='func_illusionary'&&e.kv._uks_fixture==='1'&&e.solids.length===lamp.entity.solids.length))
 }
}
const stock=I.readMAP(S.rebuild(S.initial()).text).all,stockBefore=I.rawMap(stock),list=B.flatten(stock),fixtures=[];
for(const it of list.filter(K.independentDoor)){
 const q=it.g.center.slice();q[2]=it.g.hi[2];
 const found=L.fit(list,[q[0],q[1],q[2]+140],q,'mine',{placed:fixtures});
 if(found){verify(found,list);fixtures.push(found)}
}
assert(fixtures.length>20&&fixtures.some(o=>o.kind==='wall'));
assert.equal(I.rawMap(stock),stockBefore);
console.log('灯具安装通过 · 七种风格、壁灯、顶灯、吊杆、遮挡与净空、非碰撞、成对标记、MAP/RMF/JMF 回读和原图安装面');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-lamp15-')),name='lamptest';
 try{
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad(materials));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(hall).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const program=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const r=cp.spawnSync(program,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(r.error)throw r.error;
   assert.equal(r.status,0,exe+' '+r.stdout.slice(-1800)+r.stderr);
   assert(!fs.existsSync(path.join(dir,name+'.err')));
   assert(!fs.existsSync(path.join(dir,name+'.pts')),'合成灯具房间有泄漏')
  }
  const out=Light13.baked(fs.readFileSync(path.join(dir,name+'.bsp')));
  const models=out.groups.filter(g=>g.cls==='func_illusionary');
  assert.equal(new Set(models.filter(g=>g.name==='UKS_LIGHT').map(g=>g.model)).size,3);
  assert(models.some(g=>g.name==='KB_SIDE'&&Math.max(...g.vs.filter((_,i)=>i%3===2))>=479));
  // Sample the floor lightmap, not the bright lamp textures or the signature.
  // Two different colours on the floor verify that both paired lights baked.
  const floorGroup=out.groups.find(g=>!g.model&&g.name==='KB_TILE');
  let warm=0,cool=0;
  for(let j=0;j<floorGroup.count;j++){
   if(floorGroup.vs[3*j+2]!==0)continue;
   const p=(Math.floor(floorGroup.uv1[2*j+1]*out.height)*out.width+Math.floor(floorGroup.uv1[2*j]*out.width))*4;
   const x=floorGroup.vs[3*j],d=out.pixels[p]-out.pixels[p+2];
   if(x< -100&&d>12)warm++;
   if(x>100&&d< -12)cool++
  }
  assert(warm&&cool);
  console.log('VHLT 灯具编译通过 · 3 盏灯具，含两组吊杆和一盏壁灯，'+out.lit+' 个受光面，已核对红蓝光落到地面。')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
