const JumpView=(()=>{
 'use strict';
 const lab=JumpLab,axes3=['X','Y','Z'];
 let live=null,settings={...lab.defaults};
 function clear(){live=null}
 const fmt=n=>String(+n.toFixed(2)),status={
  landed:'落在目标顶面',ceiling:'提前撞顶',wall:'提前撞墙',ledge:'撞到目标侧面',
  otherFloor:'先落在其他物体上',startBlocked:'起跳位置被占用',short:'未到目标近边',long:'越过目标远边',
  lateral:'落点偏离一侧',high:'腾空高度不足',timeout:'超过试算时长'
 };
 function summary(r){
  const collision=['ceiling','wall','ledge','otherFloor','startBlocked'].includes(r.status);
  const detail=r.status==='landed'?' · 落地余量 '+fmt(r.landingMargin)+' u':collision?' · #'+(r.hit+1)+' '+r.hitClass:
   r.status==='short'?' · 沿路线还差 '+fmt(r.remaining)+' u':r.status==='long'?' · 约超出 '+fmt(r.overshoot)+' u':
   r.status==='high'?' · 低 '+fmt(r.dz-r.peak)+' u':'';
  return status[r.status]+detail
 }
 function palette(r){const light=uksLightCanvas();return {
  ink:light?'#405768':'#b9cddd',line:light?'#c3d3dd':'#35485b',platform:light?'#cbdee8':'#30495b',
  path:r.status==='landed'?(light?'#05785e':'#74edc5'):(light?'#b34b15':'#ffb26c'),bg:light?'#f4f8fb':'#111a24'
 }}
 function paintProfile(c,r){
  const w=460,h=112,ctx=c.getContext('2d'),pal=palette(r),proj=p=>vec.dot(r.dir,vec.sub(p.slice(0,2),r.origin));
  const foot=r.path.map(point=>[proj(point.foot),point.foot[2]]),head=foot.map(([x,z],j)=>[x,z+r.path[j].height]);
  const platforms=[r.startPoly,r.endPoly].map((p,j)=>{const u=p.map(proj);return [Math.min(...u),Math.max(...u),j?r.z1:r.z0]});
  const xs=platforms.flatMap(([l,h])=>[l,h]).concat(foot.map(p=>p[0]));
  const lo=Math.min(...xs),hi=Math.max(...xs),floor=Math.min(r.z0,r.z1,...foot.map(v=>v[1])),ceiling=Math.max(r.z0,r.z1,...head.map(v=>v[1]));
  const X=x=>10+(w-20)*(x-lo)/Math.max(1,hi-lo),Y=z=>h-19-(h-35)*(z-floor)/Math.max(1,ceiling-floor);
  ctx.setTransform(c.width/w,0,0,c.height/h,0,0);ctx.fillStyle=pal.bg;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=pal.line;ctx.lineWidth=.7;
  for(let j=1;j<5;j++){ctx.beginPath();ctx.moveTo(0,h*j/5);ctx.lineTo(w,h*j/5);ctx.stroke()}
  ctx.fillStyle=pal.platform;
  for(const [l,q,z]of platforms)ctx.fillRect(X(l),Y(z),X(q)-X(l),10);
  ctx.strokeStyle=pal.ink;ctx.setLineDash([3,4]);ctx.lineWidth=1.25;
  function poly(ps){ctx.beginPath();ps.forEach(([x,z],j)=>ctx[j?'lineTo':'moveTo'](X(x),Y(z)));ctx.stroke()}
  poly(head);ctx.setLineDash([]);ctx.strokeStyle=pal.path;ctx.lineWidth=2;poly(foot);
  ctx.fillStyle=pal.path;
  for(const [x,z]of [foot[0],foot.at(-1)]){ctx.beginPath();ctx.arc(X(x),Y(z),3.6,0,7);ctx.fill()}
  ctx.fillStyle=pal.ink;ctx.font='11px system-ui';ctx.fillText(UKSI18N.translate('实线 · 脚底　虚线 · 头顶'),10,13,w*.64);
  ctx.textAlign='right';ctx.fillText(UKSI18N.translate('侧投影示意'),w-10,13,w*.28);ctx.textAlign='left'
 }
 function open(){
  const pair=selected();
  if(pair.length!==2||pair.some(i=>i.point)){
    const buttons=[['知道了']];
    if(live)buttons.unshift(['清除轨迹',()=>{clear();views.forEach(plan2)}]);
    popup('两台跳跃试算','按 '+toolLabel('v')+' 选起跳台，按住 Shift 再选落点，然后打开跳跃试算。两个物体都需要有水平顶面。',buttons);return
  }
  let reverse=false,current=null;
  function grid(n){const g=el('div');g.style.cssText='display:grid;grid-template-columns:repeat('+n+',minmax(0,1fr));gap:8px;align-items:end';return g}
  const root=grid(1),main=grid(3),more=grid(3),details=el('details'),chart=canvas(920,224);
  const fields={},labels={},metric=el('div',null,'note'),stats=el('div',null,'note'),verdict=el('strong'),alert=el('div',null,'banner');
  const flip=el('button','交换起终点','smallb'),reset=el('button','恢复默认','smallb'),bar=el('div',null,'rowb');
  const info=el('div',null,'note');info.style.flex='1';bar.append(info,flip,reset);
  verdict.id='bflightResult';verdict.setAttribute('role','status');metric.id='bflightDetail';
  chart.id='bflightChart';chart.style.cssText='width:100%;height:auto;border-radius:7px;border:1px solid var(--border)';
  function input(wrap,k,label,values,help=''){
   let l,x;
   if(values){l=el('label',label);x=el('select');for(const [val,txt]of values)x.add(new Option(txt,val));l.append(x)}
   else{[l,x]=field(label,0);x.step=k==='swap'?'1':'any'}
   fields[k]=x;labels[k]=l;x.id='bflight_'+k;x.style.width='100%';x.value=settings[k];x.oninput=update;if(help)l.title=help;wrap.append(l)
  }
  input(main,'speed','起跳速度 · u/s',null,'离开台面时的实际水平速度，已计入助跑及起跳限速。');
  input(main,'retreat','起跳退量 · u',null,'从碰撞盒刚好离开跳台的位置沿路线反向退回的距离。');
  input(main,'stance','姿势',[['stand','全程站姿'],['duck','站跳后收腿'],['crouch','全程蹲姿']]);
  input(main,'strategy','空中输入',[['coast','匀速直飞'],['alternate','交替加速'],['aim','向落点交替加速'],['brake','反向减速']]);
  input(main,'yaw','起跳偏角 · °',null,'以两台顶面中心连线为 0°，逆时针为正。');
  input(main,'lateral','起跳横移 · u',null,'沿路线向左为正。');
  input(more,'duckMs','收腿时刻 · ms',null,'站跳后从此时起改用 36 u 蹲姿碰撞盒，不再松蹲。');
  input(more,'fps','帧率 · FPS');input(more,'gravity','重力 · u/s²');
  input(more,'vz','竖直初速 · u/s');input(more,'wish','输入速度 · u/s');input(more,'aa','sv_airaccelerate');
  input(more,'swap','交替换向 · 帧');input(more,'sync','加速帧占比 · %',null,'按比例均匀跳过输入帧，模拟部分帧未加速。');
  const caption=el('summary','调整重力、帧率与加速参数');caption.style.marginBottom='7px';
  details.append(caption,more);
  const hint=el('div','按 32 u 宽的站姿或蹲姿碰撞盒逐帧扫掠。退量从最后能起跳的位置往回量，落地余量按碰撞盒仍能搭台的最近边界计算。机关按初始位置处理，不模拟滑坡、擦墙修正、传送和插件。','note');
  hint.style.lineHeight='1.55';stats.style.lineHeight='1.7';
  root.append(bar,main,details,alert,chart,verdict,metric,stats,hint);
  function update(){
   const start=pair[reverse?1:0],end=pair[reverse?0:1],p={};
   for(const [key,input] of Object.entries(fields))p[key]=input.tagName==='SELECT'?input.value:input.valueAsNumber;
   fields.duckMs.disabled=p.stance!=='duck';fields.swap.disabled=p.strategy!=='alternate';
   for(const key of ['wish','aa','sync'])fields[key].disabled=p.strategy==='coast';
   for(const key of Object.keys(fields))if(fields[key].disabled&&!Number.isFinite(p[key]))p[key]=lab.defaults[key];
   info.textContent='起点 #'+(start.id+1)+'　→　落点 #'+(end.id+1)+'　高差 '+fmt(end.g.hi[2]-start.g.hi[2])+' u';
   current=null;
   try{
    const r=lab.simulate(items,start,end,p);current=r;settings={...r.options};
    chart.hidden=false;paintProfile(chart,r);
    alert.textContent='';verdict.textContent=summary(r);verdict.style.color=palette(r).path;
    metric.textContent=(r.gap===null?'沿线未穿过两台实体顶面':'沿线净距 '+fmt(r.gap)+' u')+'　起跳余量 '+fmt(r.launchMargin)+' u　脚底最高升幅 '+fmt(r.peak)+' u';
    stats.textContent='历时 '+fmt(r.time*1000)+' ms　水平路程 '+fmt(r.travel)+' u　末速 '+fmt(r.speed)+' u/s';
    b('error').textContent=''
   }catch(e){chart.hidden=true;verdict.textContent=metric.textContent=stats.textContent='';alert.textContent=e.message}
  }
  flip.onclick=()=>{reverse=!reverse;update()};
  reset.onclick=()=>{for(const [key,x] of Object.entries(fields))x.value=lab.defaults[key];reverse=false;update()};
  const actions=[['关闭'],['清除轨迹',()=>{clear();views.forEach(plan2);msg('已清除跳跃试算轨迹。')}],
    ['在三视图查看',()=>{
     if(!current)bad('请先检查试算参数。');
     live=current;
     const points=live.path.flatMap(p=>[p.foot,vecAddZ(p.foot,p.height)]).map(p=>({g:{lo:p,hi:p}}));
     fit2(B.bounds([...pair,...points]),true);
     msg('跳跃试算 · '+summary(live)+'。实线为脚底，虚线为头顶。编辑后自动清除。',live.status!=='landed')
    }]];
  popup('两台跳跃试算','结果仅供布点参考。匀速直飞可做基线，交替加速采用理想输入角。',actions,[root]);update()
 }
 function vecAddZ(p,z){return [p[0],p[1],p[2]+z]}
 function draw(v,ctx){
  if(!live||!live.path.length)return;
  const r=live,pal=palette(r),pos=p=>xy(v,[p[v.ax[0]],p[v.ax[1]]]);
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  function drawLine(head){
    ctx.beginPath();r.path.forEach((p,j)=>ctx[j?'lineTo':'moveTo'](...pos(head?vecAddZ(p.foot,p.height):p.foot)));ctx.stroke()
  }
  if(v.j!==0){ctx.strokeStyle=pal.ink;ctx.lineWidth=1.4;ctx.setLineDash([4,4]);drawLine(true);ctx.setLineDash([])}
  ctx.strokeStyle=pal.bg;ctx.lineWidth=4.8;drawLine(false);ctx.strokeStyle=pal.path;ctx.lineWidth=2.4;drawLine(false);
  for(const p of [r.path[0],r.path.at(-1)]){
   const [x,y]=pos(p.foot);ctx.fillStyle=pal.path;ctx.lineWidth=1.2;
   ctx.globalAlpha=.12;ctx.fillRect(x-16*v.z,y-(v.j===0?16:p.height)*v.z,32*v.z,(v.j===0?32:p.height)*v.z);
   ctx.globalAlpha=.85;ctx.strokeRect(x-16*v.z,y-(v.j===0?16:p.height)*v.z,32*v.z,(v.j===0?32:p.height)*v.z);
   ctx.globalAlpha=1;ctx.beginPath();ctx.arc(x,y,3.7,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
 }
 return {open,draw,clear,get result(){return live}}
})();
