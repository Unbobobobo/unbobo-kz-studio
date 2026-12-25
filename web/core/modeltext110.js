// Parse local geometry commands in full. An invalid command must not fall through
// to either a remote provider or the new-object generator.
const ModelText=(()=>{
 'use strict';
 const fail=m=>{throw Error(m)};
 const intent=/(?:岩石化|石头化|(?:变成|做成|转成|改成|变为|转为|改为|转化为|变换为|转化成).{0,12}(?:岩石|石块|碎岩|石头|岩壁|峭壁)|等分|多段切割|分割成|切成[一二三四五六七八九十百两\d]+段|倒角|削角|挤出|拉出|推拉|内缩|阵列|(?:圆形|环形|圆周|一圈).{0,6}(?:排列|排布|复制)|(?:排列|排成|围成|复制).{0,5}(?:圆形|环形|一圈))/;
 function parse(text){
  const raw=String(text??'').normalize('NFKC').trim().replace(/[−－]/g,'-');
  let s=raw.replace(/\s+/g,'');
  if(!intent.test(s))return null;
  if(/\d\s+\d/.test(raw))fail('相邻的数字之间请写明参数，例如“半径 256，一共 12 根”。');
  if(s.length>240||/[;\r\n@]/.test(raw))fail('一次只处理一条几何指令，请将多个操作分开。');
  if(/(?:不要|别把|不想|禁止|取消|撤销|删除|去掉|同时再)/.test(s))fail('请直接描述想预览的一项操作。预览确认前，原图会保留。');
  s=s.replace(/一共/g,'总共').replace(/一圈/g,'环形').replace(/一半/g,'两段')
   .replace(/[零〇一二两三四五六七八九十百千万]+/g,n=>Wish.normalize(n))
   .replace(/4周/g,'四周').replace(/4条竖边/g,'四条竖边').replace(/1下/g,'一下')
   .replace(/(\d)(?:个单位|单位|[uU])/g,'$1').replace(/(\d)[，,、。！!：:=]+(?=\d)/g,'$1 ').replace(/[，,、。！!：:=]/g,'').replace(/轴向/g,'轴').replace(/[x-z]/g,ch=>ch.toUpperCase());
  if(/\d\.\d/.test(s))fail('文字指令请使用整数。需要小数时可在快速建模里输入。');
  const vals={},set=(k,v)=>{if(Object.hasOwn(vals,k))fail('同一个参数出现了两次，请只指定一个值。');vals[k]=v};
  const take=(re,fn)=>{s=s.replace(re,(...a)=>{fn?.(...a);return ''})};
  const range=(v,name,min,max)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail(name+'请填写 '+min+' 到 '+max+' 的整数。');return v};
  const done=kind=>{
   // Only references to the existing selection are implied. Unknown clauses
   // (including additional operations or offsets) never silently disappear.
   s=s.replace(/(?:请帮我|帮我|请|把|将|给|让|已经选中|选中的|已选中|选中|当前|所选|已选|选区|这几块|这面|这个|这些|该|这块|这组|这些|全部|所有|都|它们|它|普通固体|固体|物体|长方体|立方体|方块|平台|跳台|跳板|墙面|墙壁|墙体|墙|板子|柱子|柱体|石柱|面|的|进行|一下|吧|并且|并|做|加上)/g,'');
   if(s.trim())fail('无法确认“'+s.slice(0,32)+'”的含义，请一次只写一项几何操作。');
   return {kind,...vals}
  };
  function parseAxis(signed){
   take(/(?:沿着|沿|按|向|朝)?([+-]?)([XYZ])轴?/g,(_,sign,name)=>{
    if(!signed&&sign==='-')fail('等分只需指定轴，如“沿 X 轴等分 8 段”。');
    set('axis','XYZ'.indexOf(name));if(sign==='-')set('negative',true)
   })
  }
  if(/岩石化|石头化|岩石|碎岩|石头|峭壁|岩壁|石块/.test(s)&&/(?:岩石化|石头化|变成|转化成|转成|改成|做成|变为|改为|转为|转化为|变换为)/.test(s)&&!/等分|倒角|内缩|挤出|阵列/.test(s)){
   take(/(?:不规则程度|不规则度|强度)(?:为|设为)?(\d+)%?/g,(_,v)=>set('amount',range(+v,'不规则程度',0,100)));
   take(/(?:随机种子|种子)(?:为|设为)?(\d+)/g,(_,v)=>set('seed',range(+v,'随机种子',0,999999)));
   take(/(?:生成总上限|最多|上限|最大固体数量)(?:为)?(\d+)(?:个|块)?/g,(_,v)=>set('limit',range(+v,'总上限',1,128)));
   take(/(?:切割)?密度(?:为)?([高中低])|([高中低])密度/g,(_,a,b)=>set('density',({'高':'high','中':'medium','低':'low'})[a||b]));
   take(/(?:不保护|关闭保护|保护|保留|保持)(?:完整|原有|原)?(?:落脚区域|落脚面|落脚区|落点)(?:不变)?/g,m=>set('protect',!/^不|^关闭/.test(m)));
   take(/(?:保留|保持|不保留|关闭)?(?:水平顶面|水平顶部|顶部平面|顶部水平|顶面水平|顶面平整|平顶|顶面|顶部)(?:不变)?/g,m=>set('flat',!/^不|^关闭/.test(m)));
   take(/(?:碎裂|破碎|分层|层状|块状|峭壁|碎岩)(?:风格|式)?/g,m=>set('style',/^峭壁/.test(m)?'cliff':/^块/.test(m)?'chunk':/层/.test(m)?'layered':'broken'));
   take(/(?:智能岩石化|岩石化|石头化|变成|转化成|做成|转成|改成|改为|变为|转为|转化为|变换为|不规则|岩石|石块|石头|岩壁)/g);
   if(vals.flat===false){if(vals.protect)fail('保护落脚面需要保留平顶。');vals.protect=false}
   return done('rock')
  }
  if(/等分|分割成|切成|多段切割/.test(s)){
   parseAxis(false);
   take(/(?:每隔|间距|步距)(\d+)(?:切1刀)?/g,(_,n)=>set('spacing',range(+n,'切割间距',1,8190)));
   take(/(?:均匀)?(?:等分|分割成|切成|多段切割)(?:为|成)?(?:(\d+)(?:等份|份|段|块|个)?)?/g,(_,n)=>{if(n)set('count',range(+n,'段数',2,64))});
   if((vals.count==null)===(vals.spacing==null))fail('请给出段数或切割间距，例如“把这面墙等分成 8 段”。');
   return done('split')
  }
  if(/倒角|削角/.test(s)){
   take(/(?:顶面四周|顶部四周|顶部|顶面|四周|四条竖边|竖边|垂直边|当前面四周|所选面四周)/g,m=>set('mode',/竖|垂直/.test(m)?'vertical':/当前|所选/.test(m)?'face':'top'));
   take(/(?:倒角|削角)(?:宽度|宽|为)?(\d+)/g,(_,v)=>set('amount',range(+v,'倒角宽度',1,4095)));
   if(!vals.amount)fail('请指定倒角宽度，例如“给选中的平台四周倒角 8 个单位”。');
   vals.mode??='top';return done('bevel')
  }
  if(/挤出|拉出|推拉|内缩/.test(s)){
   const match=s.match(/(向内|向外|往内|往外)?(挤出|推拉|内缩|拉出)(?:距离|宽度)?([+-]?\d+)/);
   if(!match)fail('请先在 3D 视图点选面，再写“向外挤出 32”或“内缩 8”。');
   const [,dir,action,n]=match,kind=action==='推拉'?'push':action==='内缩'?'inset':'extrude';
   if(dir?.endsWith('内')&&kind==='extrude')fail('独立挤出只能向外。缩小原固体请写“向内推拉 16”。');
   if(dir&&/^[+-]/.test(n)||kind==='inset'&&dir?.endsWith('外'))fail('请只指定一个方向。');
   set('amount',range(Math.abs(+n),'距离',1,8190)*(dir?.endsWith('内')&&kind==='push'||+n<0?-1:1));
   if(kind!=='push'&&vals.amount<0)fail('挤出与内缩请使用正数。');
   s=s.replace(match[0],'').replace(/沿着|沿/g,'');return done(kind)
  }
  if(/排列|排成|围成|排布|阵列|复制/.test(s)){
   const circular=/圆形|圆周|环形/.test(s);
   if(circular&&/阶梯|台阶阵列|直线阵列/.test(s))fail('请指定一种阵列方式。');
   const mode=circular?'circle':/台阶|阶梯/.test(s)?'stair':'linear';set('mode',mode);
   take(/随圆旋转|跟随旋转|保持朝向/g,m=>set('rotate',m!=='保持朝向'));
   if(circular){
    take(/半径(?:为)?(\d+)/g,(_,n)=>set('radius',range(+n,'半径',1,8190)));
    if(!vals.radius)fail('环形阵列需要半径，例如“将选中的柱子以圆形排列，半径 256，一共 12 根”。')
   }else{
    parseAxis(true);
    take(/(?:间隔|步距|间距)([+-]?\d+)/g,(_,n)=>set('step',range(+n,'步距',-8190,8190)));
    if(!vals.step)fail('请指定相邻两份之间的步距。');
    if(vals.negative){if(vals.step<0)fail('负方向只需写一次。');delete vals.negative;vals.step*=-1}
    if(mode==='stair'){
     take(/(?:每步|每级|每份)?(升高|上升|下降|降低|升|降)(\d+)/g,(_,k,n)=>set('rise',range(+n,'高差',1,8190)*(/降/.test(k)?-1:1)));
     if(!vals.rise)fail('阶梯阵列需要每级升高或下降的数值。')
    }
   }
   take(/(?:总共|共计|总计|共|数量|总数)?(\d+)(?:个|根|份|级|组|块|支|座)?/g,(_,n)=>set('count',range(+n,'总数',2,64)));
   if(!vals.count)fail('请写明含原件的总数，例如“一共 12 根”。');
   take(/(?:以|按|圆形|环形|圆周|直线|阶梯|台阶|排列|排成|围成|阵列|排布|复制)/g);
   return done('array')
  }
  fail('请一次只写一项选区几何操作。')
 }
 return {parse}
})();
