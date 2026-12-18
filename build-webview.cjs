'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const root=__dirname;
const personal=process.argv.includes('--personal');
const skipTests=process.argv.includes('--skip-tests');
if(process.argv.slice(2).some(arg=>!['--personal','--skip-tests'].includes(arg)))throw Error('Use node build-webview.cjs [--personal] [--skip-tests]');
const dest=path.join(root,personal?'personal':'public');
const cache=path.join(root,'distcache','Vluzacn.s.ZHLT.v34.zip');
const expectedVHLT='d5c64a9203009f235fb287ee7e767e8c30b9d817033a1bcab96531c3064e7a31';
const env={...process.env,GOENV:'off',GOTOOLCHAIN:'local',GOTELEMETRY:'off'};
const run=(cmd,args,extra={})=>{
 const result=spawnSync(cmd,args,{cwd:root,env:{...env,...extra},stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error(cmd+' failed with exit status '+result.status);
};
const capture=(cmd,args,extra={})=>{
 const result=spawnSync(cmd,args,{cwd:root,env:{...env,...extra},encoding:'utf8',maxBuffer:32*1024*1024});
 if(result.error||result.status!==0)throw Error((result.stderr||String(result.error)||'命令未完成。').trim());
 return result.stdout;
};
const tags='webview,desktop,production,wv2runtime.error';
const windows={GOOS:'windows',GOARCH:'amd64',CGO_ENABLED:'0'};
const windowsIcon=path.join(root,'uks_windows_amd64.syso');
const output=path.join(dest,'UKS.exe');
const stage=path.join(dest,'UKS.new.exe');
const edition=personal?'personal':'';
const licenseFiles=['Go-LICENSE.txt','Go-PATENTS.txt','Three-LICENSE.txt'];
if(personal&&(!fs.existsSync(cache)||crypto.createHash('sha256').update(fs.readFileSync(cache)).digest('hex')!==expectedVHLT))
 throw Error('自用开发版需要未经改动的 distcache/Vluzacn.s.ZHLT.v34.zip。');
run(process.execPath,['make.js']);
run(process.execPath,['launcher/resources.cjs']);
if(!skipTests){
 run(process.execPath,['testall.js']);
 const cgo=process.platform==='darwin'?{CGO_ENABLED:'1',CGO_LDFLAGS:[env.CGO_LDFLAGS,'-framework UniformTypeIdentifiers'].filter(Boolean).join(' ')}:{};
 run('go',['test','-count=1','-tags',tags,'.'],cgo);
}
fs.mkdirSync(dest,{recursive:true});
if(fs.existsSync(windowsIcon))throw Error('工程目录已有 '+path.basename(windowsIcon)+'，请先移走旧的资源文件。');
try{
 fs.copyFileSync(path.join(root,'launcher','uks_windows_amd64.syso'),windowsIcon,fs.constants.COPYFILE_EXCL);
 run('go',['build','-mod=readonly','-trimpath','-buildvcs=false','-tags',tags,
  '-ldflags=-s -w -H windowsgui -buildid='+
   (edition?' -X main.compilerEdition='+edition:''),
  '-o',stage,'.'],windows);
 const pe=fs.readFileSync(stage);
 const at=pe.readUInt32LE(60);
 if(pe.toString('ascii',0,2)!=='MZ'||pe.readUInt32LE(at)!==0x4550||pe.readUInt16LE(at+4)!==0x8664||pe.readUInt16LE(at+24+68)!==2)
  throw Error('目标不是 Windows x64 GUI。');
 fs.renameSync(stage,output);
}finally{
 fs.rmSync(windowsIcon,{force:true});
 fs.rmSync(stage,{force:true});
}
const licenses=path.join(dest,'licenses');
fs.mkdirSync(licenses,{recursive:true});
for(const name of licenseFiles)fs.copyFileSync(path.join(root,'licenses',name),path.join(licenses,name));
const packages=capture('go',[
 'list','-deps','-tags',tags,'-f',
 '{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}} {{.Dir}}{{end}}{{end}}','.'
],windows);
const modules=[...new Set(packages.split('\n').filter(Boolean))].sort();
const thirdParty=path.join(licenses,'go-modules');
fs.mkdirSync(thirdParty,{recursive:true});
const copied=[];
for(const line of modules){
 const first=line.indexOf(' '),second=line.indexOf(' ',first+1);
 if(first<0||second<0)continue;
 const [name,ver,dir]=[line.slice(0,first),line.slice(first+1,second),line.slice(second+1).trim()];
 if(!ver||!dir||!fs.existsSync(dir))continue;
 const files=fs.readdirSync(dir).filter(n=>/^(?:licen[cs]e|copying|notice|patents)(?:[._-].*)?$/i.test(n)&&fs.statSync(path.join(dir,n)).isFile());
 if(files.length){
  const target=path.join(thirdParty,name.replaceAll('/','_')+'@'+ver);
  fs.mkdirSync(target,{recursive:true});
  for(const n of files){
   const license=path.join(target,n),temp=license+'.new';
   try{
    fs.writeFileSync(temp,fs.readFileSync(path.join(dir,n)),{mode:0o644,flag:'wx'});
    fs.renameSync(temp,license)
   }finally{fs.rmSync(temp,{force:true})}
  }
  copied.push(name+' '+ver)
 }
}
if(!copied.some(n=>n.startsWith('github.com/wailsapp/wails/v2 ')))throw Error('缺少 Wails 许可。');
fs.writeFileSync(path.join(thirdParty,'MODULES.txt'),copied.join('\n')+'\n');
const ini=path.join(dest,'paths.ini');
if(!fs.existsSync(ini))fs.writeFileSync(ini,'VHLT=\r\nHalfLife=\r\n');
const guideName='README.txt',historyName='version data.txt';
let guide=fs.readFileSync(path.join(root,guideName),'utf8');
if(personal){
 run('go',['run','./package-vhlt','-input',cache,'-output',dest]);
 guide=guide.replace('桌面版　｜','自用开发版　｜')
  .replace(/只有生成 BSP 需要另行准备 VHLT[^。]*。/,'本自用开发版随包提供 VHLT V34，可直接生成 BSP。')
  .replace(/首次配置 BSP 编译器[^]*?第三方工具免责声明/, '自用版 BSP 编译器\r\n同包 tools 文件夹含 VHLT。请保留 tools 并与 UKS.exe 放在同一级。可在“设置 → BSP 编译器”选择其他工具目录，或点“恢复内置”。\r\n\r\n第三方工具免责声明')
  .replace('UKS 的 Windows 包和源码包均不含 VHLT，也不会自动下载或安装。下载链接仅供查找上游发行版。','本包供作者本地开发和试跳使用，随附原始说明、许可与源码。')
  .replace('按“首次配置 BSP 编译器”操作。','请在“设置 → BSP 编译器”中检查或恢复随包工具。')
  .replace('VHLT V34 的下载链接和许可说明见“首次配置 BSP 编译器”。','VHLT V34 原始说明、许可及源码在 licenses 文件夹中。')
}
fs.writeFileSync(path.join(dest,guideName),guide);
fs.copyFileSync(path.join(root,historyName),path.join(dest,historyName));
for(const name of ['LICENSE','LICENSE_NOTES.md','COPYRIGHT.md','THIRD_PARTY_NOTICES.md','ARCHIVE.md'])fs.copyFileSync(path.join(root,name),path.join(dest,name));
console.log('Windows x64 WebView2 build ready:',output);
