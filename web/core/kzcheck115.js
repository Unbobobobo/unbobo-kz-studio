// Read-only MAP checks. A door, button or trigger can own several brushes.
// Count the owner once and return an item ID the editor can actually focus.
const KZCheck115=(()=>{
 'use strict';
 const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
 const tokens=x=>String(x??'').trim().split(/\s+/);
 const numeric=s=>decimal.test(s)&&Number.isFinite(+s);
 // A healing door can share the same rotation without being a jump block.
 const down=kv=>kv.classname==='func_door'&&!(+kv.dmg<0)&&KZ115.down(kv);
 function lightValid(value){
  // VHLT also accepts scalar intensity and three unscaled channels.
  if(value==null)return true;
  const v=tokens(value);
  return [1,3,4].includes(v.length)&&v.every((s,i)=>
   numeric(s)&&+s>=0&&(v.length!==4||i===3||+s<=255))
 }
 function scan(doc,items=Build.flatten(doc),{kz=true,limit=80}={}){
  const issues=[],owners=new Map(),named=new Map(),timers=new Map(),warned=new Set();
  const put=(it,title,detail)=>{if(issues.length<limit)issues.push({title,detail,id:it.id})};
  for(const it of items){
   if(!it.ei)continue;
   let group=owners.get(it.ei);
   if(!group)owners.set(it.ei,group=[]);
   group.push(it)
  }
  for(const [ei,group] of owners){
   const name=String(doc[ei].kv.targetname??'');
   if(!name.trim())continue;
   if(!named.has(name))named.set(name,[]);
   named.get(name).push(group[0])
  }
  // Most maps need no spatial lookup. Build one shared index on first use.
  // Movable doors, triggers and water are not permanent static obstructions.
  let solids;
  function checkLanding(it,kv){
   if(kv.origin==null)return;
   const p=tokens(kv.origin);
   if(p.length!==3||!p.every(numeric)){
    put(it,'回传落点坐标无效','请在 origin 填写 X、Y、Z 三个数字，使用空格分隔。');return
   }
   if(!solids)solids=SpatialIndex.create(items,t=>
    (t.ei===0||t.cls==='func_wall'||t.cls==='func_detail')&&JumpLab.solid(t));
   const pos=it.g.center;
   const solid=solids.query({lo:pos.map(n=>n-.01),hi:pos.map(n=>n+.01)})
    .find(t=>t.g.fs.every(f=>SolidKit.dot(pos,f.n)<f.d-.01));
   if(solid)put(it,'回传落点位于固体内部','落点在固体 #'+(solid.id+1)+' 里面。请把它移到可站立的表面上方，再进游戏检查周围空间。')
  }
  for(const [ei,group] of owners){
   if(issues.length>=limit)break;
   const it=group[0],kv=doc[ei].kv,cls=it.cls,target=String(kv.target??'');
   const timer=kz&&KZ115.timer(kv);
   if(cls==='trigger_teleport'){
    const hits=named.get(target);
    if(!target.trim())put(it,'回传区未填写目标','请选择已有落点或新建落点，让回传区的 target 与落点的 targetname 一致。');
    else if(!hits)put(it,'回传区找不到落点','没有名为「'+target+'」的目标。请核对 target 与落点的 targetname，包括大小写和空格。');
    else if(hits.length>1){
     if(!warned.has(target))put(it,'回传目标重名','有 '+hits.length+' 个实体使用「'+target+'」。请给落点设置唯一的 targetname，并同步修改回传区的 target。');
     warned.add(target)
    }else if(hits[0].cls!=='info_teleport_destination'||!hits[0].point)
     put(it,'回传目标类型不符','「'+target+'」指向 #'+(hits[0].id+1)+'（'+hits[0].cls+'）。常规回传请连接 info_teleport_destination 点实体。')
   }else if(cls==='info_teleport_destination'&&it.point){
    checkLanding(it,kv)
   }else if(['light','light_spot','light_environment'].includes(cls)){
    if(!lightValid(kv._light))put(it,'灯光参数无效','请检查 _light。可以只填亮度、填三个通道强度，或填红、绿、蓝和亮度，例如 255 255 255 400。四项格式的颜色范围为 0–255，亮度不能为负。')
   }else if(timer){
    const prior=timers.get(timer),name=timer==='start'?'起点':'终点';
    if(!prior)timers.set(timer,it);
    else put(it,name+'按钮重复','此按钮与 #'+(prior.id+1)+' 都被识别为计时'+name+'。请核对两者的 target，并仅保留一个对应的计时按钮。')
   }else if(kz&&!it.point&&+kv.lip>0&&down(kv)){
    const bodies=group.filter(JumpLab.solid);if(!bodies.length)continue;
    const h=Build.bounds(bodies).size[2];
    if(+kv.lip>=h-1e-6)put(it,'下沉跳台没有有效行程','当前 lip 为 '+kv.lip+'，整体高度为 '+(+h.toFixed(3))+' u。请将保留厚度调到大于 0 且小于跳台高度。')
   }
  }
  return issues
 }
 return {scan,down}
})();
