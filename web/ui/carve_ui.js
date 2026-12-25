// Independent orthographic viewport. It consumes the exact planes that are
// committed, with a shared software depth buffer so cutouts really show through.
const CarveUI=(()=>{
 'use strict';
 const title=it=>'#'+(it.id+1)+' · '+(it.ei?it.cls:'世界固体')+' · '+it.g.size.map(round).join('×')+' u';
 function open(){
  const list=selected(),rev=revision;
  if(list.length<2||list.some(i=>i.point))bad('先选中要挖孔的固体，再按 Shift 选一块凸固体作切刀。请勿混选点实体。');
  if(list.length>Carve.MAX_TARGETS+1)bad('一次最多选择 '+Carve.MAX_TARGETS+' 个目标和一块切刀。');
  const pick=options10(list.map((it,k)=>[String(k),title(it)]),String(list.length-1));
  const style=options10([['current','当前纹理 · '+mat],['tool','沿用切刀的纹理和 UV']]);
  const [toolLabel,wires]=check10('显示切刀',false),[beforeLabel,before]=check10('对比原状',false);
  const stage=el('canvas'),ctx=stage.getContext('2d'),raster=LandView.buffer();
  const stats=el('div'),tip=el('small'),pane=el('div'),controls=row10(),inputs=row10(lab10('切刀 · 默认最后选中的固体',pick),lab10('新切面材质',style));
  stage.id='bcarvePreview';pick.id='bcarveTool';style.id='bcarveStyle';before.id='bcarveBefore';wires.id='bcarveWire';
  stats.id='bcarveStats';stats.setAttribute('role','status');stage.setAttribute('aria-label','挖孔形状预览，可拖动旋转、滚轮缩放');
  stage.style.cssText='display:block;width:100%;height:clamp(148px,34vh,320px);border-radius:8px;touch-action:none;cursor:grab;background:#10202d';
  stats.style.cssText='font-size:13px;font-weight:600;line-height:1.5;overflow-wrap:anywhere';
  tip.style.cssText='display:block;line-height:1.55';controls.style.flexWrap='wrap';
  inputs.firstElementChild.style.flex='1.35 1 0';inputs.lastElementChild.style.flex='1 1 0';
  pane.append(stats,tip);
  let preview=null,tool=null,solids=[],frame=0,pointer=null,yaw=.63,pitch=.42,zoom=1;
  const canvasBounds=()=>stage.getBoundingClientRect();
  const request=()=>{if(!frame)frame=requestAnimationFrame(render)};
  function render(){
   if(frame)cancelAnimationFrame(frame);frame=0;
   const rect=canvasBounds();if(!stage.isConnected||rect.width<2||rect.height<2)return;
   const ratio=Math.min(2,devicePixelRatio||1),w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
   if(stage.width!==w||stage.height!==h){stage.width=w;stage.height=h}
   ctx.fillStyle='#10202d';ctx.fillRect(0,0,w,h);
   ctx.fillStyle='#314252';
   for(let x=w/2%(20*ratio);x<w;x+=20*ratio)for(let y=h/2%(20*ratio);y<h;y+=20*ratio)
    ctx.fillRect(x,y,ratio,ratio);
   const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
   const project=([x,y,z])=>[c*x+s*y,sp*(s*x-c*y)-cp*z,cp*(s*x-c*y)+sp*z];
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(const it of (preview?preview.jobs.map(j=>j.it):list))for(const f of it.g.fs)for(const p of f.poly){
    const [x,y]=project(p);left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)
   }
   const scale=zoom*Math.min((w-40*ratio)/Math.max(.01,right-left),(h-52*ratio)/Math.max(.01,bottom-top));
   const place=p=>{const [x,y,z]=project(p);return {x:w/2+scale*(x-(left+right)/2),y:h/2+scale*(y-(top+bottom)/2),z}};
   raster.clear(w,h);
   for(const {g,old} of solids){
    for(const face of g.fs){
     const n=face.n;if(project(n)[2]<=1e-8||face.poly.length<3)continue;
     const intensity=.70+.28*Math.max(0,-.44*n[0]-.6*n[1]+.68*n[2]);
     const rgb=(old.has(face.line)?[155,183,215]:[76,235,188]).map(v=>intensity*v);
     const pts=face.poly.map(p=>({...place(p),rgb}));
     for(let i=1;i<pts.length-1;i++)raster.triangle(pts[0],pts[i],pts[i+1],i===1,i===pts.length-2,.42)
    }
   }
   raster.display(ctx,w,h);
   ctx.save();
   if(wires.checked||!preview){
    ctx.strokeStyle='#ffbe68';ctx.lineWidth=1.1*ratio;ctx.setLineDash([4*ratio,3*ratio]);
    for(const f of tool.g.fs){
     if(project(f.n)[2]<-1e-6)continue;
     ctx.beginPath();f.poly.forEach((p,k)=>{const {x,y}=place(p);if(k)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath();ctx.stroke()
    }
   }
   ctx.restore();
   ctx.font='500 '+11.5*ratio+'px system-ui, sans-serif';ctx.fillStyle='#deedf8';
   ctx.fillText(UKSI18N.translate(!preview?'选区原状':before.checked?'挖孔前':'挖孔后')+'    ·    '+Math.round(100*zoom)+'%',11*ratio,17*ratio);
   ctx.fillStyle='#b5c8d8';ctx.fillText(UKSI18N.translate('左拖旋转  ·  滚轮缩放'),11*ratio,h-9*ratio,w*.54);
   const label=(wires.checked||!preview?'橙色虚线为切刀':before.checked?'原固体':'绿色为新切面');
   ctx.textAlign='right';ctx.fillStyle=wires.checked||!preview?'#ffcb7d':'#8ef3cc';ctx.fillText(UKSI18N.translate(label),w-11*ratio,h-9*ratio,w*.4);ctx.textAlign='left'
  }
  function compare(){
   const src=preview?preview.jobs.map(j=>j.it):list.filter(i=>i!==tool);
   if(!preview||before.checked)solids=src.map(it=>({g:it.g,old:new Set(it.lines)}));
   else solids=preview.jobs.flatMap(j=>{const old=new Set(j.it.lines);return j.solids.map(g=>({g,old}))});
   request()
  }
  function camera(name,a,p){
   const btn=wbtn(name,()=>{yaw=a;pitch=p;zoom=1;request()});
   btn.classList.add('smallb');return btn
  }
  controls.append(camera('轴测',.63,.42),camera('XY 俯视',0,Math.PI/2),camera('XZ 正视',0,0),camera('YZ 侧视',Math.PI/2,0),el('span',null,'spc'),toolLabel,beforeLabel);
  const panel=wrap10(inputs,stage,controls,pane);panel.style.gap='10px';
  function commit(remove){
   if(!preview||tool!==list[+pick.value]||revision!==rev||list.some((it,k)=>it!==items[selIds[k]])||list.length!==selIds.length)
    bad('选区或工程已变化，请关闭窗口并重新预览。');
   const desc='已为 '+preview.jobs.length+' 块固体挖孔，生成 '+preview.parts+' 块。'+(remove?'切刀已移除。':'已保留切刀，请移开切刀以露出开口。');
   edit(()=>{
    const refs=Carve.apply(preview,remove,inheritTags);selIds=pickFrom(refs);fi=-1
   },desc)
  }
  popup('批量 CSG 挖孔','用一块凸固体挖去选区的重叠部分。保留切刀时，它仍会占住开口。',[['取消'],['挖孔并保留切刀',()=>commit(false)],['挖孔并移除切刀',()=>commit(true)]],[panel]);
  wide10();
  const dialog=b('modal'),[,retain,remove]=b('actions').children;
  retain.id='bcarveKeep';remove.id='bcarveRemove';
  function renew(){
   preview=null;retain.disabled=remove.disabled=true;before.checked=false;b('error').textContent='';
   tool=list[+pick.value];pick.title=title(tool)+'，中心坐标 '+tool.g.center.map(round).join(' ');
   try{
    preview=Carve.preview(list,tool,mat,style.value);
    const {jobs,parts,missed,covered,canRemove}=preview;
    stats.textContent='命中 '+jobs.length+' 块　·　生成 '+parts+' 块　·　挖去约 '+Math.round(preview.removed).toLocaleString()+' u³';
    tip.textContent=[
     missed.length?'未相交 '+missed.length+' 块，保持原状。':'',
     covered.length?'完全覆盖 '+covered.length+' 块，保留原固体。':'',
     jobs.some(j=>j.uniform)?'特殊用途固体保留原材质。':'',
     canRemove?'':'切刀是实体中唯一的固体，只能保留。',
     '预览仅显示命中的目标。'
    ].join('');
    retain.disabled=false;remove.disabled=!canRemove
   }catch(e){
    stats.textContent=e.message;tip.textContent='可换一块切刀，或取消后调整几何。工程未变动。'
   }
   before.disabled=wires.disabled=!preview;compare()
  }
  pick.onchange=()=>{zoom=1;renew()};style.onchange=renew;before.onchange=compare;wires.onchange=request;
  stage.onpointerdown=e=>{
   if(pointer||e.button!==0)return;
   e.preventDefault();stage.setPointerCapture(e.pointerId);stage.style.cursor='grabbing';pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}
  };
  stage.onpointermove=e=>{
   if(!pointer||pointer.id!==e.pointerId)return;
   yaw=pointer.yaw-(e.clientX-pointer.x)*.01;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pointer.pitch+(e.clientY-pointer.y)*.01));request()
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{if(pointer?.id===e.pointerId){pointer=null;stage.style.cursor='grab'}};
  stage.onwheel=e=>{e.preventDefault();zoom=Math.max(.35,Math.min(8,zoom*Math.exp(-e.deltaY*.0015)));request()};
  const observer=new ResizeObserver(request);observer.observe(stage);
  // A preceding menu's queued close event can arrive after showModal() reopened.
  const cleanup=()=>{
   if(dialog.open&&stage.isConnected)return;
   dialog.removeEventListener('close',cleanup);observer.disconnect();if(frame)cancelAnimationFrame(frame);
   frame=0;preview=null;solids=[];stage.width=stage.height=1;raster.clear(1,1)
  };
  dialog.addEventListener('close',cleanup);renew();render()
 }
 return {open}
})();
listen('csg',CarveUI.open);
