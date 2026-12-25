'use strict';
const assert=require('node:assert/strict');
const {Build:B,Advanced:A,IO:I,EditTools:E,SpatialIndex:SI,Solid110:M,K:S,NativeIO:N,Diagnostics:D}=require('../boot');
const near=(a,b,e=.002)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const close=(a,b,e=.002)=>a.every((v,k)=>Math.abs(v-b[k])<e);
const vec=(a,b,e=.002)=>assert.ok(close(a,b,e),a+' ≠ '+b);
const cube=[0,0,0,128,128,128];
const map=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
function checked(d,opts,roundtrip=true){
 const list=B.flatten(d),snapshot=I.rawMap(d),result=M.preview(list,opts);
 assert.equal(I.rawMap(d),snapshot,'preview changed the project');
 const all=result.jobs.flatMap(({it,pieces,solids})=>{
  assert.ok(list.includes(it));assert.equal(pieces.length,solids.length);
  for(const [k,g]of solids.entries()){
   assert.deepEqual(I.geo(pieces[k]),g);assert.ok(A.volume(g)>0);
   for(const f of g.fs)assert.ok(A.validAxes(f.axes,f.n))
  }
  return pieces
 });
 assert.equal(all.length,result.parts);
 const exported=[{kv:{classname:'worldspawn'},solids:all}];
 const warnings=D.geometry(B.flatten(exported));assert.deepEqual(warnings,[]);
 assert.equal(I.readMAP(I.rawMap(exported)).count,result.parts);
 if(roundtrip)for(const ext of ['jmf','rmf'])assert.equal(I.parseFile('test.'+ext,N.write(ext,exported,{})).count,result.parts);
 return result
}
function reject(d,opts,pattern){
 const snapshot=I.rawMap(d);assert.throws(()=>M.preview(B.flatten(d),opts),pattern);
 assert.equal(I.rawMap(d),snapshot)
}
for(let axis=0;axis<3;axis++){
 const d=map(cube),it=B.flatten(d)[0];
 for(const settings of [{count:8},{count:3},{spacing:30}]){
  const r=checked(d,{kind:'split',axis,mat:'KB_SIDE',...settings}),{solids}=r.jobs[0];
  assert.equal(solids.length,settings.count||5);
  let total=0;
  for(let i=0;i<solids.length;i++){
   const g=solids[i];total+=A.volume(g);
   near(g.size[axis],settings.count?128/settings.count:i===4?8:30);
   if(i){near(g.lo[axis],solids[i-1].hi[axis]);assert.ok(!SI.overlap(g,solids[i-1]))}
   for(const f of g.fs)if(Math.abs(f.n[axis])<.1)assert.ok(it.lines.includes(f.line))
  }
  near(total,128**3)
 }
}
const two=map(cube,[200,0,0,24,96,24]);
const split=checked(two,{kind:'split',count:4});assert.deepEqual(split.jobs.map(j=>j.axis),[0,1]);
assert.equal(split.parts,8);
const originals=B.flatten(two).map(x=>x.lines),tags=[];
A.applyCuts(split.jobs,(to,from)=>tags.push([to,from]));assert.equal(tags.length,8);
for(const [to,from]of tags){assert.ok(originals.includes(from));assert.ok(two[0].solids.includes(to))}
assert.throws(()=>A.applyCuts(split.jobs),/变更/);
{
 const d=map(cube);
 for(const mode of ['top','vertical','face','edge']){
  const r=checked(d,{kind:'bevel',mode,amount:8,face:0,edge:1,mat:'KB_SIDE'});
  const {solids:[g],edges}=r.jobs[0];assert.equal(edges,mode==='edge'?1:4);
  assert.equal(g.fs.length,6+edges);
  assert.ok(g.fs.slice(6).every(f=>f.tex==='KB_SIDE'));
  if(mode==='top')vec(E.vertices(g).filter(p=>close([p[2]],[128])).reduce((m,p)=>m.map((x,k)=>Math.min(x,p[k])),[128,128,128]),[8,8,128]);
  if(mode==='vertical'||mode==='edge')near(A.volume(g),128**3-edges*8*8*64,.1)
 }
}
for(const angle of [0,30,45]){
 const d=map([16,64,24,96,80,64]);
 if(angle)A.affine(B.flatten(d),A.matrix('rotate',1,angle),[0,0,0],true);
 const it=B.flatten(d)[0];
 for(const [face,f]of it.g.fs.entries()){
  const delta=f.n.map(x=>x*16),anchor=f.points[0].map((x,k)=>x+delta[k]);
  for(const kind of ['push','extrude']){
   const r=checked(d,{kind,amount:16,face,mat:'KB_SIDE'},face===0);
   assert.equal(r.parts,kind==='push'?1:2);
   if(kind==='extrude')assert.equal(r.jobs[0].pieces[0],it.lines);
   const g=r.jobs[0].solids.at(-1),cap=g.fs.find(t=>close(t.n,f.n));
   near(cap.d-f.d,16);assert.equal(cap.tex,f.tex);vec(A.uv(cap.axes,anchor),A.uv(f.axes,f.points[0]),.005);
   const faceArea=A.volume(it.g)/[64,64,80,96,80,96][face];
   near(A.volume(g),faceArea*16+(kind==='push'?A.volume(it.g):0),.1);
   if(kind==='push')assert.equal(it.lines.filter(s=>r.jobs[0].pieces[0].includes(s)).length,5)
  }
  const recess=checked(d,{kind:'push',amount:-8,face},false);
  near(recess.jobs[0].solids[0].fs[face].d,f.d-8);
  const inset=checked(d,{kind:'inset',amount:8,face,mat:'KB_SIDE'},face===1);
  assert.equal(inset.parts,5);
  const pieces=inset.jobs[0].solids;
  for(const g of pieces)assert.ok(g.fs.some(x=>x.line===f.line));
  near(pieces.reduce((sum,g)=>sum+A.volume(g),0),A.volume(it.g),.05)
 }
}
{
 const d=map(cube),it=B.flatten(d)[0];A.applyCuts(A.cut([it],[0,2,1],[0,16],[128,112],'KB_TRIM','left'));
 const wedge=B.flatten(d)[0],face=wedge.g.fs.findIndex(f=>Math.abs(f.n[0])>.2&&Math.abs(f.n[2])>.2);
 const result=checked(d,{kind:'extrude',amount:32,face}),g=result.jobs[0].solids[1];
 near(A.volume(g),160*128*32,.1);near(g.fs[1].d,wedge.g.fs[face].d+32);
 const central=checked(d,{kind:'inset',face,amount:16});assert.equal(central.parts,5);
 const b=checked(d,{kind:'bevel',mode:'edge',amount:8,face,edge:0});assert.equal(b.jobs[0].edges,1)
}
for(const rotate of [false,true]){
 const d=map([240,-16,0,32,32,96]),src=B.flatten(d)[0],o={kind:'array',mode:'circle',count:12,radius:256,rotate};
 const result=checked(d,o);assert.equal(result.parts,12);
 assert.equal(result.jobs[0].pieces[0],src.lines);vec(result.center,[0,0,48]);
 const groups=result.jobs[0].solids;
 for(let i=0;i<12;i++){
  const a=Math.PI*i/6,g=groups[i];vec(g.center,[256*Math.cos(a),256*Math.sin(a),48]);
  near(A.volume(g),32*32*96,.05);
  if(rotate)vec(g.fs[3].n,[Math.cos(a),Math.sin(a),0]);else vec(g.fs[3].n,[1,0,0]);
  for(const [j,f]of g.fs.entries())vec(A.uv(f.axes,f.points[0]),A.uv(src.g.fs[j].axes,src.g.fs[j].points[0]),.005)
 }
 const custom=checked(d,{...o,center:[256,384]});near(custom.radius,384);
 vec(custom.jobs[0].solids[6].center,[256,768,48])
}
{
 const d=map([0,0,0,48,80,16],[0,100,0,32,16,16]);
 const r=checked(d,{kind:'array',mode:'stair',count:8,axis:0,step:48,rise:16});
 assert.equal(r.parts,16);vec(r.jobs[0].solids[7].lo,[336,0,112]);vec(r.jobs[1].solids[7].lo,[336,100,112]);
 const linear=checked(d,{kind:'array',mode:'linear',count:3,axis:1,step:-128});
 vec(linear.jobs[1].solids[2].lo,[0,-156,0]);
 const vertical=checked(d,{kind:'array',mode:'linear',count:4,axis:2,step:16});
 vec(vertical.jobs[1].solids[3].hi,[32,116,64])
}
const d=map(cube);
for(const [opts,pattern]of [
 [{kind:'push',face:0,amount:-128},/固体|退化/],
 [{kind:'extrude',face:0,amount:0},/距离/],
 [{kind:'extrude',face:0,amount:-8},/距离/],
 [{kind:'extrude',face:-1,amount:8},/3D/],
 [{kind:'inset',face:0,amount:64},/固体|内缩/],
 [{kind:'split',count:65},/数量/],[{kind:'split',count:1.2},/数量/],
 [{kind:'split',spacing:0},/间距/],[{kind:'split',spacing:127.5},/末段/],
 [{kind:'bevel',mode:'edge',face:2,edge:25,amount:4},/边/],
 [{kind:'bevel',mode:'top',amount:80},/固体|退化/],
 [{kind:'array',mode:'stair',axis:2,count:2,rise:16,step:128},/阶梯/],
 [{kind:'array',mode:'circle',radius:64,count:12},/穿插/],
 [{kind:'array',mode:'circle',center:[64,64],count:3},/半径/],
 [{kind:'array',count:2,axis:2,step:127},/穿插/],
 [{kind:'array',count:2,axis:2,step:4000},/范围/],
 [{kind:'array',count:2,axis:3,step:16},/选择/],
 [{kind:'array',count:2,axis:2,step:NaN},/步距/],
 [{kind:'bevel',amount:8,mat:'ORIGIN'},/纹理/]
])reject(d,opts,pattern);
reject(map(cube,cube),{kind:'extrude',face:0,amount:8},/一块/);
const aux=map(cube);B.paint(B.flatten(aux),'ORIGIN');reject(aux,{kind:'array',count:2,step:140},/原点/);
const world=[I.ent(),I.ent('func_wall')];world[1].solids.push(d[0].solids[0]);
reject(world,{kind:'array',count:2,step:128},/世界固体/);
const w=checked(world,{kind:'split',count:4});A.applyCuts(w.jobs);assert.equal(world[1].solids.length,4);
reject(map(...Array(9).fill(cube)),{kind:'split',count:64},/超过/);
console.log('快速建模通过 · 等分与定距切割、四种倒角、斜面推拉与挤出、面内缩、三种阵列、UV、合法性与 MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-solid110-')),name='modeling';
 try{
  const out=map();
  function insert(dim,opts,prepare){
   const item=map(dim);if(prepare)prepare(item);
   const jobs=M.preview(B.flatten(item),{mat:'KB_SIDE',...opts}).jobs;
   A.applyCuts(jobs);out[0].solids.push(...item[0].solids)
  }
  insert([0,0,0,192,32,128],{kind:'split',axis:0,count:8});
  insert([240,0,0,128,128,64],{kind:'bevel',mode:'top',amount:8});
  insert([416,0,0,96,96,64],{kind:'push',face:0,amount:24});
  insert([560,0,0,128,128,128],{kind:'extrude',face:5,amount:32},q=>A.applyCuts(A.cut(B.flatten(q),[0,2,1],[560,16],[688,112],'KB_SIDE','left')));
  insert([768,0,0,160,32,128],{kind:'inset',face:4,amount:16});
  insert([464,304,0,32,32,96],{kind:'array',mode:'circle',radius:192,count:12,rotate:true});
  insert([0,280,0,48,80,16],{kind:'array',mode:'stair',axis:1,count:5,step:80,rise:16});
  insert([720,280,0,48,48,48],{kind:'array',mode:'linear',axis:0,count:3,step:72});
  B.room(out);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(out).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const f=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(f,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-1800)+proc.stderr);
   assert.ok(!fs.existsSync(path.join(dir,name+'.err')));
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));assert.equal(data.readInt32LE(0),30);
  assert.ok(data.includes('UKS_UNBOBO')&&data.readInt32LE(8+8*8)>0);
  const start=data.readInt32LE(4+3*8),size=data.readInt32LE(8+3*8),vertices=[];
  for(let i=start;i<start+size;i+=12)vertices.push([0,4,8].map(k=>data.readFloatLE(i+k)));
  for(const expected of [[248,8,64],[512,96,88],[0,680,80],[912,280,48]])assert.ok(vertices.some(p=>close(p,expected,.025)),expected+' missing in BSP');
  console.log('VHLT BSP v30 实编译通过 · 切割、倒角、推拉、斜面挤出、内缩和三种阵列，含坐标、光照及署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
