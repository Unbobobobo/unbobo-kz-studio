// Generate a 448x224 miptex; keep the original logo's fine lettering readable at inspection distance.
const fs=require('fs'),source=fs.readFileSync('brand.out','utf8'),take=n=>Buffer.from(source.match(new RegExp('id="'+n+'">([^<]*)'))[1],'base64');
const w=448,h=224,rgba=take('plate');if(rgba.length!==w*h*4)throw Error('logo');
let idx=fs.readFileSync('engine.js','utf8').split('function indexPhoto(rgba){')[1].split('function lib(')[0].split('return bytesTo64(out)')[0];
idx=idx.replace('256*256*4','w*h*4').replaceAll('256*256*3','w*h*3').replaceAll('i<65536','i<w*h').replaceAll('y<256','y<h').replaceAll('x<256','x<w').replaceAll('(y+j)*256','(y+j)*w');
const pix=w*h*85/64,block=new Function('rgba','w','h','PHOTO_PIX','PHOTO_LEN',idx+'\nreturn out;')(rgba,w,h,pix,pix+768);
const bytes=Buffer.alloc(40+pix+772);bytes.write('UKS_UNBOBO');bytes.writeUInt32LE(w,16);bytes.writeUInt32LE(h,20);
let at=40;for(let i=0;i<4;i++){bytes.writeUInt32LE(at,24+4*i);at+=(w>>i)*(h>>i)}
bytes.set(block.subarray(0,pix),40);bytes.writeUInt16LE(256,at);bytes.set(block.subarray(pix),at+2);
console.log(bytes.length,require('crypto').createHash('sha256').update(bytes.subarray(16,-2)).digest('hex'));
fs.writeFileSync('plate.js','// UKS • by Unbobo（波宝）. Fixed WAD3 miptex, 448 x 224, baked Chinese byline.\nconst UKS_ART="'+bytes.toString('base64')+'";\n');
fs.writeFileSync('UKS-Logo.png',take('sample'));
