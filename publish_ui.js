// Mounted outside both editor layouts so the build dialog can stay open.
const PublishView=(()=>{
 let loading=false;
 const mb=n=>(n/1000000).toFixed(2)+' MB';
 async function open(){
  if(loading||$('publishDialog'))return;
  const download=$('downloadBsp'),filename=download.dataset.filename,kz=UKSPrefs.prefs.kzEnhanced;
  loading=true;
  try{
   if(!host||BuildView.busy||download.hidden||!filename)bad(kz?'请先在本机成功编译一次，再生成投稿包。':'请先在本机成功编译一次，再生成地图资源包。');
   const response=await editorFetch('bsp',{credentials:'omit',cache:'no-store'});
   if(!response.ok)bad('未找到最近的编译结果，请重新编译。');
   const header=response.headers.get('Content-Disposition')||'';
   if(header.match(/filename="([^"]+)"/i)?.[1]!==filename)bad('编译文件已更换，请重新编译当前地图。');
   if(Number(response.headers.get('Content-Length'))>KZRead.ENTRY_LIMIT)bad('单张 BSP 读取上限为 128 MiB。');
   const meta=Publish.inspect(filename,new Uint8Array(await response.arrayBuffer()),kz);
   if(!$('build').open)return;
   if(BuildView.busy||download.hidden||download.dataset.filename!==filename)bad('编译结果已更新，请重新打开打包工具。');
   dialog(meta)
  }catch(e){showBuildError(e.message)}
  finally{loading=false}
 }
 function dialog(meta){
  const root=el('dialog'),rows=[],kz=meta.kzEnhanced;
  root.id='publishDialog';root.setAttribute('aria-labelledby','publishHeading');
  root.innerHTML='<style>'+
   '#publishDialog{width:min(720px,96vw);background:var(--pane);color:var(--ink);border-color:var(--line);overflow-wrap:anywhere}'+
   '#publishDialog .pg{display:grid;gap:11px}#publishDialog label{color:var(--ink);font-size:13px}'+
   '#publishDialog :is(button,input,textarea){border-color:var(--line);color:var(--ink);background:var(--bg)}'+
   '#publishDialog button:not(:disabled):hover{border-color:var(--accent)}#publishDialog button.primary{background:var(--accent);color:var(--bg)}'+
   '#publishDialog .pb{padding:10px 12px;border:1px solid var(--line);border-radius:8px}'+
   '#publishDialog .pl{white-space:pre-wrap;font:12px/1.6 Consolas,monospace;max-height:130px;overflow:auto}'+
   '#publishDialog .pl label{padding:4px 0;font-size:12px;line-height:1.45}#publishDialog .pl label+label{border-top:1px solid var(--line)}'+
   '#publishDialog summary{cursor:pointer;font-size:13px}#publishDialog .amber{font-size:12px;white-space:pre-line}'+
   '#publishDialog .pa{position:sticky;bottom:-22px;background:var(--pane);border-top:1px solid var(--line);padding:10px 0}'+
   '#publishDialog .pg>*{min-width:0}#publishDialog [hidden]{display:none}'+
  '</style><div class="pg">'+
   '<div class="row"><h2 id="publishHeading">'+(kz?'生成社区投稿包':'生成地图资源包')+'</h2><code id="publishName"></code></div>'+
   '<small>使用上次成功编译的 BSP。ZIP 根目录对应 cstrike，文件只保存到本机。若工程有改动，请先重新编译。</small>'+
   (kz?'<div class="row"><label style="flex:1">Discord 用户名<input id="publishDiscord" autocomplete="off" maxlength="38" placeholder="填写自己的账号，将写入 author.txt" autofocus></label>'+
   '<label class="inline"><input type="checkbox" id="publishResubmit">重新投稿</label></div>'+
   '<label id="publishChangeBox" hidden>本次改动 · changes.txt<textarea id="publishChanges" maxlength="8000" placeholder="每行写一条改动"></textarea></label>':'')+
   '<div class="pg pb"><div class="row"><strong>附加资源</strong><div class="flex"><button id="publishLinked">匹配本机资源</button><button id="publishAdd">选文件</button><button id="publishDir">选资源目录</button><button id="publishClear" hidden>清空</button></div></div>'+
   '<input hidden type="file" multiple id="publishFiles" accept=".mdl,.spr,.wav,.mp3,.tga,.wad"><input hidden type="file" multiple webkitdirectory id="publishFolder">'+
   '<small>目录应包含 models、sprites、sound、gfx/env 或根目录 WAD，也可直接选 models 等目录。散文件按唯一引用名匹配。未引用的配套文件需手动勾选。</small>'+
   '<small id="publishStatus" hidden></small><div class="pl" id="publishRows" hidden></div>'+
   '<details id="publishMissing" class="amber" hidden><summary></summary><div class="pl"></div></details>'+
   '<div class="amber" id="publishNotes" hidden></div></div>'+
   '<div class="pg pb"><div class="row"><strong>ZIP 内容预览</strong><small id="publishSize"></small></div><div class="pl" id="publishPreview"></div></div>'+
   (kz?'<small>请核对地图名与现有地图是否相近，按投稿要求加社区标志，给资源使用独立路径和名称。工具不会改写 BSP，无法判断游戏自带资源、模型依赖或投稿资格。</small>'+
   '<label class="inline"><input type="checkbox" id="publishConfirm">我已核对地图名、社区标志、所有资源与未打包的引用。</label>':'<small>RES 按所选资源生成。保存前请核对未打包的引用，检查自定义模型依赖的配套文件。</small>')+
   '<div class="pa"><div id="publishError" role="alert" class="amber"></div><div class="row"><button id="publishClose">关闭</button><button class="primary" id="publishSave">保存 ZIP</button></div></div></div>';
  document.body.append(root);
  const p=k=>$('publish'+k),errors=p('Error'),confirm=p('Confirm'),save=p('Save'),preview=p('Preview'),missing=p('Missing');
  const info=meta.info;
  p('Name').textContent=meta.filename;
  const opts=()=>kz?{discord:p('Discord').value,resubmit:p('Resubmit').checked,changes:p('Changes').value,confirm:confirm.checked}:{};
  function refresh(reset=false){
   errors.textContent='';if(kz&&reset)confirm.checked=false;
   const opt=opts();if(kz)p('ChangeBox').hidden=!opt.resubmit;
   try{
    const q=Publish.plan(meta,rows,opt,true);
    const noWad=info.external&&!q.included.some(r=>/\.wad$/i.test(r.path));
    p('Size').textContent=(q.included.length+Object.keys(q.content).length)+' 个文件 · '+mb(q.size)+' / 300 MB';
    preview.textContent=[...Object.keys(q.content),...q.included.map(r=>r.path)].join('\n');
    missing.hidden=!q.missing.length;
    missing.firstElementChild.textContent='有 '+q.missing.length+' 条引用未打包，请确认是否为游戏自带资源';
    missing.lastElementChild.textContent=q.missing.join('\n');
    const notes=meta.warnings.slice();
    if(noWad)notes.push('尚未选择外部 WAD。');
    if(!info.external)notes.push('纹理已内嵌，无需附加编译用的 WAD。');
    p('Notes').hidden=!notes.length;p('Notes').textContent=notes.join('\n');
    save.disabled=q.size>Publish.MAX;
    if(save.disabled)errors.textContent=kz?'已超过 300 MB，请精简文件或联系社区管理员。':'已超过 300 MB，请精简文件。'
   }catch(e){preview.textContent='请先解决资源冲突。';p('Size').textContent='';save.disabled=true;errors.textContent=e.message}
  }
  function render(){
   const list=p('Rows');list.replaceChildren();list.hidden=p('Clear').hidden=!rows.length;
   for(const r of rows){
    const l=el('label',null,'inline'),c=el('input');c.type='checkbox';c.checked=r.selected;
    c.onchange=()=>{r.selected=c.checked;refresh(true)};
    l.append(c,el('span',r.path+'　'+mb(r.file.size)+(r.matched?'':' · 未直接引用')));list.append(l)
   }
   refresh(true)
  }
  function add(input){
   const found=[],n=input.files.length;
   for(const file of input.files){
    const r=Publish.candidate(meta,file);if(r)found.push(r)
   }
   input.value='';
   const used=new Set(rows.map(r=>r.path.toLowerCase()));let added=0;
   for(const r of found.sort((a,b)=>Number(b.matched)-Number(a.matched))){
    if(rows.length>=Publish.MAX_FILES)break;
    const key=r.path.toLowerCase();
    if(used.has(key))continue;
    used.add(key);rows.push(r);added++
   }
   p('Status').hidden=false;
   p('Status').textContent='新增 '+added+' 个资源。'+(n-added?'已跳过 '+(n-added)+' 个重复、超限、路径不明确或非白名单文件。重名时保留先选文件，可清空重选。':'')+' 仅支持字母、数字、短横线与下划线组成的名称。';
   render()
  }
  p('Files').onchange=e=>add(e.target);p('Folder').onchange=e=>add(e.target);
  p('Add').onclick=()=>p('Files').click();p('Dir').onclick=()=>p('Folder').click();
  p('Clear').onclick=()=>{rows.length=0;p('Status').hidden=true;render()};
  if(kz){
   p('Resubmit').onchange=()=>refresh(true);
   for(const k of ['Discord','Changes'])p(k).oninput=()=>refresh();
   confirm.onchange=()=>refresh()
  }
  p('Close').onclick=()=>root.close();root.onclose=()=>root.remove();
  root.onkeydown=e=>e.stopPropagation();
  save.onclick=async()=>{
   errors.textContent='';save.textContent='正在校验并打包…';
   const controls=[...root.querySelectorAll('button,input,textarea')];controls.forEach(c=>c.disabled=true);
   try{
    const zip=await Publish.build(meta,rows,opts());
    if(root.open){const result=await saveBlob(meta.name+'.zip',zip);if(result!==false)root.close()}
   }catch(e){errors.textContent=e.message}
   finally{controls.forEach(c=>c.disabled=false);save.textContent='保存 ZIP'}
  };
  p('Linked').hidden=!window.uksDesktop?.assetBatch;
  p('Linked').onclick=async()=>{
   p('Linked').disabled=true;
   try{
    const more=await Resource16.files(meta);
    if(root.open){add({files:more});if(!more.length)p('Status').textContent='没有新增匹配项。请展开未打包的引用，或手动选择资源。'}
   }catch(e){errors.textContent=e.message}finally{p('Linked').disabled=false}
  };
  const sky=SkyUI16.files(info.sky);
  if(sky.length===6){add({files:sky});p('Status').textContent='已加入工程保存的六张天空图。可取消勾选或清空重选。'}
  refresh();root.showModal()
 }
 return {open}
})();
