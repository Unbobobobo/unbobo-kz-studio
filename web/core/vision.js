// Offline reference-image tracing. Geometry is built only from the image
// pixels and the caller's parameters. The canvas and MAP share normalized
// top-left coordinates until the final +Y-up conversion in make().
const Vision=(()=>{
 'use strict';
 const B=Build,I=IO,limit=2048,regionLimit=256;
 const fail=message=>{throw Error(message)};
 const integer=(n,min,max,label)=>{
  if(!Number.isInteger(n)||n<min||n>max)fail(label+'应为 '+min+' 到 '+max+' 之间的整数。');
  return n
 };
 const modes=['plan','markers','height'];
 function pixels(image){
  const {width:w,height:h,data}=image||{};
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096||w*h>4194304||
     !ArrayBuffer.isView(data)||data.BYTES_PER_ELEMENT!==1||data.length!==w*h*4)
   fail('参考图像素数据无效或尺寸过大，请缩小图片后再试。');
  return {w,h,data}
 }
 const luma=(r,g,b)=>(54*r+183*g+19*b+128)>>8;
 const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
 // Weighted 4-bit color histogram. Combine neighbouring bins so JPEG
 // noise does not take every swatch. Transparent pixels never add black.
 function swatches(hist){
  const colors=hist.filter(Boolean).sort((a,b)=>b[3]-a[3]);
  if(!colors.length)fail('图片完全透明，请选择有内容的图片。');
  const result=[];
  for(const [r,g,b,n] of colors){
   const c=[r,g,b].map(x=>Math.round(x/n));
   if(result.every(other=>dist(c,other)>=36**2))result.push(c);
   if(result.length===6)break
  }
  return result
 }
 function sampleImage(data,w,h,mode,threshold,invert){
  const field=mode==='height',markers=mode==='markers';
  const hist=new Array(4096),labels=field?null:new Uint16Array(w*h);
  for(let i=0,p=0;i<w*h;i++,p+=4){
   const alpha=data[p+3];
   if(alpha<32)continue;
   const r=data[p],g=data[p+1],b=data[p+2],key=((r>>4)<<8)|((g>>4)<<4)|(b>>4);
   const bin=hist[key]||(hist[key]=[0,0,0,0]);
   bin[0]+=r*alpha;bin[1]+=g*alpha;bin[2]+=b*alpha;bin[3]+=alpha;
   if(field)continue;
   const value=luma(r,g,b);
   if(markers?r>=threshold&&r-Math.max(g,b)>=Math.max(36,r*.24):invert?value>=threshold:value<=threshold)labels[i]=65535
  }
  return {labels,palette:swatches(hist)}
 }
 // Components are labelled at the actual input resolution, so the small
 // region filter is a pixel count, independent of the later Brush grid.
 function components(labels,data,w,h,minArea){
  const queue=new Uint32Array(w*h),regions=[];
  for(let i=0;i<labels.length;i++){
   if(labels[i]!==65535)continue;
   let n=1,id=regions.length+1,left=w,top=h,right=0,bottom=0,sx=0,sy=0,r=0,g=0,b=0;
   labels[i]=id;queue[0]=i;
   for(let k=0;k<n;k++){
    const p=queue[k],x=p%w,y=(p/w)|0;
    left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);
    sx+=x;sy+=y;r+=data[4*p];g+=data[4*p+1];b+=data[4*p+2];
    const x0=Math.max(0,x-1),x1=Math.min(w-1,x+1),y1=Math.min(h-1,y+1);
    for(let row=Math.max(0,y-1);row<=y1;row++){
     for(let q=row*w+x0,end=row*w+x1;q<=end;q++)if(labels[q]===65535){
      labels[q]=id;queue[n++]=q
     }
    }
   }
   if(n<minArea){for(let k=0;k<n;k++)labels[queue[k]]=0;continue}
   if(id>regionLimit)fail('超过 256 个独立区域，请提高最小面积或简化底图。');
   regions.push({x:left/w,y:top/h,w:(right-left)/w,h:(bottom-top)/h,cx:(sx/n+.5)/w,cy:(sy/n+.5)/h,
    area:n,rgb:[r,g,b].map(v=>Math.round(v/n))})
  }
  return regions
 }
 // Merge identical horizontal spans across scan lines. Runs from different
 // connected regions are never joined. Gaps and courtyards remain unfilled.
 function runs(labels,w,h,cap){
  const prev=new Array(w),rects=[];
  for(let y=0;y<h;y++){
   let x=0;
   while(x<w){
    const id=labels[y*w+x],start=x++;
    if(!id)continue;
    while(x<w&&labels[y*w+x]===id)x++;
    const last=prev[start];
    if(last&&last.id===id&&last.right===x&&last.bottom===y)last.bottom++;
    else{
     if(rects.length>=cap)return null;
     const rect={id,left:start,right:x,top:y,bottom:y+1};
     rects.push(rect);prev[start]=rect
    }
   }
  }
  return rects
 }
 function gridSize(w,h,detail){
  const scale=Math.min(1,detail/Math.max(w,h));
  return {nx:Math.max(1,Math.round(w*scale)),ny:Math.max(1,Math.round(h*scale))}
 }
 function floorplan(labels,w,h,regions,detail){
  if(!regions.length)return [];
  // Retain exact edges of clean orthogonal drawings. Trace busy silhouettes
  // on a shared grid instead of creating one tiny Brush per source pixel.
  let rects=runs(labels,w,h,Math.min(limit,Math.max(8,regions.length*Math.ceil(detail*.75))));
  let gx=w,gy=h;
  if(!rects){
   const {nx,ny}=gridSize(w,h,detail*4),map=new Uint16Array(nx*ny);
   const counts=new Uint32Array(regions.length+1),touched=new Uint16Array(regions.length);
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const left=Math.floor(i*w/nx),right=Math.floor((i+1)*w/nx),top=Math.floor(j*h/ny),bottom=Math.floor((j+1)*h/ny);
    let best=0,used=0;
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
     const id=labels[y*w+x];if(!id)continue;
     if(!counts[id])touched[used++]=id;
     if(++counts[id]>counts[best])best=id
    }
    // A stroke just one pixel wide crossing a tile should remain visible.
    const dx=right-left,dy=bottom-top;
    if(best&&counts[best]>=Math.min(dx*dy*.35,Math.min(dx,dy)*.8))map[j*nx+i]=best;
    for(let k=0;k<used;k++)counts[touched[k]]=0
   }
   rects=runs(map,nx,ny,limit);
   if(!rects)fail('轮廓过于复杂，请降低精细度或提高最小面积。');
   gx=nx;gy=ny
  }
  for(const r of regions)r.rects=[];
  for(const {id,left,right,top,bottom} of rects)regions[id-1].rects.push({
   x:left/gx,y:top/gy,w:(right-left)/gx,h:(bottom-top)/gy
  });
  return regions.filter(r=>r.rects.length)
 }
 // Each node is an area sample around the corresponding grid intersection.
 // Edge samples use only the actual image, with no wrapping or edge seams.
 function elevation(data,w,h,detail,invert){
  const {nx,ny}=gridSize(w,h,detail),values=[];
  const span=(i,n,d)=>{
   const a=Math.max(0,Math.round((i-.5)*d/n)),b=Math.min(d,Math.round((i+.5)*d/n));
   return a<b?[a,b]:[Math.min(a,d-1),Math.min(a,d-1)+1]
  };
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
   const [l,r]=span(x,nx,w),[t,b]=span(y,ny,h);
   let sum=0;
   for(let j=t;j<b;j++)for(let i=l;i<r;i++){
    const p=(j*w+i)*4,v=luma(data[p],data[p+1],data[p+2]);
    sum+=(invert?255-v:v)*data[p+3]
   }
   values.push(sum/(65025*(r-l)*(b-t)))
  }
  return {nx,ny,values}
 }
 function compare(order){
  if(!['x','y','-x','-y'].includes(order))fail('请选择红点排列方向。');
  const x=order.endsWith('x'),sign=order[0]==='-'?-1:1;
  return (a,b)=>x?sign*(a.cx-b.cx)||a.cy-b.cy:sign*(a.cy-b.cy)||a.cx-b.cx
 }
 function analyze(image,options={}){
  const {w,h,data}=pixels(image);
  const {mode='plan',threshold=144,invert=false,detail=16,minArea=12,order='x'}=options;
  if(!modes.includes(mode)||typeof invert!=='boolean')fail('请选择识别方式及亮暗方向。');
  integer(threshold,0,255,'识别阈值');integer(detail,8,32,'精细度');integer(minArea,1,100,'最小面积');
  const {labels,palette}=sampleImage(data,w,h,mode,threshold,invert);
  const result={mode,width:w,height:h,palette,regions:[],grid:null,order};
  if(mode==='height')result.grid=elevation(data,w,h,detail,invert);
  else{
   const list=components(labels,data,w,h,minArea);
   result.regions=mode==='markers'?list.sort(compare(order)):floorplan(labels,w,h,list,detail)
  }
  return result
 }
 function inBounds(p){
  if(p.some(x=>!Number.isInteger(x)||Math.abs(x)>4095))fail('参考图生成的固体超出 ±4095 u，请减小图宽、高度或调整起点。');
  return p
 }
 function relief(grid,width,depth,height,left,top,z,mat){
  const {nx,ny,values}=grid||{};
  integer(nx,1,32,'横向网格');integer(ny,1,32,'纵向网格');
  if(values?.length!==(nx+1)*(ny+1)||values.some(v=>!Number.isFinite(v)||v<0||v>1))fail('高度图采样点无效，请重新识别。');
  if(width<nx||depth<ny)fail('高度图的网格太密，请增大图宽或降低精细度。');
  const axis=(n,d)=>Array.from({length:n+1},(_,i)=>Math.round(i*d/n));
  const xs=axis(nx,width),ys=axis(ny,depth),h=[],base=[],surface=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const value=values[(ny-j)*(nx+1)+i],dz=4+Math.round((height-4)*value);
   const x=left+xs[i],y=top-depth+ys[j];
   h.push(dz);base.push(inBounds([x,y,z]));surface.push(inBounds([x,y,z+dz]))
  }
  // Share integer corners and one UV projection across the whole surface.
  const uv=[1,0,0,0,0,-1,0,0,0,1,1];
  return Landscape.cells({nx,ny,xs,ys,h}).map(ids=>{
   const [a,b,c]=ids;
   const lines=[I.line([surface[a],surface[c],surface[b]],mat,uv),I.line([base[a],base[b],base[c]],mat)];
   ids.forEach((k,j)=>lines.push(I.line([base[k],surface[k],surface[ids[(j+1)%ids.length]]],mat)));
   return lines
  })
 }
 function make(analysis,options={},selection=[],mat='KB_ROCK'){
  const {mode,regions,width:pw,height:ph}=analysis||{};
  if(!modes.includes(mode)||!(pw>0&&ph>0)||!Array.isArray(regions)||regions.length>regionLimit)fail('请先识别有效的参考图。');
  const {width=1024,height=mode==='markers'?24:128,level=0,step=0,markerSize=64,exclude=[],materials=[],order=analysis.order||'x'}=options;
  integer(width,128,4096,'整图宽度');integer(height,8,1024,mode==='markers'?'跳台厚度':'生成高度');
  integer(level,-4095,4095,'起面高度');
  if(!Array.isArray(exclude)&&!(exclude instanceof Set))fail('选区排除列表无效。');
  const skip=new Set(exclude);
  for(const n of skip)integer(n,0,regions.length-1,'区域编号');
  const depth=Math.round(width*ph/pw);
  if(!Number.isSafeInteger(depth)||depth<1)fail('参考图比例过窄，请增大宽度或裁剪图片。');
  const bb=B.bounds(selection),center=selection.length?[bb.center[0],bb.center[1],bb.hi[2]].map(Math.round):[0,0,level];
  const left=center[0]-Math.round(width/2),top=center[1]+Math.round(depth/2),z=center[2];
  const X=t=>left+Math.round(t*width+1e-8),Y=t=>top-Math.round(t*depth+1e-8);
  let blocks=[];
  const box=(lo,hi,texture,base=texture)=>{
   inBounds(lo);inBounds(hi);
   if(hi.some((n,i)=>n<=lo[i]))fail('识别出的线条小于 1 u。请增大图宽、降低精细度或排除过细的区域。');
   if(blocks.length>=limit)fail('图形超过 2048 个 Brush，请降低精细度后再试。');
   blocks.push(B.block(lo,hi,I.material(base),I.material(texture)))
  };
  if(mode==='height')blocks=relief(analysis.grid,width,depth,height,left,top,z,I.material(mat));
  else{
   const included=regions.map((r,index)=>({r,index})).filter(({index})=>!skip.has(index));
   if(!included.length)fail(regions.length?'请至少保留一个区域。':mode==='markers'?'没有识别到红点，请调低阈值或减小最小面积。':'未找到可用轮廓，请调整阈值、反转明暗或减小最小面积。');
   if(mode==='markers'){
    integer(step,-128,128,'每台升降');integer(markerSize,16,256,'跳台边长');
    const sort=compare(order),placed=[];
    included.sort((a,b)=>sort(a.r,b.r));
    for(const {r,index} of included){
     const x=X(r.cx)-Math.round(markerSize/2),y=Y(r.cy)-Math.round(markerSize/2),bottom=z+placed.length*step;
     if(placed.some(a=>Math.abs(a[0]-x)<markerSize&&Math.abs(a[1]-y)<markerSize&&Math.abs(a[2]-bottom)<height))
      fail('第 '+(placed.length+1)+' 个跳台与其他跳台重叠。请减小边长、增大图宽或排除邻近红点。');
     box([x,y,bottom],[x+markerSize,y+markerSize,bottom+height],materials[index]||mat,'KB_SIDE');
     placed.push([x,y,bottom])
    }
   }else{
    for(const {r,index} of included){
     if(!Array.isArray(r.rects)||!r.rects.length)fail('轮廓数据已失效，请重新识别。');
     for(const a of r.rects)box([X(a.x),Y(a.y+a.h),z],[X(a.x+a.w),Y(a.y),z+height],materials[index]||mat)
    }
   }
  }
  const items=B.flatten([{kv:{classname:'worldspawn'},solids:blocks}]);
  if(!items.length||items.some(it=>it.g.fs.some(f=>f.poly.length<3||!Advanced.validAxes(f.axes,f.n))))fail('生成了无效几何面，请调整尺寸后再试。');
  // The editor's plane intersection tolerance can add spurious vertices to
  // near-vertical caps. Reject any prism that did not reconstruct exactly.
  if(mode==='height'&&items.some(({g})=>g.fs.some((face,j)=>face.poly.length!==(j<2?g.fs.length-2:4))))
   fail('局部高差过大，无法稳定生成地形。请降低高度或精细度，或增大图宽。');
  const label={plan:'俯视轮廓',markers:'红点跳台',height:'灰度地形'}[mode];
  const size=B.bounds(items).size.map(n=>+n.toFixed(3)).join(' × ');
  return {blocks,items,desc:label+' · '+blocks.length+' 个 Brush · '+size+' u'}
 }
 return {analyze,make}
})();
