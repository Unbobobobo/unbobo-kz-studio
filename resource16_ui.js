// Scene materials remain in the project. These files are external references:
// the desktop process owns the local folder, and only relative names cross the bridge.
const Resource16=(()=>{
 const api16=window.uksDesktop;
 const available=!!(api16?.chooseAssets&&api16?.assetBatch);
 const empty=()=>({configured:false,remember:false,label:'',found:0,total:0,issues:[],busy:false});
 let state=empty(),serial=0,project=null,timer=null,redraw=null;
 function show(patch){
  state={...state,...patch};if(redraw?.panel.isConnected)redraw.render()
 }
 function references(document=doc,meta=sceneMeta,portable=false){
  const refs=new Map(),issues=[],conflicts=new Set();
  function add(p){
   if(!Publish.valid(p)){
    // Invalid source strings may contain author names or absolute paths.
    const label=portable?'第 '+(issues.length+1)+' 项':p.slice(0,150);
    if(issues.length<1024)issues.push(label+'　路径格式不支持，请检查实体资源键值');
    return
   }
   const key=p.toLowerCase();
   if(portable&&refs.has(key)&&refs.get(key)!==p&&!conflicts.has(key)){
    conflicts.add(key);issues.push('路径大小写冲突　'+refs.get(key)+' / '+p+'，请统一引用');
   }
   if(!refs.has(key))refs.set(key,p)
  }
  for(const e of document)for(const [field,value] of Object.entries(e.kv)){
   if(portable){
    // Arbitrary display text, entity names and targets can happen to end in
    // .mdl or .wav. Only fields that carry files participate in a transfer.
    if(!/^(?:model\d*|sprite\d*|texture|gibmodel|shootmodel|viewmodel|weaponmodel|wpnmodel|v_model|w_model|p_model|noise\d*|sound\d*|message|movesnd|stopsnd|sample|firesound|firesound2|pathsound|rotatesound|renderfxsound)$/i.test(field))continue;
    if(/^message$/i.test(field)&&!/^(?:ambient_generic|speaker|env_sound)$/i.test(e.kv.classname))continue
   }
   const src=String(value||'').trim().replace(/\\/g,'/');
   if(/\.(?:wav|mp3)$/i.test(src))add(/^sound\//i.test(src)?src:'sound/'+src);
   else if(/\.(?:mdl|spr)$/i.test(src))add(src)
  }
  const sky=String(document[0]?.kv.skyname||'').trim();
  if(sky&&(portable||!Sky16.panels(meta?.sky16,sky)))for(const side of Sky16.sides)add('gfx/env/'+sky+side+'.tga');
  for(const key of conflicts)refs.delete(key);
  return {paths:[...refs.values()],issues,sky}
 }
 let pendingScan=null;
 function scan(){
  if(!available)return Promise.resolve();
  clearTimeout(timer);timer=null;
  const run=scanFiles();
  pendingScan=run;
  return run.finally(()=>{if(pendingScan===run)pendingScan=null})
 }
 async function previewReady(){
  if(!available)return;
  if(timer!==null)await scan();
  const current=pendingScan;if(current)await current
 }
 async function scanFiles(){
  const id=++serial,key=projectKey14;
  const current=()=>id===serial&&key===projectKey14;
  show({busy:true});
  try{
   const {paths,issues}=references();
   const result=await api16.assetBatch(paths.slice(0,2048));
   if(!current())return;
   if(result.error)throw Error(result.error);
   const rows=[],sources=new Map(result.rows.map(r=>[r.path,r]));
   let found=0;
   if(paths.length>2048)issues.push('超出一次 2,048 项的核对上限，请分批检查。');
   for(const path of paths.slice(0,2048)){
    const local=AssetView.local165(path);
    if(local&&!problem(path,local)){found++;continue}
    const row=sources.get(path);
    if(!row||row.issue){issues.push(path+'　'+(row?.issue||'未载入，且未关联目录'));continue}
    if(!row.present){
     try{Publish.checkHeader(row.path,row.bytes)}
     catch{issues.push(row.path+'　文件头与格式不匹配');continue}
     if(/\.(?:mdl|spr|tga)$/i.test(row.path))rows.push(row)
    }
    found++
   }
   // Companion textures are a local preview convenience only. Do not add
   // inferred assets to the MAP, portable project, RES or publication ZIP.
   const companions=[],seen=new Set(paths.map(p=>p.toLowerCase()));
   for(const p of paths.slice(0,2048)){
    if(!/\.mdl$/i.test(p))continue;
    const partner=Assets.companion(p,AssetView.local165(p)||sources.get(p)?.bytes);
    if(!partner||seen.has(partner.toLowerCase())||!Publish.valid(partner))continue;
    seen.add(partner.toLowerCase());
    if(paths.length+companions.length>=2048){issues.push('超出一次 2,048 项的核对上限，请分批检查。');break}
    companions.push(partner)
   }
   if(companions.length){
    const missing=companions.filter(p=>problem(p,AssetView.local165(p)));
    found+=companions.length-missing.length;
    paths.push(...companions);
    if(missing.length){
     let extra;
     if(result.configured){
      extra=await api16.assetBatch(missing);
      if(!current())return;
      if(extra.error)throw Error(extra.error);
      if(extra.epoch!==result.epoch)throw Error('资源目录已变化，请重新核对。')
     }
     const paired=new Map((extra?.rows||[]).map(r=>[r.path,r]));
     for(const path of missing){
      const row=paired.get(path),issue=row?.issue||problem(path,row?.bytes);
      if(issue){issues.push(path+'　'+issue);continue}
      rows.push(row);found++
     }
    }
   }
   const missed=AssetView.linked16(rows);
   if(missed)issues.push('预览库容量不足，另有 '+missed+' 项未显示。');
   const {configured,label,remember}=result;
   show({configured,label,remember,total:paths.length,found,issues,busy:false})
  }catch(e){if(current()){
   AssetView.linked16([]);
   show({issues:[e.message],found:0,busy:false})
  }}
 }
 function changed(){
  AssetView.project165();
  if(!available||project===projectKey14)return;
  clearTimeout(timer);project=projectKey14;serial++;
  show({total:0,found:0,issues:[],busy:false});
  timer=setTimeout(scan,80)
 }
 async function settings(action,remember){
  const result=await api16.chooseAssets(action,!!remember);
  if(result.error)throw Error(result.error);
  if(result.canceled)return false;
  show({configured:result.configured,remember:result.remember,label:result.label});
  await scan();return true
 }
 function block(refresh){
  const panel=el('div');panel.id='bresource16';
  if(!available){panel.hidden=true;return panel}
  const row=el('div',null,'rowb'),pick=el('button','关联资源目录'),check=el('button','重新核对'),clear=el('button','解除关联'),
   [rememberLabel,remember]=check10('下次启动继续使用',state.remember),summary=el('div',null,'note'),details=el('details'),list=el('div'),title=el('summary');
  panel.style.cssText='display:grid;gap:7px;padding:9px 10px;border:1px solid var(--border);border-radius:7px;min-width:0';
  row.style.flexWrap='wrap';pick.id='bresourcePick16';check.id='bresourceCheck16';clear.id='bresourceClear16';remember.id='bresourceRemember16';
  summary.id='bresourceSummary16';summary.setAttribute('role','status');
  details.id='bresourceMissing16';list.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:92px;overflow:auto;font:12px/1.65 Consolas,monospace';
  row.append(pick,check,clear,rememberLabel);details.append(title,list);panel.append(row,summary,details);
  let working=false;
  const render=()=>{
   if(!panel.isConnected&&redraw?.panel!==panel)return;
   const busy=working||state.busy;
   pick.disabled=check.disabled=clear.disabled=remember.disabled=busy;
   pick.textContent=state.configured?'更换目录':'关联资源目录';
   clear.hidden=!state.configured;check.hidden=!state.configured&&!state.total;
   if(state.configured)remember.checked=state.remember;
   summary.textContent=state.busy?'正在核对当前工程的资源…':state.configured?
    '已关联 '+state.label+'　找到 '+state.found+' / '+state.total+' 项。模型、精灵和天空用于预览，声音仅检查文件。':
    (state.total?'本工程已载入 '+state.found+' / '+state.total+' 项。':'')+'可选择 cstrike 根目录补齐引用。仅在本机读取，目录不会写入工程。';
   details.hidden=!state.issues.length;
   title.textContent='需要核对 '+state.issues.length+' 项';
   list.textContent=state.issues.join('\n');
   if(!busy)refresh()
  };
  redraw={panel,render};
  async function act(fn){
   if(working)return;
   const keep=remember.checked;
   working=true;render();
   try{await fn(keep)}
   catch(e){show({issues:[e.message]})}
   finally{working=false;render()}
  }
  pick.onclick=()=>act(keep=>settings('pick',keep));
  check.onclick=()=>act(scan);
  clear.onclick=()=>act(async()=>{if(await settings('clear',false))remember.checked=false});
  remember.onchange=()=>{if(state.configured)act(keep=>settings('remember',keep))};
  render();
  api16.chooseAssets('status').then(r=>{
   if(panel.isConnected&&!working&&!state.busy&&!r.error)show({configured:r.configured,remember:r.remember,label:r.label})
  }).catch(()=>{});
  return panel
 }
 // Reuse resources restored from a portable project when building a game ZIP.
 // USB transfers do not require the original machine's directory to be linked.
 async function files(meta){
  const embedded=new Set(Object.keys(Sky16.entries(sceneMeta.sky16,meta.info?.sky||'')).map(s=>s.toLowerCase()));
  const paths=[...meta.paths.values()].filter(p=>Publish.valid(p)&&!embedded.has(p.toLowerCase()));
  const key=projectKey14,rev=revision,data=new Map();
  const check=()=>{if(key!==projectKey14||rev!==revision)bad('工程已更换或修改，请重新编译并核对资源。')};
  for(const p of paths){
   const bytes=AssetView.local165(p);if(!bytes)continue;
   try{Publish.checkHeader(p,bytes);data.set(p,bytes)}catch{}
  }
  const needed=paths.filter(p=>!data.has(p));
  if(needed.length&&available){
   const status=await api16.chooseAssets('status');check();
   if(status.configured||!data.size&&await settings('pick',false)){
    check();
    const result=await api16.assetBatch(needed,'pack');check();
    if(result.error)bad(result.error);
    for(const row of result.rows){
     if(row.issue||!row.bytes)continue;
     try{Publish.checkHeader(row.path,row.bytes);data.set(row.path,row.bytes)}catch{}
    }
   }
  }
  return paths.filter(p=>data.has(p)).map(p=>{
   const f=new File([data.get(p)],p.split('/').pop());
   Object.defineProperty(f,'webkitRelativePath',{value:'cstrike/'+p});return f
  })
 }

 const reportName='UKS-Resources.txt',signature='UKS-PORTABLE/1',maxFiles=1024,assetLimit=64*1048576,reportLimit=1048576;
 const sizes='工程上限 128 MiB，每项资源上限 64 MiB，最多 1,024 项，工程、清单与资源合计不超过 192 MiB。';
 const mb=n=>(n/1048576).toFixed(2)+' MiB',encode=t=>new TextEncoder().encode(t);
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const safeProjectName=n=>(/^(?:con|aux|nul|prn|com\d|lpt\d)$/i.test(n)?'map_':'')+n+'.uks.json';
 function problem(path,bytes){
  if(!bytes||!bytes.length)return '未找到';
  if(bytes.length>assetLimit)return '超过 64 MiB';
  try{Publish.checkHeader(path,bytes)}catch{return '文件头与格式不匹配'}
  return ''
 }
 // Collect only exact names requested by this document. A same-basename preview
 // of a file in another folder is deliberately excluded.
 async function collect(document,meta,alive){
  const {paths,issues,sky}=references(document,meta,true);
  if(paths.length>maxFiles)bad('当前工程直接引用超过 1,024 项，请先精简资源。');
  const fixed=Sky16.entries(meta.sky16,sky),needs=paths.filter(p=>!Object.hasOwn(fixed,p));
  const remote=new Map();
  if(available&&needs.length){
   const result=await api16.assetBatch(needs,'pack');
   if(!alive())return;
   if(result.error)issues.push('关联目录　'+result.error);
   else for(const row of result.rows)remote.set(row.path,row)
  }
  const rows=[];
  for(const path of paths){
   const fixedSky=fixed[path],local=fixedSky||AssetView.local165(path),disk=remote.get(path);
   const localIssue=problem(path,local),diskIssue=disk?.issue||problem(path,disk?.bytes);
   const choices=[];
   if(!localIssue)choices.push({tag:fixedSky?'工程天空':'预览库',bytes:local});
   if(!diskIssue&&(!choices.length||!same(local,disk.bytes)))choices.push({tag:'关联目录',bytes:disk.bytes});
   if(!choices.length){
    const detail=local?localIssue:diskIssue;
    issues.push(path+'　'+detail);continue
   }
   if(local&&localIssue)issues.push(path+'　预览库中'+localIssue+'，已改用关联目录');
   rows.push({path,choices,selected:choices.length===1?0:-1})
  }
  return {rows,issues}
 }
 function report(name,rows,issues){
  const {translate:t,message:m}=UKSI18N;
  const lines=[signature,name,'',t('UKS 可携工程 · 资源清单'),
    t('在 UKS 中打开原 ZIP，勾选随包资源并导入。单独打开 .uks.json 不会载入外部资源。'),
    t('本包只收集地图直接引用的模型、精灵、声音与天空。请自行复核模型配套和插件动态资源。'),t(sizes),''];
  let count=0,bytes=0;
  for(const r of rows){
   const pick=r.choices[r.selected];
   if(pick){count++;bytes+=pick.bytes.length}
   lines.push((pick?m('已带入　{0}　{1} B',t(pick.tag),pick.bytes.length):t('未带入'))+'　'+r.path+(r.choices.length>1?'　'+t('同路径内容有差异'):''))
  }
  lines.push('',m('共带入 {0} 项，需复核 {1} 项。',count,issues.length+rows.length-count),...issues.map(t),'');
  const text=encode('\ufeff'+lines.join('\r\n'));
  return {text,count,bytes:bytes+text.length,missing:issues.length+rows.length-count}
 }
 async function portable(){
  requirePathDecision();
  const identity=projectKey14,rev=revision,name=safeProjectName(file),destination=file+'-portable.zip';
  const body=encode(project2(true)),panel=wrap10(),dialog=b('modal');
  const summary=el('strong','正在核对当前工程引用…'),details=el('div'),list=el('div'),note=el('small',sizes);
  const [confirmLabel,confirm]=check10('我已核对未带入的资源，仍要导出这份工程');
  const save=el('button','保存可携工程 ZIP','primary');
  save.id='bportableSave165';summary.id='bportableStatus165';list.id='bportableList165';
  confirm.id='bportableConfirm165';details.id='bportableIssues165';
  list.style.cssText='display:grid;gap:5px;max-height:29vh;overflow:auto;overflow-wrap:anywhere';
  details.style.cssText='max-height:16vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--gold)';
  details.hidden=confirmLabel.hidden=true;save.disabled=true;
  panel.append(summary,note,details,list,confirmLabel);
  popup('导出可携工程 ZIP','在另一台电脑用“文件 → 打开”导入整个 ZIP。仅收集本图直接引用的模型、精灵、声音与天空。模型配套文件和插件动态依赖请另行核对。',[['取消']],[panel]);
  wide10();const cancel=b('actions').firstElementChild;
  cancel.classList.remove('primary');b('actions').append(save);
  const visible=()=>dialog.open&&panel.isConnected;
  const current=()=>identity===projectKey14&&revision===rev;
  const stale='当前工程已更换或修改，请重新导出。';
  const release=()=>{
   if(visible())return;
   dialog.removeEventListener('close',release);save.onclick=null;confirm.onchange=null;list.replaceChildren()
  };
  dialog.addEventListener('close',release);
  try{
   const result=await collect(doc,sceneMeta,visible);
   if(!visible())return;
   if(!current())bad(stale);
   const {rows,issues}=result;
   for(const m of missing())if(issues.length<2048)issues.push('工程缺少纹理　'+m.slice(0,40)+'，请补齐 WAD');
   const conflicts=rows.filter(r=>r.choices.length>1);
   const warning=conflicts.map(r=>r.path+'　预览库与关联目录内容不同，请在下方选择来源');
   if(issues.length||warning.length){details.hidden=false;details.textContent=[...warning,...issues].join('\n')}
   const update=()=>{
    const plan=report(name,rows,issues),size=body.length+plan.bytes;
    const over=size>KZRead.SELECT_LIMIT||plan.text.length>reportLimit;
    const undecided=conflicts.filter(r=>r.selected===-1).length;
    summary.textContent=name+'　·　已选 '+plan.count+' 项　·　'+mb(size)+'　·　'+(undecided?'待选来源 '+undecided+' 项':plan.missing?'需复核 '+plan.missing+' 项':'引用已齐');
    b('error').textContent=over?'超过可恢复的容量限制，请取消部分资源或精简工程后再导出。':'';
    confirmLabel.hidden=!plan.missing||!!undecided;
    save.disabled=over||!!undecided||!!plan.missing&&!confirm.checked;
    return plan
   };
   const changed=()=>{confirm.checked=false;update()};
   for(const r of [...conflicts,...rows.filter(r=>r.choices.length===1)]){
    const line=el('div',null,'rowb ukrow');line.style.minWidth='0';
    if(r.choices.length>1){
     const pick=options10([[-1,'请选择来源'],...r.choices.map((v,i)=>[i,v.tag+' · '+mb(v.bytes.length)]),[-2,'不带入']],-1);
     pick.setAttribute('aria-label',r.path+' 的来源');pick.onchange=()=>{r.selected=Number(pick.value);changed()};
     line.append(pick,el('span',r.path,'grow10'))
    }else{
     const pick=r.choices[0],[label,tick]=check10(r.path,true);
     label.style.minWidth='0';tick.onchange=()=>{r.selected=tick.checked?0:-2;changed()};
     line.append(label,el('span',null,'spc'),el('small',pick.tag+' · '+mb(pick.bytes.length)))
    }
    list.append(line)
   }
   confirm.onchange=update;update();
   save.onclick=async()=>{
    if(!visible()||save.disabled)return;
    if(!current()){b('error').textContent=stale;save.disabled=true;return}
    const plan=update();if(save.disabled)return;
    save.disabled=cancel.disabled=true;
    try{
     const entries=Object.create(null);entries[name]=body;entries[reportName]=plan.text;
     for(const r of rows)if(r.selected>=0)entries[r.path]=r.choices[r.selected].bytes;
     const zip=S.zip(entries);
     if(zip.size>KZRead.ZIP_LIMIT)bad('工程 ZIP 超过 300 MB，请减少资源。');
     const saved=await saveBlob(destination,zip);
     if(!visible())return;
     if(saved){
      dialog.close();msg('已导出可携工程 ZIP，包含 '+plan.count+' 项外部资源。'+(plan.missing?'请查看 '+reportName+' 中 '+plan.missing+' 项待复核内容。':''),!!plan.missing)
     }else{update();b('error').textContent='已取消或未完成导出。'}
    }catch(e){if(visible()){update();b('error').textContent=e.message}}
    finally{cancel.disabled=false}
   }
  }catch(e){if(visible()){summary.textContent='未导出工程。';b('error').textContent=e.message}}
 }

 // The text file labels the package for convenient opening, but it is not
 // trusted as an instruction or allowlist. Recompute paths from the actual MAP.
 async function packageInfo(z,src,signal){
  if(!/^[\w-]+\.uks\.json$/i.test(src.p))return;
  const f=z.files.find(f=>f.p===reportName);
  if(!f||f.size>reportLimit)return;
  const text=new TextDecoder().decode(await z.read(f,reportLimit,signal));
  if(!text.startsWith(signature+'\r\n'+src.p+'\r\n'))return;
  const assets=z.files.filter(f=>Publish.valid(f.p)&&/\.(mdl|spr|wav|mp3|tga)$/i.test(f.p));
  return {assets,bytes:f.size,text:text.split('\n').slice(2).join('\n').trim(),sizes}
 }
 async function restore(z,content,info,signal){
  const saved=JSON.parse(I.text(content)),document=I.readMAP(saved.source).all;
  const {paths,issues,sky}=references(document,saved.meta,true),byPath=new Map(info.assets.map(f=>[f.p.toLowerCase(),f]));
  const fixed=Sky16.entries(saved.meta?.sky16,sky),preview=[];
  if(paths.length>maxFiles||info.assets.length>maxFiles||info.assets.some(f=>f.size>assetLimit)||content.length+info.bytes+info.assets.reduce((n,f)=>n+f.size,0)>KZRead.SELECT_LIMIT)
   bad('可携工程选择超限。'+sizes);
  for(const path of paths){
   const f=byPath.get(path.toLowerCase());
   if(Object.hasOwn(fixed,path))continue;
   if(!f){issues.push(path+'　未找到');continue}
   const bytes=await z.read(f,assetLimit,signal);
   const issue=problem(path,bytes);if(issue)bad(path+'　'+issue+'，请修复压缩包或取消勾选随包资源。');
   preview.push({name:path,bytes:bytes.slice()})
  }
  return {preview,issues}
 }
 return {changed,block,files,scan,previewReady,portable,packageInfo,restore,assetLimit,maxFiles,get state(){return {...state,issues:state.issues.slice()}}}
})();
