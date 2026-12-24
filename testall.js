'use strict';
const {execFileSync}=require('node:child_process');
for(const t of ['core','obj','i18n','wish','plan_geometry','vision','texlab','texset','spatial_index','spatial','landscape','landscape_text','refine','refine_plan','strafe','advanced','transform170','vertex107','carve','scene','native','assets','jump','diagnostics','archive','publish','rockify','modeltext110','solid110','snap110','surface112','polygon113','cut113','path114','cliff12','architecture12','construction12','paint114','kz115','kzcheck115','cs16','play13','light13','model_light169','dimension14','macro14','quick14','route15','lamp15','lighting15','save16','kz16','clip16','sky16','workbench16']){
  execFileSync(process.execPath,[t+'.test.js'],{stdio:'inherit'});
}
