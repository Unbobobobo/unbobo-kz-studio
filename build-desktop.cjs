'use strict';
// Shared by build.cmd and cross builds on other platforms. No npm packages.
const {spawnSync}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs');
const {productName,version,edition=''}=require('./desktop/package.json');
const releaseTitle=productName+' V'+version+(edition?' '+edition:'');
const root=__dirname;
process.chdir(root);
const guideFile='README.txt', historyFile='version data.txt';
const guide=fs.readFileSync(guideFile,'utf8');
const history=fs.readFileSync(historyFile,'utf8');
const {apiPricing}=require('./welcome.json');
if(!guide.includes(historyFile)||!guide.includes(apiPricing)||!history.includes('V'+version+(edition?' '+edition:'')))
 throw Error('请检查 README.txt 中的 API 提示与 version data.txt 中的版本记录。');
const personal=process.argv[2]==='--personal';
if(process.argv.length!==(personal?3:2))throw Error('Use node build-desktop.cjs [--personal]');
const flavor=personal?'personal':'public';
const cacheFile=path.join(root,'distcache','Vluzacn.s.ZHLT.v34.zip');
if(personal&&!fs.existsSync(cacheFile))throw Error('自用开发版缺少本机的 distcache/Vluzacn.s.ZHLT.v34.zip。请参阅 BUILD.md。');
const buildRoot=personal?path.join(root,'personal-build'):root;
const output=personal?path.join(root,'personal'):root;
const exe=path.join(output,'UKS.exe');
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
const launcher=path.join(buildRoot,'launcher');
const flags=['build','-trimpath','-buildvcs=false'];
console.log('[1/5] Editor, assets and tests ('+flavor+')');
node('make.js');node('testall.js');node('launcher/resources.cjs');
for(const file of ['main.cjs','bridge.cjs','preload.cjs'])run(process.execPath,['--check',path.join('desktop',file)]);
if(personal){
 fs.mkdirSync(launcher,{recursive:true});fs.mkdirSync(output,{recursive:true});
 for(const file of ['go.mod','main_windows.go','unpack.go','unpack_test.go','uks_windows_amd64.syso'])
  fs.copyFileSync(path.join(root,'launcher',file),path.join(launcher,file))
}
console.log('[2/5] Local backend and tests');
const compilerLdflags=personal?' -X main.compilerEdition=personal':'';
go('test','-count=1',...(personal?['-ldflags=-X main.compilerEdition=personal']:[]),...core,process.platform==='win32'?'console_windows.go':'console_dev.go',...tests);
run('go',[...flags,'-ldflags=-s -w -buildid='+compilerLdflags,'-o',path.join(buildRoot,'uks-core.exe'),...core,'console_windows.go'],win);
console.log('[3/5] Verify and pack Electron for Windows x64');
go('run','packager/main.go',...(personal?['--personal']:[]));
console.log('[4/5] Verify first launch and cache reuse');
run('go',['test','-count=1','-v','.'],{...host,UKS_TEST_BUNDLE:flavor},launcher);
console.log('[5/5] Link Windows GUI launcher');
run('go',[...flags,`-ldflags=-s -w -H=windowsgui -buildid= -X "main.releaseTitle=${releaseTitle}"`,'-o',exe,'.'],win,launcher);
const fd=fs.openSync(exe,'r'),head=Buffer.alloc(4096);
fs.readSync(fd,head);fs.closeSync(fd);
const pe=head.readUInt32LE(60);
if(head.readUInt32LE(pe)!==0x4550||head.readUInt16LE(pe+4)!==0x8664||head.readUInt16LE(pe+24+68)!==2)throw Error('Unexpected PE target');
if(personal){
 fs.cpSync('licenses',path.join(output,'licenses'),{recursive:true});
 if(!fs.existsSync(path.join(output,'paths.ini')))fs.writeFileSync(path.join(output,'paths.ini'),'VHLT=\r\nHalfLife=\r\n');
 const doc=guide
  .replace('桌面版　｜','自用开发版　｜')
  .replace(/只有生成 BSP 需要另行准备 VHLT[^。]*。/,'本自用开发版已内置 VHLT V34，可直接生成 BSP。')
  .replace(/首次配置 BSP 编译器[^]*?第三方工具免责声明/, '自用版 BSP 编译器\r\n默认使用内置 VHLT，无需选择目录或下载工具。可在“设置 → BSP 编译器”切换至外部目录。点“恢复内置”即可恢复默认，游戏路径保持不变。\r\n\r\n第三方工具免责声明')
  .replace('UKS 的 Windows 包和源码包均不含 VHLT，也不会自动下载或安装。下载链接仅供查找上游发行版。','本包供作者本地开发和试跳使用，随附原始说明、许可与源码。')
  .replace('按“首次配置 BSP 编译器”操作。','请在“设置 → BSP 编译器”中检查或恢复内置工具。')
  .replace('VHLT V34 的下载链接和许可说明见“首次配置 BSP 编译器”。','VHLT V34 原始说明、许可及源码在 licenses 文件夹中。')
  .replace('约 320 MiB','约 322 MiB');
 if(!doc.includes('自用开发版已内置')||doc.includes('均不含 VHLT')||doc.includes('首次配置 BSP 编译器'))throw Error('请更新自用版说明。');
 fs.writeFileSync(path.join(output,guideFile),doc);
 fs.copyFileSync(historyFile,path.join(output,historyFile));
}
console.log('UKS desktop build ready:',exe);
