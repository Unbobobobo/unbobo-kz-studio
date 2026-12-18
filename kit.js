/* KZ Step Lab | GoldSrc MAP 220 + WAD3 | no packages or external assets.
   Browser: KZLab.map(rows), KZLab.wad(), KZLab.textures().
   Node: node lab.js [route.json]  ->  generated/kz_step_lab.{map,wad}
   Every row = [clear X gap, relative rise, absolute Y of next pad]. */
const KZLab=(()=>{
"use strict";
const demo=[[112,0,-32],[128,16,64],[144,0,-48],[144,16,48],[160,0,0]];
function pads(rows){
  if(!Array.isArray(rows)||rows.length!==5) throw Error("需要五行跳跃参数");
  const result=[{x:-960,y:0,z:0,w:320}];
  rows.forEach((r,i)=>{
    if(!Array.isArray(r)||r.length!==3||!r.every(Number.isInteger))throw Error("参数应为整数");
    const [gap,dz,cy]=r, a=result[i];
    if(gap<64||gap>224||dz< -32||dz>40||Math.abs(cy)>128)throw Error("参数超出样例范围");
    result.push({x:a.x+a.w+gap,y:cy,z:a.z+dz,w:i===4?320:160});
  });
  return result;
}
function entity(cls,kv,blocks=[]){
  const keys=Object.entries({classname:cls,...kv}).map(([k,v])=>'"'+k+'" "'+(Array.isArray(v)?v.join(' '):v)+'"');
  return ['{',...keys,...blocks,'}'].join('\n');
}
function box(x,y,z,X,Y,Z,wall,over={}){
  if(!(x<X&&y<Y&&z<Z)) throw Error('Invalid volume');
  const a=[x,y,z], b=[X,y,z], c=[x,Y,z], d=[X,Y,z], e=[x,y,Z], f=[X,y,Z], g=[x,Y,Z], h=[X,Y,Z];
  // GoldSrc takes (P0-P1) cross (P2-P1). Plane normals point out.
  function face(key,p,q,r,u,v) {
    let spec=over[key]||wall;
    if(typeof spec==='string')spec=[spec];
    const [t,du=0,dv=0,su=1,sv=1,axis=u]=spec;
    return [p,q,r].map(pt=>'( '+pt.join(' ')+' )').join(' ')+' '+t+' [ '+axis+' '+du+' ] [ '+v+' '+dv+' ] 0 '+su+' '+sv;
  }
  const i='1 0 0',j='0 1 0',k='0 0 -1';
  return ['{',face('top',e,g,h,i,'0 -1 0'),face('base',a,b,d,i,'0 -1 0'),
    face('west',a,c,g,j,k),face('east',b,f,h,j,k),
    face('south',a,e,f,i,k),face('north',c,d,h,i,k),'}'].join('\n');
}
function map(rows=demo) {
  const p=pads(rows), end=p[5], L=-1024,R=end.x+end.w+64, B=-352,T=352;
  const low=Math.min(...p.map(a=>a.z)),high=Math.max(...p.map(a=>a.z)), F=low-224,H=high+288;
  const world=[
    box(L-32,B-32,F-32,R+32,T+32,F,'SL_GRATE'),box(L-32,B-32,H,R+32,T+32,H+32,'SL_GRID'),
    box(L-32,B-32,F,L,T+32,H,'SL_WALL'),box(R,B-32,F,R+32,T+32,H,'SL_WALL'),
    box(L,B-32,F,R,B,H,'SL_WALL'),box(L,T,F,R,T+32,H,'SL_WALL')];
  const ents=[];
  for(const [n,a] of p.entries()){
    const {x,y,z,w}=a, y0=y-w/2, y1=y+w/2, scale=w/128;
    const top=[n===5?'SL_GOLD':'SL_PAD',-x/scale,y1/scale,scale,scale];
    world.push(box(x,y0,z-40,x+w,y1,z,['SL_EDGE',0,z],{top}));
    const mid=x+w/2;
    ents.push(entity('light',{origin:[mid,y,z+176],_light:n===5?'255 222 177 430':'231 246 255 420'}));
    if(n===0||n===5){
      const bx=n===0?x+112:x+224, by=y+(n===0?96:0);
      world.push(box(bx,by-36,z,bx+16,by+36,z+76,'SL_CASE'));
      // Looking towards +X, screen-right is -Y. Align a single 128 x 64 sign.
      const sign=[n===0?'SL_START':'SL_STOP',2*(by+32),2*(z+68),0.5,0.5,'0 -1 0'];
      const btn=box(bx-8,by-32,z+36,bx,by+32,z+68,'SL_CASE',{west:sign});
      ents.push(entity('func_button',{target:n===0?'counter_start':'counter_off',spawnflags:1,sounds:14,wait:0.5,speed:40},[btn]));
    }
  }
  // A fall volume below every pad, including the start and finish.
  ents.push(entity('trigger_teleport',{target:'sl_return'},[box(L+1,B+1,F+1,R-1,T-1,low-88,'AAATRIGGER')]));
  ents.push(entity('info_teleport_destination',{targetname:'sl_return',origin:[-800,0,8],angles:'0 0 0'}));
  ents.push(entity('info_player_start',{origin:[-904,48,40],angles:'0 0 0'}));
  ents.push(entity('info_player_deathmatch',{origin:[-904,-48,40],angles:'0 0 0'}));
  return [entity('worldspawn',{mapversion:220,wad:'kz_step_lab.wad;',sounds:1},world),...ents,''].join('\n').replace(/\n/g,'\r\n');
}
// Procedural indexed materials. Each ramp holds 16 shades of one pigment.
const ramps=[[29,42,52],[47,64,76],[73,94,107],[105,126,133],[158,174,174],[195,206,199],[231,237,223],[20,104,106],[27,154,146],[72,208,181],[174,113,49],[226,151,55],[246,194,86],[105,52,133],[190,92,226],[17,25,32]];
const rgb=ramps.flatMap(c=>Array.from({length:16},(_,i)=>c.map(v=>Math.min(255,Math.max(0,v+(i-8)*2)))));
const font={S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],A:[14,17,17,31,17,17,17],R:[30,17,17,30,20,18,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16]};
function sign(label,col){
  return (x,y)=>{
    const d=Math.min(x,127-x,y,63-y);
    if(d<3)return 15;
    if(d<6)return 6;
    if(d<9)return 0;
    const u=Math.floor((x-(128-(label.length*6-1)*3)/2)/3),v=Math.floor((y-21)/3);
    if(u>=0&&u<label.length*6&&v>=0&&v<7&&u%6<5&&((font[label[Math.floor(u/6)]][v]>>(4-u%6))&1))return 15;
    if(y>=48&&y<=50&&x>=32&&x<=95)return 0;
    return col;
  };
}
function textures(){
  const data=[];
  function make(name,w,h,fn){
    const pixels=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const tone=fn(x,y);
      let n=Math.imul(x+11,374761393)+Math.imul(y+7,668265263);n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;
      pixels[y*w+x]=16*tone+5+(n&7);
    }
    data.push({name,w,h,pixels,rgb});
  }
  function pad(c){
    return (x,y)=>{
      const dx=Math.min(x,127-x),dy=Math.min(y,127-y),d=Math.min(dx,dy),m=Math.max(dx,dy);
      if(d<2)return 0;
      if(d<7)return c;
      if(d===7)return 6;
      if((d===12||d===13)&&m<25)return 2;
      if(Math.abs(x+Math.abs(y-63.5)-76)<5&&Math.abs(y-63.5)<25)return 1;
      if(Math.abs(x+Math.abs(y-63.5)-60)<4&&Math.abs(y-63.5)<25)return c;
      if(m<13&&d>9)return 2;
      return 5;
    };
  }
  make('SL_PAD',128,128,pad(8)); make('SL_GOLD',128,128,pad(11));
  make('SL_WALL',128,128,(x,y)=>{
    const dx=Math.min(x,127-x),dy=Math.min(y,127-y);
    if(dx<1||dy<1)return 0;
    if(dx===1||dy===1)return 3;
    if((dx-9)**2+(dy-9)**2<6)return 1;
    if(y>=86&&y<94)return y<88?7:1;
    if(y>=99&&y<102&&x<23)return 4;
    return y<86?2:1;
  });
  make('SL_GRID',128,128,(x,y)=>Math.min(x%64,y%64)<3?0:((x%64<9||y%64<9)?1:3));
  make('SL_GRATE',64,64,(x,y)=>x%16<3||y%16<3?1:15);
  make('SL_EDGE',128,64,(x,y)=>y<2?0:y<8?8:y===8?6:y>34?0:x%32<2?0:(y>14&&y<29&&x%32>10&&x%32<21?2:1));
  make('SL_CASE',64,64,(x,y)=>x%32<2||y%32<2?15:1);
  make('SL_START',128,64,sign('START',9)); make('SL_STOP',128,64,sign('STOP',12));
  make('AAATRIGGER',64,64,(x,y)=>((x+y)&31)<16?13:14);
  make('NULL',16,16,()=>0);
  return data;
}
function wad(){
  const list=textures();
  const entries=list.map(({name,w,h,pixels})=>{
    const len=40+w*h*85/64+772, data=new Uint8Array(len), v=new DataView(data.buffer);
    function put(i,n){v.setUint32(i,n,true)}
    for(let i=0;i<name.length;i++)data[i]=name.charCodeAt(i);
    put(16,w);put(20,h);let at=40;
    for(let level=0;level<4;level++){
      put(24+level*4,at);
      const step=1<<level;
      for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
        if(!level){data[at++]=pixels[y*w+x];continue}
        const sums=[0,0,0];
        for(let j=0;j<step;j++)for(let i=0;i<step;i++){
          const c=rgb[pixels[(y+j)*w+x+i]];for(let k=0;k<3;k++)sums[k]+=c[k];
        }
        const [r,g,b]=sums.map(t=>t/(step*step));let id=0,min=Infinity;
        rgb.forEach(([R,G,B],index)=>{const d=(r-R)**2+(g-G)**2+(b-B)**2;if(d<min){min=d;id=index}});
        data[at++]=id;
      }
    }
    v.setUint16(at,256,true);data.set(rgb.flat(),at+2);return data;
  });
  const table=entries.reduce((a,t)=>a+t.length,12), buf=new Uint8Array(table+32*entries.length), dv=new DataView(buf.buffer);
  buf.set([87,65,68,51]);dv.setUint32(4,entries.length,true);dv.setUint32(8,table,true);
  let off=12;entries.forEach((entry,i)=>{
    buf.set(entry,off);let a=table+32*i;
    [off,entry.length,entry.length].forEach((n,j)=>dv.setUint32(a+j*4,n,true));
    buf[a+12]=67;buf.set(entry.subarray(0,16),a+16);off+=entry.length;
  });return buf;
}
return {demo,pads,map,wad,textures};
})();
if(typeof module!=='undefined'&&module.exports){
  module.exports=KZLab;
  if(require.main===module){
    const fs=require('node:fs'), route=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):KZLab.demo;
    fs.mkdirSync('generated',{recursive:true});
    fs.writeFileSync('generated/kz_step_lab.map',KZLab.map(route));
    fs.writeFileSync('generated/kz_step_lab.wad',KZLab.wad());
    console.log('Wrote generated/kz_step_lab.map and generated/kz_step_lab.wad');
  }
}
