'use strict';
const {execFileSync}=require('node:child_process');
for(const t of ['core','wish','plan_geometry','vision','texlab','texset','spatial_index','spatial','landscape','landscape_text','refine','refine_plan','strafe','advanced','vertex107','carve','scene','native','assets','jump','diagnostics','archive','publish']){
  execFileSync(process.execPath,[t+'.test.js'],{stdio:'inherit'});
}
