'use strict';
const assert=require('node:assert/strict');
const {OBJExport,Build,IO,K:Studio,SolidKit}=require('../boot');

const library=new Map(Studio.lib([121,153,162]).map(texture=>[texture.name,texture]));
const world=IO.ent(),entity=IO.ent('func_wall'),trigger=IO.ent('trigger_teleport');
const basicFloor=Build.block([-64,-32,0],[64,48,32],'KB_TILE');
const top=IO.geo(basicFloor).fs[0];
const axes=top.axes.slice();
axes[3]=16;axes[7]=-12;axes[9]=-2;axes[10]=.5;
const floor=[IO.line(top.points,top.tex,axes),...basicFloor.slice(1)];
world.solids.push(floor,Build.block([-32,-32,32],[32,32,96],'CLIP'));
entity.solids.push(Build.block([80,-48,0],[144,48,48],'MISSING'));
trigger.solids.push(Build.block([80,50,0],[144,80,48],'KB_SIDE'));
const doc=[world,entity,trigger,Build.point('light',[0,0,200])];
const original=JSON.stringify(doc);
const items=Build.flatten(doc),lookup=name=>library.get(name);
const mesh=OBJExport.build(items,lookup,{baseName:'sample_map'});

assert.equal(JSON.stringify(doc),original);
assert.equal(mesh.faceCount,12);
assert.equal(mesh.materialCount,2);
assert.equal(mesh.missingCount,1);
assert.equal(mesh.images.length,0);
assert.match(mesh.obj,/^mtllib sample_map\.mtl$/m);
assert.match(mesh.obj,/^o func_wall_1_brush_3$/m);
assert.match(mesh.mtl,/^newmtl MISSING$/m);
assert.doesNotMatch(mesh.obj,/CLIP|trigger_teleport| light_/);
assert.doesNotMatch(mesh.mtl,/^map_Kd/m);
assert.equal(OBJExport.fileStem('LPT1'),'uks_LPT1');
assert.equal(OBJExport.fileStem('../hello world'),'___hello_world');
assert.throws(()=>OBJExport.build([items[1],items[3]],lookup),/没有可导出/);

const vertices=[],texcoords=[],normals=[],faces=[];
for(const line of mesh.obj.split('\n')){
 const [key,...values]=line.split(' ');
 if(key==='v')vertices.push(values.map(Number));
 if(key==='vt')texcoords.push(values.map(Number));
 if(key==='vn')normals.push(values.map(Number));
 if(key==='f')faces.push(values.map(v=>v.split('/').map(Number)))
}
assert.equal(vertices.length,16,'corners are shared within each brush');
assert.equal(texcoords.length,48,'each face keeps its own UVs');
assert.equal(normals.length,12);
assert.equal(faces.length,12);
for(const face of faces){
 assert.equal(face.length,4);
 assert.ok(face.every(([v,t,n])=>vertices[v-1]&&texcoords[t-1]&&normals[n-1]));
 const [a,b,c]=face.map(([i])=>vertices[i-1]);
 const outward=SolidKit.cross(SolidKit.sub(b,a),SolidKit.sub(c,a));
 assert.ok(SolidKit.dot(outward,normals[face[0][2]-1])>0)
}
const point=vertices[faces[0][0][0]-1],uv=texcoords[faces[0][0][1]-1],texture=lookup(top.tex);
const expected=[
 (SolidKit.dot(point,axes.slice(0,3))/axes[9]+axes[3])/texture.w,
 1-(SolidKit.dot(point,axes.slice(4,7))/axes[10]+axes[7])/texture.h
];
assert.ok(uv.every((n,i)=>Math.abs(n-expected[i])<=.000001),'Valve 220 shifts are applied after division by scale');

const textured=OBJExport.build(items,lookup,{baseName:'sample_map',includeImages:true});
assert.equal(textured.obj,mesh.obj);
assert.deepEqual(textured.images.map(x=>x.image),['textures/tex_KB_TILE.png']);
assert.match(textured.mtl,/^map_Kd textures\/tex_KB_TILE\.png$/m);
assert.equal(textured.missingCount,1);

// GoldSrc uses palette index 255 as alpha zero for names starting with "{".
const masked={...texture,bytes:texture.bytes.slice()};
masked.bytes[new DataView(masked.bytes.buffer).getUint32(24,true)]=255;
assert.equal(OBJExport.rgba(masked,true)[3],0);
assert.equal(OBJExport.rgba(masked,false)[3],255);
world.solids=[Build.block([0,0,0],[64,64,64],'{MASK'),Build.block([64,0,0],[128,64,64],'_MASK')];
const collision=OBJExport.build(Build.flatten([world]),()=>masked,{includeImages:true});
assert.deepEqual(collision.images.map(x=>x.image),['textures/tex__MASK.png','textures/tex__MASK_2.png']);
assert.match(collision.mtl,/map_d -imfchan m textures\/tex__MASK.png/);

console.log('PASS OBJ + MTL geometry, normals, Valve 220 UV, missing materials, PNG references and masked textures');
