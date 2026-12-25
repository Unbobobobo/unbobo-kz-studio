// Path-based architectural brushes. Every joint has one shared MAP plane;
// the two adjacent pieces reuse it with opposite winding, including on slopes.
const Architecture12=(()=>{
 'use strict';
 const {sub,dot,area}=SolidKit,{add}=Studio,EPS=1e-7,MAX=256;
 const mul=(v,n)=>v.map(x=>x*n),left=([x,y])=>[-y,x,0],at=(a,d,t)=>add(a,mul(d,t));
 const mix=(a,b,t)=>t===0?a:t===1?b:at(a,sub(b,a),t);
 const fail=m=>{throw Error(m)},range=p=>p.some(x=>!Number.isFinite(x)||Math.abs(x)>4095+EPS);
 const limits=()=>fail('一次建筑建造最多生成 256 块固体，请加大踏步深度、柱距或跨距，或分段建造。');
 function size(n,label,min=1){
  if(!Number.isFinite(n)||n<min||n>8190)fail(label+'须为 '+min+'–8190 u。');
  return n
 }
 function crossing(a,b,c,d){
  const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const overlap=(p,q,u,v)=>Math.max(Math.min(p,q),Math.min(u,v))<=Math.min(Math.max(p,q),Math.max(u,v))+EPS;
  return [0,1].every(i=>overlap(a[i],b[i],c[i],d[i]))&&turn(a,b,c)*turn(a,b,d)<=EPS&&turn(c,d,a)*turn(c,d,b)<=EPS
 }
 function preview(points,options={}){
  if(!Array.isArray(points)||points.length<2)fail('请至少放置两个建筑路径点。');
  if(points.length>64)fail('一条建筑路径最多 64 个点，请分段建造。');
  if(!options||typeof options!=='object')fail('建筑参数无效。');
  const {kind,mat='KB_TILE'}=options;
  const stairs=kind==='stairs',rail=kind==='rail',arcade=kind==='arcade';
  if(!stairs&&!rail&&!arcade)fail('请选择台阶、护栏或连拱门。');
  if(!Paint114.allowed(mat))fail('请选择普通建造纹理。');
  const tex=IO.material(mat),label=stairs?'台阶':rail?'护栏':'连拱门';
  const {width=stairs?96:rail?8:24,depth=stairs?32:rail?6:32,height=stairs?16:rail?56:192,
   spacing=rail?128:192,rise=12}=options;
  size(width,stairs?'梯宽':rail?'柱宽':'墩宽');size(depth,stairs?'踏步深度':rail?'横杆厚度':'拱墙厚度');
  size(height,stairs?'台座厚度':rail?'栏高':'拱门总高',arcade?16:1);
  if(stairs){
   if(!Number.isFinite(rise)||Math.abs(rise)>8190)fail('每级升降须在 ±8190 u 内。')
  }else size(spacing,rail?'柱距':'跨距');
  if(rail&&(depth>width||height<3*depth))fail('横杆厚度不能超过柱宽，栏高至少为横杆厚度的三倍。');
  const seg=[],solids=[],blocks=[],centers=[];
  const half=(arcade?depth:width)/2,unit=stairs?depth:spacing;
  let length=0,count=0;
  for(const [i,p] of points.entries()){
   if(!Array.isArray(p)||p.length!==3||![0,1,2].every(j=>Number.isFinite(p[j])))fail('第 '+(i+1)+' 个路径点坐标无效。');
   if(range(p))fail('路径点超出 ±4095 u 建造范围。');
   if(!i)continue;
   if(!rail&&Math.abs(p[2]-points[0][2])>EPS)fail(label+'的各点需在同一基准高度，请统一节点 Z 坐标。');
   const a=points[i-1],delta=sub(p,a),span=Math.hypot(delta[0],delta[1]);
   if(span<1-EPS)fail('第 '+i+' 段的水平距离不足 1 u，请拉开或删除重合点。');
   for(let j=0;j<seg.length-1;j++)if(crossing(a,p,seg[j].a,seg[j].b))fail('路径在第 '+(j+1)+' 段和第 '+i+' 段相交，请改用开放且不交叉的折线。');
   const n=Math.max(1,Math.round(span/unit)),dir=[delta[0]/span,delta[1]/span,0];
   count+=n;length+=span;
   if((stairs?count:1+count*(rail?3:9))>MAX)limits();
   seg.push({a,b:p,span,dir,n})
  }
  const joints=points.map((p,i)=>{
   const a=seg[i-1]?.dir,b=seg[i]?.dir;
   if(!a||!b)return {axis:left(a||b),bend:false,pad:0};
   const k=1+dot(a,b);
   if(k<.03)fail('第 '+(i+1)+' 个节点转角过急，请放缓转角或分段建造。');
   const axis=mul(left(add(a,b)),1/k),pad=half*Math.abs(dot(axis,a));
   return {axis,pad,bend:pad>EPS}
  });
  const orient=(p,d,w=half)=>section(sub(p,mul(d,w)),at(p,d,w));
  function section(r,l,plane){
   return {r,l,plane:plane||[l,r,add(r,[0,0,1])]}
  }
  // Both end sections are vertical. Horizontal treads use mitered sections;
  // the sloping underside of an arch or rail uses parallel ones.
  function prism(a,b,loA,hiA,loB=loA,hiB=hiA){
   if(blocks.length>=MAX)limits();
   const quad=(u,v)=>[add(a.r,[0,0,u]),add(b.r,[0,0,v]),add(b.l,[0,0,v]),add(a.l,[0,0,u])];
   const base=quad(loA,loB),roof=quad(hiA,hiB);
   if(base.some(range)||roof.some(range))fail(label+'超出 ±4095 u 范围，请缩小尺寸、减小高差或移动路径。');
   const invalid=()=>fail(label+'出现过薄或扭折的面，请拉开节点、放缓弯角或调整尺寸。');
   if(area(base)<=EPS||base.some((p,i)=>{
    const q=base[(i+1)%4],r=base[(i+2)%4];
    return (q[0]-p[0])*(r[1]-q[1])-(q[1]-p[1])*(r[0]-q[0])<=EPS
   }))invalid();
   const planes=[[roof[1],roof[0],roof[2]],[base[2],base[0],base[1]],
    [base[1],base[0],roof[0]],b.plane,[base[3],base[2],roof[2]],a.plane.slice().reverse()];
   const block=planes.map(p=>IO.line(p,tex));
   let g;try{g=IO.geo(block)}catch{invalid()}
   const verts=EditTools.vertices(g),expected=area(base)*((hiA-loA)+(hiB-loB))*.5;
   if(verts.length!==8||g.fs.some(f=>f.poly.length!==4||!Advanced.validAxes(f.axes,f.n))||
      base.concat(roof).some(p=>!verts.some(q=>Math.hypot(...sub(p,q))<.002))||
      Math.abs(Advanced.volume(g)-expected)>Math.max(.004,expected*.0002)||
      Diagnostics.geometry([{g,id:0,ei:0}]).length)invalid();
   if(solids.some(o=>SpatialIndex.overlap(g,o)))fail(label+'转角处发生穿插，请缩小宽度或拉开相邻路径。');
   blocks.push(block);solids.push(g);centers.push(g.center.slice())
  }
  const sections=points.map((p,i)=>orient(p,joints[i].axis));
  if(stairs){
   let step=0;
   for(const [i,{dir,n}] of seg.entries()){
    const a=sections[i],b=sections[i+1];
    if(Math.min(dot(sub(b.r,a.r),dir),dot(sub(b.l,a.l),dir))<n*.5)
     fail('第 '+(i+1)+' 段转角挤压了台阶，请减小梯宽或拉开节点。');
    let from=a;
    for(let j=1;j<=n;j++){
     const to=j===n?b:section(mix(a.r,b.r,j/n),mix(a.l,b.l,j/n));
     const z=height+Math.abs(rise)*(rise<0?count-1-step:step);
     prism(from,to,0,z);from=to;step++
    }
   }
  }else{
   // A corner post has one half on each side of the exact miter, preventing
   // an end gap or intersecting rails. Straight runs share one whole post.
   const post=(p,d)=>({start:orient(at(p,d,-width/2),left(d)),end:orient(at(p,d,width/2),left(d))});
   const knots=points.map((p,i)=>{
    const {bend,pad}=joints[i],a=seg[i-1]?.dir,b=seg[i]?.dir;
    if(!bend)return post(p,a||b);
    return {start:orient(at(p,a,-width/2-pad),left(a)),end:orient(at(p,b,width/2+pad),left(b))}
   });
   function support({start,end},i){
    if(joints[i]?.bend){prism(start,sections[i],0,height);prism(sections[i],end,0,height)}
    else prism(start,end,0,height)
   }
   function bay(a,b,i){
    const {dir}=seg[i],span=dot(sub(b.r,a.r),dir);
    if(span<(rail?1:16)-EPS)fail('第 '+(i+1)+' 段'+(rail?'柱间太近，请增大柱距或减小柱宽。':'拱门净宽不足 16 u，请增大跨距、减小墩宽或放缓转角。'));
    if(rail){
     // Keep the defining plane of the full post even on a thinner rail.
     const narrow=s=>{
      const t=(1-depth/width)/2;
      return section(mix(s.r,s.l,t),mix(s.l,s.r,t),s.plane)
     };
     const u=narrow(a),v=narrow(b);
     prism(u,v,height-depth,height);
     prism(u,v,(height-depth)*.5,(height+depth)*.5);
     return
    }
    const crown=height-Math.max(2,Math.min(width*.5,height*.2));
    const radius=Math.min(span/2,crown*.55),spring=crown-radius;
    let u=a,lo=spring;
    for(let j=1;j<=8;j++){
     const theta=j*Math.PI/8,t=(1-Math.cos(theta))*.5;
     const next=j===8?spring:spring+Math.sin(theta)*radius;
     const v=j===8?b:section(mix(a.r,b.r,t),mix(a.l,b.l,t));
     prism(u,v,lo,height,next,height);
     u=v;lo=next
    }
   }
   support(knots[0],0);
   for(const [i,{a,b,dir,n}] of seg.entries()){
    let prev=knots[i];
    for(let j=1;j<=n;j++){
     const next=j===n?knots[i+1]:post(mix(a,b,j/n),dir);
     bay(prev.end,next.start,i);support(next,j===n?i+1:-1);
     prev=next
    }
   }
  }
  return {blocks,solids,centers,length}
 }
 return {preview}
})();
