'use strict';
const {execFileSync}=require('node:child_process');
for(const t of ['core','wish','plan_geometry','spatial_index','spatial','strafe','advanced','scene','native','assets','jump','diagnostics','archive','publish']){
  execFileSync(process.execPath,[t+'.test.js'],{stdio:'inherit'});
}
