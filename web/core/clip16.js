// Session-local clipboard. The source is a snapshot, never an editor reference.
// A plan is disposable: even a failure at the last face leaves both documents intact.
const Clip16=(()=>{
 'use strict';
 const fail=s=>{throw Error(s)},xyz=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 const add=(a,b)=>a.map((n,j)=>n+b[j]),inside=p=>xyz(p)&&p.every(n=>Math.abs(n)<=4095.01);
 const family=n=>/^[+-]./.test(n)?n[0]+n.slice(2):null;
 const textureCopy=t=>({...t,bytes:new Uint8Array(t.bytes)});
 function capture(list,meta,lookup,names=[]){
  if(!list.length)fail('请先选择要复制的物体。');
  const ordered=[...new Map(list.map(i=>[i.id,i])).values()].sort((a,b)=>a.id-b.id);
  const src=[IO.ent()],owners=new Map(),used=new Set(),index=new Map();
  for(const [idx,it] of ordered.entries()){
   index.set(it.id,idx);
   let dest=src[0];
   if(it.ei){
    if(!owners.has(it.e)){
     const row={kv:{...it.e.kv},solids:[]};
     if(row.kv.origin!=null&&!xyz(row.kv.origin.trim().split(/\s+/).map(Number)))fail('实体位置无效，请先检查 origin。');
     owners.set(it.e,row);src.push(row)
    }
    dest=owners.get(it.e)
   }
   if(!it.point){
    dest.solids.push(it.lines.slice());
    for(const f of it.g.fs)used.add(f.tex)
   }
  }
  for(const [e,row] of owners)if(e.solids.length!==row.solids.length)
   fail('只选中了多块实体的一部分。请在“实体管理”中定位完整实体，再复制或剪切。');
  const families=new Set([...used].map(family).filter(Boolean));
  if(families.size)for(const n of names)if(families.has(family(n)))used.add(n);
  const textures=new Map(),absent=[];
  for(const n of used){
   if(n===Studio.MARK)fail('署名纹理为保留名称。');
   const t=lookup(n);if(t)textures.set(n,textureCopy(t));else absent.push(n)
  }
  // Reopened .uks.json libraries are decoded from WAD3; their source
  // labels live in project metadata, not inside the thumbnail or WAD bytes.
  const labels=Edit16.sources(textures,meta.texSources16);
  for(const [name,label] of Object.entries(labels))textures.get(name).source16=label;
  const groups=[];
  for(const g of meta.groups||[]){
   const members=g.members.filter(id=>index.has(id)).map(id=>index.get(id));
   if(members.length)groups.push({id:g.id,parent:g.parent||0,name:g.name,color:g.color,kind:g.kind,visible:true,members})
  }
  const paths=[],partial=[];
  for(const r of meta.constructions||[]){
   if(!r.members.some(id=>index.has(id)))continue;
   if(!r.members.every(id=>index.has(id))){partial.push(r.kind);continue}
   const members=r.members.map(id=>index.get(id)),config=Construction12.normalize(r);
   const source=members.map(j=>ordered[j]),shape=Construction12.preview(config);
   // Validate before cutting: never remove the only copy of a malformed or
   // externally modified recipe when its editable form could not be pasted.
   if(source.some(it=>!Construction12.ownerOK(it,config.binding))||
      Construction12.fingerprint(source.map(it=>it.lines))!==r.fingerprint||
      Construction12.fingerprint(shape.blocks)!==r.fingerprint)
    fail('路径参数与原件不一致，请先解除路径关联，再复制或剪切。');
   if(config.binding==='bhop')Construction12.checkBhop({...config,members},ordered,shape);
   paths.push({...config,members})
  }
  for(const r of meta.landscapes||[])if(r.members.some(id=>index.has(id)))partial.push('landscape');
  return {src,groups,paths,textures,absent,partial,count:ordered.length}
 }
 function moveBy(list,{point,normal,grid=1,delta,face=false}){
  if(delta){if(!xyz(delta))fail('粘贴位移无效。');return delta.slice()}
  if(!xyz(point)||!xyz(normal)||Math.abs(Math.hypot(...normal)-1)>.0001||!Number.isFinite(grid)||grid<=0)
   fail('请指定有效的粘贴平面和网格。');
  // Use physical geometry for the support plane. A point (e.g. a light)
  // must not float a room above the surface.
  const solids=list.filter(i=>!i.point),box=Build.bounds(solids.length?solids:list);
  const shift=point.map((v,j)=>Math.round((v-box.size[j]/2)/grid)*grid-box.lo[j]);
  let floor=Infinity;
  if(solids.length){
   for(const it of solids)for(const f of it.g.fs)for(const p of f.poly)floor=Math.min(floor,SolidKit.dot(p,normal))
  }else for(const it of list)floor=Math.min(floor,SolidKit.dot(it.g.center,normal));
  const gap=SolidKit.dot(point,normal)-floor-SolidKit.dot(shift,normal)+(face&&!solids.length?16:0);
  return shift.map((v,j)=>v+gap*normal[j])
 }
 function assignNames(dest,added){
  const used=new Set(dest.map(e=>e.kv.targetname).filter(Boolean)),lights=new Set(dest.map(e=>e.kv._uks_lightid).filter(Boolean));
  const refs=new Map(),ids=new Map(),reserved=new Set([...used,...added.map(e=>e.kv.targetname).filter(Boolean)]);
  const reservedLights=new Set([...lights,...added.map(e=>e.kv._uks_lightid).filter(Boolean)]);
  function unique(base,taken){
   let j=1,key;
   do{key=base.slice(0,48)+'_copy'+j++}while(taken.has(key));
   taken.add(key);return key
  }
  for(const {kv:k} of added){
   if(used.has(k.targetname)&&!refs.has(k.targetname))refs.set(k.targetname,unique(k.targetname,reserved));
   if(lights.has(k._uks_lightid)&&!ids.has(k._uks_lightid))ids.set(k._uks_lightid,unique(k._uks_lightid,reservedLights))
  }
  for(const {kv:k} of added){
   if(ids.has(k._uks_lightid))k._uks_lightid=ids.get(k._uks_lightid);
   if(k.classname==='multi_manager')for(const key of Object.keys(k)){
    if(['classname','targetname','origin','spawnflags','angles','target','wait'].includes(key))continue;
    const root=key.replace(/#\d+$/,'');
    if(!refs.has(root))continue;
    let name=refs.get(root)+key.slice(root.length),j=1;
    while(Object.hasOwn(k,name))name=refs.get(root)+'#'+j++;
    k[name]=k[key];delete k[key]
   }
   for(const key of ['targetname','target','killtarget','master','netname','pathtarget','landmark','changetarget','m_iszTriggerTarget','m_iszNewTarget','m_iszEntity','message']){
    if(key==='message'&&!/^path_(corner|track)$/.test(k.classname))continue;
    if(refs.has(k[key]))k[key]=refs.get(k[key])
   }
  }
  return refs
 }
 // Compare texture bodies, excluding the 16 byte name. This also recognizes
 // the previous paste's renamed material when an author pastes it again.
 function equal(a,b){
  if(!a||a.bytes.length!==b.bytes.length)return false;
  for(let j=16;j<a.bytes.length;j++)if(a.bytes[j]!==b.bytes[j])return false;
  return true
 }
 function materials(clip,lookup,destNames){
  const imports=new Map(),rename=new Map(),sets=new Map(),families=new Map();
  for(const [n,t] of clip.textures){
   const key=family(n)?'a'+family(n):'t'+n;
   if(!sets.has(key))sets.set(key,[]);
   sets.get(key).push(t)
  }
  for(const n of destNames){
   const key=family(n);if(!key)continue;
   if(!families.has(key))families.set(key,new Set());
   families.get(key).add(n)
  }
  for(const rows of sets.values()){
   const anim=family(rows[0].name);
   const compatible=names=>{
    const dest=anim&&families.get(family(names[0]));
    if(dest&&(dest.size!==names.length||!names.every(n=>dest.has(n))))return false;
    return names.every((n,i)=>!imports.has(n)&&(!lookup(n)||equal(lookup(n),rows[i])))
   };
   let names=rows.map(t=>t.name);
   if(!compatible(names)){
    if(/^(?:SKY|ENV_S|CLIP|NULL|AAATRIGGER|HINT|SKIP|ORIGIN|BEVEL|BOUNDINGBOX|SOLIDHINT|SPLITFACE|CONTENT|TRANSLUCENT)/i.test(names[0]))
     fail('工具纹理 '+names[0]+' 在两份工程中不同。请统一这张纹理后再粘贴。');
    let j=0;
    do{
     if(++j>32000)fail('纹理重名过多，请先整理材质库。');
     const suffix='_P'+j;
     names=rows.map(t=>t.name.slice(0,15-suffix.length)+suffix)
    }while(names.some(n=>clip.textures.has(n))||!compatible(names))
   }
   rows.forEach((t,j)=>{
    const name=names[j];
    if(name!==t.name)rename.set(t.name,name);
    if(!lookup(name)){
     const copy=textureCopy(t);
     if(name!==t.name){
      if(!/^[\x21-\x7e]{1,15}$/.test(name))fail('同名纹理无法自动改名，请先在原工程整理 '+t.name+'。');
      copy.name=name;copy.bytes.fill(0,0,16);copy.bytes.set(new TextEncoder().encode(name))
     }
     imports.set(name,copy)
    }
   })
  }
  const missing=clip.absent.filter(n=>!lookup(n));
  if(missing.length)fail('缺少选区使用的纹理，请先导入对应 WAD 再粘贴。'+missing.slice(0,6).join('、'));
  return {imports,rename}
 }
 // The recipe editor reconstructs its own UV axes and verifies exact MAP
 // lines on reopen. Keep canonical path surfaces after translation, while
 // ordinary brushes continue to use the editor's current texture lock.
 function pastePath(r,moved,indices,delta,rename){
  const config={...r,pts:r.pts.map(p=>add(p,delta)),mat:rename.get(r.mat)||r.mat};
  if(r.linkedTop)config.linkedTop={...r.linkedTop,mat:rename.get(r.linkedTop.mat)||r.linkedTop.mat};
  const result=Construction12.preview(config),{blocks,solids}=result;
  if(config.binding==='bhop')Construction12.checkBhop(config,moved,result);
  const sameFace=(a,b)=>a.tex===b.tex&&a.poly.length===b.poly.length&&
   a.poly.every(p=>b.poly.some(q=>Math.hypot(...SolidKit.sub(p,q))<.002));
  if(blocks.length!==r.members.length||r.members.some((id,j)=>{
   const it=moved[id],faces=solids[j].fs;
   return !Construction12.ownerOK(it,config.binding)||it.g.fs.length!==faces.length||
    it.g.fs.some((f,k)=>!sameFace(f,faces[k]))
  }))fail('路径在目标位置重建后与原几何不一致，请尝试其他粘贴位置。');
  // Order follows recipe members, which may differ from entity/selection order.
  // Replace only the private copy of each brush, leaving all door keys intact.
  r.members.forEach((id,j)=>{const it=moved[id];it.e.solids[it.bi]=blocks[j]});
  return Construction12.record(config,r.members.map(k=>indices[k]),blocks)
 }
 function plan(clip,dest,meta,lookup,destNames,placement){
  if(!clip)fail('请先复制或剪切地图对象。');
  const src=Build.copy(clip.src),old=Build.flatten(dest),list=Build.flatten(src);
  if(old.length+list.length>45000)fail('粘贴后将超过 45000 项，请缩小选区。');
  const faces=items=>items.reduce((sum,i)=>sum+i.g.fs.length,0);
  if(faces(old)+faces(list)>180000)fail('粘贴后超过工程可读取的 18 万个面，请缩小选区。');
  const delta=moveBy(list,placement);
  const {imports,rename}=materials(clip,lookup,destNames);
  const refs=assignNames(dest,src.slice(1));
  if(delta.some(n=>Math.abs(n)>.000001)){
   Build.move(list,delta);
   for(const e of src.slice(1))if(e.solids.length&&e.kv.origin!=null){
    const next=add(e.kv.origin.trim().split(/\s+/).map(Number),delta);
    if(!inside(next))fail('此处会让实体原点越界，请更换粘贴位置。');
    e.kv.origin=IO.V(next)
   }
  }
  if(rename.size)for(const it of Build.flatten(src)){
   if(!it.point&&it.g.fs.some(f=>rename.has(f.tex)))
    it.e.solids[it.bi]=it.g.fs.map(f=>rename.has(f.tex)?IO.line(f.points,rename.get(f.tex),f.axes):f.line)
  }
  const moved=Build.flatten(src);
  if(moved.some(i=>!inside(i.g.lo)||!inside(i.g.hi)))fail('粘贴会超出 ±4095 u 编辑范围。');
  // World brushes precede all entities in the destination, independent of
  // source selection order. Group indices are based on this final ordering.
  const offset=dest[0].solids.length;
  const indices=moved.map((it,j)=>it.ei?old.length+j:offset+j);
  const taken=new Set(meta.groups.map(g=>g.id)),labels=new Set(meta.groups.map(g=>g.name));
  let serial=1;const groupIds=new Map();
  for(const g of clip.groups){
   while(taken.has(serial))serial++;
   groupIds.set(g.id,serial++)
  }
  const groups=clip.groups.map(g=>{
   let name=g.name,j=0;
   while(labels.has(name))name=g.name.slice(0,87)+' 副本 '+(++j);
   labels.add(name);
   return {...g,id:groupIds.get(g.id),parent:groupIds.get(g.parent)||0,name,members:g.members.map(k=>indices[k])}
  });
  if(meta.groups.length+groups.length>32768||[...meta.groups,...groups].reduce((n,g)=>n+g.members.length,0)>1500000)
   fail('粘贴后超过分组容量，请减少选区内的组。');
  if((meta.constructions?.length||0)+clip.paths.length>22500)fail('粘贴后超过可编辑路径容量，请缩小选区。');
  const paths=clip.paths.map(r=>pastePath(r,moved,indices,delta,rename));
  return {world:src[0].solids,entities:src.slice(1),indices,groups,imports,rename,refs,paths,delta}
 }
 return {capture,plan}
})();
