// Text formats emitted by VHLT v34. See hlcsg/qcsg.cpp WriteFace,
// hlbsp/portals.cpp WritePortalfile and hlbsp/outside.cpp MarkLeakTrail.
const Diagnostics=(()=>{
 function parse(kind,source){
  kind=String(kind).toLowerCase().split('.').pop();
  const isHull=/^p[0-3]$/.test(kind),isLeak=/^(pts|lin)$/.test(kind),prt=kind==='prt';
  if(!isHull&&!isLeak&&!prt)throw Error('请选择 .prt、.p0–.p3、.pts 或 .lin 文件。');
  if(typeof source!=='string'||source.length>32*1024*1024)throw Error('诊断文件上限为 32 MB。');
  let pos=0,line=0,records=0,segments=0,clipped=false,batches=0;
  const max=180000,lines=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  const fail=t=>{throw Error('第 '+Math.max(1,line)+' 行 · '+t)};
  function next(){
   while(pos<source.length){
    const end=source.indexOf('\n',pos),s=source.slice(pos,end<0?source.length:end).trim();
    pos=end<0?source.length:end+1;line++;
    if(s.length>65536)fail('单行过长。');
    if(s&&!s.startsWith('//')&&!s.startsWith('#'))return s
   }
   return null
  }
  function number(n,integer=false){
   if(n===undefined||n===null||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(n))fail('需要有效的数字。');
   const v=+n;if(!Number.isFinite(v)||Math.abs(v)>16777216||(integer&&!Number.isInteger(v)))fail('数值超出诊断范围。');
   return v
  }
  function vec(s){
   if(s===null)fail('缺少坐标。');
   const parts=s.trim().split(/\s+/);if(parts.length!==3)fail('每个点需要三个坐标。');
   return parts.map(v=>number(v))
  }
  function segment(a,b){
   if(++segments>max){clipped=true;return}
   lines.push(...a,...b);
   for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],a[i],b[i]);hi[i]=Math.max(hi[i],a[i],b[i])}
  }
  function polygon(points){
   if(points.length<3||points.length>2048)fail('多边形点数无效。');
   for(let i=0;i<points.length;i++)segment(points[i],points[(i+1)%points.length]);
   records++
  }
  if(prt){
   let s=next();if(s==='PRT1')s=next();
   const leafs=number(s,true),total=number(next(),true);if(leafs<1||total<0)fail('无效的 PRT 表头。');
   let counts=0;
   while((s=next())!==null){
    if(!s.includes('(')&&records===0){if(++counts>leafs||number(s,true)<0)fail('可见叶数量无效。');continue}
    const start=s.indexOf('(');if(start<0)fail('缺少门户顶点。');
    const h=s.slice(0,start).trim().split(/\s+/).map(v=>number(v,true));
    if(h.length!==3||h[0]<3||h[0]>2048||h.slice(1).some(n=>n<0||n>=leafs))fail('门户点数或区域编号无效。');
    const tail=s.slice(start),points=[];let off=0;
    for(const m of tail.matchAll(/\(([^()]*)\)/g)){
     if(m.index!==off&&tail.slice(off,m.index).trim())fail('门户顶点间有无效内容。');
     points.push(vec(m[1]));off=m.index+m[0].length
    }
    if(tail.slice(off).trim()||points.length!==h[0])fail('门户顶点数量与声明不一致。');polygon(points)
   }
   if(records!==total||(counts!==0&&counts!==leafs))fail('门户或叶节点数量与表头不符。')
  }else if(isHull){
   let s;
   while((s=next())!==null){
    const header=s.split(/\s+/).map(v=>number(v,true));if(![4,5].includes(header.length))fail('需要四列或五列 Hull 面记录。');
    if(header.every(v=>v===-1)){batches++;continue}
    const n=header.at(-1);if(n<3||n>2048)fail('Hull 面顶点数量无效。');
    const p=[];for(let j=0;j<n;j++)p.push(vec(next()));polygon(p)
   }
  }else{
   let prev=null,s;
   while((s=next())!==null){
    const fields=s.split(/\s+-\s+/);
    if(fields.length===2){segment(vec(fields[0]),vec(fields[1]));prev=null}
    else if(fields.length===1){let p=vec(s);if(prev)segment(prev,p);prev=p}
    else fail('漏点轨迹行格式无效。');
    records++
   }
  }
  if(!segments)throw Error(isLeak?'轨迹中没有可连接的点。':'文件中没有可显示的面。');
  return {kind,records,segments,batches,clipped,leak:isLeak,lines:Float32Array.from(lines),bounds:{lo,hi,size:hi.map((x,j)=>x-lo[j]),center:lo.map((x,j)=>(x+hi[j])/2)}}
 }
 return {parse}
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Diagnostics;
