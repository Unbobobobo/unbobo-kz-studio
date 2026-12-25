'use strict';
const assert=require('node:assert/strict');
const {K:S,Build:B,IO:I,Advanced:A,EditTools:E,SpatialIndex:X,NativeIO:Native,SolidKit:K,Diagnostics:D,Rockify:R}=require('../boot');
const epsilon=.001;
const equal=(a,b,e=epsilon)=>Math.hypot(...K.sub(a,b))<=e;
const box=(...input)=>{const d=[I.ent()];for(const b of input)B.fill(d,b);return d};
const top=g=>g.fs.find(f=>equal(f.n,[0,0,1])&&Math.abs(f.d-g.hi[2])<epsilon);
const shapes=p=>p.jobs.flatMap(j=>j.solids);
const encoded=p=>p.jobs.map(j=>j.pieces);
const styles=['broken','layered','chunk','cliff'];
function verify(plan){
 const {options:o,parts,before,after,faces}=plan,all=shapes(plan);
 assert.ok(parts<=o.limit&&parts===all.length);assert.equal(faces,all.reduce((s,g)=>s+g.fs.length,0));
 assert.ok(before>0&&after>0&&after<=before+.01);
 if(o.amount)assert.ok(after<before);
 for(const {it,pieces,solids} of plan.jobs){
  const cap=top(it.g);
  for(const [i,g] of solids.entries()){
   assert.equal(I.geo(pieces[i]),g);
   assert.ok(A.volume(g)>0&&g.fs.every(f=>f.poly.length>=3&&A.validAxes(f.axes,f.n)));
   for(const p of E.vertices(g))for(const f of it.g.fs)assert.ok(K.dot(f.n,p)<=f.d+.001,'outside source plane');
   for(const f of g.fs)if(!o.protect||f.line!==cap.line)assert.equal(f.tex,o.texture)
  }
  if(o.flat){
   const preserved=solids.map(top).filter(f=>f&&Math.abs(f.d-cap.d)<epsilon);assert.equal(preserved.length,1);
   if(o.protect){
    const high=preserved[0];assert.equal(high.line,cap.line);
    assert.equal(high.tex,cap.tex);assert.equal(high.poly.length,cap.poly.length);
    for(const p of cap.poly){
     const q=high.poly.find(q=>equal(p,q));assert.ok(q);assert.ok(equal(A.uv(cap.axes,p),A.uv(high.axes,q)))
    }
   }
  }
 }
 for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)assert.ok(!X.overlap(all[i],all[j]),'overlapping fragments');
 assert.equal(D.geometry(all.map((g,id)=>({g,id,ei:0}))).length,0)
}
const cube=[-64,-64,0,128,128,128],m=box(cube);
const topFace=top(B.flatten(m)[0].g),changed=I.line(topFace.points,'SL_PAD',I.axes(topFace.points,30,-17,38,.5,2));
m[0].solids[0]=m[0].solids[0].map(s=>s===topFace.line?changed:s);
const sample=B.flatten(m),state=I.rawMap(m),variants=new Set();
for(const style of styles){
 const p=R.preview(sample,{style});verify(p);
 const a=encoded(p);assert.deepEqual(a,encoded(R.preview(sample,{style})));
 assert.notDeepEqual(a,encoded(R.preview(sample,{style,seed:13})));variants.add(JSON.stringify(a));
 const coarse=R.preview(sample,{style,density:'low',amount:100});
 const fine=R.preview(sample,{style,density:'high',amount:100});
 verify(coarse);verify(fine);assert.ok(fine.parts>coarse.parts);
 verify(R.preview(sample,{style,limit:1}));
 const unprotected=R.preview(sample,{style,flat:true,protect:false,texture:'UKS_SHALE'});
 verify(unprotected);assert.notEqual(top(shapes(unprotected).at(-1)).tex,'SL_PAD');
 const crown=R.preview(sample,{style,flat:false,protect:false,amount:80});
 verify(crown);assert.ok(!shapes(crown).some(g=>top(g)?.d===128))
}
assert.equal(variants.size,4);assert.equal(I.rawMap(m),state);
const zero=R.preview(sample,{amount:0});verify(zero);assert.equal(zero.parts,1);assert.equal(zero.before,zero.after);
const rotate=box([32,-48,0,192,96,40]);A.affine(B.flatten(rotate),A.matrix('rotate',2,28),[0,0,0]);
verify(R.preview(B.flatten(rotate),{style:'layered',density:'high'}));
const triangle=box([-3824,1248,-1424,120,96,64]);
A.applyCuts(A.cut(B.flatten(triangle),[0,1,2],[-3824,1248],[-3704,1344],'KB_SIDE'));
const tri=R.preview(B.flatten(triangle),{limit:5,texture:'KB_SIDE'});verify(tri);assert.equal(tri.parts,5);
const ramp=box([20,114,8,224,120,120]);
A.applyCuts(A.cut(B.flatten(ramp),[0,2,1],[20,8],[244,128],'KB_SIDE','right'));
assert.throws(()=>R.preview(B.flatten(ramp)),/水平顶面/);
verify(R.preview(B.flatten(ramp),{flat:false,protect:false}));
const pads=box([0,0,0,128,80,8],[160,0,0,72,72,24],[256,0,0,80,64,32]);
const plan=R.preview(B.flatten(pads),{limit:6});verify(plan);
const attrs=I.rawMap(pads);assert.equal(pads[0].solids.length,3);
let tags=0;A.applyCuts(plan.jobs,()=>tags++);assert.equal(tags,plan.parts);assert.notEqual(I.rawMap(pads),attrs);
assert.equal(I.readMAP(I.rawMap(pads)).count,plan.parts);
for(const format of ['jmf','rmf']){
 const q=I.parseFile('stone.'+format,Native.write(format,pads,{},()=>({w:128,h:128})));
 assert.equal(q.count,plan.parts);assert.ok(B.flatten(q.all).every(it=>A.volume(it.g)>0))
}
const demo=I.readMAP(S.rebuild(S.initial()).text).all,door=B.flatten(demo)[95],snapshot=I.rawMap(demo);
assert.equal(door.cls,'func_door');
for(const style of styles){
 const p=R.preview([door],{style});verify(p);const b=B.bounds(shapes(p).map(g=>({g})));
 assert.ok(equal(b.lo,door.g.lo)&&equal(b.hi,door.g.hi))
}
assert.equal(I.rawMap(demo),snapshot);
assert.throws(()=>R.preview([door],{protect:false}),/行程/);
assert.throws(()=>R.preview([]),/选择/);
assert.throws(()=>R.preview([{point:true}]),/点实体/);
assert.throws(()=>R.preview(B.flatten(box(cube,cube))),/穿插/);
assert.throws(()=>R.preview(B.flatten(box(cube,cube)),{limit:1}),/上限/);
assert.throws(()=>R.preview(B.flatten(box([0,0,0,64,64,1]))),/过薄/);
for(const key of ['style','density','texture','flat','protect','amount','seed','limit']){
 const bad={style:'missing',density:'wrong',texture:'CLIP',flat:'yes',protect:2,amount:101,seed:-1,limit:129};
 assert.throws(()=>R.preview(sample,{[key]:bad[key]}));assert.equal(I.rawMap(m),state)
}
const special=box(cube);B.paint(B.flatten(special),'AAATRIGGER');assert.throws(()=>R.preview(B.flatten(special)),/工具/);
console.log('岩石化通过 · 四种风格、种子复现、落脚轮廓和贴图、三棱柱和斜面、限额、内置机关、多选防穿插、MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-rockify-'));
 try{
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  function compile(name,doc,expected){
   fs.writeFileSync(path.join(dir,name+'.map'),I.signed(doc).text.replace(/\r?\n/g,'\r\n'));
   for(const [exe,...args] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
    const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe),r=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
    if(r.error)throw r.error;
    assert.equal(r.status,0,name+' '+exe+' '+r.stdout.slice(-2200)+r.stderr);
    assert.ok(!fs.existsSync(path.join(dir,name+'.err')));assert.doesNotMatch(r.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
   }
   const data=fs.readFileSync(path.join(dir,name+'.bsp'));
   assert.equal(data.readInt32LE(0),30);assert.ok(data.includes('UKS_UNBOBO')&&data.includes('KB_ROCK')&&data.readInt32LE(8+8*8)>0);
   const offset=data.readInt32LE(4+3*8),bytes=data.readInt32LE(8+3*8),vertices=[];
   for(let i=offset;i<offset+bytes;i+=12)vertices.push([0,4,8].map(k=>data.readFloatLE(i+k)));
   for(const v of expected)assert.ok(vertices.some(p=>equal(v,p,.02)),name+' missing landing vertex '+v);
   console.log('VHLT BSP v30 通过 · '+name+'，保留 '+expected.length+' 个落脚顶点、内嵌岩石纹理、光照和署名')
  }
  const doc=[I.ent()],expected=[];
  for(const [i,style] of styles.entries()){
   B.fill(doc,[-352+i*192,0,0,128,112,128]);
   const it=B.flatten(doc).at(-1);expected.push(...top(it.g).poly);
   A.applyCuts(R.preview([it],{style,seed:1024}).jobs)
  }
  B.room(doc);compile('stone_styles',doc,expected);
  const custom=box([-180,-80,16,128,128,64]);
  A.applyCuts(A.cut(B.flatten(custom),[0,1,2],[-180,-80],[-52,48],'KB_SIDE'));
  A.applyCuts(R.preview(B.flatten(custom),{style:'chunk'}).jobs);
  const block=I.ent('func_door');block.kv={...door.e.kv};block.solids=[door.lines.slice()];custom.push(block);
  B.move([B.flatten(custom).at(-1)],[1376,-1088,1440]);
  const ref=B.flatten(custom).at(-1),caps=top(ref.g).poly;
  A.applyCuts(R.preview([ref],{}).jobs);B.room(custom);compile('stone_custom',custom,caps)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
