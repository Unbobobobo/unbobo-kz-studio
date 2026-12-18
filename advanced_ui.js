// Loaded in the workbench closure. Every solid edit goes through one undo transaction.
const SolidUI=(()=>{
 'use strict';
 const A=Advanced,inherit=(to,from)=>{if(typeof inheritTags==='function')inheritTags(to,from)};
 const axisOptions=names.map((n,j)=>[String(j),n+' 轴']);
 let keep='both',clipboard=null;
 function grid(columns=1){
   const n=el('div');n.style.cssText='display:grid;grid-template-columns:repeat('+columns+',minmax(0,1fr));gap:10px;align-items:end;min-width:0';return n
 }
 function select(label,values,id){
   const lab=el('label',label),input=el('select');if(id)input.id=id;
   for(const [k,t]of values)input.add(new Option(t,k));
   input.style.width='100%';lab.append(input);return [lab,input]
 }
 function num(label,n,id){
   const [l,x]=field(label,n);x.step='any';x.style.width='100%';if(id)x.id=id;return [l,x]
 }
 function check(label,on,id){
   const lab=el('label',null,'inline'),input=el('input');input.type='checkbox';input.checked=on;
   lab.style.cssText='display:flex;flex-direction:row;align-items:center;gap:7px;cursor:pointer';
   if(id)input.id=id;lab.append(input,document.createTextNode(label));return [lab,input]
 }
 const note=s=>el('div',s,'note');
 const confirmButton=(s,fn)=>[['取消'],[s,fn]];
 function lockField(){return check('锁定 UV · 缩放、旋转和顶点变形时让贴图跟随几何',A.uvLock,'badvLock')}
 function cutOptions(){
   const [lab,side]=select('切割后保留',[['both','两侧都保留'],['left','沿画线方向的左侧'],['right','沿画线方向的右侧']],'badvSide');
   side.value=keep;
   popup('批量切割','先多选 Brush，沿任意三视图拖线。切割平面会沿画线方向延伸，未穿过的物体保持不变。按住 Shift 松开鼠标临时留左，Alt 临时留右。',confirmButton('进入切割',()=>{
     keep=side.value;setMode2('cut');msg('已进入批量切割 · '+UKSI18N.source(side.selectedOptions[0])+'。从起点向终点拖线。')
   }),[lab])
 }
 function cut(ax,a,end,event={}){
   const side=event.shiftKey?'left':event.altKey?'right':keep,src=selected();
   const jobs=A.cut(src,ax,a,end,mat,side),rest=src.filter(i=>!jobs.some(j=>i===j.it)).map(i=>i.lines);
   if(!jobs.length)bad('切割线未穿过所选物体。');
   edit(()=>{
     const refs=A.applyCuts(jobs,inherit);selIds=pickFrom(refs.concat(rest));fi=-1
   },'切开 '+jobs.length+' 块，'+({both:'两侧都保留',left:'保留左侧',right:'保留右侧'})[side]+'。'+(rest.length?rest.length+' 块未切中，保持原样。':'')+'按 '+toolLabel('v')+' 继续选择。')
 }
 function transform(){
   const a=selected();if(!a.length)bad('先选择要变换的物体。');
   const box=B.bounds(a),wrap=grid(),first=grid(2),amountRow=grid(2),coords=grid(3);
   const [l1,op]=select('变换方式',[['rotate','任意角度旋转'],['mirror','镜像翻转'],['shear','倾斜'],['scale','单轴缩放']],'badvOp');
   const [l2,ax]=select('变换轴',axisOptions,'badvAxis'),[l3,val]=num('角度 / °',30,'badvAmount'),[l4,along]=select('随哪个轴的坐标偏移',axisOptions,'badvAlong');
   const [l5,pivot]=select('基准点',[['mid','选区中心'],['origin','世界原点'],['custom','自定坐标']],'badvPivot');
   const [lockLab,lock]=lockField(),hint=note(''),values=names.map((k,j)=>num(k,round(box.center[j])));
   ax.value=String(axes[active][2]);along.value=ax.value==='2'?'0':'2';
   first.append(l1,l2);amountRow.append(l3,l4);coords.append(...values.map(v=>v[0]));
   wrap.append(first,amountRow,l5,coords,lockLab,hint);
   function refresh(){
     const kind=op.value;
     l3.firstChild.nodeValue=kind==='scale'?'倍数':'角度 / °';
     amountRow.hidden=kind==='mirror';l4.hidden=kind!=='shear';coords.hidden=pivot.value!=='custom';
     if(kind==='shear'&&ax.value===along.value)along.value=String((+ax.value+1)%3);
     for(const o of along.options)o.disabled=o.value===ax.value;
     hint.textContent=({rotate:'角度按世界轴右手规则计算。负数反向旋转。',mirror:'沿所选轴反转坐标，中心面保持原位。',shear:'例：将 X 随 Z 偏移 45°，高度每增加 16 u，X 增加 16 u。',scale:'倍数小于 1 会缩小。形状过薄或超出边界时会停止。'})[kind]
   }
   op.onchange=()=>{val.value=op.value==='scale'?'1.25':op.value==='shear'?'15':'30';refresh()};ax.onchange=pivot.onchange=refresh;refresh();
   popup('几何变换 · '+a.length+' 个对象','选区保持相对位置。点实体只改变坐标，朝向与机关参数需单独调整。',confirmButton('应用变换',()=>{
     const origin=pivot.value==='mid'?box.center:pivot.value==='origin'?[0,0,0]:values.map(pair=>pair[1].valueAsNumber);
     if(op.value==='rotate')Repeat112.angle(+ax.value,val.valueAsNumber,pivot.value==='mid'?null:origin,lock.checked);
     else{
       const M=A.matrix(op.value,+ax.value,op.value==='mirror'?0:val.valueAsNumber,+along.value);
       edit(()=>A.affine(a,M,origin,lock.checked),'已应用'+UKSI18N.source(op.selectedOptions[0])+'。')
     }
     A.uvLock=lock.checked
   }),[wrap])
 }
 function merge(){
   const list=selected(),info=A.merge(list),g=I.geo(info.rows);
   const box=el('div',null,'meter');
   box.textContent='合并后 '+g.fs.length+' 个面，尺寸 '+g.size.map(round).join(' × ')+' u。原各块体积之和约 '+Math.round(info.sum).toLocaleString()+' u³，凸包约 '+Math.round(info.volume).toLocaleString()+' u³。';
   popup('合并为凸包 · '+list.length+' 块','空隙和内凹处会被填满，不能保留内部开口。共面材质可能被合并。实体归属及首块分组保留，可一次撤销。',confirmButton('确认合并',()=>{
     edit(()=>{A.applyMerge(list,info.rows,inherit);selIds=pickFrom([info.rows]);fi=-1},'已合并为一个凸 Brush。')
   }),[box])
 }
 function vertices(){
   const it=oneBrush(),pts=E.vertices(it.g),activeFace=it.g.fs[fi];
   if(pts.length>96)bad('所选物体超过 96 个顶点，请先分块。');
   const wrap=grid(),picks=el('div'),tools=el('div',null,'rowb'),count=el('span',null,'note');
   const [lab,op]=select('操作',[['delta','相对位移'],['to','对齐到指定坐标'],['scale','绕所选点中心缩放'],['rotate','绕所选点中心旋转']],'badvVertexOp');
   const xyz=grid(3),values=names.map(k=>num(k+' / u',0,'badvV'+k)),pair=grid(2);
   const [axisLab,axis]=select('旋转轴',axisOptions,'badvVAxis'),[amountLab,amount]=num('角度 / °',15,'badvVAmount');
   axis.value=String(axes[active][2]);xyz.append(...values.map(v=>v[0]));pair.append(amountLab,axisLab);
   const [lockLab,lock]=lockField(),hint=note(''),preview=el('span',null,'note');
   picks.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 8px;max-height:23vh;overflow:auto;padding:7px;border:1px solid var(--border);border-radius:7px';
   const onFace=p=>activeFace&&Math.abs(vec.dot(p,activeFace.n)-activeFace.d)<.01;
   const chosen=pts.map((p,j)=>{
     const [l,x]=check('#'+(j+1)+'　'+p.map(round).join('  '),!!onFace(p),'badvVPick'+j);
     l.style.cssText+=';font-family:Consolas,monospace;overflow-wrap:anywhere;min-height:23px';x.onchange=update;picks.append(l);return x
   });
   function ids(){return chosen.flatMap((v,i)=>v.checked?[i]:[])}
   function update(){count.textContent='已选 '+ids().length+' / '+pts.length;preview.textContent=''}
   function choosePts(label,test){const btn=el('button',label,'smallb');btn.type='button';btn.onclick=()=>{chosen.forEach((x,j)=>x.checked=test(pts[j],x,j));update()};tools.append(btn)}
   choosePts('全选',()=>true);choosePts('反选',(_,x)=>!x.checked);
   choosePts('顶层',p=>Math.abs(p[2]-it.g.hi[2])<.01);choosePts('底层',p=>Math.abs(p[2]-it.g.lo[2])<.01);
   if(activeFace)choosePts('当前面',onFace);
   tools.append(count);update();
   op.onchange=()=>{
     const use=op.value==='delta'||op.value==='to';pair.hidden=use;xyz.hidden=!use;axisLab.hidden=op.value!=='rotate';
     amountLab.firstChild.nodeValue=op.value==='rotate'?'角度 / °':'倍数';amount.value=op.value==='rotate'?'15':'1.25';
     values.forEach(([,x])=>{x.value=op.value==='delta'?'0':'';x.placeholder='不改'});
     hint.textContent=({delta:'给已勾选的顶点加上相同的 XYZ 位移。',to:'留空的轴保持原坐标。避免让多个点完全重合。',rotate:'正角度按世界轴右手规则计算，请至少选择两个顶点。',scale:'以所有勾选顶点的平均位置为中心等比缩放。'})[op.value];update()
   };
   op.onchange();
   function calculate(){
     const id=ids();if(!id.length)bad('请先勾选一个或多个顶点。');
     const m=op.value,c=vec.avg(id.map(j=>pts[j])),v=values.map(([,x])=>x.value===''?null:x.valueAsNumber);
     const value=amount.valueAsNumber;
     if(m==='to'&&v.every(n=>n===null))bad('请填写至少一个目标坐标。');
     if(m==='delta'&&(!v.every(Number.isFinite)||!v.some(n=>n!==0)))bad('请填写有效且不全为零的位移。');
     if((m==='rotate'||m==='scale')&&id.length<2)bad('此操作需要选择至少两个顶点。');
     if(m==='scale'&&!(value>0&&value<=100))bad('缩放倍数需大于 0 且不超过 100。');
     const M=m==='rotate'?A.matrix('rotate',+axis.value,value):null;
     const r=A.vertices(it,id,p=>{
       if(m==='delta')return S.add(p,v);
       if(m==='to')return p.map((n,j)=>v[j]===null?n:v[j]);
       const d=vec.sub(p,c);return S.add(c,M?M.map(row=>vec.dot(row,d)):d.map(x=>x*value))
     },lock.checked);
     return {r,g:I.geo(r),count:id.length}
   }
   const test=el('button','检查变形','smallb');test.onclick=()=>{try{const {g}=calculate();preview.textContent=g.fs.length+' 个平面，其中三角面 '+g.fs.filter(f=>f.poly.length===3).length+' 个。'}catch(e){preview.textContent=e.message}};
   const checkRow=el('div',null,'rowb');checkRow.append(test,preview);wrap.append(tools,picks,lab,xyz,pair,hint,lockLab,checkRow);
   wrap.addEventListener('input',()=>preview.textContent='');
   popup('多顶点编辑 · 非共面自动三角化','按世界坐标勾选顶点。变形后按凸包重建，非共面部分自动分面。UV 锁按每面三个锚点计算。',confirmButton('应用到物体',()=>{
     const info=calculate();edit(()=>{B.change(it,info.r);fi=-1},'已编辑 '+info.count+' 个顶点，重建 '+info.g.fs.length+' 个平面。');A.uvLock=lock.checked
   }),[wrap])
 }
 function uv(){
   const a=selected().filter(i=>!i.point),f=a.length===1?a[0].g.fs[fi]:null;
   const wrap=grid(),top=grid(2),fit=grid(2),replace=grid(2);
   const [opLab,op]=select('操作',[
    ['fit','铺满每个面'],['start','靠左上对齐'],['center','居中对齐'],['end','靠右下对齐'],['reset','重置纹理轴'],
    ['wrap','沿折角展开复制轴'],['paste','原样粘贴纹理轴'],['replace','批量替换贴图'],['null','批量刷 NULL']
   ],'badvUvOp');
   const choices=[['all','所选物体全部面'],['top','朝上面'],['bottom','朝下面'],['walls','竖直面']];
   if(f)choices.unshift(['face','当前面'],['except','除当前面以外'],['parallel','与当前面平行']);
   const [scopeLab,scope]=select('作用范围',choices,'badvUvScope');
   const [xl,x]=num('横向重复次数',1,'badvFitX'),[yl,y]=num('纵向重复次数',1,'badvFitY');
   const [fromLab,from]=select('原纹理',[...used()].sort().map(t=>[t,t]),'badvFrom');
   const [toLab,to]=select('新纹理',texNames().sort().map(t=>[t,t]),'badvTo');
   const [ratioLab,ratio]=check('按图片尺寸换算 UV，保留图案占地比例',true,'badvRatio');
   const [globalLab,global]=check('替换全图的同名纹理，包含隐藏物体',false,'badvGlobal');
   const [copyLab,withTex]=check('粘贴轴时同时替换为来源贴图',false,'badvPasteTex');
   const [lockLab,lock]=lockField(),hint=note(''),bar=el('div',null,'rowb'),state=note('');
   if(f)from.value=f.tex;else if(a.length&&a[0].g.fs.length)from.value=a[0].g.fs[0].tex;
   if(material(mat))to.value=mat;
   top.append(opLab,scopeLab);fit.append(xl,yl);replace.append(fromLab,toLab);
   const copy=el('button','复制当前面纹理轴','smallb');copy.disabled=!f;
   copy.onclick=()=>{
    clipboard={tex:f.tex,n:f.n.slice(),d:f.d,axes:f.axes.slice()};
    state.textContent='已复制 '+clipboard.tex+'　可跨选区粘贴。';msg('已复制当前面纹理轴。')
   };
   state.textContent=clipboard?'已复制 '+clipboard.tex:'在 3D 里点选来源面后复制。';
   bar.append(copy,state);
   function update(){
    const mode=op.value,rep=mode==='replace',paste=mode==='paste'||mode==='wrap';
    fit.hidden=mode!=='fit';replace.hidden=ratioLab.hidden=globalLab.hidden=!rep;copyLab.hidden=!paste;
    scope.disabled=rep&&global.checked;
    hint.textContent=({fit:'按各面自己的纹理轴和范围铺满。斜边面按投影包围矩形计算。',paste:'原样复制 U、V 轴、偏移和缩放。目标面若与纹理轴平行，请改用沿折角展开。',wrap:'将来源纹理绕两平面的交线旋转到目标面，保持交线处的纹理连续。',replace:'原图缺失时可取消比例换算，直接复用已有 UV。',null:'NULL 面在编译后不可见。自动跳过天空、水体、触发器和已有工具面，请确认范围。'})[mode]||'当前操作保持贴图名称和原尺寸比例。'
   }
   op.onchange=global.onchange=update;update();
   wrap.append(bar,top,fit,replace,ratioLab,globalLab,copyLab,hint,lockLab);
   function accepts(face,k,it){
    if(op.value==='replace'&&global.checked)return true;
    return ({face:it===a[0]&&k===fi,except:it!==a[0]||k!==fi,parallel:f&&Math.abs(vec.dot(face.n,f.n))>.99999,
      top:face.n[2]>.0001,bottom:face.n[2]<-.0001,walls:Math.abs(face.n[2])<=.0001,all:true})[scope.value]
   }
   popup('批量贴图与 UV 锁定','先复制来源面的纹理轴，再选目标，重新打开此窗口粘贴。直接修改单个面的参数仍用“面 UV”。',[
    ['关闭'],['只保存 UV 锁',()=>{A.uvLock=lock.checked;msg('UV 锁定已'+(A.uvLock?'开启。':'关闭。'))}],
    ['应用贴图',()=>{
     const mode=op.value,dest=mode==='replace'&&global.checked?items:a;
     if(!dest.length)bad('请先选择有表面的几何。');
     if(mode==='null'&&!material('NULL'))bad('未载入 NULL 纹理。');
     if(mode==='replace'&&(!to.value||from.value===to.value))bad('请选择不同的新纹理。');
     if((mode==='paste'||mode==='wrap')&&withTex.checked&&clipboard&&!material(clipboard.tex))bad('本工程缺少来源纹理，请导入对应 WAD。');
     const result=A.textures(dest,accepts,{mode,x:x.valueAsNumber,y:y.valueAsNumber,from:from.value,to:to.value,clip:clipboard,withTexture:withTex.checked,keepScale:ratio.checked},material);
     if(!result.count)bad('没有需要修改的面，请检查范围和参数。');
     if((mode==='null'||mode==='replace'&&global.checked)&&!confirm(UKSI18N.message('将修改 {0} 块物体上的 {1} 个面。确认应用？',result.jobs.length,result.count)))return;
     edit(()=>{for(const {it,rows} of result.jobs)B.change(it,rows)},'已更新 '+result.jobs.length+' 块物体的 '+result.count+' 个面。');A.uvLock=lock.checked
    }]
   ],[wrap])
 }
 return {transform,merge,vertices,uv,cutOptions,cut,get side(){return keep},get locked(){return A.uvLock}}
})();
