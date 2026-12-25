const SceneTools=(()=>{
 'use strict';
 const point=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7);
 function read(data={},size){
  data=data||{};
  const {groups=[],cameras=[],paths=[],backdrops=[]}=data;
  if(![groups,cameras,paths,backdrops].every(Array.isArray)||groups.length>32768||cameras.length>8192||paths.length>8192||backdrops.length>3)throw Error('场景信息不完整。');
  const ids=new Set();let count=0;
  const clean=groups.map(g=>{
   if(!g||!Number.isInteger(g.id)||g.id<1||g.id>2147483647||ids.has(g.id)||!Array.isArray(g.members)||(count+=g.members.length)>1500000)throw Error('分组编号或成员无效。');
   ids.add(g.id);
   const members=[...new Set(g.members.filter(i=>Number.isInteger(i)&&i>=0&&i<size))];
   return {...g,id:g.id,name:String(g.name||'组 '+g.id).slice(0,100),color:/^#[\da-f]{6}$/i.test(g.color)?g.color:'#4bafaa',visible:g.visible!==false,kind:g.kind==='group'?'group':'vis',members};
  });
  if(!cameras.every(c=>point(c?.eye)&&point(c.target)))throw Error('工程相机坐标无效。');
  if(!paths.every(p=>Array.isArray(p?.nodes)&&p.nodes.every(n=>point(n.position))))throw Error('工程路径节点无效。');
  return {...data,groups:clean,cameras,paths,backdrops}
 }
 function relay(entities,clones){
  const remap=new Map(),used=new Set(entities.map(e=>e.kv.targetname).filter(Boolean));
  for(const e of clones){const base=e.kv.targetname;if(!base||remap.has(base))continue;
   let k=1,key;do{key=base.slice(0,48)+'_copy'+k++}while(used.has(key));used.add(key);remap.set(base,key)
  }
  for(const e of clones){
   const kv=e.kv;
   for(const k of ['targetname','target','killtarget','master','netname','pathtarget','landmark','changetarget','m_iszTriggerTarget','m_iszNewTarget','m_iszEntity','message']){
    if(k==='message'&&!/^path_(corner|track)$/.test(kv.classname))continue;
    if(remap.has(kv[k]))kv[k]=remap.get(kv[k])
   }
   if(kv.classname==='multi_manager')for(const k of Object.keys(kv)){
    if(['classname','targetname','origin','spawnflags','angles','target','wait'].includes(k))continue;
    const root=k.replace(/#\d+$/,'');if(remap.has(root)){kv[remap.get(root)+k.slice(root.length)]=kv[k];delete kv[k]}
   }
  }
  return remap
 }
 function path(nodes,base,cycle,type='path_corner'){
  if(nodes.length<2||nodes.length>512||nodes.some(n=>!point(n)||n.some(x=>Math.abs(x)>4095)))throw Error('路径需要 2–512 个有效节点，范围 ±4095。');
  if(!/^[a-z][\w-]{0,38}$/i.test(base))throw Error('路径名须以字母开头，最长 39 个英文字符。');
  if(!['path_corner','path_track'].includes(type))throw Error('路径类型无效。');
  return nodes.map((p,j)=>Build.point(type,p,{targetname:base+'_'+(j+1),...(cycle||j+1<nodes.length?{target:base+'_'+((j+1)%nodes.length+1)}:{})}))
 }
 return {read,relay,path}
})();
