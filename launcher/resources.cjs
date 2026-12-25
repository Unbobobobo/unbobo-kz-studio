'use strict';
// Run with Node.js 22.2+ via "node launcher/resources.cjs". This script uses
// the editor's own four polygon paths. No image libraries or SDK are required.
// Link the launcher as a Go package, so the linker includes its .syso file.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const base=path.resolve(__dirname,'..'),cat=a=>Buffer.concat(a),zero=n=>Buffer.alloc(n);
const u16=x=>{const b=zero(2);b.writeUInt16LE(x);return b};
const u32=x=>{const b=zero(4);b.writeUInt32LE(x);return b};
const be=x=>{const b=zero(4);b.writeUInt32BE(x);return b};
const pad=b=>cat([b,zero((-b.length)&3)]);
const {productName:brand,version:release,edition=''}=require('../desktop/package.json');
// The visible release is major.minor. PE resources and assembly manifests
// require a four-part version with each component fitting in a WORD.
if(typeof release!=='string'||!/^\d+\.\d+$/.test(release))throw Error('UKS 版本号应为 X.X。');
const parts=[...release.split('.').map(Number),0,0];
if(parts.some(n=>!Number.isInteger(n)||n<0||n>65535))throw Error('UKS 版本号每段数字应在 0–65535 之间。');
const version=parts.join('.');
const [ms,ls]=[parts[0]*65536+parts[1],parts[2]*65536+parts[3]];
const workbench=fs.readFileSync(path.join(base,'web','ui','workbench.html'),'utf8');
const logo=workbench.match(/class="word rowb"[^>]*><svg viewBox="0 0 36 36">(.+?)<\/svg>/)?.[1];
if(!logo)throw Error('UKS logo not found');
const shapes=[];
for(const [,d,hex] of logo.matchAll(/<path d="([MZ\d .]+)" fill="#([a-f0-9]{6})"\/>/gi)){
 for(const item of d.split('Z').filter(Boolean)){
  const coords=item.slice(1).trim().split(/\s+/).map(Number),p=[];
  for(let i=0;i<coords.length;i+=2)p.push([coords[i],coords[i+1]]);
  shapes.push({p,rgb:hex.match(/../g).map(n=>parseInt(n,16))})
 }
}
if(shapes.length!==6)throw Error('Expected six UKS step faces');
function inside(p,x,y){
 let on=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])on=!on
 }
 return on
}
function raster(n){
 const data=zero(n*n*4),samples=n<64?12:6;
 for(let row=0;row<n;row++)for(let col=0;col<n;col++){
  let red=0,green=0,blue=0,alpha=0;
  for(let j=0;j<samples;j++)for(let i=0;i<samples;i++){
   const x=(col+(i+.5)/samples)/n,y=(row+(j+.5)/samples)/n;
   const dx=Math.max(Math.abs(x-.5)-.29,0),dy=Math.max(Math.abs(y-.5)-.29,0);
   const edge=Math.hypot(dx,dy);
   if(edge>.21)continue;
   const t=1-.33*x-.67*y,border=edge>.204?9:0;
   let r=9+7*t+border,g=32+31*t+border,b=40+29*t+border;
   for(const face of shapes)if(inside(face.p,(x-.5)*40+18,(y-.5)*40+20.5)){
    [r,g,b]=face.rgb;break
   }
   red+=r;green+=g;blue+=b;alpha++
  }
  if(alpha){const at=(row*n+col)*4;data[at]=Math.round(red/alpha);data[at+1]=Math.round(green/alpha);data[at+2]=Math.round(blue/alpha);data[at+3]=Math.round(255*alpha/(samples*samples))}
 }
 return data
}
function png(n,rgba){
 const chunk=(key,body)=>{const content=cat([Buffer.from(key),body]);return cat([be(body.length),content,be(zlib.crc32(content))])};
 const rows=zero(n*(n*4+1));
 for(let j=0;j<n;j++)rgba.copy(rows,j*(n*4+1)+1,j*n*4,(j+1)*n*4);
 return cat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',cat([be(n),be(n),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',zero(0))])
}
// DIBs are bottom-up BGRA followed by a 1-bit mask. The large icon uses PNG.
function dib(n,rgba){
 const maskStride=4*Math.ceil(n/32),mask=zero(maskStride*n),pixels=zero(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const src=((n-1-y)*n+x)*4,dst=(y*n+x)*4;
  pixels[dst]=rgba[src+2];pixels[dst+1]=rgba[src+1];pixels[dst+2]=rgba[src];pixels[dst+3]=rgba[src+3];
  if(!rgba[src+3])mask[y*maskStride+(x>>3)]|=128>>(x%8)
 }
 return cat([u32(40),u32(n),u32(2*n),u16(1),u16(32),u32(0),u32(pixels.length),zero(16),pixels,mask])
}
const wide=s=>Buffer.from(s+'\0','utf16le');
function block(name,value=zero(0),children=[],text=true){
 const head=pad(cat([zero(2),u16(value.length/(text?2:1)),u16(text?1:0),wide(name)]));
 let data=cat([head,value]);
 for(const c of children)data=cat([pad(data),c]);
 data.writeUInt16LE(data.length);return data
}
function versionInfo(){
 const fields={CompanyName:'Unbobo',FileDescription:brand,FileVersion:version,InternalName:'UKS',OriginalFilename:'UKS.exe',ProductName:brand,ProductVersion:version+(edition?' '+edition:'')};
 const info=block('080404B0',zero(0),Object.entries(fields).map(([k,v])=>block(k,wide(v))));
 const translation=block('Translation',cat([u16(0x804),u16(1200)]),[],false);
 const fixed=cat([0xfeef04bd,0x10000,ms,ls,ms,ls,0x3f,0,0x40004,1,0,0,0].map(u32));
 return block('VS_VERSION_INFO',fixed,[block('StringFileInfo',zero(0),[info]),block('VarFileInfo',zero(0),[translation])],false)
}
const manifest=Buffer.from([
 '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
 '<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">',
 '<assemblyIdentity version="'+version+'" processorArchitecture="amd64" name="Unbobo.KZ.Studio" type="win32"/>',
 '<description>'+brand+'</description>',
 '<trustInfo xmlns="urn:schemas-microsoft-com:asm.v3"><security><requestedPrivileges>',
 '<requestedExecutionLevel level="asInvoker" uiAccess="false"/>',
 '</requestedPrivileges></security></trustInfo>',
 '<compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1"><application>',
 '<supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/>',
 '</application></compatibility>',
 '<application xmlns="urn:schemas-microsoft-com:asm.v3"><windowsSettings>',
 '<dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>',
 '<dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2, PerMonitor</dpiAwareness>',
 '</windowsSettings></application></assembly>'
].join('\r\n'));
// Microsoft PE/COFF resource tree: numeric type -> id -> language -> data entry.
// Reference: https://learn.microsoft.com/windows/win32/debug/pe-format
function coff(groups){
 const relocs=[],data=[],chunks=[];
 let size=0;
 function reserve(n){const at=size,buf=zero(n);size+=n;chunks.push(buf);return {at,buf}}
 function dir(entries){
  const {at,buf}=reserve(16+entries.length*8);buf.writeUInt16LE(entries.length,14);
  entries.forEach(([id,value],i)=>{
   const e=16+i*8;buf.writeUInt32LE(id,e);
   if(Buffer.isBuffer(value)){
    const leaf=reserve(16);buf.writeUInt32LE(leaf.at,e+4);relocs.push(leaf.at);
    leaf.buf.writeUInt32LE(value.length,4);data.push([leaf.buf,value])
   }else buf.writeUInt32LE(0x80000000+dir(value),e+4)
  });
  return at
 }
 dir(groups.map(([type,entries])=>[type,entries.map(([id,body])=>[id,[[type===16?0x804:0,body]]])]));
 for(const [entry,body] of data){entry.writeUInt32LE(size);const b=pad(body);size+=b.length;chunks.push(b)}
 const header=zero(60),sym=zero(18);
 header.writeUInt16LE(0x8664);header.writeUInt16LE(1,2);header.writeUInt32LE(60+size+10*relocs.length,8);header.writeUInt32LE(1,12);
 header.write('.rsrc',20);header.writeUInt32LE(size,36);header.writeUInt32LE(60,40);header.writeUInt32LE(60+size,44);
 header.writeUInt16LE(relocs.length,52);header.writeUInt32LE(0x40300040,56);
 sym.write('.rsrc');sym.writeUInt16LE(1,12);sym[16]=3;
 const fixups=relocs.map(offset=>cat([u32(offset),u32(0),u16(3)])); // IMAGE_REL_AMD64_ADDR32NB
 return cat([header,...chunks,...fixups,sym,u32(4)])
}
const sizes=[16,20,24,32,40,48,64,96,128,256],icons=[],group=[u16(0),u16(1),u16(sizes.length)];
for(const [i,n] of sizes.entries()){
 const pixels=raster(n),body=n===256?png(n,pixels):dib(n,pixels);
 icons.push([i+1,body]);group.push(Buffer.from([n&255,n&255,0,0]),u16(1),u16(32),u32(body.length),u16(i+1))
}
const object=coff([[3,icons],[14,[[1,cat(group)]]],[16,[[1,versionInfo()]]],[24,[[1,manifest]]]]);
fs.writeFileSync(path.join(base,'desktop','uks.png'),icons.at(-1)[1]);
fs.writeFileSync(path.join(__dirname,'uks_windows_amd64.syso'),object);
console.log('UKS Windows resources · '+sizes.length+' sizes · '+object.length+' bytes');
