// The workshop shows the same integer height field and polygons as the brush exporter.
// A small software depth buffer keeps the far side of a ridge behind its near side,
// including when the wall is viewed edge-on. The paint cursor never touches the bitmap.
const LandView=(()=>{
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const land=[[47,100,95],[75,136,113],[133,166,126],[171,174,142],[184,180,163],[209,213,207],[243,249,250]];
 const stone=[[53,73,87],[81,104,115],[114,134,135],[151,156,143],[176,170,148],[200,188,161],[226,214,189]];
 function color(p,t){
  const a=clamp(t,0,1)*(p.length-1),i=Math.min(p.length-2,Math.floor(a));
  return p[i].map((k,j)=>k+(p[i+1][j]-k)*(a-i))
 }
 function normal(a,b,c){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,m=Math.hypot(i,j,k)||1;
  return [i/m,j/m,k/m]
 }
 function buffer(){
  const tile=document.createElement('canvas'),g=tile.getContext('2d');
  let w,h,image,z,pixels;
  function clear(width,height){
   if(width!==w||height!==h){
    tile.width=w=width;tile.height=h=height;
    image=g.createImageData(w,h);pixels=image.data;z=new Float32Array(w*h)
   }else pixels.fill(0);
   z.fill(-Infinity)
  }
  // Barycentric depth and vertex colour. Only draw actual cell boundaries, never a
  // rasterisation diagonal through a merged, coplanar quad.
  function triangle(a,b,c,first,last,ink){
   const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y;
   const det=bx*cy-by*cx;
   if(Math.abs(det)<1e-6)return;
   const left=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),right=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
   const top=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),bottom=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
   const du=cy/det,dv=-by/det,ad=Math.abs(det);
   const ea=ad/Math.hypot(b.x-c.x,b.y-c.y),eb=last?ad/Math.hypot(cx,cy):1e9,ec=first?ad/Math.hypot(bx,by):1e9;
   for(let y=top;y<=bottom;y++){
    const s=left+.5-a.x,t=y+.5-a.y;
    let u=(s*cy-t*cx)/det,v=(t*bx-s*by)/det;
    for(let x=left;x<=right;x++,u+=du,v+=dv){
     const q=1-u-v;if(q< -1e-6||u< -1e-6||v< -1e-6)continue;
     const k=y*w+x,d=a.z*q+b.z*u+c.z*v;if(d<=z[k])continue;
     z[k]=d;
     const edge=Math.min(q*ea,u*eb,v*ec),light=1-ink*Math.max(0,1-edge/1.8),p=4*k;
     for(let j=0;j<3;j++)pixels[p+j]=(a.rgb[j]*q+b.rgb[j]*u+c.rgb[j]*v)*light;
     pixels[p+3]=255
    }
   }
  }
  function display(ctx,width,height){g.putImageData(image,0,0);ctx.drawImage(tile,0,0,width,height)}
  return {clear,triangle,display}
 }
 function create(canvas,hooks={}){
  const ctx=canvas.getContext('2d'),raster=buffer(),events=new AbortController(),signal=events.signal;
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal});
  const cursor=document.createElement('span');
  cursor.setAttribute('aria-hidden','true');
  cursor.style.cssText='display:none;position:absolute;pointer-events:none;z-index:2;transform:translate(-50%,-50%);border:1.5px solid #f8fffd;border-radius:50%;box-shadow:0 0 0 1px #0b1e2be0,inset 0 0 0 1px #0b1e2b9e;background:#ecffef10';
  const originalTouch=canvas.style.touchAction,originalCursor=canvas.style.cursor;
  canvas.style.touchAction='none';
  let f,mode='orbit',radius=1,yaw=.64,pitch=.6,drag=null,paintMap=null,hovered=null,disposed=false,batching=false,frame=0;
  function background(w,h){
   const grad=ctx.createLinearGradient(0,0,0,h);
   grad.addColorStop(0,'#1a2b39');grad.addColorStop(1,'#101b26');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
   ctx.fillStyle='#9bc0d322';
   for(let y=h/2%16;y<h;y+=16)for(let x=w/2%16;x<w;x+=16)ctx.fillRect(x-.6,y-.6,1.2,1.2)
  }
  function axes(x,y,project){
   const turn={'+X':0,'-X':Math.PI,'+Y':Math.PI/2,'-Y':-Math.PI/2}[f.direction]||0;
   const c=Math.cos(turn),s=Math.sin(turn);
   const triad=[[[c,-s,0],'X','#f1a577'],[[s,c,0],'Y','#7cdcb7'],[[0,0,1],'Z','#81bdfa']];
   ctx.save();ctx.font='600 10px Consolas, monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=1.45;
   for(const [v,label,tint] of triad){
    const [u,t]=project(v);if(Math.hypot(u,t)<.24)continue;
    ctx.strokeStyle=ctx.fillStyle=tint;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+u*18,y+t*18);ctx.stroke();
    ctx.fillText(label,x+u*26,y+t*26)
   }
   ctx.fillStyle='#e5f0f4';ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();ctx.restore()
  }
  function render(){
   if(disposed||!f||batching)return;
   if(frame){cancelAnimationFrame(frame);frame=0}
   const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
   if(w<2||h<2)return;
   const ratio=clamp(window.devicePixelRatio||1,1,3),dpr=Math.max(2,ratio);
   const cw=Math.round(w*ratio),ch=Math.round(h*ratio);
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
   ctx.setTransform(cw/w,0,0,ch/h,0,0);background(w,h);
   const paint=mode!=='orbit',wall=f.kind==='wall',nx=f.nx,ny=f.ny,stride=nx+1,count=f.h.length;
   const xs=f.xs,ys=f.ys,span=ys[ny],cells=Landscape.cells(f);
   const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
   const project=([x,y,z])=>[cy*x+sy*y,sp*(sy*x-cy*y)-cp*z,cp*(sy*x-cy*y)+sp*z];
   const world=[],screen=[],levels=[];
   const ceiling=Math.max(...f.h,...f.original),low=wall?Math.min(...f.h,...f.original):0;
   const topColor=wall?stone:land;
   for(let b=0;b<2;b++)for(let k=0;k<count;k++){
    const x=xs[k%stride],y=ys[Math.floor(k/stride)],d=b?0:f.h[k];
    const v=wall?[x,-d,y]:[x,y,d];
    world.push(v);screen.push(paint?[x,-y,d]:project(v));
    levels.push(wall&&ceiling===low?.5:clamp((d-low)/Math.max(1,ceiling-low),0,1))
   }
   const min=[Infinity,Infinity],max=[-Infinity,-Infinity];
   for(const v of screen)for(let j=0;j<2;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j])}
   const scale=Math.max(.001,Math.min((w-40)/Math.max(.01,max[0]-min[0]),(h-(paint?28:32))/Math.max(.01,max[1]-min[1])));
   const ox=(w-(max[0]+min[0])*scale)/2,oy=(h-(max[1]+min[1])*scale)/2;
   const place=([x,y,z])=>({x:ox+x*scale,y:oy+y*scale,z});
   const pts=screen.map(place);
   paintMap=paint?{w,h,ox,oy,scale}:null;
   if(!paint){
    const near=pts.slice(count),baseX=near.reduce((v,p)=>v+p.x,0)/count,baseY=Math.max(...near.map(p=>p.y));
    ctx.save();ctx.translate(baseX,baseY-1);ctx.scale(Math.max(2,(max[0]-min[0])*scale*.54),Math.max(4,h*.06));
    const shadow=ctx.createRadialGradient(0,0,.1,0,0,1);
    shadow.addColorStop(0,'#040b12ac');shadow.addColorStop(1,'#040b1200');
    ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore()
   }
   raster.clear(Math.ceil(w*dpr),Math.ceil(h*dpr));
   function face(ids,skirt=false){
    const [a,b,c]=ids,n=normal(world[a],world[b],world[c]);
    if(!paint&&project(n)[2]<=0)return;
    const diffuse=Math.max(0,-.48*n[0]-.47*n[1]+.74*n[2]);
    const slope=1-(wall?-n[1]:n[2]),tone=paint?.94+diffuse*.08:skirt?.62+diffuse*.24:.68+diffuse*.47;
    const avg=ids.reduce((acc,k)=>acc+levels[k],0)/ids.length;
    const corners=ids.map(k=>{
     const relief=paint?levels[k]:.67*levels[k]+.33*avg;
     const tint=skirt?color([[39,55,66],[76,92,94],[136,141,133]],k>=count?0:.42+relief*.5):color(topColor,relief);
     const rgb=tint.map((v,j)=>tone*(skirt||wall||paint?v:v+(158-j*3-v)*clamp(slope*.45,0,.5)));
     const pt=pts[k];return {x:pt.x*dpr,y:pt.y*dpr,z:pt.z,rgb}
    });
    for(let t=1;t<corners.length-1;t++)
     raster.triangle(corners[0],corners[t],corners[t+1],t===1,t===corners.length-2,paint?.22:.15)
   }
   for(const ids of cells)face(ids);
   if(!paint){
    const border=[];
    for(let i=0;i<nx;i++)border.push(i);
    for(let j=0;j<ny;j++)border.push(j*stride+nx);
    for(let i=nx;i>0;i--)border.push(ny*stride+i);
    for(let j=ny;j>0;j--)border.push(j*stride);
    border.forEach((a,k)=>{const b=border[(k+1)%border.length];face([a,a+count,b+count,b],true)});
    face([count,count+ny*stride,2*count-1,count+nx],true)
   }
   raster.display(ctx,w,h);
   if(!paint){axes(36,h-35,project);return}
   ctx.save();ctx.strokeStyle='#10233373';ctx.lineWidth=.75;ctx.beginPath();
   for(const x of xs){ctx.moveTo(ox+x*scale,oy);ctx.lineTo(ox+x*scale,oy-span*scale)}
   for(const y of ys){ctx.moveTo(ox,oy-y*scale);ctx.lineTo(ox+f.width*scale,oy-y*scale)}
   ctx.stroke();ctx.strokeStyle='#e1f6ff91';ctx.lineWidth=1;ctx.strokeRect(ox,oy-span*scale,f.width*scale,span*scale);
   const step=Math.min(f.width/nx,span/ny)*scale,dot=clamp(.115*step,1.1,2.6);
   for(let k=0;k<count;k++){
    const {x,y}=pts[k],edited=Object.hasOwn(f.edits,k);
    ctx.beginPath();ctx.arc(x,y,edited?dot+1.65:dot,0,Math.PI*2);
    ctx.fillStyle=edited?'#ffb247':'#e1f5f5';ctx.fill();ctx.strokeStyle='#162b36';ctx.lineWidth=edited?1.55:1;ctx.stroke();
    if(edited){ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fillStyle='#503623';ctx.fill()}
   }
   ctx.restore()
  }
  function target(e){
   if(!paintMap||!f)return null;
   const {w,h,ox,oy,scale}=paintMap,rect=canvas.getBoundingClientRect();
   if(!rect.width||!rect.height)return null;
   const x=(e.clientX-rect.left)*w/rect.width-ox,y=oy-(e.clientY-rect.top)*h/rect.height;
   if(x< -7||y< -7||x>f.width*scale+7||y>f.ys[f.ny]*scale+7)return null;
   function nearest(values,p){
    let i=0;while(i+1<values.length&&p>(values[i]+values[i+1])*.5)i++;return i
   }
   return [nearest(f.xs,x/scale),nearest(f.ys,y/scale)]
  }
  function hover(ij){
   if(!ij&&!hovered)return;
   cursor.style.display='none';
   if(ij&&paintMap){
    const [i,j]=ij,{ox,oy,scale}=paintMap;
    if(!cursor.parentElement&&canvas.parentElement)canvas.after(cursor);
    if(cursor.parentElement){
     const dx=f.width/f.nx*scale,dy=f.ys[f.ny]/f.ny*scale;
     const x=ox+f.xs[i]*scale,y=oy-f.ys[j]*scale,rad=radius+.5;
     Object.assign(cursor.style,{display:'block',left:canvas.offsetLeft+x+'px',top:canvas.offsetTop+y+'px',
      width:Math.max(11,rad*2*dx)+'px',height:Math.max(11,rad*2*dy)+'px',
      clipPath:'inset('+[Math.max(0,rad*dy-y),Math.max(0,x+rad*dx-paintMap.w),Math.max(0,y+rad*dy-paintMap.h),Math.max(0,rad*dx-x)].join('px ')+'px)'})
    }
   }
   hovered=ij;hooks.hover?.(ij?.[0]??null,ij?.[1]??null)
  }
  function stroke(ij){
   if(!ij){drag.last=null;hover(null);return}
   const [i,j]=ij,[a,b]=drag.last||ij,n=Math.max(1,Math.abs(i-a),Math.abs(j-b));
   let touched=false;
   batching=true;
   try{
    for(let k=1;k<=n;k++){
     const x=Math.round(a+(i-a)*k/n),y=Math.round(b+(j-b)*k/n),id=y*(f.nx+1)+x;
     if(drag.visited.has(id))continue;
     drag.visited.add(id);touched=true;hooks.dab?.(x,y)
    }
    drag.last=ij
   }finally{batching=false;if(touched)render()}
   hover(ij)
  }
  function finish(){
   if(!drag)return;
   const {id,paint}=drag;drag=null;
   if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);
   canvas.style.cursor=mode==='orbit'?'grab':'crosshair';
   if(paint)hooks.end?.()
  }
  function draw(field,brush='orbit',size=1){
   if(disposed)return;
   if(drag&&(brush!==mode||f?.kind!==field.kind||field.nx!==f?.nx||field.ny!==f?.ny))finish();
   if(f?.kind!==field.kind){yaw=field.kind==='wall'?.44:.64;pitch=field.kind==='wall'?.27:.60}
   if(mode!==brush||!drag)hover(null);
   f=field;mode=brush;radius=clamp(+size||0,0,4);
   canvas.style.cursor=mode==='orbit'?(drag?'grabbing':'grab'):'crosshair';render()
  }
  on(canvas,'pointerdown',e=>{
   if(!f||drag||e.button!==0||e.isPrimary===false)return;
   const paint=mode!=='orbit',ij=paint?target(e):null;if(paint&&!ij)return;
   e.preventDefault();
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,paint,visited:new Set(),last:null};
   try{canvas.setPointerCapture(e.pointerId)}catch{}
   if(!paint){canvas.style.cursor='grabbing';return}
   try{hooks.begin?.();stroke(ij)}catch(err){finish();throw err}
  });
  on(window,'pointermove',e=>{
   if(!drag){if(mode!=='orbit'&&e.target===canvas)hover(target(e));return}
   if(e.pointerId!==drag.id)return;
   if(!(e.buttons&1)){finish();hover(null);return}
   if(drag.paint){try{stroke(target(e))}catch(err){finish();throw err}return}
   yaw=drag.yaw+(e.clientX-drag.x)*.012;
   pitch=clamp(drag.pitch+(e.clientY-drag.y)*.009,f.kind==='wall'?-.85:.05,1.49);
   if(!frame)frame=requestAnimationFrame(render)
  });
  on(window,'pointerup',e=>{
   if(drag?.id!==e.pointerId)return;
   try{if(drag.paint)stroke(target(e))}finally{finish()}
  });
  function cancel(e){if(drag?.id===e.pointerId){finish();hover(null)}}
  on(canvas,'pointerleave',()=>hover(null));
  on(canvas,'lostpointercapture',cancel);on(window,'pointercancel',cancel);
  on(window,'blur',()=>{finish();hover(null)});
  on(document,'visibilitychange',()=>{if(document.hidden){finish();hover(null)}});
  const observer=new ResizeObserver(()=>{if(!disposed){hover(null);render()}});
  observer.observe(canvas);
  function dispose(){
   if(disposed)return;
   disposed=true;events.abort();observer.disconnect();if(frame)cancelAnimationFrame(frame);
   finish();cursor.remove();canvas.style.touchAction=originalTouch;canvas.style.cursor=originalCursor
  }
  return {draw,dispose}
 }
 return {create,buffer}
})();
