// Presentation only. Project strings, entity keys, file payloads and user input
// are never rewritten to change language. Use translate="no" on data-only DOM.
(function(root){
 'use strict';
 function createCatalog(rows){
  const exact=new Map(),templates=new Map(),phrases=new Map();
  const langs=['zh-CN','en','ru'],han=/[\u3400-\u9fff]/;
  const bucket=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value)};
  for(const row of rows){
   const key=row[0];exact.set(key,row);
   if(/\{\d+\}/.test(key)){
    const parts=key.split(/\{\d+\}/),indices=Array.from(key.matchAll(/\{(\d+)\}/g),m=>Number(m[1]));
    const weight=parts.join('').length;
    if(weight&&han.test(key)&&parts.slice(1,-1).every(Boolean))
     bucket(templates,parts[0].slice(0,1),{row,parts,indices,weight});
   }else if(key.length<=240&&han.test(key)){
    bucket(phrases,key[0],row);
   }
  }
  for(const group of templates.values())group.sort((a,b)=>b.weight-a.weight);
  for(const group of phrases.values())group.sort((a,b)=>b[0].length-a[0].length);
  // Walk literal separators instead of constructing regexes with adjacent stars.
  // A filename, log line or long parameter must not cause exponential backtracking.
  function match(text,{parts,indices}){
   if(!text.startsWith(parts[0])||!text.endsWith(parts.at(-1)))return;
   let at=parts[0].length;
   const args=[];
   for(let i=1;i<parts.length;i++){
    const part=parts[i],to=i===parts.length-1?text.length-part.length:text.indexOf(part,at);
    if(to<at)return;
    const value=text.slice(at,to),id=indices[i-1];
    if(args[id]!=null&&args[id]!==value)return;
    args[id]=value;at=to+part.length;
   }
   return args;
  }
  function format(row,lang,args){
   return row[lang].replace(/\{(\d+)\}/g,(_,n)=>args[n]??'');
  }
  // An opaque slot may legally contain a string that also names a UI command.
  const opaque=new Map([
   ['已打开 {0}',[0]],['已打开 {0}。{1}',[0]],['已保存到 {0}',[0]],['已打开文件 {0}',[0]],
   ['编译器原始日志\n{0}',[0]],['{0} · 双击重命名',[0]],['本次编译　{0}',[0]],
   ['已设置相对路径 {0}',[0]],['游戏控制台    map {0}',[0]],['相机 {0}',[0]],['组 {0}',[0]]
  ]);
  const path=/^(?:[a-z]:[\\/]|[\\/]{2}|(?:\.{0,2}|[a-z0-9_\-\u3400-\u9fff]+)[\\/][^，。\n]*\.[a-z0-9]{1,8}$|[^\s，。！？：·/\\]+\.(?:wad|map|rmf|jmf|bsp|res|json|mdl|spr|tga|zip|png|jpg|jpeg|txt|log|ini|wav|exe|fgd)$)/i;
  function lookup(text,lang,depth){
   const direct=exact.get(text);
   if(direct)return direct[lang];
   if(!text||!han.test(text)||depth>5||path.test(text))return text;
   if(text.length>16384){
    if(!text.includes('\n'))return text;
    return text.split('\n').map(s=>translate(s,langs[lang],depth+1)).join('\n');
   }
   if(text.length<8192){
    let best=null;
    for(const key of [text[0],'']){
     const set=templates.get(key);if(!set)continue;
     for(const template of set){
      if(best&&best.template.weight>=template.weight)break;
      const args=match(text,template);if(!args)continue;
      best={template,args};break;
     }
    }
    if(best){
     const {template,args}=best,keep=opaque.get(template.row[0]);
     return format(template.row,lang,args.map((s,i)=>keep?.includes(i)?s:translate(s,langs[lang],depth+1)));
    }
   }
   if(text.includes('\n'))return text.split('\n').map(s=>translate(s,langs[lang],depth+1)).join('\n');
   // Composite toolbar labels, list counts and diagnostics are assembled by
   // several independent modules. Only translate known, complete fragments.
   let result='',chunk='',changed=false;
   const flush=()=>{
    if(chunk)result+=chunk.replace(/。/g,'. ').replace(/，|、/g,', ').replace(/：/g,': ').replace(/　/g,' ');
    chunk='';
   };
   for(let i=0;i<text.length;){
    const group=phrases.get(text[i]);
    const row=group?.find(([key])=>text.startsWith(key,i)&&
     (key.length>1||(!han.test(text[i-1]||'')&&!han.test(text[i+1]||''))));
    if(!row){
     // A partial word match is more harmful than leaving an unrecognized
     // proper name intact, especially for custom FGD and WAD labels.
     if(han.test(text[i]))return text;
     chunk+=text[i++];continue
    }
    flush();
    if(/[\p{L}\p{N}]$/u.test(result)&&/^[\p{L}\p{N}]/u.test(row[lang]))result+=' ';
    result+=row[lang];changed=true;i+=row[0].length;
    if(/[\p{L}\p{N}]$/u.test(result)&&/^[\p{L}\p{N}]/u.test(text[i]||''))result+=' ';
   }
   flush();
   return changed?result.trimEnd():text;
  }
  function translate(raw,locale,depth=0){
   const lang=langs.indexOf(locale);
   if(lang<=0||typeof raw!=='string'||!raw||!han.test(raw))return raw;
   const trimmed=raw.trim(),value=lookup(trimmed,lang,depth);
   if(value===trimmed)return raw;
   const start=raw.indexOf(trimmed);
   return raw.slice(0,start)+value+raw.slice(start+trimmed.length);
  }
  function message(key,locale,...args){
   const row=exact.get(key)||[key,key,key];
   return format(row,Math.max(0,langs.indexOf(locale)),args);
  }
  return {translate,message,langs};
 }
 if(typeof module==='object'&&module.exports&&!root?.document){module.exports={createCatalog};return}
 const table=createCatalog(/*I18N_DATA*/[]);
 const {prefs}=UKSPrefs;
 let locale=prefs.language;
 const originals=new WeakMap(),attributes=new WeakMap(),examples=new WeakMap();
 const props=['title','placeholder','aria-label','aria-description','aria-valuetext','alt','label','data-empty-label'];
 const ignored='script,style,noscript,[translate="no"],[contenteditable]:not([contenteditable="false"])';
 const translate=raw=>table.translate(raw,locale);
 const message=(key,...args)=>table.message(key,locale,...args);
 function matches(term,...values){
  const query=String(term).toLowerCase().trim();
  if(!query)return true;
  const text=values.map(v=>String(v??''));
  return text.concat(text.map(translate)).join(' ').toLowerCase().includes(query);
 }
 // Track ownership of built-in samples separately from user input. In
 // particular, switching languages must not dirty an untouched document.
 function example(node,raw,render=translate){
  const rendered=render(raw,locale);
  examples.set(node,{raw,rendered,render});
  node.setAttribute('data-uks-example','');
  if(node.value!==rendered)node.value=rendered;
 }
 function userValue(node,value){
  examples.delete(node);
  node.removeAttribute('data-uks-example');
  if(value!==undefined)node.value=value;
 }
 function isExample(node){const v=examples.get(node);return !!v&&v.rendered===node.value}
 function exampleSource(node){
  const v=examples.get(node);
  if(v&&v.rendered===node.value)return v.raw;
  if(v)userValue(node);
  return node.value;
 }
 function refreshExamples(){
  for(const node of document.querySelectorAll('[data-uks-example]')){
   const v=examples.get(node);
   if(!v||v.rendered!==node.value){userValue(node);continue}
   example(node,v.raw,v.render);
  }
 }
 document.addEventListener('input',e=>{if(examples.has(e.target))userValue(e.target)},true);
 function source(node){
  if(node.nodeType!==3){
   if(node.childNodes.length!==1)return Array.from(node.childNodes,source).join('');
   return source(node.firstChild);
  }
  const last=originals.get(node);
  return last&&last.rendered===node.data?last.raw:node.data;
 }
 function localizeText(node){
  const parent=node.parentElement;
  if(!parent||parent.matches('textarea,input,code,kbd,[data-uks-value]'))return;
  const raw=source(node);
  const next=translate(raw);
  if(next!==node.data){
   if(parent.tagName==='OPTION'&&!parent.hasAttribute('value'))parent.value=parent.value;
   originals.set(node,{raw,rendered:next});
   node.data=next;
  }else if(raw===next)originals.delete(node);
 }
 function originalAttribute(node,name){
  const actual=node.getAttribute(name);
  const last=attributes.get(node)?.get(name);
  return last&&last.rendered===actual?last.raw:actual;
 }
 function protect(node){
  node.translate=false;
  return node
 }
 function localizeAttr(node,name){
  const actual=node.getAttribute(name);
  let map=attributes.get(node);
  if(actual==null){map?.delete(name);return}
  const raw=originalAttribute(node,name);
  const next=translate(raw);
  if(next!==actual){
   if(!map)attributes.set(node,map=new Map());
   map.set(name,{raw,rendered:next});
   node.setAttribute(name,next);
  }else if(raw===next)map?.delete(name);
 }
 function visit(node){
  if(node.nodeType===3){localizeText(node);return}
  if(node.nodeType!==1||node.matches(ignored))return;
  for(const k of props)if(node.hasAttribute(k))localizeAttr(node,k);
  if(node.matches('textarea,input,code,kbd,[data-uks-value]'))return;
  for(let child=node.firstChild;child;child=child.nextSibling)visit(child);
 }
 let observer;
 function watch(){
  if(locale!=='zh-CN'&&document.body)observer.observe(document.body,{
   childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:props
  });
 }
 function apply(){
  observer?.disconnect();
  document.documentElement.lang=locale;
  if(document.body){refreshExamples();visit(document.body)}
  if(observer)watch();
 }
 function set(next){
  locale=table.langs.includes(next)?next:'zh-CN';
  prefs.language=locale;
  apply();
  root.dispatchEvent(new CustomEvent('uks-language-change',{detail:locale}));
 }
 function init(){
  for(const node of document.querySelectorAll('textarea[data-uks-default]')){
   if(node.value===node.defaultValue)example(node,node.defaultValue);
  }
  observer=new MutationObserver(records=>{
   const seen=new Set();
   observer.disconnect();
   try{
    for(const r of records){
     if(!r.target.isConnected)continue;
     if(r.type==='attributes'){
      if(!r.target.closest(ignored))localizeAttr(r.target,r.attributeName);
      continue;
     }
     for(const node of r.type==='characterData'?[r.target]:r.addedNodes){
      if(!node.isConnected||seen.has(node)||node.parentElement?.closest(ignored))continue;
      seen.add(node);visit(node);
     }
    }
   }finally{watch()}
  });
  apply();
 }
 document.documentElement.lang=locale;
 root.UKSI18N=Object.freeze({get locale(){return locale},translate,message,matches,source,originalAttribute,protect,example,isExample,exampleSource,userValue,set,apply});
 document.addEventListener('DOMContentLoaded',init,{once:true});
})(typeof window==='object'?window:undefined);
