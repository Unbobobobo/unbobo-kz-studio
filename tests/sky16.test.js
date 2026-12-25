// Offline fixtures. No external images or game data are required.
'use strict';
const assert=require('node:assert/strict');
const {Sky16:G,K:S,Assets,Publish,KZRead:R,SceneTools}=require('../boot');
const frame=(w,h,paint)=>{
 const rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)rgba.set([...paint(x,y),255],(y*w+x)*4);
 return {w,h,rgba}
};
const rgb=(f,x=0,y=0)=>Array.from(f.rgba.slice((y*f.w+x)*4,(y*f.w+x)*4+3));
const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const angles=[[0,0],[180,0],[90,0],[-90,0],[0,90],[0,-90]];
const edgeCounts=new Map();
assert.deepEqual(G.sides,['rt','lf','bk','ft','up','dn']);
G.sides.forEach((side,i)=>{
 assert.deepEqual(G.vector(side,0,0).map(n=>n||0),axes[i]);
 // Every cube edge has exactly one corresponding edge in a different face.
 for(const a of [-1,1])for(const t of [-.625,0,.625])for(const uv of [[a,t],[t,a]]){
  const p=G.vector(side,...uv).join(',');if(!edgeCounts.has(p))edgeCounts.set(p,new Set());edgeCounts.get(p).add(side)
 }
});
assert.equal(edgeCounts.size,36);for(const [,hits] of edgeCounts)assert.equal(hits.size,2);
assert.deepEqual(G.vector('up',.25,.5),[-.5,-.25,1]);assert.deepEqual(G.vector('dn',.25,.5),[.5,-.25,-1]);
const files=G.sides.map(s=>({name:'Cliff_'+s+'.TGA'})),set=G.selection(files.slice().reverse());
assert.deepEqual(set,{name:'Cliff_',files});assert.throws(()=>G.selection(files.slice(1)),/rt/);
assert.throws(()=>G.selection([...files,files[0]]),/重复/);
assert.throws(()=>G.selection([...files.slice(0,5),{name:'otherdn.png'}]),/前缀/);
for(const n of ['../a','kz/foo','e'.repeat(32),'name.tga','天空',''])assert.throws(()=>G.nameOf(n));
const input=G.sides.map((s,i)=>frame(256,256,(x,y)=>[i*40+3,x,y]));
const painter=G.generator({kind:'faces',faces:input}),faces=G.sides.map(s=>painter(s));
for(let k=0;k<6;k++){
 assert.deepEqual(faces[k].rgba,input[k].rgba);
 // Full, square 90° previews in the canonical direction reproduce each input pixel.
 assert.deepEqual(G.view(faces,...angles[k],256,256),input[k].rgba);
 const raw=G.tga(faces[k]);assert.equal(raw.length,18+3*256*256);
 assert.deepEqual([...raw.subarray(12,21)],[0,1,0,1,24,0,255,0,k*40+3]);
 assert.deepEqual(Assets.readTGA(raw).rgba,faces[k].rgba)
}
assert.throws(()=>G.generator({kind:'faces',faces:input.slice(2)}),/六张/);
assert.throws(()=>G.generator({kind:'faces',faces:[frame(8,8,()=>[0,0,0]),...input.slice(1)]}),/尺寸/);
const map=frame(512,256,(x,y)=>[x/2,y,(x<2||x>=510)?255:0]);
const pano=G.generator({kind:'pano',image:map});
for(const [i,u,v] of [[0,128,128],[2,64,128],[3,192,128],[4,128,0],[5,128,255]]){
 const [r,g]=rgb(pano(i,1));
 if(i<4)assert.ok(Math.abs(r-u)<1.1);
 assert.ok(Math.abs(g-v)<1.1)
}
assert.equal(rgb(pano('lf',1))[2],255);
assert.equal(rgb(G.generator({kind:'pano',image:map},{yaw:90})('bk',1))[0],128);
assert.throws(()=>G.generator({kind:'pano',image:input[0]}),/2:1/);
const originals=G.presets.map(({key})=>G.generator({kind:'preset',preset:key})('rt',40));
assert.equal(new Set(originals.map(f=>rgb(f,18,10).join(','))).size,G.presets.length);
assert.deepEqual(originals[0].rgba,G.generator({kind:'preset',preset:G.presets[0].key})('rt',40).rgba);
assert.notDeepEqual(originals[0].rgba,G.generator({kind:'preset',preset:G.presets[0].key},{seed:111})('rt',40).rgba);
const record=G.record('Cliff',faces),snapshot=JSON.parse(JSON.stringify({sky16:record})),rec=SceneTools.read(snapshot,0).sky16;
assert.deepEqual(G.panels(rec,'cliff').map(f=>f.rgba),faces.map(f=>f.rgba));
assert.equal(G.panels(rec,'other'),null);assert.deepEqual(G.entries(rec,'else'),{});
const broken={...rec,images:[...rec.images]};broken.images[2]='%%%';assert.equal(G.panels(broken),null);
const malicious={...rec,name:'../../x'};assert.deepEqual(G.entries(malicious),{});
const params={version:1,preset:'night',seed:846,yaw:-130,brightness:135,clouds:0};
assert.deepEqual(G.readRecipe(G.record('Midnight',faces,params).recipe),params);
for(const field of [{seed:2**32},{yaw:NaN},{brightness:0},{clouds:-1},{preset:'toString'},{version:2}])
 assert.equal(G.readRecipe({...params,...field}),null);
const content=G.entries(rec,'Cliff');assert.equal(Object.keys(content).length,6);
async function archive(){
 const skyZip=R.openZip(new Uint8Array(await S.zip(content).arrayBuffer()));
 assert.deepEqual(skyZip.files.map(f=>f.p),G.sides.map(s=>'gfx/env/Cliff'+s+'.tga'));
 for(const file of skyZip.files)assert.deepEqual(await skyZip.read(file),content[file.p]);
 const ent=Buffer.from('{\n"classname" "worldspawn"\n"skyname" "Cliff"\n}\n\0');
 const bsp=Buffer.alloc(124+ent.length);bsp.writeInt32LE(30,0);bsp.writeInt32LE(124,4);bsp.writeInt32LE(ent.length,8);ent.copy(bsp,124);
 const meta=Publish.inspect('hill.bsp',bsp,false);
 const rows=Object.entries(content).map(([path,bytes])=>Publish.candidate(meta,new File([bytes],path.split('/').pop())));
 assert.equal(rows.length,6);assert.ok(rows.every(r=>r.matched&&r.selected));
 assert.deepEqual(Publish.plan(meta,rows).missing,[]);
 const out=await Publish.build(meta,rows),zip=R.openZip(new Uint8Array(await out.arrayBuffer())),res=zip.files.find(f=>f.p==='maps/hill.res');
 const entries=new TextDecoder().decode(await zip.read(res)).trim().split(/\r?\n/);
 assert.deepEqual(entries.sort(),Object.keys(content).sort());assert.equal(zip.files.length,8);
 for(const file of zip.files.filter(f=>f.p.startsWith('gfx/env/')))assert.deepEqual(await zip.read(file),content[file.p]);
 console.log('PASS sky16 axes and 12 edge pairs, rotation, six-face roundtrip, panorama, skies, TGA, project, ZIP and RES')
}
archive().catch(e=>{console.error(e);process.exitCode=1});
