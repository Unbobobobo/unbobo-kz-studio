const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const files=['wish.js','geometry.js','kit.js','rock.js','plate.js','lidu_materials.js','engine.js','formats.js','model.js','sample.js','geometry_tools.js','strafe.js','advanced.js','vertex107.js','carve.js','native.js','assets.js','scene.js','jump.js','diagnostics.js','archive.js','publish.js','plan_geometry.js','spatial_index.js','spatial.js','landscape.js','landscape_text.js','refine.js','refine_plan.js','vision.js','texlab.js','texset.js'];
const D={fgd:read('UKS-KZ.fgd'),map:read('orig/ubo_hb_lidu.map')};
const code='const DATA='+JSON.stringify(D)+';\n'+files.map(read).join('\n');
module.exports={code,read,...new Function('module',code+'\nreturn {K:Studio,Wish,Vision,TexLab,TexSet,PlanGeometry,SpatialIndex,Spatial,Landscape,LandscapeText,Refine,RefinePlan,IO,SolidKit,Build,Starter,EditTools,StrafeMath,Advanced,Vertex107,Carve,NativeIO,Assets,SceneTools,JumpLab,Diagnostics,KZRead,Publish};')(undefined)};
