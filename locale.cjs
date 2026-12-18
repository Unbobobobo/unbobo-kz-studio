'use strict';
// All catalogs are shipped offline. Keep the source strings unique and preserve slots.
const fs=require('node:fs'),path=require('node:path');
const slots=s=>[...new Set(s.match(/\{\d+\}/g)||[])].sort().join(',');
function catalog(){
 const result=[],seen=new Set();
 const names=fs.readdirSync(__dirname).filter(name=>/^i18n-[a-z0-9-]+\.json$/.test(name)).sort();
 for(const name of names){
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,name),'utf8'));
  for(const row of data){
   if(!Array.isArray(row)||row.length!==3||row.some(s=>typeof s!=='string'||!s.trim()||s.trim()!==s||s.includes('\0')))
    throw Error('Invalid localization row in '+name+': '+JSON.stringify(row));
   if(name==='i18n-go.json'){
    // The desktop service formats its diagnostics before they reach the UI.
    for(let i=0;i<3;i++){
     let n=0;
     row[i]=row[i].replace(/%(?:%|[sdvw])/g,m=>m==='%%'?'%':'{'+n+++'}');
    }
    if(row[0].includes('}{'))continue; // combined filenames have a separate template
   }
   const [source,en,ru]=row;
   if(seen.has(source))throw Error('Duplicate localization row in '+name+': '+source);
   if(slots(source)!==slots(en)||slots(source)!==slots(ru))throw Error('Mismatched placeholders in '+name+': '+source);
   seen.add(source);result.push(row);
  }
 }
 if(!result.length)throw Error('UKS language files are missing');
 return result;
}
function embed(){
 return JSON.stringify(catalog()).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
}
module.exports={catalog,embed};
