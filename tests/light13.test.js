'use strict';
const assert=require('node:assert/strict');
const {Light13:L,Build:B,IO,K:S}=require('../boot');
const point=(name,pos,kv)=>B.point(name,pos,kv);
const doc=[IO.ent(),
 point('light',[0,0,120],{_light:'240 80 20 700'}),
 point('light_spot',[12,0,128],{_light:'200',target:'mark',_cone:'50',_cone2:'30'}),
 point('info_target',[12,0,0],{targetname:'mark'}),
 point('light_environment',[0,0,0],{_light:'100 120 180 200',pitch:'-30',angle:'90'}),
 point('light',[8,8,8],{spawnflags:'1'}),
 point('light',[0,0,4],{_light:'255 255 255 0'})
];
const before=IO.rawMap(doc),lights=L.live(B.flatten(doc));
assert.equal(lights.shown,3);
assert.deepEqual(lights.lights.map(l=>l.type),['point','spot','sun']);
assert.deepEqual(lights.lights[0].rgb,[240,80,20]);
assert.equal(lights.lights[0].intensity,700);
assert.deepEqual(lights.lights[1].dir,[0,0,-1]);
assert.equal(lights.lights[1].intensity,200);
assert.equal(lights.lights[1].outer,50);
assert.ok(Math.abs(lights.lights[2].dir[2]+.5)<1e-6);
assert.equal(L.live([]).count,0);
const many=L.live(B.flatten([IO.ent(),...Array.from({length:120},(_,i)=>point('light',[32*i,0,128],{_light:'200'}))]));
assert.equal(many.count,120);assert.equal(many.shown,16);
assert.equal(many.uniforms.uksPoint.value[0],0);
L.focus(many,[3200,0,128]);assert.equal(many.uniforms.uksPoint.value[0],3200);
many.pinned=many.lights[0].id;L.focus(many,[3200,0,128]);
assert.equal(many.uniforms.uksPoint.value[0],0,'调整远处的灯时应优先预览这盏灯');
many.pinned=null;L.focus(many,[3200,0,128]);assert.equal(many.uniforms.uksPoint.value[0],3200);
L.exposure(many,12);assert.equal(many.uniforms.uksExposure.value,3);
L.exposure(many,0);assert.equal(many.uniforms.uksExposure.value,.25);
L.exposure(many,1.2);assert.equal(many.uniforms.uksExposure.value,1.2);
const compileShader=m=>{
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>',uniforms:{}};
 m.onBeforeCompile(shader);assert.ok(m.needsUpdate);
 return shader
};
const source=compileShader(L.attach({},many));
assert.ok(source.fragmentShader.includes('smoothstep('));
assert.equal(source.uniforms.uksPoint,many.uniforms.uksPoint);
const atlas={};
const compiled=compileShader(L.attachBaked({},atlas));
assert.ok(compiled.vertexShader.includes('attribute vec2 uksLightUV'));
assert.equal(compiled.uniforms.uksAtlas.value,atlas);
assert.equal(IO.rawMap(doc),before);
// An independently constructed plane with four corner samples. The surface edge
// order is clockwise, so the parser must reverse it to agree with the +Z plane.
function fixture(){
 const parts=Array.from({length:15},()=>Buffer.alloc(0));
 const chunk=(i,size)=>parts[i]=Buffer.alloc(size);
 parts[0]=Buffer.from('{"classname" "worldspawn"}\0');
 chunk(1,20).writeFloatLE(1,8);
 const tex=chunk(2,48);tex.writeInt32LE(1,0);tex.writeInt32LE(8,4);tex.write('KB_TILE',8);
 tex.writeInt32LE(64,24);tex.writeInt32LE(128,28);
 const v=chunk(3,48);v.writeFloatLE(16,16);v.writeFloatLE(16,24);v.writeFloatLE(16,28);v.writeFloatLE(16,36);
 const ti=chunk(6,40);ti.writeFloatLE(1,0);ti.writeFloatLE(1,20);
 const f=chunk(7,20);f.writeUInt16LE(4,8);f.set([1,0,255,255],12);
 parts[8]=Buffer.from([...Array(12).fill(90),255,0,0,0,255,0,0,0,255,255,255,255]);
 const edges=chunk(12,20),refs=chunk(13,16);
 for(let i=0;i<4;i++){
  const reverse=i===2;
  edges.writeUInt16LE(i,4*(i+1)+(reverse?2:0));edges.writeUInt16LE((i+1)%4,4*(i+1)+(reverse?0:2));
  refs.writeInt32LE((reverse?-1:1)*(i+1),i*4)
 }
 chunk(14,64).writeInt32LE(1,60);
 const head=Buffer.alloc(124);head.writeInt32LE(30,0);
 let pos=head.length;
 for(const [i,b]of parts.entries()){head.writeInt32LE(pos,4+i*8);head.writeInt32LE(b.length,8+i*8);pos+=b.length}
 return Buffer.concat([head,...parts])
}
function verify(data){
 const o=L.baked(data);
 assert.ok(o.faces>=o.lit&&o.lit>0);
 assert.equal(o.pixels.length,o.width*o.height*4);
 for(const g of o.groups){
  assert.ok(g.vs.length>0&&g.vs.length%9===0);
  assert.equal(g.vs.length*2,g.uv.length*3);
  assert.equal(g.uv1.length,g.uv.length);
  assert.ok(g.vs.every(Number.isFinite)&&g.uv.every(Number.isFinite)&&g.uv1.every(x=>x>0&&x<1))
 }
 return o
}
const data=fixture(),test=verify(data),g=test.groups[0];
// An exact lightmap boundary may carry a tail at double precision. The
// stored projected coordinate is float32, so this is still a two-sample edge.
const boundary=Buffer.from(data),texInfo=boundary.readInt32LE(4+6*8);
boundary.writeFloatLE(0.0000006,texInfo+28);
assert.deepEqual(verify(boundary).pixels,test.pixels);
// A genuinely longer row must still fail all payload bounds checks.
boundary.writeFloatLE(0.0001,texInfo+28);
assert.throws(()=>L.baked(boundary),/越界/);
assert.equal(test.faces,1);assert.equal(test.styles,1);
assert.equal(g.name,'KB_TILE');
const px=(o,g,i)=>{
 const j=Math.floor(g.uv1[i*2]*o.width),k=Math.floor(g.uv1[i*2+1]*o.height);
 const start=(k*o.width+j)*4;
 return [...o.pixels.slice(start,start+4)]
};
for(let i=0;i<g.count;i++){
 const x=g.vs[3*i],y=g.vs[3*i+1];
 assert.equal(g.uv[2*i],x/64);assert.equal(g.uv[2*i+1],1-y/128);
 assert.deepEqual(px(test,g,i),[[255,0,0,255],[0,255,0,255],[0,0,255,255],[255,255,255,255]][x/16+y/8])
}
const [x1,y1,,x2,y2,,x3,y3]=g.vs;
assert.ok((x2-x1)*(y3-y1)-(y2-y1)*(x3-x1)>0);
assert.deepEqual(verify(Uint8Array.from(data).buffer).pixels,test.pixels);
assert.throws(()=>L.baked(null));assert.throws(()=>L.baked(data.subarray(1)));assert.throws(()=>L.baked(data.subarray(0,-1)));
for(const [n,j,v]of [[8,-1,0],[7,16,9],[13,0,-9999],[12,4,0x7fff],[2,4,1],[14,60,5],[3,0,0x7fc00000],[6,32,100]]){
 const broken=Buffer.from(data);
 broken.writeInt32LE(v,j===-1?8+n*8:data.readInt32LE(4+n*8)+j);
 assert.throws(()=>L.baked(broken),/光照|BSP|纹理/)
}
console.log('光照预览通过 · 点光、聚光、环境光、近灯选择、曝光、面朝向、反向边、纹理与光照 UV、样式和损坏文件');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-light13-')),name='light13';
 try{
  const room=[IO.ent(),point('light',[-192,0,108],{_light:'255 32 16 180'}),point('light',[192,0,108],{_light:'16 32 255 180'})];
  B.fill(room,[-320,-160,-32,640,320,32],'KB_TILE');
  const door=IO.ent('func_door');door.kv.angles='90 0 0';door.kv.lip='4';door.solids.push(B.block([-32,-32,0],[32,32,48],'KB_SIDE'));room.push(door);
  B.room(room);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),IO.signed(room).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const program=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const p=cp.spawnSync(program,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(p.error)throw p.error;
   assert.equal(p.status,0,exe+' '+p.stdout.slice(-2000)+p.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   if(exe==='hlbsp')assert.throws(()=>L.baked(fs.readFileSync(path.join(dir,name+'.bsp'))),/光照/)
  }
  const out=verify(fs.readFileSync(path.join(dir,name+'.bsp')));
  assert.ok(out.groups.some(a=>a.cls==='func_door'&&a.name==='KB_SIDE'));
  const tile=out.groups.find(a=>a.name==='KB_TILE'&&!a.model);
  let left=0,right=0;
  for(let i=0;i<tile.count;i++){
   const x=tile.vs[3*i],z=tile.vs[3*i+2];if(z!==0)continue;
   const [r,,b]=px(out,tile,i);
   if(x< -100&&r>b+16)left++;
   if(x>100&&b>r+16)right++
  }
  assert.ok(left&&right,'未能正确读取左右两侧的红蓝灯光。');
  console.log('VHLT 光照实测通过 · 烘焙面数 '+out.lit+'，子模型与双色照明方向已核对，跳过 RAD 时拒绝预览。')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
