// All distances refer to the XY plane. Only the optional width button reads geometry.
const airDefaults={speed:250,wish:250,fps:100,aa:10,width:64,angle:90,friction:1};
let airValues={...airDefaults};
const fmt=(v,places=2)=>v===null?'—':(+v.toFixed(places)).toString();
function airSummary(p,r){
 const width= r.maxRadius===null?'净宽不超过 32 u，碰撞盒没有横向余量。':
 r.radius===null?'当前输入没有非零的保速转向解。试着调整速度或空中加速系数。':
 r.turn>=90?'单帧保速转向已达 90° 或更多，不能用平滑圆弧判断这个弯。':
 (r.maxRadius+1e-9<r.radius?'按这个半径会切到内角，试着加宽走廊或降低入弯速度。':
  '理想弧线能通过。请给贴边误差、起跳位置和转向时机留余量。');
 return {width,valid:r.radius!==null&&r.turn<90&&r.maxRadius!==null,
   good:r.maxRadius!==null&&r.radius!==null&&r.turn<90&&r.radius<=r.maxRadius+1e-9}
}
function airRecord(){
 const p=airValues,r=StrafeMath.solve(p),note=airSummary(p,r);
 return ['【本次空中试算 · 理想模型】',
  '入弯速度 '+p.speed+' u/s，输入速度 '+p.wish+' u/s，'+p.fps+' FPS，sv_airaccelerate '+p.aa+'，摩擦乘数 '+p.friction+'，走廊净宽 '+p.width+' u。',
  '输入夹角 '+p.angle+'° 时，下一帧速度 '+fmt(r.stepSpeed,3)+' u/s，速度方向变化 '+fmt(r.stepTurn,3)+'°。',
  '最大增速输入夹角 '+fmt(r.bestAngle,3)+'°，下一帧速度 '+fmt(r.bestSpeed,3)+' u/s。',
  r.keepAngle===null?'当前无非零保速转向解。':'保速输入夹角 '+fmt(r.keepAngle,3)+'°，每帧转向 '+fmt(r.turn,3)+'°。',
  note.valid?'保速半径 '+fmt(r.radius)+' u，理想净宽下限 '+fmt(r.minWidth)+' u。达到或超过 90° 约 '+r.frames+' 帧。':'',
  note.width,'未计垂直运动、落地、碰撞或插件。'].filter(Boolean).join('\n')
}
function cornerSVG(p,r,note){
 const width=p.width, R=note.valid?r.radius:0;
 const scale=121/Math.max(width,R+16,36),H=16*scale,W=width*scale,rad=R*scale;
 const right=183,bottom=146, X=right-H,Y=bottom-H, ix=right-W,iy=bottom-W;
 const cx=X-rad,cy=Y-rad, hue=note.good?'var(--mint)':'var(--airWarn)';
 const arrow=note.valid?'<path d="M8 '+Y+' H'+cx+' A'+rad+' '+rad+' 0 0 0 '+X+' '+cy+' V10 M'+(X-4)+' 15 l4 -5 4 5" stroke="'+hue+'" stroke-width="2.5" stroke-linejoin="round"/>'+
  '<circle cx="'+cx+'" cy="'+Y+'" r="2.7" fill="'+hue+'"/><circle cx="'+X+'" cy="'+cy+'" r="2.7" fill="'+hue+'"/>':'';
 const safe=r.maxRadius===null?'':'<path d="M6 '+(iy+H)+'H'+(ix+H)+'V6 M6 '+Y+'H'+X+'V6" stroke="currentColor" stroke-dasharray="3 3" opacity=".55"/>';
 return '<svg viewBox="0 0 192 156" fill="none" role="img" aria-label="俯视走廊，虚线为玩家中心的活动边界，实线为理想保速轨迹">'+
 '<path d="M6 6H'+ix+'V'+iy+'H6Z M'+right+' 6V'+bottom+'H6V156H192V6Z" fill="currentColor" opacity=".11"/>'+
 '<path d="M6 '+iy+'H'+ix+'V6 M6 '+bottom+'H'+right+'V6" stroke="currentColor" stroke-width="1.6"/>'+safe+arrow+'</svg>'
}
function airCalc(){
 const root=el('div',null,'airCalc'),fields=el('div',null,'airFields'),inputs={},actions=el('div',null,'airActions');
 const result=el('div',null,'airResult'),error=el('div',null,'airError'),reset=el('button','恢复示例','ghost'),use=el('button','取所选两块净距');
 result.id='bairResult';result.setAttribute('aria-live','polite');error.setAttribute('role','alert');
 function update(){
   const p={};
   for(const k of Object.keys(inputs))p[k]=inputs[k].valueAsNumber;
   try{
     const r=StrafeMath.solve(p);
     if(p.fps<1||p.fps>10000||p.speed>100000||p.wish>100000||p.width>100000||p.aa>10000||p.friction>1000)
       throw Error('数值超出试算范围，请核对速度、帧率、净宽和加速参数。');
     airValues=p;error.textContent='';
     const note=airSummary(p,r),lines=el('div',null,'airLines'),fig=el('div',null,'airDiagram');
     const row=(k,val)=>{const line=el('div');line.append(el('span',k),el('b',val));lines.append(line)};
     row('按输入夹角走一帧',fmt(r.stepSpeed,3)+' u/s　转向 '+fmt(r.stepTurn,3)+'°');
     row('最大增速',fmt(r.bestAngle,3)+'° 输入　→　'+fmt(r.bestSpeed,3)+' u/s');
     row('保速转弯',r.keepAngle===null?'当前无解':fmt(r.keepAngle,3)+'° 输入　→　每帧转 '+fmt(r.turn,3)+'°');
     if(note.valid){
       row('转至 90° 附近',r.frames+' 帧　约 '+fmt(1000*r.frames/p.fps,1)+' ms　半径 '+fmt(r.radius)+' u');
       row('理想走廊净宽下限',fmt(r.minWidth)+' u　当前净宽 '+fmt(p.width)+' u');
     }
     const verdict=el('div',note.width,'airVerdict'+(note.good?'':' warn'));lines.append(verdict);
     fig.innerHTML=cornerSVG(p,r,note);
     fig.append(el('span',note.valid?'虚线为中心边界，实线为轨迹':'俯视示意 · 暂无可用轨迹'));
     result.replaceChildren(lines,fig);
   }catch(e){result.replaceChildren();error.textContent=e.message+' 导出的 TXT 会保留上一次有效试算。'}
 }
 for(const [key,label,help] of [
  ['speed','入弯速度 · u/s','当前水平速度，允许高于输入速度。'],
  ['wish','输入速度 · u/s','wishspeed 为限速后的移动指令大小，单独按键和斜向输入都应取引擎处理后的值。'],
  ['width','走廊净宽 · u','相对墙面之间的实际宽度，两边走廊假设同宽。'],
  ['angle','输入夹角 · °','移动输入与当前速度之间的夹角，取 0–180°。'],
  ['fps','帧率 · FPS','按固定步长 1 / FPS 近似。'],
  ['aa','sv_airaccelerate','服务器空中加速系数。'],
  ['friction','摩擦乘数','PM_AirAccelerate 中的 friction 乘数，默认 1，并非 sv_friction。']
 ]){
  const [lab,x]=field(label,airValues[key]);inputs[key]=x;x.step='any';x.min=key==='fps'?1:0;
  if(key==='angle')x.max=180;
  x.id='bair_'+key;lab.title=help;x.oninput=update;fields.append(lab);
 }
 const a=selected();
 if(a.length===2&&a.every(i=>!i.point)){
   const gap=measure(a[0].g,a[1].g).gap;
   use.textContent='用所选净距 '+gap+' u';use.title='仅在选中两侧平行墙体时用于估算走廊宽度';
   use.onclick=()=>{inputs.width.value=gap;update()};actions.append(use)
 }
 reset.onclick=()=>{for(let [k,x] of Object.entries(inputs))x.value=airDefaults[k];update()};
 actions.append(reset);
 const head=el('div',null,'airTop');head.append(el('span','等宽直角弯 · 俯视估算'),actions);
 root.append(head,fields,error,result,el('div','输入夹角按当前速度方向计算。转弯帧数向上取整，最后一帧需微调。未模拟起跳、重力、落地、碰撞和插件。','note'));
 update();return root
}
