const buildWad=(()=>{
function textures(){
  const definitions=[['KB_ROCK',[130,133,127]],['KB_SIDE',[81,90,95]],['KB_TRIM',[183,165,134]],['KB_TILE',[140,151,151]]];
  const rnd=(x,y)=>{let n=Math.imul(x+7,72134741)^Math.imul(y+13,20986147);n=Math.imul(n^(n>>>15),0x1b873593);return((n^(n>>>13))>>>0)/4294967296};
  function noise(x,y,sz){
    let u=x/sz,v=y/sz,i=Math.floor(u),j=Math.floor(v),n=128/sz;
    let a=u-i,b=v-j;a*=a*(3-2*a);b*=b*(3-2*b);
    const F=(di,dj)=>rnd((i+di)%n,(j+dj)%n);
    return ((1-b)*((1-a)*F(0,0)+a*F(1,0))+b*((1-a)*F(0,1)+a*F(1,1)))-.5;
  }
  return definitions.map(([name,base],idx)=>{
    const rgb=Array.from({length:256},(_,n)=>base.map(c=>Math.min(255,Math.max(0,Math.round(c+(n-128)*.91)))));
    const pixels=new Uint8Array(128*128);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      let tone=128+(rnd(x,y)-.5)*19;
      if(idx<2){
        const f=noise(x,y,32),g=noise(x,y,16),h=noise(x,y,8);
        tone+=f*58+g*29+h*24+noise(x,y,4)*16+noise(x,y,2)*14;
        const seam=Math.abs(f+g*.37+h*.17);
        if(seam<.011)tone-=30;else if(seam<.021)tone+=7;
      }else{
        const k=idx===2?32:64;
        let dy=y%k,dx=(x+(idx===2?Math.floor(y/k)%2*32:0))%64;
        tone+=noise(x,y,16)*18+noise(x,y,4)*9;
        if(!dy||!dx)tone-=51;else if(dx===1||dy===1)tone+=14;else if(dx===63||dy===k-1)tone-=12;
      }
      pixels[y*128+x]=Math.min(255,Math.max(0,Math.round(tone)));
    }
    return {name,w:128,h:128,pixels,rgb}
  })
}
function wad(){
  const list=textures();
  const entries=list.map(({name,w,h,pixels,rgb})=>{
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
return wad;
})();
if(typeof module!=='undefined')module.exports=buildWad;
