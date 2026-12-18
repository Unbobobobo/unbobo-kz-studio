const fs=require('fs'),{code,read}=require('./boot');
let template=read('ui.html').replace('<body><main>',()=>'<body>'+read('workbench.html').replace('<!--GUIDE-->',()=>read('reference.html'))+'<main id="classic" hidden>').replace('<button id="undo"', '<button id="breturn">返回三视图</button><button class="primary" id="bsend">送入三视图</button><button id="undo"');
let out=template.replace('/*LIB*/',()=>read('package/build/three.min.js')).replace('/*ENGINE*/',()=>code.replace(/<\/script/gi,'<\\/script')).replace('/*APP*/',()=>read('app.js')+'\n;'+read('workbench.js').replace('/*GUIDE*/',()=>read('reference.js')));
fs.writeFileSync('UKS.html',out);
