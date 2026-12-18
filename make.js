const fs=require('fs'),{code,read}=require('./boot');
const {productName,version,edition=''}=require('./desktop/package.json');
if(typeof version!=='string'||!/^\d+\.\d+$/.test(version)||version.split('.').some(x=>Number(x)>65535))throw Error('UKS 版本号应为 X.X，每段数字范围为 0–65535。');
if(!/^[a-z0-9-]{0,12}$/.test(edition))throw Error('请检查版本后缀。');
const displayVersion=[version,edition].filter(Boolean).join(' ');
const bio=JSON.parse(read('welcome.json'));
const i18n=require('./locale.cjs');
const languageLayer=read('i18n.js').replace('/*I18N_DATA*/[]',()=>i18n.embed().replaceAll('{{UKS_VERSION}}',displayVersion).replaceAll('{{UKS_NUMBER}}',version));
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Embed only the original artwork approved by the author. A checksum
// guards against mix-ups at build time. Payment terms live with the provider.
function renderSupport({currency,amountFen,provider,jpegBase64}){
 if(currency!=='CNY'||amountFen!==500)throw Error('作者支持只允许人民币 5 元。');
 if(provider===''&&jpegBase64==='')return '暂未开放收款，感谢你的心意。';
 if(provider!=='支付宝'||typeof jpegBase64!=='string'||jpegBase64.length>2000000)throw Error('收款码配置错误。');
 const image=Buffer.from(jpegBase64,'base64');
 const checksum=require('node:crypto').createHash('sha256').update(image).digest('hex');
 if(jpegBase64!==image.toString('base64')||checksum!=='80298670c625d164c588efb7950339663405423c0639dc0867ad17d3cea4d670')
  throw Error('收款码与作者提供的 5 元原图不符，请重新核对。');
 return '<img alt="支付宝收款码，固定 5 元" draggable="false" src="data:image/jpeg;base64,'+jpegBase64+'">请使用支付宝扫码并核对收款人。若金额可改或与 5 元不符，请取消付款。'
}
const title=escapeText(productName+' V'+version+(edition?' '+edition:''));
const vhltRelease='https://github.com/twhl-community/VHLT-V34/releases/tag/V34';
const compilerNotice='<p class="compilerNotice"><b>免责声明</b>VHLT 是第三方工具，请遵守其<a href="https://github.com/twhl-community/VHLT-V34/blob/master/src/Terms%20of%20Use.txt" target="_blank" rel="noopener noreferrer">许可条款</a>。UKS 不保证编译结果。</p>';
const render=name=>read(name).replaceAll('<!--COMPILER_NOTICE-->',()=>compilerNotice).replaceAll('{{VHLT_RELEASE}}',vhltRelease).replaceAll('{{UKS_VERSION}}',displayVersion).replaceAll('{{UKS_NUMBER}}',version).replaceAll('{{UKS_TITLE}}',()=>title);
const bioBody=bio.paragraphs.map(p=>'<p>'+escapeText(p)+'</p>').join('')+
 '<p class="independence">'+escapeText(bio.independence)+'</p>'+
 '<p class="contact">联系邮箱<a href="mailto:'+escapeText(bio.email)+'">'+escapeText(bio.email)+'</a></p>'+
 '<p class="thanks">'+escapeText(bio.thanks)+'</p>';
const header=render('workbench.html').replace('<!--TEXLAB-->',()=>read('texlab.html')).replace('<!--VISION-->',()=>read('vision.html')).replace('<!--GUIDE-->',()=>read('reference.html'));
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
const intro=render('onboarding.html').replaceAll('<!--LANGUAGES-->',()=>'<option value="zh-CN" translate="no" lang="zh-CN">简体中文</option><option value="en" translate="no" lang="en">English</option><option value="ru" translate="no" lang="ru">Русский</option>').replace('<!--SUPPORT-->',()=>renderSupport(JSON.parse(read('support.json')))).replace('<!--LOGO-->',()=>logo).replace('<!--TITLE-->',()=>escapeText(bio.title))
 .replace('<!--INTRO-->',()=>bioBody).replace('<!--THEMES-->',()=>preview('dark','深色模式')+preview('light','浅色模式')+preview('system','跟随系统'));
const guide=render('reference.js').replace('/*AIRGUIDE*/',()=>read('airguide.js'));
const plugins=['providers_ui.js','advanced_ui.js','assets_ui.js','resource16_ui.js','scene_ui.js','repeat112_ui.js','vertex107_ui.js','carve_ui.js','cut107_ui.js','jump_ui.js','backup_ui.js','build_ui.js','rockify_ui.js','model110_ui.js','snap110_ui.js','push110_ui.js','surface112_ui.js','polygon113_ui.js','vertex113_ui.js','cut113_ui.js','paint114_ui.js','path114_ui.js','kzpick115_ui.js','direct113_ui.js','kz115_ui.js','tools_ui.js','spatial_ui.js','landscape_view.js','landscape_ui.js','refine_ui.js','vision_ui.js','texlab_ui.js','archive_ui.js','publish_ui.js','flight_ui.js','preview13_ui.js','macro14_ui.js','dimension14_ui.js','quick14_ui.js','lighting15_view.js','lighting15_ui.js','sky16_ui.js','workbench16_ui.js'];
const template=render('ui.html')
 .replace('</head>',()=>'<script>'+read('webview167_ui.js')+'\n;'+read('start.js')+'\n;'+languageLayer+'</script></head>')
 .replace('<body><main>',()=>'<body>'+header+'<style>'+read('theme.css')+read('studio10.css')+read('landscape.css')+read('refine.css')+read('vision.css')+read('texlab.css')+read('flight.css')+read('rockify.css')+read('model110.css')+read('surface112.css')+read('direct113.css')+read('paint114.css')+read('path114.css')+read('kz115.css')+read('preview13.css')+read('dimension14.css')+read('macro14.css')+read('quick14.css')+read('lighting15.css')+'</style>'+intro+read('providers.html')+'<style>'+read('skins.css')+read('workbench16.css')+read('sky16.css')+read('i18n.css')+'</style><main id="classic" hidden>')
 .replace('<button id="undo"', '<button id="breturn">返回三视图</button><button class="primary" id="bsend">送入三视图</button><button id="undo"');
const out=template.replaceAll('<!--API_PRICING-->',()=>escapeText(bio.apiPricing)).replace('/*LIB*/',()=>read('package/build/three.min.js'))
 .replace('/*ENGINE*/',()=>code.replace(/<\/script/gi,'<\\/script'))
 .replace('/*APP*/',()=>read('app.js')+'\n;'+render('workbench.js').replace('/*SAVE16*/',()=>render('save16_ui.js')).replace('/*GUIDE*/',()=>plugins.map(render).join('\n;')+'\n;'+guide)+'\n;'+read('compiler_ui.js')+'\n;'+read('onboarding.js'));
if(!out.includes('<title>'+title+'</title>')||/\{\{UKS_(?:TITLE|VERSION)\}\}/.test(out))throw Error('请检查窗口标题和版本号。');
if(!bio.apiPricing||template.split('<!--API_PRICING-->').length!==4||!out.includes(escapeText(bio.apiPricing)))throw Error('请检查欢迎页、API 设置和参考图建造的费用说明。');
fs.writeFileSync('UKS.html',out);
