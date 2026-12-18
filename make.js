const fs=require('fs'),{code,read}=require('./boot');
const {productName,version}=require('./desktop/package.json');
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('UKS 版本号应为 X.X.X');
const bio=JSON.parse(read('welcome.json'));
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const title=escapeText(productName+' V'+version);
const render=name=>read(name).replaceAll('{{UKS_VERSION}}',version).replaceAll('{{UKS_TITLE}}',()=>title);
const bioBody=bio.paragraphs.map(p=>'<p>'+escapeText(p)+'</p>').join('')+
 '<p class="contact">联系邮箱<a href="mailto:'+escapeText(bio.email)+'">'+escapeText(bio.email)+'</a></p>'+
 '<p class="thanks">'+escapeText(bio.thanks)+'</p>';
const header=render('workbench.html').replace('<!--GUIDE-->',()=>read('reference.html'));
const logo=header.match(/class="word rowb"[^>]*>(<svg.*?<\/svg>)/)[1];
function preview(type,label){
 function swatch(dark,w){
  return '<svg width="'+w+'" height="64" viewBox="0 0 '+w+' 64" preserveAspectRatio="none">'+
  '<path d="M0 0H128V64H0Z" fill="'+(dark?'#172331':'#f5f9fb')+'"/>'+
  '<path d="M0 13h128M89 13v52M0 38h89M44 13v51" stroke="'+(dark?'#405566':'#bccdd8')+'"/>'+
  '<path d="M6 6h14m77 15h23m-23 7h16m-16 8h18" stroke="'+(dark?'#8395a5':'#829aa9')+'" stroke-width="3" stroke-linecap="round"/>'+
  '<g stroke="'+(dark?'#83e6c5':'#147960')+'" fill="'+(dark?'#255049':'#bdebdc')+'">'+
  '<path d="M9 20h15v9H9zm20 4h8v9h-8zM9 47h13v6H9zm19-5h9v11h-9zM52 27l14-7 14 7-14 7zm1 20h23v9H53z"/></g></svg>';
 }
 const art=type==='system'?swatch(false,64)+'<g transform="translate(64)"><svg width="64" height="64" viewBox="64 0 64 64" preserveAspectRatio="none">'+swatch(true,128)+'</svg></g>':swatch(type==='dark',128);
 return '<label><span class="mini"><svg aria-hidden="true" viewBox="0 0 128 64" preserveAspectRatio="none">'+art+'</svg></span><input type="radio" name="uksTheme" value="'+type+'">'+label+'</label>';
}
const intro=render('onboarding.html').replace('<!--LOGO-->',()=>logo).replace('<!--TITLE-->',()=>escapeText(bio.title))
 .replace('<!--INTRO-->',()=>bioBody).replace('<!--THEMES-->',()=>preview('dark','深色模式')+preview('light','浅色模式')+preview('system','跟随系统'));
const guide=render('reference.js').replace('/*AIRGUIDE*/',()=>read('airguide.js'));
const plugins=['providers_ui.js','advanced_ui.js','assets_ui.js','scene_ui.js','jump_ui.js','backup_ui.js','build_ui.js','tools_ui.js','spatial_ui.js','landscape_view.js','landscape_ui.js','refine_ui.js','archive_ui.js','publish_ui.js','flight_ui.js'];
const template=render('ui.html')
 .replace('</head>',()=>'<script>'+read('start.js')+'</script></head>')
 .replace('<body><main>',()=>'<body>'+header+'<style>'+read('theme.css')+read('studio10.css')+read('landscape.css')+read('refine.css')+read('flight.css')+'</style>'+intro+read('providers.html')+'<style>'+read('skins.css')+'</style><main id="classic" hidden>')
 .replace('<button id="undo"', '<button id="breturn">返回三视图</button><button class="primary" id="bsend">送入三视图</button><button id="undo"');
const out=template.replace('/*LIB*/',()=>read('package/build/three.min.js'))
 .replace('/*ENGINE*/',()=>code.replace(/<\/script/gi,'<\\/script'))
 .replace('/*APP*/',()=>read('app.js')+'\n;'+render('workbench.js').replace('/*GUIDE*/',()=>plugins.map(render).join('\n;')+'\n;'+guide)+'\n;'+read('onboarding.js'));
if(!out.includes('<title>'+title+'</title>')||/\{\{UKS_(?:TITLE|VERSION)\}\}/.test(out))throw Error('请检查窗口标题和版本号。');
fs.writeFileSync('UKS.html',out);
