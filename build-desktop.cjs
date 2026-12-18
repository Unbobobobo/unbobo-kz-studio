'use strict';
// Shared by build.cmd and cross builds on other platforms. No npm packages.
const {spawnSync}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs');
const {productName,version}=require('./desktop/package.json');
const releaseTitle=productName+' V'+version;
const root=__dirname;
process.chdir(root);
const [major,minor]=process.versions.node.split('.').map(Number);
if(major<22||major===22&&minor<2)throw Error('Node.js 22.2 or newer is required.');
const host={...process.env,CGO_ENABLED:'0',GOWORK:'off'};
for(const k of Object.keys(host)){
 if(/_API_KEY$/i.test(k)||/^UKS_/i.test(k)||['GOOS','GOARCH','GOFLAGS'].includes(k.toUpperCase()))delete host[k];
}
const win={...host,GOOS:'windows',GOARCH:'amd64'};
const run=(cmd,args,env=host,cwd=root)=>{
 const result=spawnSync(cmd,args,{cwd,env,stdio:'inherit',shell:false});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status||1);
};
const node=file=>run(process.execPath,[file]);
const go=(...args)=>run('go',args);
const core='studio.go ai.go providers.go providers_plan.go providers_image.go delivery.go tools_extra.go preferences.go backup.go build_options.go desktop_io.go'.split(' ');
const tests='ai_test.go providers_test.go providers_plan_test.go preferences_test.go studio10_test.go desktop_io_test.go'.split(' ');
const launcher=path.join(root,'launcher');
const flags=['build','-trimpath','-buildvcs=false'];
console.log('[1/5] Editor, assets and tests');
node('make.js');node('testall.js');node('launcher/resources.cjs');
for(const file of ['main.cjs','bridge.cjs','preload.cjs'])run(process.execPath,['--check',path.join('desktop',file)]);
console.log('[2/5] Local backend and tests');
go('test','-count=1',...core,process.platform==='win32'?'console_windows.go':'console_dev.go',...tests);
run('go',[...flags,'-ldflags=-s -w -buildid=','-o','uks-core.exe',...core,'console_windows.go'],win);
console.log('[3/5] Verify and pack Electron for Windows x64');
go('run','packager/main.go');
console.log('[4/5] Verify first launch and cache reuse');
run('go',['test','-count=1','-v','.'],host,launcher);
console.log('[5/5] Link Windows GUI launcher');
run('go',[...flags,`-ldflags=-s -w -H=windowsgui -buildid= -X "main.releaseTitle=${releaseTitle}"`,'-o',path.join(root,'UKS.exe'),'.'],win,launcher);
const fd=fs.openSync('UKS.exe','r'),head=Buffer.alloc(4096);
fs.readSync(fd,head);fs.closeSync(fd);
const pe=head.readUInt32LE(60);
if(head.readUInt32LE(pe)!==0x4550||head.readUInt16LE(pe+4)!==0x8664||head.readUInt16LE(pe+24+68)!==2)throw Error('Unexpected PE target');
console.log('UKS desktop build ready:',path.join(root,'UKS.exe'));
