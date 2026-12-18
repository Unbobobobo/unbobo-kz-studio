// Run from the source directory: node qa09/geometry16.cjs
// Set UKS_VHLT_DIR to a local compiler directory to also cook and inspect
// actual V30 collision hulls. Uses a dedicated temp directory, never the game.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
process.chdir(path.resolve(__dirname,'..'));
const {Build:B,IO:I,K:S,Rockify:R,Advanced:A,Carve:C,NativeIO:N,Vertex107:V,Edit16:E,Starter,JumpLab:J,Lighting15:L,Spatial:P,Construction12:Path16,PlanGeometry:G}=require('../boot');
const timed=(label,fn)=>{
 const t=performance.now(),r=fn();console.log(label,Math.round(performance.now()-t),'ms');return r
};
function check(d){
 const list=B.flatten(d);
 E.guard({doc:[],meta:{}},[],list);
 for(const i of list)if(!i.point)assert(A.volume(i.g)>0);
 return list
}
const detail=(x,pass)=>({kv:{classname:'func_detail',zhlt_detaillevel:'1',zhlt_clipnodedetaillevel:'1',zhlt_noclip:pass?'1':'0'},solids:[B.block([x-64,-64,0],[x+64,64,128],'KB_TILE')]});
function fixtures(){
 const d=[I.ent()];
 B.fill(d,[0,160,0,128,128,128]);
 A.applyCuts(A.cut(B.flatten(d),[0,1,2],[0,160],[128,288],'KB_SIDE'));
 let before=check(d);assert.equal(before.length,2);
 const top=V.topology(before),corner=top.nodes.find(n=>n.p.join()==='128,288,128');
 assert.equal(corner.refs.length,2);
 const jobs=V.preview([corner],[0,0,16]);V.apply(jobs);
 check(d);
 B.fill(d,[-96,-320,0,192,64,160]);B.fill(d,[-48,-352,48,96,128,64]);
 const list=B.flatten(d).slice(-2),cut=C.preview(list,list[1],'KB_SIDE','current');
 assert.equal(cut.parts,4);C.apply(cut,true);check(d);
 d.push(detail(-208,false),detail(208,true));B.room(d);
 const current=check(d),details=current.filter(i=>i.cls==='func_detail');
 assert.deepEqual(details.map(J.solid),[true,false]);
 for(const fmt of ['map','jmf','rmf']){
  const copy=fmt==='map'?I.readMAP(I.rawMap(d)):I.parseFile('scene.'+fmt,N.write(fmt,d,{}));
  const rows=check(copy.all),matches=rows.filter(i=>i.cls==='func_detail');
  assert.equal(rows.length,current.length);
  assert.deepEqual(matches.map(J.solid),[true,false]);
  assert(Math.abs(rows[0].g.hi[2]-144)<.001);
  assert(Math.abs(rows[1].g.hi[2]-144)<.001);
  assert(Math.abs(rows.slice(2,6).reduce((a,i)=>a+A.volume(i.g),0)-(192*64*160-96*64*64))<.1)
 }
 return d
}
function cook(d,dir){
 const name='uks_detail_check',exe=process.platform==='win32'?'.exe':'';
 const root=path.resolve(dir),temp=fs.mkdtempSync(path.join(os.tmpdir(),'uks-geometry16-'));
 const mats=new Map([...S.lib([121,153,162]),...Starter.library()].map(t=>[t.name,t]));
 const used=new Set(B.flatten(d).flatMap(i=>i.g.fs.map(f=>f.tex)));
 used.add('KB_SIDE');const wad=S.wad([...Array.from(used,n=>mats.get(n)),S.sealTexture]);
 try{
  fs.writeFileSync(path.join(temp,name+'.map'),I.signed(d).text.replace(/\r?\n/g,'\r\n'));
  fs.writeFileSync(path.join(temp,'studio.wad'),wad);
  for(const [app,options] of [['hlcsg',['-nowadtextures']],['hlbsp',[]],['hlvis',['-fast']],['hlrad',['-bounce','1']]]){
   const args=['-threads','4',...options,name];
   const out=execFileSync(path.join(root,app+exe),args,{cwd:temp,timeout:90000,encoding:'utf8',stdio:'pipe'});
   assert.doesNotMatch(out,/leak in hull|\*\*\*\* leaked/i)
  }
  const bsp=fs.readFileSync(path.join(temp,name+'.bsp'));
  const int=n=>bsp.readInt32LE(n),flt=n=>bsp.readFloatLE(n),base=l=>int(4+8*l),size=l=>int(8+8*l);
  assert.equal(int(0),30);assert(size(8)>0);assert(size(7)>0);
  assert.doesNotMatch(bsp.toString('latin1',base(0),base(0)+size(0)),/func_detail/);
  assert(bsp.includes('UKS_UNBOBO'));
  // Follow world model clipnodes using the standing (1) and duck (3)
  // hull independently. This tests compiled player collision, not just flags.
  function contents(hull,p){
   let node=int(base(14)+36+4*hull),steps=0;
   while(node>=0){
    assert(node*8<size(9)&&steps++<32768);
    const q=base(9)+node*8,k=int(q);assert(k>=0&&k*20<size(1));
    const plane=base(1)+20*k;
    const side=p.reduce((a,x,j)=>a+x*flt(plane+4*j),0)-flt(plane+12);
    node=bsp.readInt16LE(q+(side>=0?4:6))
   }
   return node
  }
  for(const hull of [1,3]){
   const sample=[-208,0,208].map(x=>contents(hull,[x,0,64]));
   console.log('VHLT Hull',hull,'[detail, open space, no-clip detail]',sample);
   assert.deepEqual(sample,[-2,-1,-1]);
   assert.equal(contents(hull,[0,0,-96]),-2)
  }
  console.log('BSP v30',bsp.length,'bytes, lightmap',size(8),'bytes, world models',size(14)/64)
 }catch(e){console.error(String(e.stdout||'').slice(-1400),String(e.stderr||'').slice(-700));throw e}
 finally{fs.rmSync(temp,{recursive:true,force:true})}
}
function stress(){
 const d=[I.ent()];
 timed('10,816 brushes, construct',()=>{
  for(let x=0;x<104;x++)for(let y=0;y<104;y++)B.fill(d,[-3700+x*68,-3700+y*68,-16,48,48,16])
 });
 const all=timed('10,816 brushes, full validation',()=>check(d));
 const map=timed('Valve 220 export',()=>I.rawMap(d));
 assert.equal(timed('Valve 220 import',()=>I.readMAP(map)).count,10816);
 const base=B.copy(d),prev={doc:base,meta:{}};
 const first=all[0];B.move([first],[0,0,8]);
 timed('Single edit, flatten and incremental validation',()=>E.guard(prev,all,B.flatten(d)));
 const list=B.flatten(d);
 const built=timed('Local construction, spatial index + cliff placement',()=>{
  const ctx=P.context(list,[list.at(-1)],128);
  const plan=P.place(ctx,P.read('沿选中跳台右侧生成岩壁，宽 640，高 320，起伏 96，种子 47，避开落脚点'),'KB_ROCK');
  assert(!P.inspect(ctx,plan.items).blocked);return plan
 });
 assert(built.items.length);E.guard({meta:{},doc:[]},[],built.items);
 const lighting=timed('Route sampling',()=>L.inspect(list));
 const filled=timed('Lighting fill budget 96',()=>L.plan(lighting,{mode:'fill',fixtures:false}));
 assert(lighting.route.points.length>0&&lighting.route.points.length<=768);
 assert(filled.created.length>0&&filled.created.length<=96&&filled.dark<filled.darkBefore);
 console.log('Probes / lights / dark before / dark after',filled.points.length,filled.created.length,filled.darkBefore,filled.dark);
 console.log('MAP size',Buffer.byteLength(map),'bytes')
}
function sweep(){
 // A point keeps its object identity when moved. Its revised origin
 // still needs validation, including text that flatten() would normalize.
 const point=[I.ent(),B.point('light',[0,0,64])],before=B.flatten(point),prev={meta:{},doc:B.copy(point)};
 for(const origin of ['4096 0 0','0 -5000 0','0 0 0 0','bad 0 0']){
  point[1].kv.origin=origin;assert.throws(()=>E.guard(prev,before,B.flatten(point)),/位置|越界|4095/)
 }
 point[1].kv.origin='4095 0 0';E.guard(prev,before,B.flatten(point));
 const base=[I.ent()];B.fill(base,[-64,-64,0,128,128,128],'KB_TILE');
 const block=B.flatten(base);
 let count=0;
 for(const style of ['layered','broken','chunk','cliff'])for(const density of ['low','medium','high'])
  for(const seed of [1,7,11,19,123,235,4096]){
   const plan=R.preview(block,{style,density,seed,amount:100}),d=[I.ent()];
   d[0].solids=plan.jobs.flatMap(j=>j.pieces);count+=check(d).length
  }
 console.log('84 procedural rock variants, checked',count,'pieces');
 const src=I.readMAP(S.rebuild(S.initial()).text).all;
 check(src);
 for(const key of Object.keys(Path16.defaults)){
  const preview=Path16.preview({kind:key,mat:'KB_ROCK',pts:[[-432,-160,0],[96,-160,0],[96,384,0]]});
  const d=[I.ent()];d[0].solids=preview.blocks;check(d)
 }
 for(const kind of ['stairs','platforms','terrain','wall','arch']){
  const preview=G.make({kind,direction:'+X',count:5,width:480,depth:256,height:256,rise:8,gap:0,amplitude:64,seed:13,stagger:false},[],0,'KB_ROCK');
  E.guard({doc:[],meta:{}},[],preview.items)
 }
}
const d=fixtures();console.log('PASS cuts, shared vertex, CSG opening, detail and MAP/JMF/RMF round trips');
if(process.env.UKS_VHLT_DIR)timed('Actual four-stage VHLT',()=>cook(d,process.env.UKS_VHLT_DIR));
else console.log('SKIP native VHLT. Set UKS_VHLT_DIR to enable real BSP collision verification.');
sweep();stress();
console.log('PASS geometry guards, Lidu, path recipes, local construction, lighting, large-scene round trip');
