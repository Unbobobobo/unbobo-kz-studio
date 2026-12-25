'use strict';
const assert=require('node:assert/strict');
const {Build:B,IO:I,Advanced:A,Carve:C,NativeIO:N,K:S}=require('../boot');
const cube=[0,0,0,128,128,128],through=[32,-16,32,64,160,64];
const fresh=(...boxes)=>{const d=[I.ent()];for(const box of boxes)B.fill(d,box);return d};
const preview=(d,idx=-1,style='current')=>{const items=B.flatten(d);return C.preview(items,items.at(idx),'KB_SIDE',style)};
const near=(a,b,epsilon=.025)=>assert.ok(Math.abs(a-b)<epsilon,a+' / '+b);
const volume=solids=>solids.reduce((s,t)=>s+A.volume(I.geo(t)),0);
const roundTrip=d=>{
 const count=d.reduce((n,e)=>n+e.solids.length,0);
 assert.equal(I.readMAP(I.rawMap(d)).count,count);
 for(const ext of ['jmf','rmf']){
  const b=N.write(ext,d,{});assert.equal(I.parseFile('csg.'+ext,b).count,count)
 }
};
const triangle=d=>{
 B.fill(d,[20,-32,16,88,192,96],'KB_TRIM');
 const cutter=B.flatten(d).at(-1);
 const cut=A.cut([cutter],[0,2,1],[20,16],[108,112],'KB_TRIM','left');
 A.applyCuts(cut);return d
};
for(const [desc,box,parts,removed]of [
 ['through',through,4,64*64*128],['blind',[32,-32,32,64,80,64],5,64*64*48],
 ['internal',[32,32,32,64,64,64],6,64**3],['flush',[32,0,32,64,128,64],4,64*64*128],
 ['trim',[-16,-16,-16,48,160,160],1,32*128*128]
]){
 const d=fresh(cube,box),state=I.rawMap(d),p=preview(d);
 assert.equal(I.rawMap(d),state,desc+' preview is immutable');
 assert.equal(p.parts,parts);near(p.removed,removed);
 const rows=C.apply(p,true);near(volume(rows)+removed,128**3);
 assert.equal(d[0].solids.length,parts);roundTrip(d);
 assert.throws(()=>C.apply(p,true),/已.*变化/)
}
// Non-axis-aligned tools and preserved Valve 220 material coordinates.
for(const angle of [15,20,30,45,60,75]){
 const d=fresh(cube,through),tool=B.flatten(d)[1];
 A.affine([tool],A.matrix('rotate',1,angle),tool.g.center);
 const rotated=B.flatten(d)[1];
 B.paint([rotated],'KB_TRIM');
 const p=preview(d,-1,'tool'),src=p.jobs[0].it;
 near(p.removed,64*64*128);assert.equal(p.parts,4);
 const planes=p.tool.g.fs.map(f=>f.axes);
 let inherited=0,added=0;
 for(const g of p.jobs[0].solids)for(const f of g.fs){
  if(src.lines.includes(f.line)){inherited++;continue}
  added++;assert.equal(f.tex,'KB_TRIM');assert.ok(planes.some(a=>a.every((n,i)=>n===f.axes[i])));
 }
 assert.ok(inherited>0&&added>0);
 C.apply(p,true);roundTrip(d)
}
{
 const d=triangle(fresh(cube)),p=preview(d);
 assert.equal(p.parts,3);near(p.removed,88*96*128/2);
 C.apply(p,true);roundTrip(d)
}
// Cutter between targets in one world, plus another entity, two non-hits and
// a fully covered target. All replacements inherit their own source's tags.
for(const remove of [true,false]){
 const d=fresh([0,0,0,128,16,128],through,[0,64,0,128,16,128],[128,0,0,128,16,128],
  [96,20,32,64,16,64],[40,48,40,16,8,16]);
 const wall=I.ent('func_wall');wall.kv.targetname='archive';d.push(wall);
 wall.solids.push(B.block([0,104,0],[128,120,128],'KB_TILE'));
 const p=preview(d,1),tags=new Map();
 assert.equal(p.jobs.length,3);assert.equal(p.missed.length,2);assert.equal(p.covered.length,1);
 assert.equal(p.parts,12);near(p.removed,3*16*64**2);
 const out=C.apply(p,remove,(to,from)=>tags.set(to,from));
 assert.equal(out.length,12);assert.equal(wall.solids.length,4);
 for(const row of wall.solids)assert.equal(tags.get(row),p.jobs[2].it.lines);
 for(const row of out)assert.ok(tags.has(row));
 for(const it of [...p.covered,...p.missed])assert.ok(it.e.solids.includes(it.lines));
 assert.equal(wall.kv.targetname,'archive');assert.equal(d[0].solids.includes(p.tool.lines),!remove);
 roundTrip(d)
}
{
 const d=fresh(cube),tool=I.ent('func_wall');d.push(tool);
 tool.solids.push(B.block([32,-16,32],[96,144,96],'KB_TILE'));
 const p=preview(d),state=I.rawMap(d);assert.equal(p.canRemove,false);
 assert.throws(()=>C.apply(p,true),/唯一/);assert.equal(I.rawMap(d),state);
 C.apply(p,false);assert.equal(d[1].solids[0],p.tool.lines);roundTrip(d)
}
{
 const d=fresh(cube,through);B.paint([B.flatten(d)[0]],'AAATRIGGER');
 const p=preview(d);assert.ok(p.jobs[0].uniform);
 assert.ok(p.jobs[0].solids.every(g=>g.fs.every(f=>f.tex==='AAATRIGGER')))
}
{
 const d=fresh(cube,through);
 const p=preview(d),first=d[0].solids[0];
 d[0].solids[1]=[...d[0].solids[1]];
 assert.throws(()=>C.apply(p,true),/变化/);assert.equal(d[0].solids[0],first)
}
for(const [where,re]of [
 [[32,128,32,64,64,64],/没有进入/],[[132,0,0,32,8,16],/没有进入/],
 [[-10,-10,-10,160,160,160],/完全包住/],[[.01,-16,32,64,160,64],/过近/]
]){
 const d=fresh(cube,where),state=I.rawMap(d);assert.throws(()=>preview(d),re);assert.equal(I.rawMap(d),state)
}
{
 const d=fresh(cube,through);d.push(B.point('light',[0,0,0]));
 assert.throws(()=>preview(d,1),/点实体/);
 const many=fresh(...Array(C.MAX_TARGETS+1).fill(cube),through);
 assert.throws(()=>preview(many),/最多/);
 const origin=fresh(cube,through);B.paint([B.flatten(origin)[1]],'ORIGIN');
 assert.throws(()=>preview(origin),/原点/)
}
console.log('批量 CSG 挖孔通过，含斜切刀、浅槽、穿孔、体积、实体归属、UV、撤销前置校验和 MAP/JMF/RMF 回读。');
// Optional integration test. No writes to the editor, player installation or source tree.
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 if(!process.argv[3])throw Error('请指定含四个 VHLT 工具的目录。');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-carve-')),name='test_carve';
 try{
  const d=triangle(fresh([0,0,0,128,16,128],[0,64,0,128,16,128]));
  C.apply(preview(d),true);B.room(d);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(d).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args] of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1','-chart']]){
   const file=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(file,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-1800)+proc.stderr);
   assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp'));
  assert.equal(data.readInt32LE(0),30);assert.ok(data.includes('UKS_UNBOBO'));
  assert.ok(data.readInt32LE(8+8*8)>0);
  console.log('三棱柱切刀贯穿两堵墙，VHLT 实编译 BSP v30、光照和署名通过。')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
