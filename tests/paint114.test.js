'use strict';
const assert=require('node:assert/strict');
const {K:S,IO:I,Build:B,SolidKit:K,Advanced:A,NativeIO:N,Paint114:P}=require('../boot');
const box=[-64,-64,-32,128,128,64];
const mk=(...boxes)=>{const d=[I.ent()];for(const b of boxes)B.fill(d,b);return d};
const near=(x,y,t=.001)=>assert(Math.abs(x-y)<=t,x+' ≠ '+y);
const sameUV=(f,g,p,t)=>A.uv(f.axes,p).forEach((x,i)=>near(x,A.uv(g.axes,p)[i],t));
const tgt=(it,index=-1)=>({it,index});
const side=(it,k,sign=1)=>it.g.fs.findIndex(f=>f.n[k]*sign>.999);
const keep={mode:'keep',mat:'kb_side'},fit={mode:'fit',mat:'SL_EDGE',texture:{name:'SL_EDGE',w:128,h:64}};
const align=s=>({mode:'align',mat:s.tex,sample:s});
for(const bad of [null,'','two words','a\nb','//x','a[b','x)','(t','x"','a\\b','1234567890123456','中文',S.MARK,
 'clip','CLIPHULL1','NoClip','ORIGIN','SKY','ENV_SKY','AAATRIGGER','HINT','SKIP','SOLIDHINT','SPLITFACE','BOUNDINGBOX',
 'NULL','!water','!lava','*slime','TRANSLUCENT','@glass','BEVELBRUSH','CONTENTWATER'])assert.equal(P.allowed(bad),false,String(bad));
for(const name of ['kb_tile','{MASK','+0C1A4_SWTCH5','-1BABFL','123456789012345'])assert(P.allowed(name));
{
 const d=mk(box,[128,0,0,64,64,64]),e=I.ent('func_wall');e.kv.targetname='test_wall';e.solids=d[0].solids.splice(1);d.push(e);
 const a=B.flatten(d)[0],top=side(a,2),f=a.g.fs[top],rows=a.lines.slice();
 rows[top]=I.line(f.points,'KB_TILE',I.axes(f.points,21,-73.5,30,-1.5,2));rows[1]=rows[1].replace('KB_TILE','NULL');B.change(a,rows);
 const [it,other]=B.flatten(d),s=P.sample(it,top),before=I.rawMap(d);
 assert.notEqual(s.face.axes,it.g.fs[top].axes);assert.notEqual(s.face.poly[0],it.g.fs[top].poly[0]);
 assert.throws(()=>P.sample(it,1),/特殊/);assert.throws(()=>P.preview([tgt(it,1)],keep),/特殊/);
 for(const i of [-2,99,.5,null])assert.throws(()=>P.preview([tgt(it,i)],keep),/目标/);
 assert.throws(()=>P.sample({point:true},0),/固体/);
 assert.throws(()=>P.face(s.face,{mode:'fit',mat:'KB_TILE'}),/WAD/);
 assert.throws(()=>P.face(s.face,{...fit,mat:'KB_TILE'}),/WAD/);
 assert.throws(()=>P.face(s.face,{...align(s),mat:'KB_TRIM'}),/取样/);
 assert.throws(()=>P.face(s.face,{...keep,mat:S.MARK}),/纹理/);
 assert.throws(()=>P.face(s.face,{...keep,mode:'bad'}),/方式/);
 assert.deepEqual(P.preview([tgt(it)],{mat:'kb_tile'}),{count:0,skipped:1,jobs:[],faces:[]});
 const p=P.preview([tgt(it,top),tgt(B.flatten(d)[0]),tgt(it),tgt(other,2),tgt(other,2)],keep);
 assert.equal(I.rawMap(d),before);assert.equal(p.count,6);assert.equal(p.jobs.length,2);assert.equal(p.skipped,1);
 for(const {it,rows,g}of p.jobs){
  assert.deepEqual(I.geo(rows),g);
  for(const [j,row]of rows.entries())assert.equal(row,it.lines[j].replace('KB_TILE',g.fs[j].tex))
 }
 const changes=[];B.onChange=(a,b)=>changes.push([a,b]);try{assert.equal(P.apply(p),6)}finally{delete B.onChange}
 assert.equal(e.kv.targetname,'test_wall');assert.equal(e.solids[0],p.jobs[1].rows);
 assert.equal(changes.length,2);changes.forEach(([newRows,oldRows],j)=>{assert.equal(newRows,p.jobs[j].rows);assert.equal(oldRows,p.jobs[j].it.lines)});
 assert.throws(()=>P.apply(p),/已变更/);
 const fresh=B.flatten(d)[0];assert.equal(P.face(fresh.g.fs[top],align(s)).line,rows[top]);
 // Old samples remain usable after the original item was repainted.
 const fitted=P.preview([tgt(fresh)],fit);assert.equal(fitted.count,5);assert.equal(fitted.skipped,1);
 for(const {face}of fitted.faces)for(const k of [0,1]){
  const values=face.poly.map(v=>A.uv(face.axes,v)[k]);near(Math.min(...values),0);near(Math.max(...values),k?64:128)
 }
 assert(fitted.jobs[0].g.fs[top].axes[9]<0);
 const stale=P.preview(B.flatten(d).map(it=>tgt(it)),fit),unchanged=d[0].solids[0];
 e.solids[0]=e.solids[0].slice();assert.throws(()=>P.apply(stale),/已变更/);assert.equal(d[0].solids[0],unchanged);
 const altered=P.preview(B.flatten(d).map(it=>tgt(it)),fit);
 altered.jobs[1].rows[2]='bad';assert.throws(()=>P.apply(altered),/变更/);assert.equal(d[0].solids[0],unchanged)
}
{
 const d=mk(box,[256,0,-32,64,64,64],[64,12,-32,64,24,64],[64,64,-32,64,64,64],[64,0,1,64,64,64],[32,0,-32,64,64,64]);
 const [it,flat,part,vertex,raised,cut]=B.flatten(d),s=P.sample(it,side(it,2)),o=align(s);
 const west=item=>item.g.fs[side(item,0,-1)];
 assert.deepEqual(P.face(flat.g.fs[side(flat,2)],o).axes,s.face.axes);
 const partial=P.face(west(part),o);
 for(const p of [[64,12,32],[64,36,32]])sameUV(s.face,partial,p);
 for(const f of [west(flat),west(vertex),west(raised),west(cut),raised.g.fs[side(raised,2)],it.g.fs[side(it,2,-1)]])
  assert.throws(()=>P.face(f,o),/共同边/);
 const bottom=side(it,2,-1),right=side(it,0);
 const chain=P.preview([tgt(it,bottom),tgt(it,right)],o),fs=chain.jobs[0].g.fs;
 for(const p of [[64,-64,-32],[64,64,-32]])sameUV(fs[bottom],fs[right],p);
 const original=I.rawMap(d);
 assert.throws(()=>P.preview([tgt(it,right),tgt(raised,side(raised,2))],o),/共同边/);assert.equal(I.rawMap(d),original)
}
for(const angle of [0,19.5,42]){
 const d=mk([-2400,1312,384,192,112,48]);
 A.affine(B.flatten(d),A.matrix('rotate',0,angle),[-2304,1368,408]);
 A.affine(B.flatten(d),A.matrix('rotate',2,angle/2),[-2304,1368,408]);
 const it=B.flatten(d)[0],s=P.sample(it,0),p=P.preview([tgt(it)],align(s));assert(p.count>=1);
 assert.equal(p.jobs[0].rows[0],it.lines[0]);
 for(const f of p.jobs[0].g.fs.slice(2)){
  const shared=f.poly.filter(v=>Math.abs(K.dot(v,s.face.n)-s.face.d)<.002);assert.equal(shared.length,2);
  for(const v of shared)sameUV(s.face,f,v)
 }
 P.apply(p);
 const expected=B.flatten(d)[0].g;
 function check(doc){
  const g=B.flatten(doc)[0].g;near(A.volume(g),A.volume(expected),8);
  for(const f of expected.fs){
   const back=g.fs.find(t=>K.dot(t.n,f.n)>.9999);assert(back&&back.tex===f.tex&&A.validAxes(back.axes,back.n));
   for(const v of f.poly)sameUV(f,back,v,.01)
  }
 }
 check(I.readMAP(I.rawMap(d)).all);
 for(const ext of ['jmf','rmf'])check(I.parseFile('paint.'+ext,N.write(ext,d,{})).all)
}
{
 const list=B.flatten(mk(...Array(43).fill(box)));
 assert.throws(()=>P.preview(list.map(it=>tgt(it)),keep),/256/);
 assert.throws(()=>P.preview(Array(P.maxTargets+1).fill(tgt(list[0])),keep),/256/);
 assert.equal(P.preview(list.slice(0,42).map(it=>tgt(it)),keep).count,252)
}
console.log('3D 纹理刷通过 · 取材、保留 UV、单面贴合、共边展开、批量预览、受保护纹理、失效检查、MAP/JMF/RMF 回读');
if(process.argv[2]==='--vhlt'){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
 const bin=path.resolve(process.argv[3]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'uks-paint114-')),name='paint114';
 try{
  const map=mk([-96,-48,-32,192,96,64]);
  let it=B.flatten(map)[0];const top=side(it,2),wall=side(it,0);
  P.apply(P.preview([tgt(it,top)],fit));it=B.flatten(map)[0];
  P.apply(P.preview([tgt(it,wall)],align(P.sample(it,top))));
  const expected=B.flatten(map)[0].g.fs.filter(f=>f.tex===fit.mat);assert.equal(expected.length,2);
  B.room(map);
  fs.writeFileSync(path.join(dir,'studio.wad'),S.wad([...S.lib([121,153,162]),S.sealTexture]));
  fs.writeFileSync(path.join(dir,name+'.map'),I.signed(map).text.replace(/\r?\n/g,'\r\n'));
  for(const [exe,...args]of [['hlcsg','-nowadtextures'],['hlbsp'],['hlvis','-fast'],['hlrad','-bounce','1']]){
   const tool=path.join(bin,process.platform==='win32'?exe+'_x64.exe':exe);
   const proc=cp.spawnSync(tool,['-threads','4',...args,name],{cwd:dir,encoding:'utf8',timeout:60000});
   if(proc.error)throw proc.error;
   assert.equal(proc.status,0,exe+' '+proc.stdout.slice(-1800)+proc.stderr);
   assert(!fs.existsSync(path.join(dir,name+'.err')));assert.doesNotMatch(proc.stdout,/\bleaked\b|\bLEAK\b|\bError:/i)
  }
  const data=fs.readFileSync(path.join(dir,name+'.bsp')),offset=k=>data.readInt32LE(4+8*k),size=k=>data.readInt32LE(8+8*k);
  assert.equal(data.readInt32LE(0),30);assert(data.includes(S.MARK)&&size(8)>0);
  // Read actual face -> texinfo -> miptex links, not just texture name strings.
  const maps=[];
  for(let i=offset(7);i<offset(7)+size(7);i+=20){
   const info=offset(6)+40*data.readUInt16LE(i+10),id=data.readInt32LE(info+32);
   const mip=offset(2)+data.readInt32LE(offset(2)+4+id*4),tex=data.toString('ascii',mip,mip+16).split('\0')[0];
   if(tex!==fit.mat)continue;
   assert.equal(data.readUInt32LE(mip+16),fit.texture.w);assert.equal(data.readUInt32LE(mip+20),fit.texture.h);
   maps.push([...Array.from({length:8},(_,k)=>data.readFloatLE(info+4*k)),0,1,1])
  }
  for(const f of expected){
   assert(maps.some(a=>f.poly.every(p=>{
    const target=A.uv(f.axes,p),actual=A.uv(a,p);
    return actual.every((x,j)=>{
     const period=j?fit.texture.h:fit.texture.w,delta=x-target[j];
     return Math.abs(delta-period*Math.round(delta/period))<.002
    })
   })),'BSP 贴图轴与预览不符 '+f.line)
  }
  console.log('3D 纹理刷 VHLT BSP v30 实编译通过 · 已核对贴合面、折角面、纹理尺寸、UV、灯光和署名')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
