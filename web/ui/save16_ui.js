// A project owns its handle, not its display name. Undo/redo restores projectKey14.
// No path, handle or timestamp is serialized into a project file or a backup.
const Save16=(()=>{
 const handles=new WeakMap(),limit=128*1024*1024;
 const over='工程超过 128 MiB，无法安全保存和重新打开。请减少导入的 WAD 或底图，分批处理。';
 let writing=false;
 const cachedSizes=new WeakMap();
 // Brush arrays and the larger backdrop/sky records are immutable between edits.
 // Their serialized size only needs to be measured once per object.
 function estimate(value){
  if(value&&typeof value==='object'&&cachedSizes.has(value))return cachedSizes.get(value);
  const n=(JSON.stringify(value)||'').length*3;
  if(value&&typeof value==='object')cachedSizes.set(value,n);
  return n
 }
 function guard16(document,library){
  let faces=0;
  for(const ent of document)for(const brush of ent.solids){
   if(brush.length<4||brush.length>128)bad('一个固体需要 4 到 128 个面，请分段建造。');
   faces+=brush.length;
   if(faces>180000)bad('工程将超过 18 万个面，重新打开时无法读取。请先简化几何。')
  }
  if(library.size>32000)bad('工程材质库超过 32,000 张，重新打开时无法读取。请分批导入 WAD。');
  let size=library.size?12+32*library.size:0;
  for(const t of library.values())size+=t.bytes.byteLength;
  const encoded=4*Math.ceil(size/3);
  if(encoded>=limit)bad(over);
  return encoded
 }
 function snapshot(document,library,name,metadata,version,verify=false,estimateOnly=false){
  const size=guard16(document,library);
  const source=I.rawMap(document);
  const head=JSON.stringify({editor:'UKS',appVersion:version,schemaVersion:2,name,meta:metadata,source,library:''});
  if(new Blob([head]).size+size>limit)bad(over);
  if(estimateOnly)return;
  if(verify){
   const reread=I.readMAP(source).all;
   const objectCount=reread.reduce((n,e,i)=>n+(e.solids.length||(i?1:0)),0);
   if(objectCount>45000)bad('工程超过 45,000 个对象，无法安全地重新打开。');
   SceneTools.read(metadata,objectCount);
   if(reread.length!==document.length||reread.some((e,i)=>e.solids.length!==document[i].solids.length))bad('工程重读校验失败，实体或固体数量不一致。原文件未改动。')
   // The MAP writer supplies worldspawn's wad and mapversion. Their order
   // and presence change on import. All other properties must survive exactly.
   for(const [i,e] of reread.entries()){
    const before=document[i],managed=k=>!i&&(k==='wad'||k==='mapversion');
    for(const k of Object.keys(before.kv)){
     if(!managed(k)&&(!Object.hasOwn(e.kv,k)||e.kv[k]!==String(before.kv[k])))
      bad('工程重读校验失败，第 '+(i+1)+' 个实体的 '+k+' 无法原样读回。原文件未改动。')
    }
    if(Object.keys(e.kv).some(k=>!managed(k)&&!Object.hasOwn(before.kv,k))||
       e.solids.some((solid,j)=>solid.length!==before.solids[j].length))
     bad('工程重读校验失败，第 '+(i+1)+' 个实体的键值或面数发生变化。原文件未改动。')
   }
  }
  if(!size)return head;
  const wad=S.wad([...library.values()]);
  if(verify){
   const checked=I.readWAD(wad);
   if(checked.skipped||checked.items.length!==library.size||checked.items.some(t=>!library.has(t.name)))bad('工程重读校验失败，材质库有无法读回的纹理。原文件未改动。')
  }
  // The last property is the empty library string. Base64 needs no JSON escaping.
  return head.slice(0,-2)+S.bytesTo64(wad)+'"}'
 }
 function checkEdit(document,library){
  // Bound the UTF-8 bytes of JSON conservatively. Fall back to exact sizing
  // near the limit, without rebuilding the WAD or parsing the geometry.
  let bound=guard16(document,library)+1024;
  for(const [key,v] of Object.entries(sceneMeta)){
   bound+=estimate(key)+4+(key==='backdrops'||key==='sky16'||key==='texSources16'?estimate(v):(JSON.stringify(v)||'').length*3)
  }
  for(const ent of document){
   bound+=64;
   for(const [k,v] of Object.entries(ent.kv))bound+=32+6*(k.length+String(v).length);
   for(const b of ent.solids)bound+=estimate(b)+16
  }
  if(bound>limit)snapshot(document,library,file,sceneMeta,'{{UKS_NUMBER}}',false,true)
 }
 async function openHandle(input,bytes){
  if(!window.uksDesktop?.projectFile||!window.crypto?.subtle||!/\.uks\.json$/i.test(input.name))return null;
  try{
   const hash=Array.from(new Uint8Array(await window.crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
   const reply=await window.uksDesktop.projectFile(input,hash);
   return reply?.handle||null
  }catch{return null}
 }
 function bind(handle,key=projectKey14,name=file){
  if(!handle)return;
  handles.set(key,{handle,name});
  if(key===projectKey14){dirty=false;inspect()}
 }
 async function save(as=false){
  if(writing)bad('正在保存，请稍候。');
  requirePathDecision();
  const key=projectKey14,id=revision,name=file,previous=handles.get(key);
  writing=true;
  try{
   const data=project2(true),native=window.uksDesktop?.saveProject;
   const reply=native?await native(name+'.uks.json',new TextEncoder().encode(data),previous?.handle||'',as||!!previous&&previous.name!==name):{ok:await saveBlob(name+'.uks.json',data)};
   if(reply?.error)bad(reply.error);
   if(!reply?.ok){msg('已取消保存，原文件未改动。');return}
   if(reply.handle)handles.set(key,{handle:reply.handle,name});
   if(id===revision&&key===projectKey14){
    dirty=false;inspect();msg((as?'工程已另存为 ':'工程已保存 ')+(reply.filename||name+'.uks.json')+'，包含自定义 WAD 贴图。')
    return true
   }else msg('快照已保存，当前工程的修改仍需保存。')
  }finally{writing=false}
 }
 if(b('saveAs'))listen('saveAs',()=>save(true));
 return {guard:checkEdit,check:guard16,snapshot,openHandle,bind,save,get writing(){return writing}}
})();
