const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const files=['geometry.js','kit.js','rock.js','plate.js','lidu_materials.js','engine.js'];
const D={map:read('orig/ubo_hb_lidu.map')};
const code='const DATA='+JSON.stringify(D)+';\n'+files.map(read).join('\n');
module.exports={code,read,K:new Function('module',code+'\nreturn Studio;')(undefined)};
