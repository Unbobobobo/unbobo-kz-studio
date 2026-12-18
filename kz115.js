// Manual KZ entity presets. Plans are read-only until the workbench commits one
// transaction. Brush and point order is the selection order; an additional
// destination, when requested, follows all converted brushes.
const KZ115=(()=>{
 'use strict';
 const fail=m=>{throw Error(m)},dest='info_teleport_destination',tele='trigger_teleport';
 const num=(value,label,min,max,integer=false)=>{
  if(!Number.isFinite(value)||value<min||value>max||integer&&!Number.isInteger(value))
   fail(label+'应为 '+min+'–'+max+' 之间的'+(integer?'整数。':'数值。'));
  return +value.toFixed(6)
 };
 const clean=x=>String(x??'').trim(),fold=x=>clean(x).toLowerCase();
 function timer(entity){
  const k=entity?.kv||entity;
  if(!['func_button','func_rot_button'].includes(fold(k?.classname)))return '';
  // Only conventionally named targets count. Ordinary buttons such as
  // 'start_fan' and 'turn_off_lights' must not suppress a route timer.
  const m=/^(?:(?:kz|bhop)[_-]?)?(?:counter|timer|clock|kz|bhop)[_-]?(start|on|stop|end|off|finish)(?:[_-]?button)?$/.exec(fold(k.target));
  return m?(['start','on'].includes(m[1])?'start':'finish'):''
 }
 function uniqueName(doc){
  const occupied=new Set();
  for(const {kv} of doc){
   for(const key of ['targetname','target','killtarget','master','netname','pathtarget','landmark','changetarget'])
    if(kv[key])occupied.add(fold(kv[key]));
   if(kv.classname==='multi_manager')for(const k of Object.keys(kv))occupied.add(fold(k.replace(/#\d+$/,'')))
  }
  for(let n=1;;n++){
   const name='uks_return_'+String(n).padStart(2,'0');
   if(!occupied.has(name))return name
  }
 }
 function newName(doc,value){
  const name=typeof value==='string'?value.trim():'';
  if(!/^[A-Za-z0-9_.-]{1,63}$/.test(name))fail('落点名称请用 1–63 位英文字母、数字、点、下划线或短横线。');
  if(timer({classname:'func_button',target:name}))fail('请勿将计时按钮目标用作落点名称。');
  if(doc.some(e=>fold(e.kv.targetname)===fold(name)))fail('名称“'+name+'”已占用，请换名或连接已有落点。');
  return name
 }
 function position(p){
  if(!Array.isArray(p)||p.length!==3||![0,1,2].every(i=>Number.isFinite(p[i])&&Math.abs(p[i])<=4095))
   fail('请填写有效的 X、Y、Z 坐标，范围为 ±4095 u。');
  return p.map(x=>+x.toFixed(6))
 }
 function origin(e){
  return position(clean(e.kv.origin).split(/\s+/).map(Number))
 }
 function contains(g,p,tolerance){
  return g.lo.every((v,i)=>p[i]>=v-tolerance&&p[i]<=g.hi[i]+tolerance)&&
   g.fs.every(f=>SolidKit.dot(f.n,p)<=f.d+tolerance)
 }
 function clearPoint(doc,p,label,name,brushes=[]){
  const converted=new Set(brushes.map(it=>it.lines));
  for(const it of brushes)if(contains(it.g,p,.001))fail('落点位于所选回传区内，会反复触发。请移动落点。');
  for(const e of doc)for(const lines of e.solids){
   if(converted.has(lines))continue;
   const cls=e.kv.classname,g=IO.geo(lines);
   if(name&&cls===tele&&e.kv.target===name&&contains(g,p,.001))fail('落点位于指向它的回传区内，请移出该区域。');
   if(contains(g,p,-.001)&&JumpLab.solid({g,cls}))fail(label+'位于实心固体内部，请移到空旷处。')
  }
 }
 function eligible(doc,items,point=false){
  if(!Array.isArray(items)||!items.length)fail(point?'请先选择要修改的点实体。':'请先选择要绑定的固体。');
  const seen=new Set();
  for(const it of items){
   if(!it||!!it.point!==point)fail(point?'请选择一个同类点实体。':'选区含点实体，请只选择固体。');
   const e=doc[it.ei],ref=point?e:it.lines;
   if(!e||e!==it.e||e.kv.classname!==it.cls||
     (point?e.solids.length:!ref||e.solids[it.bi]!==ref||IO.geo(ref)!==it.g))
    fail('选区已发生变化，请重新选择。');
   if(seen.has(ref))fail('选区有重复对象，请重新选择。');
   seen.add(ref)
  }
 }
 function world(it){
  if(it.ei!==0||it.cls!=='worldspawn')fail('请选择世界固体。要改作其他实体，请先用 Ctrl+T 转回世界。')
 }
 function down(k){
  const a=clean(k.angles).split(/\s+/).map(Number);
  return k.angles?a.length===3&&a.every(Number.isFinite)&&a[0]===90:+k.angle===-2
 }
 function independentDoor(it){
  if(it.cls!=='func_door'||it.e.solids.length!==1)return false;
  const k=it.e.kv;
  return down(k)&&[k.spawnflags,k.health,k.dmg].every(v=>Number(v||0)===0)&&
    ![k.targetname,k.target,k.killtarget,k.master,k.netname,k.zhlt_usemodel].some(v=>clean(v))
 }
 function door(it,speed,wait,lip){
  const k=it.e.kv;
  if(it.ei){
   if(!independentDoor(it))
    fail('对象 #'+(it.id+1)+' 不是独立下沉跳台。横移、联动及多固体机关请在实体属性里编辑。')
  }else world(it);
  if(it.g.size[2]-lip<1-1e-6)
   fail('对象 #'+(it.id+1)+' 只有 '+(+it.g.size[2].toFixed(3))+' u 高。请减小 lip 或加厚，至少留 1 u 下沉行程。');
  if(it.g.lo[2]-it.g.size[2]+lip< -4095-.001)fail('跳台下沉后会超出地图范围，请抬高平台或增大 lip。');
  const kv=it.ei?{...k}:{classname:'func_door',angles:'90 0 0',spawnflags:'0',dmg:'0'};
  Object.assign(kv,{speed:String(speed),wait:String(wait),lip:String(lip)});
  return {kv,solids:[it.lines]}
 }
 function area(it,name){
  if(it.ei){
   if(it.cls!==tele||it.e.solids.length!==1)fail('只能绑定世界固体或改绑独立回传区。多固体机关请在实体属性里编辑。');
   return {kv:{...it.e.kv,target:name},solids:[it.lines]}
  }
  world(it);
  // Preserve authored planes and Valve 220 mapping verbatim when turning
  // a visible construction brush into a non-visible trigger.
  const lines=it.g.fs.every(f=>f.tex==='AAATRIGGER')?it.lines:
   it.lines.map(row=>row.replace(/^((?:\([^)]*\)\s*){3})\S+/,'$1AAATRIGGER'));
  if(IO.geo(lines).fs.some(f=>f.tex!=='AAATRIGGER'))fail('无法设置回传区工具纹理，请检查所选固体。');
  return {kv:{classname:tele,target:name,delay:'0',sounds:'0'},solids:[lines]}
 }
 function destination(p,name,yaw=0,old){
  if(!Number.isFinite(yaw))fail('请填写有效的落点朝向。');
  const deg=(+(yaw%360+360).toFixed(6))%360;
  const kv=old?{...old.kv}:{targetname:name};
  delete kv.angle;
  return Build.point(dest,p,{...kv,angles:'0 '+(+deg.toFixed(6))+' 0'})
 }
 function plan(doc,selectedItems,options){
  if(!Array.isArray(doc)||doc[0]?.kv?.classname!=='worldspawn')fail('请先打开有效地图。');
  const o=options||{},kind=o.kind,point=kind==='landing'||kind==='light';
  if(!['bhop','start','finish','return','landing','light'].includes(kind))fail('请选择支持的基础实体类型。');
  const remove=point&&!o.update?[]:selectedItems;
  if(!point||o.update)eligible(doc,remove,point);
  let entities=[],notice='';
  if(point){
   const isLight=kind==='light',title=isLight?'点光源':'回传落点',cls=isLight?'light':dest;
   if(o.update&&(remove.length!==1||remove[0].cls!==cls))fail('请只选择一个'+title+'再修改。');
   const old=remove[0]?.e,p=position(o.origin);
   if(isLight){
    const {color=[255,255,255],brightness=400}=o;
    if(!Array.isArray(color)||color.length!==3)fail('请填写光源的红、绿、蓝分量。');
    const rgb=[0,1,2].map(i=>num(color[i],'颜色分量',0,255,true));
    const value=[...rgb,num(brightness,'亮度',1,65535,true)].join(' ');
    clearPoint(doc,p,title);
    if(!old&&doc.some(e=>e.kv.classname==='light'&&e.kv.origin===IO.V(p)&&e.kv._light===value))
     fail('此处已有相同的点光源，无需重复应用。');
    entities.push(Build.point(cls,p,{...(old?.kv||{style:'0'}),_light:value}))
   }else{
    const name=old?old.kv.targetname:newName(doc,o.name);
    clearPoint(doc,p,title,name);entities.push(destination(p,name,o.yaw,old))
   }
   notice=(old?'已更新':'已放置')+title+'。'
  }else if(kind==='bhop'){
   const {speed=100,wait=1,lip=4}=o;
   const v=num(speed,'移动速度',1,2000),t=num(wait,'复位等待',0,30),l=num(lip,'保留厚度 lip',1,8190);
   entities=remove.map(it=>door(it,v,t,l));
   notice='已设置 '+entities.length+' 个独立 Bhop 跳台，每块单独触发。'
  }else if(kind==='start'||kind==='finish'){
   const start=kind==='start',title=start?'起点':'终点',target=start?'counter_start':'counter_off';
   if(doc.some(e=>timer(e)===kind))fail('地图已有'+title+'按钮，请定位原按钮进行修改。');
   if(remove.length!==1)fail('请只选择一块固体作为'+title+'按钮。');
   world(remove[0]);
   const kv={classname:'func_button',target,spawnflags:'1',wait:'3',speed:'5',sounds:'0',angles:'0 0 0',delay:'0'};
   entities.push({kv,solids:[remove[0].lines]});notice='已绑定'+title+'按钮 · '+target+'。'
  }else if(kind==='return'){
   let name,p;
   if(o.create){
    name=newName(doc,o.name);p=position(o.origin)
   }else{
    name=typeof o.name==='string'?o.name.trim():'';
    const found=name&&doc.filter(e=>fold(e.kv.targetname)===fold(name));
    if(!found||found.length!==1||found[0].kv.classname!==dest||found[0].solids.length)
     fail('找不到唯一的回传落点，请新建落点或解决重名。');
    name=found[0].kv.targetname;p=origin(found[0])
   }
   entities=remove.map(it=>area(it,name));
   clearPoint(doc,p,'回传落点',name,remove);
   if(o.create)entities.push(destination(p,name,o.yaw));
   notice='已将 '+remove.length+' 个回传区连接到'+(o.create?'新落点':'落点')+'“'+name+'”。'
  }
  if(remove.length===entities.length&&remove.every((it,i)=>it.ei&&
    Object.keys({...it.e.kv,...entities[i].kv}).every(k=>it.e.kv[k]===entities[i].kv[k])))
   fail('所选实体已经是这些参数，无需重复应用。');
  return {entities,remove:remove.slice(),notice}
 }
 return {plan,uniqueName,timer,down,independentDoor}
})();
