// Resize one convex brush along a world axis. The preview owns its plane set,
// so changing the anchor or cancelling never mutates document/undo references.
const Dimension14=(()=>{
 'use strict';
 const fail=m=>{throw Error(m)},axes=[0,1,2],ratios=new Map([['min',0],['center',.5],['max',1]]);
 function validBrush(it){
  if(!it||it.point||!it.g?.fs?.length||!it.lines||it.e?.solids?.[it.bi]!==it.lines)
   fail('请重新选择一个固体。')
 }
 function preview(it,axis,value,anchor='min',lock=Advanced.uvLock){
  validBrush(it);
  if(!axes.includes(axis)||!ratios.has(anchor))fail('请选择尺寸方向及固定位置。');
  if(!Number.isFinite(value)||value<1||value>8190)fail('尺寸须在 1–8190 u 内。');
  const g=it.g,old=g.size[axis];
  if(!Number.isFinite(old)||old<=0)fail('原固体尺寸无效。');
  const lo=g.lo[axis]+(old-value)*ratios.get(anchor),hi=lo+value;
  if(lo< -4095.000001||hi>4095.000001)fail('超出 ±4095 u，请调整尺寸或固定端。');
  if(Math.abs(old-value)<.000001)return {source:it.lines,axis,anchor,value,g,rows:it.lines,changed:false};
  // Use the same inverse-transpose UV correction as normal editor scaling.
  const scratch={...it,e:{solids:[it.lines]},bi:0};
  const matrix=axes.map(i=>axes.map(j=>i!==j?0:i===axis?value/old:1));
  const delta=axes.map(j=>j===axis?lo-g.lo[j]:0);
  const [rows]=Advanced.affine([scratch],matrix,g.lo,lock,delta);
  const after=IO.geo(rows);
  if(Math.abs(after.lo[axis]-lo)>.01||Math.abs(after.hi[axis]-hi)>.01||
     axes.some(j=>j!==axis&&(Math.abs(after.lo[j]-g.lo[j])>.01||Math.abs(after.hi[j]-g.hi[j])>.01)))
   fail('调整后的轮廓不稳定，请换一个尺寸。');
  return {source:it.lines,axis,anchor,value,g:after,rows,changed:true}
 }
 function apply(it,plan){
  validBrush(it);
  if(!plan||it.lines!==plan.source)fail('固体已改变，请重新调整。');
  if(!plan.changed)return false;
  Build.change(it,plan.rows);return true
 }
 // Place a compact readout immediately outside the object's projected bounds.
 // If a brush fills the whole view, keep its centre clear and favour a corner.
 function position(rect,w,h,sw,sh){
  const pad=6,xmax=Math.max(pad,w-sw-pad),top=45,bottom=Math.max(top,h-sh-45);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),left=clamp((rect.left+rect.right-sw)/2,pad,xmax);
  const mid=clamp((rect.top+rect.bottom-sh)/2,top,bottom);
  let x=left,y=rect.bottom+8;
  if(y>bottom){
   if(rect.top-sh-8>=top)y=rect.top-sh-8;
   else if(rect.right+8<=xmax){x=rect.right+8;y=mid}
   else if(rect.left-sw-8>=pad){x=rect.left-sw-8;y=mid}
   else{
    x=rect.left>w-rect.right?pad:xmax;
    y=rect.top>h-rect.bottom?top:bottom
   }
  }
  return [Math.round(clamp(x,pad,xmax)),Math.round(clamp(y,top,bottom))]
 }
 return {preview,apply,position}
})();
