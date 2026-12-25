// UKS lighting previews. Live lights use a small per-pixel view budget. The
// compiled preview reads the geometry and RGB samples of THIS build separately.
const Light13=(()=>{
 'use strict';
 const fail=reason=>{throw Error(reason)},maxLive=16,rad=Math.PI/180;
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
 const vector=text=>String(text||'').trim().split(/\s+/).map(Number);
 const valid3=p=>p?.length===3&&p.every(Number.isFinite);
 const number=(x,def)=>x==null||x===''||!Number.isFinite(+x)?def:+x;
 function direction(k,p,targets,sun){
  const t=targets.get(k.target);
  if(t){
   const d=t.map((x,j)=>x-p[j]),len=Math.hypot(...d);
   if(len>.001)return d.map(x=>x/len)
  }
  const a=vector(k.angles),yaw=number(a[1],number(k.angle,0)),pitch=number(k.pitch,valid3(a)?-a[0]:sun?-60:-90);
  if(!k.angles&&!k.pitch&&[ -1,-2 ].includes(yaw))return [0,0,yaw===-1?1:-1];
  const c=Math.cos(rad*pitch);
  return [c*Math.cos(rad*yaw),c*Math.sin(rad*yaw),Math.sin(rad*pitch)]
 }
 function live(items){
  const targets=new Map(),lights=[];
  for(const it of items)if(it.e?.kv?.targetname&&valid3(it.g?.center))targets.set(it.e.kv.targetname,it.g.center);
  for(const it of items){
   if(!it.point||!['light','light_spot','light_environment'].includes(it.cls)||!valid3(it.g?.center))continue;
   const k=it.e?.kv||{},sun=it.cls==='light_environment',spot=it.cls==='light_spot'||!!k.target;
   if(!sun&&(+k.spawnflags&1))continue;
   const values=vector(k._light||k.light||'255 255 255 300');
   const rgb=values.length<3?[255,255,255]:values.slice(0,3).map(c=>clamp(number(c,255),0,255));
   const intensity=clamp(number(values.length===1?values[0]:values[3],values.length===3?255:300),0,20000);
   if(!intensity||!rgb.some(Boolean))continue;
   const pos=it.g.center.slice(),dir=direction(k,pos,targets,sun);
   const outer=clamp(number(k._cone,45),1,179),inner=clamp(number(k._cone2,outer*.72),0,outer-.1);
   lights.push({id:it.id,type:sun?'sun':spot?'spot':'point',pos,dir,rgb,intensity,inner,outer})
  }
  const count=lights.length,shown=Math.min(count,maxLive),uniforms={uksCount:{value:shown},uksExposure:{value:1}};
  for(const name of ['uksPoint','uksRGB','uksAxis'])uniforms[name]={value:new Float32Array(maxLive*4)};
  const state={lights,count,shown,uniforms};
  focus(state,[0,0,0]);return state
 }
 function focus(state,eye){
  if(!state||!valid3(eye))return;
  const {lights,uniforms,shown}=state;
  if(state.last&&state.lastPinned===state.pinned&&(lights.length<=maxLive||eye.every((v,i)=>Math.abs(v-state.last[i])<20)))return;
  state.last=eye.slice();state.lastPinned=state.pinned;
  // Keep the small list in order without sorting the entire map every frame.
  const picked=[];
  for(const l of lights){
   const d=state.pinned!=null&&l.id===state.pinned?-2:l.type==='sun'?-1:(eye[0]-l.pos[0])**2+(eye[1]-l.pos[1])**2+(eye[2]-l.pos[2])**2;
   if(picked.length===shown&&d>=picked[shown-1].d)continue;
   let p=picked.length;while(p&&picked[p-1].d>d)p--;
   picked.splice(p,0,{l,d});if(picked.length>shown)picked.pop()
  }
  for(const [i,{l}]of picked.entries()){
   const strength=l.type==='sun'?l.intensity/250:l.intensity/325;
   uniforms.uksPoint.value.set([...l.pos,l.type==='sun'?2:l.type==='spot'?1:0],4*i);
   uniforms.uksRGB.value.set([...l.rgb.map(c=>strength*(c/255)**1.65),Math.cos(rad*l.inner)],4*i);
   uniforms.uksAxis.value.set([...l.dir,Math.cos(rad*l.outer)],4*i)
  }
 }
 function install(m,key,vert,vbody,frag,fbody,uniforms){
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader=vert+'\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vbody);
   shader.fragmentShader=frag+'\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+fbody)
  };
  m.needsUpdate=true;return m
 }
 const varying='varying vec3 uksWorld; varying vec3 uksNormal;';
 function attach(material,state,flat=false,offset=null){
  const key=(flat?'uks-live-flat-169':'uks-live-13')+(offset?'-copy':'');
  const params=offset?{...state.uniforms,uksProbeOffset:{value:new Float32Array(offset)}}:state.uniforms;
  return install(material,key,varying+(offset?' uniform vec3 uksProbeOffset;':''),
   'uksWorld=(modelMatrix*vec4(transformed,1.)).xyz; uksNormal=mat3(modelMatrix)*normal;'+(offset?' uksWorld+=uksProbeOffset;':''),
   varying+'\nuniform float uksExposure; uniform int uksCount; uniform vec4 uksPoint[16]; uniform vec4 uksRGB[16]; uniform vec4 uksAxis[16];',
   `vec3 uksLit=vec3(.068,.076,.09);
    vec3 uksN=uksNormal*inversesqrt(max(dot(uksNormal,uksNormal),1.e-12));
    for(int i=0;i<16;i++){
     if(i>=uksCount)break;
     vec4 pt=uksPoint[i],axis=uksAxis[i],rgb=uksRGB[i];
     vec3 delta=pt.xyz-uksWorld;
     float d2=max(dot(delta,delta),.001);
     vec3 L=delta*inversesqrt(d2);
     float att=1.55/(1.+d2/51000.);
     if(pt.w>1.5){ L=-axis.xyz; att=1.; }
     else if(pt.w>.5){ att*=smoothstep(axis.w,rgb.w,dot(-L,axis.xyz)); }
     uksLit+=rgb.xyz*att*${flat?'0.8':'max(dot(uksN,L),0.)'};
    }
    diffuseColor.rgb*=uksExposure*uksLit/(1.+uksLit*.22);`,params)
 }
 // GoldSrc does not provide a separate per-MDL lightmap. Keep brightness
 // anchored to the point underneath the origin and use a mild normal response
 // for readability. This shader never changes a mesh's texture or alpha.
 function attachModel(material,probe,flat=false){
  const normal='varying vec3 uksStudioNormal;';
  return install(material,flat?'uks-mdl-flat-169':'uks-mdl-169',normal,
   'uksStudioNormal=mat3(modelMatrix)*normal;',
   normal+' uniform vec3 uksModelRGB;',
   flat?'diffuseColor.rgb*=uksModelRGB;':
    'float uksUp=uksStudioNormal.z*inversesqrt(max(dot(uksStudioNormal,uksStudioNormal),1.e-12)); diffuseColor.rgb*=uksModelRGB*(.9+.24*uksUp);',
   {uksModelRGB:{value:new Float32Array(ModelLight169.tint(probe))}})
 }
 function attachBaked(material,atlas){
  return install(material,'uks-baked-13','attribute vec2 uksLightUV; varying vec2 uksSample;',
   'uksSample=uksLightUV;','uniform sampler2D uksAtlas; varying vec2 uksSample;',
   'diffuseColor.rgb*=pow(texture2D(uksAtlas,uksSample).rgb*(255./188.),vec3(1.8));',{uksAtlas:{value:atlas}})
 }
 function exposure(state,factor){state.uniforms.uksExposure.value=clamp(number(factor,1),.25,3)}
 // Each face gets a one-texel gutter so bilinear sampling remains within that
 // face. The first two rows are reserved for faces that have no light samples.
 function layout(rects){
  const order=rects.slice().sort((a,b)=>b.h-a.h||b.w-a.w);
  const area=order.reduce((n,r)=>n+(r.w+2)*(r.h+2),0);
  if(area>16777216)fail('光照图集过大，请减小测试范围。');
  let width=64;
  while(width<Math.sqrt(area)&&width<4096)width*=2;
  for(;width<=4096;width*=2){
   let x=0,y=2,row=0,ok=true;
   for(const r of order){
    const w=r.w+2,h=r.h+2;
    if(w>width){ok=false;break}
    if(x+w>width){x=0;y+=row;row=0}
    r.x=x+1;r.y=y+1;x+=w;row=Math.max(row,h)
   }
   if(ok&&y+row<=4096)return [width,y+row]
  }
  fail('光照图集超出 4096 × 4096，请减小测试范围。')
 }
 function baked(input){
  const b=input instanceof ArrayBuffer?new Uint8Array(input):input;
  if(!(b instanceof Uint8Array)||b.length<124||b.length>134217728)fail('需要有效的 BSP v30，大小不超过 128 MiB。');
  const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),int=i=>dv.getInt32(i,true),u16=i=>dv.getUint16(i,true);
  const f32=i=>{const x=dv.getFloat32(i,true);if(!Number.isFinite(x)||Math.abs(x)>1e8)fail('BSP 顶点或纹理轴无效。');return x};
  if(int(0)!==30)fail('编译光照只支持 GoldSrc BSP v30。');
  const lumps=Array.from({length:15},(_,i)=>{
   const start=int(4+i*8),size=int(8+i*8);
   if(start<0||size<0||size&&start<124||start+size>b.length)fail('BSP 数据段超出范围。');
   return {start,size}
  });
  const span=(n,offset,len)=>{
   if(offset<0||len<0||offset+len>lumps[n].size)fail('BSP 第 '+n+' 段引用越界。');
   return lumps[n].start+offset
  };
  const record=(n,i,step)=>span(n,i*step,step);
  for(const [n,step]of [[1,20],[3,12],[6,40],[7,20],[12,4],[13,4],[14,64]])
   if(lumps[n].size%step)fail('BSP 的几何数据不完整。');
  if(!lumps[8].size)fail('这次编译没有光照数据，请启用 RAD 后重新编译。');
  const faces=lumps[7].size/20,modelCount=lumps[14].size/64;
  if(!modelCount||modelCount>8192||!faces||faces>131072||lumps[0].size>16777216)fail('BSP 面或实体数量异常。');
  const text=(n,off,size)=>{
   const a=span(n,off,size);
   return new TextDecoder('latin1').decode(b.subarray(a,a+size)).split('\0',1)[0]
  };
  const {brushes:entities,models,skipped:skippedModels}=ModelLight169.entities(text(0,0,lumps[0].size));
  const nt=int(span(2,0,4));
  if(nt<1||nt>65536)fail('BSP 纹理数量异常。');
  span(2,4,nt*4);
  const textures=new Map();
  function texture(index){
   if(index<0||index>=nt)fail('BSP 纹理索引越界。');
   if(!textures.has(index)){
    const off=int(span(2,4+index*4,4));
    if(off<4+nt*4)fail('编译结果缺失纹理，请检查配套 WAD。');
    const base=span(2,off,40),name=text(2,off,16).toUpperCase(),w=int(base+16),h=int(base+20);
    if(!name||w<=0||h<=0||w>8192||h>8192)fail('BSP 纹理尺寸或名称无效。');
    textures.set(index,{name,w,h})
   }
   return textures.get(index)
  }
  const rows=[],rects=[],batches=new Map(),seen=new Uint8Array(faces);
  let edges=0,styles=0;
  for(let model=0;model<modelCount;model++){
   const m=record(14,model,64),begin=int(m+56),amount=int(m+60);
   if(begin<0||amount<0||begin+amount>faces)fail('BSP 子模型面索引越界。');
   const kv=entities.get(model)||{},cls=model?kv.classname||'func_wall':'worldspawn';
   const origin=vector(kv.origin),offset=model&&valid3(origin)&&origin.every(x=>Math.abs(x)<=65536)?origin:[0,0,0];
   if(/^trigger_|^func_(?:ladder|buyzone|bomb_target|hostage_rescue|vip_safetyzone|escapezone)$/.test(cls))continue;
   for(let i=begin;i<begin+amount;i++){
    if(seen[i])fail('BSP 模型重复引用同一组面。');seen[i]=1;
    const f=record(7,i,20),start=int(f+4),n=u16(f+8),ti=record(6,u16(f+10),40);
    if(n<3||n>1024||(edges+=n)>550000)fail('BSP 面边数异常或过多。');
    span(13,start*4,n*4);
    const tex=texture(int(ti+32)),name=tex.name;
    if(/^(?:SKY|CLIP|AAATRIGGER|NULL|ORIGIN|HINT|SKIP|BEVEL|BOUNDINGBOX)$/.test(name))continue;
    const axis=Array.from({length:8},(_,j)=>f32(ti+4*j));
    const plane=record(1,u16(f),20),sign=u16(f+2)?-1:1;
    const normal=[0,4,8].map(j=>sign*f32(plane+j));
    let loS=Infinity,loT=Infinity,hiS=-Infinity,hiT=-Infinity;
    const pts=[];
    for(let j=0;j<n;j++){
     const e=int(record(13,start+j,4)),edge=record(12,Math.abs(e),4);
     const v=record(3,u16(edge+(e<0?2:0)),12);
     const x=f32(v),y=f32(v+4),z=f32(v+8);
     // GoldSrc stores the projected coordinates as floats before computing
     // 16-unit extents. A double rounding tail can otherwise add an entire row
     // to an exactly aligned face and cause an out-of-bounds lightmap read.
     const s=Math.fround(x*axis[0]+y*axis[1]+z*axis[2]+axis[3]);
     const t=Math.fround(x*axis[4]+y*axis[5]+z*axis[6]+axis[7]);
     if(Math.max(Math.abs(s),Math.abs(t))>1e9)fail('BSP 纹理坐标超出可预览范围。');
     loS=Math.min(loS,s);hiS=Math.max(hiS,s);loT=Math.min(loT,t);hiT=Math.max(hiT,t);
     pts.push([x+offset[0],y+offset[1],z+offset[2],s,t])
    }
    // BSP surfedges are ordered per side. Compare the polygon winding with the
    // face plane so one-sided rendering works looking both into and out of a room.
    for(let j=1;j<n-1;j++){
     const a=pts[0],b=pts[j],c=pts[j+1];
     const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
     const det=(uy*vz-uz*vy)*normal[0]+(uz*vx-ux*vz)*normal[1]+(ux*vy-uy*vx)*normal[2];
     if(Math.abs(det)>1e-8){if(det<0)pts.reverse();break}
    }
    const off=int(f+16);let rect=null;
    if(off< -1)fail('BSP 光照起始位置无效。');
    // VHLT can keep an empty style list at the next face's offset for a
    // fully dark surface. Don't borrow that next face's RGB samples.
    const dark=off!==-1&&b[f+12]===255;
    if(dark)span(8,off,0);
    if(off!==-1&&!dark){
     const startS=Math.floor(loS/16),startT=Math.floor(loT/16);
     const w=Math.ceil(hiS/16)-startS+1,h=Math.ceil(hiT/16)-startT+1;
     if(w>4094||h>4094)fail('单面的光照范围过大，请检查贴图比例。');
     let layers=0,layer=0;
     while(layers<4&&b[f+12+layers]!==255){
      if(!b[f+12+layers])layer=layers;
      layers++
     }
     if(layers>1||b[f+12]!==0)styles++;
     const addr=span(8,off,w*h*3*layers)+layer*w*h*3;
     rect={startS,startT,w,h,addr};rects.push(rect)
    }
    const key=model+'|'+name;
    let group=batches.get(key);
    if(!group){group={model,cls,kv,name,count:0};batches.set(key,group)}
    group.count+=3*(n-2);
    rows.push({group,tex,rect,pts,dark})
   }
  }
  if(!rects.length)fail('没有可显示的烘焙光照面。请先运行 RAD。');
  const [width,height]=layout(rects),pixels=new Uint8Array(width*height*4);
  pixels.set([188,188,188,255,0,0,0,255]);
  for(const r of rects){
   for(let y=-1;y<=r.h;y++){
    const py=r.addr+3*r.w*clamp(y,0,r.h-1);
    let dst=((r.y+y)*width+r.x-1)*4;
    for(let x=-1;x<=r.w;x++){
     const p=py+3*clamp(x,0,r.w-1);
     pixels[dst++]=b[p];pixels[dst++]=b[p+1];pixels[dst++]=b[p+2];pixels[dst++]=255
    }
   }
  }
  const groups=[...batches.values()];
  for(const g of groups){
   g.vs=new Float32Array(g.count*3);g.uv=new Float32Array(g.count*2);g.uv1=new Float32Array(g.count*2);g.count=0
  }
  for(const {group:g,pts,tex,rect:r,dark}of rows){
   for(let j=1;j<pts.length-1;j++)for(const p of [pts[0],pts[j],pts[j+1]]){
    const k=g.count++,s=p[3],t=p[4];
    g.vs[k*3]=p[0];g.vs[k*3+1]=p[1];g.vs[k*3+2]=p[2];
    g.uv[2*k]=s/tex.w;g.uv[2*k+1]=1-t/tex.h;
    g.uv1[2*k]=((r?r.x+s/16-r.startS:dark?1:0)+.5)/width;
    g.uv1[2*k+1]=((r?r.y+t/16-r.startT:0)+.5)/height
   }
  }
  ModelLight169.sample(models,rows,b);
  return {width,height,pixels,groups,faces:rows.length,lit:rects.length,styles,models,skippedModels}
 }
 return {live,focus,attach,attachBaked,attachModel,baked,exposure}
})();
