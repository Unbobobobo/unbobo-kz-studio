// Replacement materials for the public LIDU sample. All pixels and palettes
// come from UKS's own procedural textures. The original WAD is never read.
const LiduMaterials=(()=>{
 'use strict';
 const recipes=[
  ['KB_SIDE',128,128,['-0BABFL','-1BABFL','-2BABFL']],
  ['KB_TILE',128,128,['-0BABTECH8B','-1BABTECH8B','-2BABTECH8B']],
  ['SL_PAD',64,64,['+0C1A4_SWTCH5','+AC1A4_SWTCH5']],
  ['KB_ROCK',256,256,['SG_GROUND02','SG_GROUND04','SG_GROUND07','SG_GROUND10','SG_GROUND13','SG_GROUND14']],
  ['KB_ROCK',128,128,['OUT_PAV3','SG_WALL13']],
  ['KB_SIDE',256,256,['SG_WALL04','SG_WALL15','SG_WALL16','SG_WALL31','SG_WALL32']],
  ['KB_SIDE',256,128,['SG_WALL33','SG_WALL34']],
  ['SL_WALL',256,160,['C1A0_LABW3']],
  ['SL_WALL',160,128,['C1A1_W1B1']],
  ['KB_TILE',128,128,['C1A3FLOOR02']],
  ['SL_EDGE',32,32,['STRIPES1']],
  ['KB_TRIM',256,32,['SG_LIGHT02']],
  ['SL_CASE',64,64,['LIDU']],
  ['NULL',16,16,['SKY']]
 ];
 function texture(source,name,width,height,shade){
  const pixels=width*height*85/64;
  const bytes=new Uint8Array(40+pixels+772),view=new DataView(bytes.buffer);
  const input=new DataView(source.bytes.buffer,source.bytes.byteOffset,source.bytes.byteLength);
  bytes.set(new TextEncoder().encode(name));
  view.setUint32(16,width,true);view.setUint32(20,height,true);
  let at=40;
  for(let level=0;level<4;level++){
   const w=width>>level,h=height>>level,sw=source.w>>level,sh=source.h>>level;
   const offset=input.getUint32(24+4*level,true);
   view.setUint32(24+4*level,at,true);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sample=Math.floor(y*sh/h)*sw+Math.floor(x*sw/w);
    bytes[at++]=source.bytes[offset+sample];
   }
  }
  const palette=input.getUint32(36,true)+source.w*source.h/64+2;
  view.setUint16(at,256,true);at+=2;
  for(let i=0;i<768;i++)bytes[at+i]=Math.max(0,Math.min(255,source.bytes[palette+i]+shade));
  return {name,w:width,h:height,bytes};
 }
 function create(procedural){
  const byName=new Map(procedural.map(t=>[t.name,t]));
  return recipes.flatMap(([source,width,height,names])=>
   names.map((name,i)=>texture(byName.get(source),name,width,height,i?6+i*8:0))
  );
 }
 return {create};
})();
