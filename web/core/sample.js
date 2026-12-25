// Self-contained starter environment and a small palette shared with the material workshop.
const Starter=(()=>{
 const S=Studio,B=Build,I=IO;
 const defs=[['UKS_SHALE','旧的深青灰岩石 #526c70'],['UKS_SANDSTONE','浅色沙岩 #b79a75'],['UKS_TERRA','粗糙陶红砖墙 #a8654d'],['UKS_DECK','木板 #936b48'],['UKS_ALLOY','金属板 #536470'],['UKS_LIME','青绿色金属 #42ab96'],['UKS_PAVER','浅石地砖 #adaca3'],['UKS_AMBER','橙色金属 #e99543']];
 let list=null;
 function library(){if(!list)list=defs.map(([name,p],i)=>B.toTexture(B.procedural(p,100+17*i),name));return list}
 function demo(){
  let d=B.generated('7 跳，攀爬，台宽 104，净距 88，每跳升 16，交错，岩壁'),deck=d[0].solids,items=B.flatten(d);
  const box=(lo,hi,tex)=>deck.push(B.block(lo,hi,tex));
  for(let it of items.slice(0,133)){
   let {id,g}=it;
   if(id>=1&&id<=7){
    const [x,y,z]=g.center.map(Math.round),top=Math.round(g.hi[2]),floor=-184;
    B.change(it,g.fs.map((f,i)=>I.line(f.points,i===0?'UKS_PAVER':i===1?'KB_SIDE':'UKS_AMBER',f.axes)));
    box([x-38,y-38,floor],[x+38,y+38,top-42],'UKS_ALLOY');
    box([x-46,y-46,top-42],[x+46,y+46,top-32],'KB_SIDE');
    box([x-46,y-46,floor],[x+46,y+46,floor+18],'KB_SIDE');
   }else if(id===9)B.paint([it],'UKS_ALLOY');
   else if(id>=15&&id<119)B.paint([it],'UKS_SHALE');
  }
  for(let i of [0,8]){
   let g=items[i].g;
   box([g.lo[0]+28,g.lo[1]+28,-184],[g.hi[0]-28,g.hi[1]-28,g.lo[2]],'UKS_ALLOY')
  }
  return d
 }
 return {library,demo}
})();
