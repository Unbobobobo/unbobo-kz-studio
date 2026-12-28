// Maps are committed in a single editor transaction, only after the user chooses a source.
// A BSP report never modifies the open project, camera, history or preview library.
const ArchiveView=(()=>{
 const R=KZRead,mb=n=>(n/1048576).toFixed(2)+' MiB';
 let cancel=null;
 function readFile(f,signal){
   if(window.UKSWebView&&!(f instanceof Blob))return f.arrayBuffer(signal).then(bytes=>new Uint8Array(bytes));
   return new Promise((resolve,reject)=>{
     const reader=new FileReader(),stop=()=>reader.abort();
     signal.addEventListener('abort',stop,{once:true});
     reader.onload=()=>resolve(new Uint8Array(reader.result));
     reader.onabort=()=>reject(new DOMException('操作已取消。','AbortError'));
     reader.onerror=()=>reject(Error('系统无法读取所选文件，请检查文件是否仍然存在。'));
     reader.onloadend=()=>signal.removeEventListener('abort',stop);
     reader.readAsArrayBuffer(f)
   })
 }
 async function checkFiles(list){
   const files=Array.from(list),res=files.filter(f=>/\.res$/i.test(f.name)),bsps=files.filter(f=>/\.bsp$/i.test(f.name));
   if(res.length!==1||bsps.length>1)bad('请一次选择一份 RES，可同时选择一张 BSP 和配套资源。');
   if(files.length>15000)bad('一次最多核对 15000 个文件。');
   if(files.some(f=>!/\.(?:bsp|res|mdl|spr|wav|mp3|tga|bmp|wad|bik|txt)$/i.test(f.name)))bad('请选一份 RES、可选的 BSP 和资源文件。要核对 ZIP，请单独打开压缩包。');
   if(bsps.length&&bsps[0].size>R.ENTRY_LIMIT)bad('单张 BSP 上限为 128 MiB。');
   return load(res[0],files.filter(f=>f!==res[0]))
 }
 async function load(input,companions=[],keepCurrent=false){
   if(!input)return;
   if(!/\.(zip|bsp|res)$/i.test(input.name))bad('请选择 RES、GoldSrc BSP 或地图 ZIP。');
   const single=/\.bsp$/i.test(input.name),res=/\.res$/i.test(input.name),kzEnhanced=UKSPrefs.prefs.kzEnhanced;
   if(res&&input.size>R.RES_LIMIT)bad('RES 文件上限为 2 MiB。');
   if(input.size>(single?R.ENTRY_LIMIT:R.ZIP_LIMIT))bad(single?'单张 BSP 上限为 128 MiB。':'ZIP 超过 300 MB，请精简或拆分地图包。');
   if(cancel)cancel();
   const ctl=new AbortController(),signal=ctl.signal,dialog=b('modal'),panel=wrap10(),state=el('small','正在读取文件…');
   panel.append(state);panel.style.overflowWrap='anywhere';state.setAttribute('role','status');
   const stop=()=>ctl.abort();
   cancel=stop;
   popup(res?'RES 资源自查':single?'BSP 只读检查':'打开地图包',input.name+'　·　'+mb(input.size),[['取消',stop]],[panel]);wide10();
   const live=()=>!signal.aborted&&dialog.open&&panel.isConnected;
   const closed=()=>{
     if(dialog.open&&panel.isConnected)return;
     stop();if(cancel===stop)cancel=null;
     dialog.removeEventListener('close',closed);
     if(!dialog.open&&panel.isConnected){b('fields').replaceChildren();b('actions').replaceChildren()}
   };
   dialog.addEventListener('close',closed);
   const err=e=>{if(live()){b('error').textContent=e.message||'读取失败，请检查文件。';state.textContent='未更改当前工程。'}};
   function report(a){
     const top=el('strong',a.resOnly?a.name+'.res　·　只读':a.name+'　·　BSP v30　·　只读');
     const summary=el('small',a.resOnly?a.encoding+'　·　'+a.refCount+' 项资源　·　'+a.problems+' 项清单提醒':a.entities+' 个实体　'+a.faces+' 个面　'+a.clip+' 个碰撞节点　'+a.tex+' 张纹理　'+a.door+' 个门　'+a.tele+' 个传送区');
     const rows=el('div',null,'uklist');rows.id='barchiveReport';
     const lines=R.report(a);
     for(const [tag,text] of lines){
       const marker=el('strong',tag),note=el('span',text,'grow10');
       marker.style.cssText='width:42px;flex:none;font-size:12px;color:'+(tag==='已查'?'var(--mint)':tag==='复查'?'var(--gold)':'var(--light)');
       rows.append(row10(marker,note))
     }
     const name=a.name.replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,64);
     const save=wbtn('保存检查记录',()=>{
       const text=['UKS V{{UKS_VERSION}}　·　'+(kzEnhanced?'KZ 投稿检查':'CS 1.6 地图与资源检查'),top.textContent,summary.textContent,'',...R.report(a,true).map(([tag,line])=>'['+tag+'] '+line),'','报告只包含静态检查结果。'].join('\r\n');
       saveBlob(name+'_check.txt',new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}))
     });
     const n=wrap10(row10(top,el('span',null,'spc'),save),summary,rows);
     return n
   }
   try{
     const bytes=await readFile(input,signal);if(!live())return;
     const done=b('actions').firstElementChild;
     if(res){
       const map=companions.find(f=>/\.bsp$/i.test(f.name));
       const meta=map?R.bsp(await readFile(map,signal)):null;
       if(!live())return;
       const loose=companions.filter(f=>f!==map).map(f=>f.name);
       const picker=el('input'),result=el('div'),status=el('small'),clear=wbtn('移除目录',()=>render());
       picker.type='file';picker.multiple=true;picker.setAttribute('webkitdirectory','');picker.id='bresFolder';
       const choose=wbtn('核对资源目录',()=>picker.click());choose.id='bresChoose';
       const render=(paths,folder='')=>{
        if(!live())return;
        const info=R.checkRes(input.name,bytes,{paths,names:loose,bspName:map?.name,bsp:meta,kzEnhanced});
        result.replaceChildren(report(info));clear.hidden=!paths;
        status.textContent=[map?.name,loose.length?loose.length+' 个散文件':'',paths?folder+'　·　'+paths.length+' 个目录文件':''].filter(Boolean).join('　')||'仅检查清单';
        b('error').textContent=''
       };
       picker.onchange=()=>{
        if(!live()||!picker.files.length)return;
        try{
         if(picker.files.length>15000)bad('文件太多，请只选本图的资源目录，最多核对 15000 个文件。');
         const files=Array.from(picker.files),root=files[0].webkitRelativePath?.split('/')[0];
         if(!root)bad('未读取到目录路径。请重新选择资源文件夹，或直接检查 ZIP。');
         const keep=/^(?:models|sprites|sound|maps|media|gfx|overviews)$/i.test(root);
         render(files.map(f=>keep?f.webkitRelativePath:f.webkitRelativePath.slice(root.length+1)),root)
        }catch(e){if(live())b('error').textContent=e.message}
        finally{picker.value=''}
       };
       panel.replaceChildren(row10(choose,clear,picker,status),el('small','选择本图对应的 cstrike 目录，或单独选择 models、sound 等子目录。仅核对文件路径，不会上传。需要比较实体引用时，请同时打开 RES 和 BSP。'),result);
       done.textContent='关闭';render();return
     }
     if(single){
       const a=await R.analyze(input.name,bytes,signal,kzEnhanced);if(!live())return;
       panel.replaceChildren(report(a));done.textContent='关闭';return
     }
     const z=R.openZip(bytes),{source,bsps,wads,assets}=await R.catalog(z,signal);
     if(!live())return;
     if(!source.length&&!bsps.length)bad('包中未找到 UKS、MAP、JMF、RMF 或 BSP 地图。请先解开嵌套压缩包，再选择含地图的 ZIP。');
     const candidates=[...source,...bsps];
     const choice=options10(candidates.map((f,k)=>[k,(/\.(bsp)$/i.test(f.p)?'只读检查　':'编辑　')+f.p+'　·　'+mb(f.size)]));
     choice.id='barchiveChoice';
     const content=el('div'),apply=el('button','导入工程','primary');apply.id='barchiveApply';
     done.classList.remove('primary');b('actions').append(apply);
     panel.replaceChildren(lab10('地图文件　·　'+source.length+' 份源文件，'+bsps.length+' 张 BSP',choice),content,state);
     let serial=0;
     const show=async()=>{
       const index=Number(choice.value),f=candidates[index],seq=++serial;
       const current=()=>live()&&seq===serial;
       content.replaceChildren();b('error').textContent='';apply.hidden=true;apply.onclick=null;
       done.textContent='取消';
       if(index>=source.length){
         done.textContent='关闭';state.textContent=kzEnhanced?'检查 BSP 和投稿资源中…':'正在检查 BSP 和配套资源…';
         try{
           const a=await R.inspect(z,f,signal,kzEnhanced);if(!current())return;
           content.replaceChildren(report(a));state.textContent='只读检查，不反编译，不替换当前工程。'
         }catch(e){if(current())err(e)}
         return
       }
       const portable=await Resource16.packageInfo(z,f,signal);
       if(!current())return;
       const resources=portable?.assets||assets;
       const availableWads=portable?[]:wads;
       const aligned=availableWads.filter(w=>!w.p.includes('/')||w.p.slice(0,w.p.lastIndexOf('/'))===f.p.slice(0,f.p.lastIndexOf('/')));
       const options=[['none','不载入配套 WAD']];
       if(aligned.length&&aligned.length<availableWads.length)options.push(['near','同目录及根目录　·　'+aligned.length+' 个 WAD']);
       if(availableWads.length)options.push(['all','全部 WAD　·　'+availableWads.length+' 个']);
       const wad=options10(options,aligned.length&&aligned.length<availableWads.length?'near':availableWads.length?'all':'none');
       wad.id='barchiveWads';
       const [previewLabel,preview]=check10(portable?'恢复随包资源（仅当前工程引用的模型、精灵、声音与天空）':'一并载入场景预览资源（'+resources.length+' 个 MDL、SPR、TGA 或 PAK）',!!portable);
       const note=el('small',portable?'可携工程 ZIP。导入后可重新导出整包。单独保存 .uks.json 不含外部文件。':'WAD 按包内顺序载入，同名贴图由后一个覆盖。只会导入选择的源文件和资源，其他文件不运行、不解压到磁盘。');
       preview.id='barchiveAssets';const fields=wrap10();
       if(availableWads.length)fields.append(lab10('配套纹理',wad));
       if(resources.length||portable)fields.append(previewLabel);
       if(portable){
        const details=el('details'),text=el('div',portable.text);
        details.id='barchivePortable165';text.style.cssText='max-height:24vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px';
        details.append(el('summary','查看导出时的资源清单'),text);fields.append(details)
       }
       fields.append(note);content.replaceChildren(fields);apply.hidden=false;
       const selectedWads=()=>wad.value==='all'?availableWads:wad.value==='near'?aligned:[];
       const refresh=()=>{
         const list=[f,...selectedWads(),...(preview.checked?resources:[])],size=list.reduce((n,v)=>n+v.size,portable?.bytes||0);
         apply.disabled=size>R.SELECT_LIMIT||list.some(f=>f.size>R.ENTRY_LIMIT)||selectedWads().length>64||
           preview.checked&&(resources.length>Resource16.maxFiles||!!portable&&resources.some(a=>a.size>Resource16.assetLimit));
         state.textContent=apply.disabled?(portable?'选择内容超限。'+portable.sizes:'选择内容超限。单项最多 128 MiB，合计 192 MiB，最多 64 个 WAD 和 1024 个预览资源。'):
           '预计读取 '+mb(size)+'。确认后将在地图标签中打开。'+(preview.checked?'外部资源仅用于这份工程。':'')
       };
       wad.onchange=preview.onchange=refresh;refresh();
       apply.onclick=async()=>{
         if(!current()||apply.disabled)return;
         const rev=revision;
         apply.disabled=choice.disabled=wad.disabled=preview.disabled=true;b('error').textContent='';
         state.textContent='正在内存中解压并校验…';
         try{
           const a=await R.bundle(z,f,selectedWads(),preview.checked&&!portable?resources:[],signal);
           if(!current())return;
           if(portable&&preview.checked)Object.assign(a,await Resource16.restore(z,a.files[0].bytes,portable,signal));
           if(!current())return;
           if(rev!==revision)bad('解压期间工程已变更，请重新确认导入。');
           MapTabs.open(a.files,{quiet:true,keepCurrent});
           const miss=missing(),alerts=!!miss.length||!!a.issues?.length;
           const summary='已打开 '+f.p+'。'+(portable?(preview.checked?'已核对随包资源。':'仅载入工程。'):'载入 '+(a.files.length-1)+' 个 WAD。')+
            (miss.length?'还缺 '+miss.length+' 张贴图，请导入原 WAD。':'')+(a.issues?.length?'尚有 '+a.issues.length+' 项资源需复核。':'');
           dialog.close();msg(summary,alerts);
           if(a.preview.length){
             try{const info=await AssetView.load(a.preview);msg(summary+'　场景资源 '+info,alerts)}
             catch(e){msg(summary+'　资源预览失败。'+e.message,true)}
           }
         }catch(e){if(current()){err(e);apply.disabled=choice.disabled=wad.disabled=preview.disabled=false}}
       }
     };
     choice.onchange=()=>show().catch(err);await show()
   }catch(e){err(e)}
 }
 return {load,checkFiles}
})();
