const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const files=['geometry.js','kit.js','rock.js','plate.js','lidu_materials.js','engine.js','formats.js','model.js','sample.js','geometry_tools.js','strafe.js'];
const D={fgd:read('UKS-KZ.fgd'),map:read('orig/ubo_hb_lidu.map')};
const code='const DATA='+JSON.stringify(D)+';\n'+files.map(read).join('\n');
module.exports={code,read,...new Function('module',code+'\nreturn {K:Studio,IO,SolidKit,Build,Starter,EditTools,StrafeMath};')(undefined)};
