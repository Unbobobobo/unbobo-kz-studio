// The WebView writes a matched pair in one folder. Browser previews download
// the same files in one ZIP so the companion names and paths stay together.
const OBJExportUI=(()=>{
 'use strict';

 async function png({texture,masked}){
  const image=canvas(texture.w,texture.h);
  image.getContext('2d').putImageData(new ImageData(OBJExport.rgba(texture,masked),texture.w,texture.h),0,0);
  const blob=await new Promise(resolve=>image.toBlob(resolve,'image/png'));
  if(!blob)bad('无法生成 PNG 贴图。');
  return new Uint8Array(await blob.arrayBuffer())
 }

 function open(){
  requirePathDecision();
  const desktop=window.uksDesktop?.exportOBJ;
  const name=OBJExport.fileStem(file);
  const [imageLabel,images]=check10('同时导出 PNG 贴图',false);
  images.id='bobjImages174';
  const desc=desktop
   ? '选择一次位置，UKS 会新建文件夹并写入同名的 OBJ 和 MTL。'
   : '下载的 ZIP 内包含同名的 OBJ 和 MTL。请完整解压后打开 OBJ。';
  popup('导出 OBJ + MTL',desc,[['取消'],[desktop?'选择导出位置…':'下载 ZIP',async()=>{
   requirePathDecision();
   const includeImages=images.checked;
   const mesh=OBJExport.build(items,material,{baseName:name,includeImages});
   const files={[name+'.obj']:mesh.obj,[name+'.mtl']:mesh.mtl};
   for(const image of mesh.images)files[image.image]=await png(image);
   const archive=S.zip(files);
   if(archive.size>310*1024*1024)bad('文件超过保存容量，请减小文件后再试。');
   let message;
   if(desktop){
    const result=await desktop(name,new Uint8Array(await archive.arrayBuffer()));
    if(result.error)bad(result.error);
    if(!result.ok)return;
    message=UKSI18N.message('已将 OBJ 和 MTL 导出到 {0}。',result.filename)
   }else{
    if(!await saveBlob(name+'_OBJ.zip',archive))return;
    message=UKSI18N.translate('已下载 OBJ 和 MTL，请完整解压后使用。')
   }
   const missing=mesh.missingCount;
   if(missing)message+=' '+UKSI18N.message('有 {0} 种材质缺贴图，已保留材质名和几何。',missing);
   msg(message,!!missing)
  }]], [wrap10(imageLabel,el('small','导出地图固体、UV、法线和材质分组。勾选后随文件保存已加载的贴图。'))])
 }
 return {open}
})();
