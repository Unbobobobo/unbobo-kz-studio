'use strict';
// node tests/native.test.js [optional path to Sledge.Formats.Map.Tests/Resources]
const fs=require('node:fs'),assert=require('node:assert/strict');
const {IO:I,NativeIO:N,Build:B,K:S,SolidKit:K}=require('../boot');
const bytes=file=>new Uint8Array(fs.readFileSync(file));
const cases=['jmf','rmf'];
let runs=0;
function readStamp(raw,kind){
  const b=Buffer.from(raw),pos=b.indexOf('UKS_UNBOBO');
  assert.ok(pos>0&&pos===b.lastIndexOf('UKS_UNBOBO'));
  assert.ok(b.includes(Buffer.from(S.credit)));assert.ok(b.includes(Buffer.from('studio.wad;')));
  const point=p=>[0,4,8].map(off=>b.readFloatLE(p+off));
  if(kind==='jmf'){
    assert.equal(b.toString('ascii',0,4),'JHMF');assert.equal(b.readInt32LE(4),122);
    assert.deepEqual(point(pos+64).map(x=>x||0),[0,0,-1]);
  }else{
    assert.equal(b.toString('ascii',4,7),'RMF');assert.equal(Math.round(b.readFloatLE(0)*10),22);
    const count=pos+260+44+16;
    assert.equal(b.readInt32LE(count),4);
    const p=count+4+4*12,a=point(p),c=point(p+12),d=point(p+24);
    const n=K.cross(K.sub(a,c),K.sub(d,c));
    assert.ok(n[2]<0&&!n[0]&&!n[1]);
  }
}
function roundtrip(kind,doc,meta={}){
  const file='out.'+kind,data=N.write(kind,doc,meta);readStamp(data,kind);
  const re=I.parseFile(file,data);
  assert.equal(re.count,doc.flatMap(e=>e.solids).length);
  assert.equal(re.all.length,doc.length);
  assert.equal(re.wad,'studio.wad;');
  assert.ok(!I.rawMap(re.all).includes('UKS_UNBOBO'));
  const output=B.flatten(re.all),near=(a,b,t)=>a.every((v,i)=>Math.abs(v-b[i])<t);
  for(const a of B.flatten(doc)){
    const k=output.findIndex(b=>b.cls===a.cls&&near(a.g.center,b.g.center,0.002)&&near(a.g.size,b.g.size,0.002)&&a.g.fs.length===b.g.fs.length&&
      a.g.fs.every((f,j)=>f.tex===b.g.fs[j].tex&&near(f.axes,b.g.fs[j].axes,0.0003)));
    assert.ok(k>=0,'Re-import mismatch '+kind+' '+a.cls+' '+a.g.center);
    output.splice(k,1);
  }
  assert.equal(output.length,0);
  const again=N.write(kind,re.all,re.meta);
  assert.deepEqual(Buffer.from(again),Buffer.from(data),'Repeat export changed the generated file');
  assert.throws(()=>I.parseFile(file,data.subarray(0,data.length-10)));
  runs++;return re;
}
const demo=I.parseFile('demo.map',bytes('orig/ubo_hb_lidu.map'));
for(const kind of cases)roundtrip(kind,demo.all);
const doc=[I.ent()];B.fill(doc,[0,0,0,64,64,64]);B.fill(doc,[128,0,0,64,80,64]);
doc.push(B.point('light',[28,16,93],{_light:'255 248 235 500'}));
doc.push({kv:{classname:'func_door',targetname:'signal',spawnflags:'2'},solids:[B.block([245,0,0],[300,64,8],'KB_TILE')]});
const meta={
  groups:[
    {id:1,name:'parent',kind:'group',color:'#aa00ab',members:[0,1,2],parent:0,visible:true},
    {id:4,name:'child',kind:'group',color:'#abcdef',members:[0,2],parent:1,visible:true},
    {id:6,name:'KZ 机关',kind:'vis',color:'#faa321',members:[1,2,3],visible:false},
    {id:9,name:'Platforms',kind:'vis',color:'#631def',members:[0,2,3],visible:true}
  ],
  cameras:[{eye:[10,20,30],target:[9,19,80],active:true},{eye:[40,50,60],target:[30,50,80]}],
  paths:[{name:'route',type:'path_corner',direction:1,nodes:[{name:'stop1',position:[0,1,2],angles:[0,45,0],fire:'go',flags:1,kv:{speed:'500'}}]}]
};
for(const kind of cases){
  const re=roundtrip(kind,doc,meta),m=re.meta;
  assert.equal(m.groups.length,4);
  const [p,c]=m.groups.filter(g=>g.kind==='group');
  assert.equal(p.id,c.parent);assert.deepEqual(p.members,[0,1,2]);assert.deepEqual(c.members,[0,2]);
  const [a,b]=m.groups.filter(g=>g.kind==='vis');
  assert.equal(a.name,'KZ 机关');assert.equal(a.visible,false);assert.equal(a.color,'#faa321');
  assert.deepEqual(a.members,[1,2,3]);assert.deepEqual(b.members,kind==='jmf'?[0,2,3]:[0]);
  assert.equal(m.cameras.length,2);assert.equal(m.cameras[0].active,true);
  assert.deepEqual(m.cameras[1].eye,meta.cameras[1].eye);assert.deepEqual(m.cameras[0].target,meta.cameras[0].target);
  assert.equal(m.paths[0].nodes[0].kv.speed,'500');assert.deepEqual(m.paths[0].nodes[0].position,[0,1,2]);
  assert.equal(re.all.find(e=>e.kv.classname==='func_door').kv.spawnflags,'2');
  assert.throws(()=>N.write(kind,doc,{groups:[{id:1,kind:'group',parent:1,members:[1]}]}));
  const i=B.flatten(re.all)[0];B.move([i],[8,16,4]);
  const n=roundtrip(kind,re.all,re.meta);
  assert.deepEqual(B.flatten(n.all)[0].g.center,[40,48,36]);
}
const root=process.argv[2]||'ref/sledge-formats-master/Sledge.Formats.Map.Tests/Resources';
if(process.argv[2]||fs.existsSync(root)){
  for(const sub of ['jmf/default-room-121.jmf','jmf/default-room-122.jmf','rmf/16.rmf','rmf/18.rmf','rmf/22.rmf',
    'rmf/test-cube-1.6.rmf','rmf/test-cube-2.2.rmf','rmf/test-quake2-1.8.rmf']){
    const input=I.parseFile(sub,bytes(root+'/'+sub));
    if(/room-122/.test(sub)){
      const bg=input.meta.backgrounds[0];
      assert.equal(bg.path,'C:/Test/Viewport.png');assert.ok(Math.abs(bg.scale-2.5)<1e-6);
      assert.deepEqual([bg.brightness,bg.filter,bg.invert,bg.x,bg.y],[175,1,1,6,-7]);
    }
    if(/^rmf\/\d\d\.rmf$/.test(sub)){
      assert.equal(input.meta.groups.filter(g=>g.kind==='vis').length,2);
      assert.equal(input.meta.groups.filter(g=>g.kind==='group').length,1);
      assert.equal(input.count,3);assert.equal(input.all.length,3);
    }
    for(const kind of cases)roundtrip(kind,input.all,input.meta);
    console.log('Sledge fixture passed',sub);
  }
}
console.log('Native JMF 122 / RMF 2.2 passed',runs,'export-import cycles');
