const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const {core}=require('./web/modules.cjs');
const {renderTypedCore}=require('./scripts/typescript-core.cjs');
const D={fgd:read('UKS-KZ.fgd'),cs16:read('UKS-CS16.fgd'),map:read('orig/ubo_hb_lidu.map')};
const code='const DATA='+JSON.stringify(D)+';\n'+renderTypedCore()+core.map(read).join('\n');
module.exports={code,read,...new Function('module',code+'\nreturn {K:Studio,UKSTypedCore,UKSCommands,Wish,Vision,TexLab,TexSet,Rockify,Solid110,ModelText,Snap110,Surface112,Polygon113,CutPlane113,Path114,Paint114,KZ115,KZ16,KZCheck115,Cliff12,Architecture12,Construction12,Play13,ModelLight169,Light13,Dimension14,Macro14,QuickTools14,Clip16,Edit16,Sky16,Route15,Lamp15,Lighting15,PlanGeometry,SpatialIndex,Spatial,Landscape,LandscapeText,Refine,RefinePlan,IO,OBJExport,SolidKit,Build,Starter,EditTools,StrafeMath,Advanced,Transform170,Vertex107,Carve,NativeIO,Assets,SceneTools,JumpLab,Diagnostics,KZRead,Publish};')(undefined)};
