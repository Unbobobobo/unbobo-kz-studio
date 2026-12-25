// A snap is transient. Commit always reads the last resolved preview coordinate.
const Snap110UI=(()=>{
 'use strict';
 const title={vertex:'顶点',mid:'边中点',face:'面中心',edge:'边上',close:'闭合轮廓'};
 const toggle=b('snapToggle')||el('button','吸附','ghost');
 if(!toggle.isConnected){toggle.id='bsnapToggle';b('snap').closest('label').before(toggle)}
 toggle.setAttribute('aria-pressed','false');
 toggle.title='智能吸附 · 靠近顶点、边中点、边或面中心时对齐。推拉和挤出可吸附附近的平行面。';
 let enabled=false,source=null,index=null,mark=null;
 const radius=v=>Math.min(96,8/v.z),delta=(d,p)=>[(p[0]-d.p[0])/d.v.z,(d.p[1]-p[1])/d.v.z];
 function current(){
  if(source!==items){source=items;index=Snap110.create(items)}
  return index
 }
 function show(v,match){
  const old=mark;
  mark=match?{v,match,scene:items}:null;
  if(old&&(!mark||v!==old.v))dragPaint(old.v);
  if(mark&&(!old||old.v!==v||old.match.kind!==match.kind||old.match.pos.some((n,i)=>n!==match.pos[i])))dragPaint(v)
 }
 function clear(){if(mark)show(mark.v,null)}
 function avoid(d){
  if(!d.omit)d.omit=new Set(selIds);
  return it=>!d.omit.has(it.id)&&visibleItem(it)
 }
 function point(v,p,e,d){
  const q=coord(v,p),grid=q.map(snap);
  if(!enabled)return grid;
  if(d)d.snapHit=false;
  const action=d?.type||mode;
  if(d?.v&&d.v!==v||e.button>0||['pan','select','move'].includes(action)||!d&&mode==='vertex'||d?.handle==='move'){
   if(!(action==='move'&&d))clear();
   return grid
  }
  if(!['vertex','stretch','block','poly','cut','hole','point'].includes(action)){clear();return grid}
  const moving=d&&(action==='stretch'||action==='vertex');
  const hit=current().nearest(v.ax,q,radius(v),moving?avoid(d):visibleItem);
  let found=hit;
  if(action==='poly'&&poly?.v===v&&poly.pts.length>=3&&Math.hypot(...S.sub(q,poly.pts[0]))<=radius(v))found={kind:'close',pos:poly.pts[0]};
  if(d) d.snapHit=!!found;
  show(v,found);
  return found?found.pos.slice():grid
 }
 function translation(d,p){
  const raw=delta(d,p),grid=raw.map(snap);
  if(!enabled||Math.hypot(...S.sub(p,d.p))<=2){clear();return grid}
  const v=d.v,[u,w]=v.ax,allow=avoid(d);
  if(!d.anchor110){
   const src=current().nearest(v.ax,coord(v,d.p),radius(v),it=>d.omit.has(it.id)&&visibleItem(it));
   const center=B.bounds(selected()).center;
   d.anchor110=src?.pos||[center[u],center[w]]
  }
  const target=current().nearest(v.ax,S.add(d.anchor110,raw),radius(v),allow);
  show(v,target);
  return target?S.sub(target.pos,d.anchor110):grid
 }
 function distance(it,face,rawAmount,threshold){
  return enabled?current().distance(it,face,rawAmount,threshold,
   other=>visibleItem(other)&&(!!isolated||!isTrigger(other)&&!(hiddenShell&&shell(other)))):null
 }
 function draw(v,ctx){
  if(!enabled||mark?.v!==v||mark.scene!==items)return;
  const {kind,pos,it}=mark.match;
  if(it&&!visibleItem(it))return;
  const [x,y]=xy(v,pos);if(x<0||y<0||x>v.w||y>v.h)return;
  const text=UKSI18N.translate(title[kind]||'吸附'),light=uksLightCanvas();
  ctx.save();ctx.font='600 12px system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.setLineDash([]);ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y);ctx.closePath();
  ctx.lineWidth=4;ctx.strokeStyle=light?'#fff':'#132333';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle=light?'#005cad':'#76d9ff';ctx.stroke();
  const w=Math.ceil(ctx.measureText(text).width)+16;
  const left=Math.max(3,Math.min(v.w-w-3,x+12)),top=Math.max(3,Math.min(v.h-24,y>35?y-29:y+12));
  ctx.fillStyle=light?'#085991':'#95e7ff';ctx.beginPath();ctx.roundRect(left,top,w,21,5);ctx.fill();
  ctx.fillStyle=light?'#fff':'#0e2734';ctx.fillText(text,left+8,top+10.5);ctx.restore()
 }
 toggle.onclick=()=>{
  if(drag||FaceDrag.dragging){msg('先结束当前拖动再切换吸附。',true);return}
  enabled=!enabled;clear();toggle.classList.toggle('active',enabled);toggle.setAttribute('aria-pressed',String(enabled));
  if(!enabled){source=null;index=null}
  msg(enabled?'智能吸附已开启 · 靠近顶点、边中点、边或面中心会显示蓝色标记，远离时回到网格。':'已关闭智能吸附，继续使用网格。')
 };
 for(const v of views){
  const reset=()=>{if(mark?.v===v&&!drag)clear()};
  v.c.addEventListener('pointerleave',reset);v.c.addEventListener('wheel',reset,{passive:true})
 }
 return {point,translation,distance,clear,draw,get enabled(){return enabled}}
})();
