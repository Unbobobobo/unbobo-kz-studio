const fs=require('fs'),{code,read}=require('./boot');
let template=read('ui.html'),out=template.replace('/*LIB*/',()=>read('package/build/three.min.js')).replace('/*ENGINE*/',()=>code.replace(/<\/script/gi,'<\\/script')).replace('/*APP*/',()=>read('app.js'));fs.writeFileSync('UKS.html',out);
