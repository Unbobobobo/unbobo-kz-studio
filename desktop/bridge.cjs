'use strict';
const {spawn}=require('node:child_process');
const MAX=160*1024*1024;
class Bridge{
 constructor(exe,home,onFailure){
  this.pending=new Map();this.sequence=0;
  this.child=spawn(exe,['--pipe'],{cwd:home,stdio:['pipe','pipe','ignore'],windowsHide:true,env:{...process.env,UKS_INTERNAL_MODE:'desktop',UKS_PORTABLE_HOME:home}});
  const fail=()=>{if(this.stopped)return;this.stop();onFailure()};
  this.child.once('error',fail);this.child.once('exit',fail);this.child.stdin.on('error',fail);
  let header=Buffer.alloc(12),pos=0,packet=null,meta=0,id=0;
  this.child.stdout.on('data',chunk=>{
   try{
    let off=0;
    while(off<chunk.length){
     const target=packet||header;
     const n=chunk.copy(target,pos,off,off+target.length-pos);pos+=n;off+=n;
     if(pos!==target.length)continue;
     pos=0;
     if(!packet){
      id=header.readUInt32LE(0);meta=header.readUInt32LE(4);const len=header.readUInt32LE(8);
      if(!this.pending.has(id)||meta<2||meta>16384||len>MAX)throw Error('Invalid frame');
      packet=Buffer.allocUnsafe(meta+len);
     }else{
      const block=JSON.parse(packet.toString('utf8',0,meta)),body=packet.subarray(meta);
      this.pending.get(id).resolve({...block,body});this.pending.delete(id);packet=null;
     }
    }
   }catch{fail()}
  });
 }
 request(method,route,data=Buffer.alloc(0)){
  if(this.stopped||this.pending.size>=18||data.length>130*1024*1024)return Promise.reject(Error('Busy'));
  const name=Buffer.from(method+' '+route),frame=Buffer.alloc(12),id=++this.sequence;
  frame.writeUInt32LE(id);frame.writeUInt32LE(name.length,4);frame.writeUInt32LE(data.length,8);
  return new Promise((resolve,reject)=>{
   this.pending.set(id,{resolve,reject});
   this.child.stdin.write(frame);this.child.stdin.write(name);if(data.length)this.child.stdin.write(data)
  });
 }
 stop(){
  if(this.stopped)return;this.stopped=true;
  for(const p of this.pending.values())p.reject(Error('Closed'));this.pending.clear();
  this.child.stdin.end();
  const child=this.child;
  const timer=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill()},1800);timer.unref();
 }
}
module.exports=Bridge;
