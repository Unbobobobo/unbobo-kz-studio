// Wavefront mesh export uses the same convex brush faces as the 3D view.
const OBJExport=(()=>{
 'use strict';

 const {dot}=SolidKit;
 const helperTextures=new Set([
  'NULL','CLIP','CLIPHULL1','CLIPHULL2','CLIPHULL3','AAATRIGGER','SKY','ORIGIN',
  'HINT','SKIP','SOLIDHINT','BEVEL','BEVELBRUSH','BOUNDINGBOX'
 ]);
 const helperEntities=/^(?:trigger_.*|func_buyzone|func_bomb_target|func_hostage_rescue|func_vip_safetyzone|func_escapezone|func_monsterclip)$/i;
 const reserved=/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
 const noFaces='地图没有可导出的固体表面。';
 const identifier=(value,fallback,limit)=>String(value??'').trim().replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,limit)||fallback;
 function fileStem(value){
  const stem=identifier(value,'uks_map',45);
  return reserved.test(stem)?'uks_'+stem:stem
 }
 function number(value){
  if(!Number.isFinite(value))throw Error('OBJ 导出遇到无效的坐标或 UV。');
  return String(+value.toFixed(6))
 }
 const tuple=values=>values.map(number).join(' ');

 function averageColor(texture,masked){
  if(!texture)return [.65,.65,.65];
  const {bytes,w,h}=texture;
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const offset=data.getUint32(24,true);
  const palette=data.getUint32(36,true)+w*h/64+2;
  const stride=Math.max(1,Math.ceil(w*h/4096));
  const rgb=[0,0,0];
  let count=0;
  for(let i=0;i<w*h;i+=stride){
   const index=bytes[offset+i];
   if(masked&&index===255)continue;
   for(let channel=0;channel<3;channel++)rgb[channel]+=bytes[palette+index*3+channel];
   count++
  }
  return count?rgb.map(x=>x/(count*255)):[.65,.65,.65]
 }

 function rgba(texture,masked){
  const pixels=Studio.textureRGBA(texture);
  if(masked){
   const {bytes,w,h}=texture;
   const offset=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(24,true);
   for(let i=0;i<w*h;i++)if(bytes[offset+i]===255)pixels[i*4+3]=0
  }
  return pixels
 }

 function build(items,lookup,{baseName,includeImages=false}={}){
  const name=fileStem(baseName);
  const obj=['# Unbobo KZ Studio OBJ export, Z up, map units','mtllib '+name+'.mtl','s off'];
  const mtl=['# Unbobo KZ Studio MTL export'];
  const materials=new Map(),materialIDs=new Set(),images=[];
  let vertex=0,uv=0,normal=0,faceCount=0,missingCount=0;
  function materialFor(source){
   if(!materials.has(source)){
    // Stable names for usemtl and safe, case-insensitively distinct PNG paths.
    const preferred=identifier(source,'MATERIAL',64);
    let id=preferred;
    for(let i=2;materialIDs.has(id.toLowerCase());i++)id=preferred+'_'+i;
    materialIDs.add(id.toLowerCase());
    const texture=lookup(source);
    const masked=source.startsWith('{');
    const image=texture&&includeImages?'textures/tex_'+id+'.png':'';
    const rgb=image?[1,1,1]:averageColor(texture,masked);
    mtl.push('', 'newmtl '+id, 'Ka 0 0 0', 'Kd '+tuple(rgb), 'Ks 0 0 0', 'd 1', 'illum 1');
    if(image){
     mtl.push('map_Kd '+image);
     if(masked)mtl.push('map_d -imfchan m '+image);
     images.push({image,texture,masked})
    }
    if(!texture)missingCount++;
    materials.set(source,{id,width:texture?.w||128,height:texture?.h||128})
   }
   return materials.get(source)
  }
  for(const item of items){
   if(item.point||helperEntities.test(item.cls))continue;
   const faces=item.g.fs.filter(face=>face.poly.length>=3&&!helperTextures.has(face.tex)&&face.tex!==Studio.MARK);
   if(!faces.length)continue;
   const owner=identifier(item.cls,'worldspawn',60)+'_'+item.ei;
   obj.push('o '+owner+'_brush_'+(item.id+1),'g '+owner);
   // Weld brush corners without sharing UVs across faces or merging brushes.
   const corners=new Map();
   let assigned='';
   for(const face of faces){
    const {id,width,height}=materialFor(face.tex);
    if(id!==assigned){obj.push('usemtl '+id);assigned=id}
    obj.push('vn '+tuple(face.n));
    normal++;
    const a=face.axes,u=a.slice(0,3),v=a.slice(4,7);
    const indices=[];
    // Studio.brush orders each face around its outward normal.
    for(const pos of face.poly){
     const key=tuple(pos);
     if(!corners.has(key)){corners.set(key,++vertex);obj.push('v '+key)}
     const texcoord=[(dot(pos,u)/a[9]+a[3])/width,1-(dot(pos,v)/a[10]+a[7])/height];
     obj.push('vt '+tuple(texcoord));
     indices.push(corners.get(key)+'/'+(++uv)+'/'+normal)
    }
    obj.push('f '+indices.join(' '));
    faceCount++
   }
  }
  if(!faceCount)throw Error(noFaces);
  return {obj:obj.join('\n')+'\n',mtl:mtl.join('\n')+'\n',images,faceCount,materialCount:materials.size,missingCount}
 }
 return {build,fileStem,rgba}
})();
