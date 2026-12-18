// Validate both legacy and desktop preferences before first paint.
const UKSPrefs = (() => {
  const disk = /*UKS_PREFS*/null;
  const desktop = !!window.UKSWebView||((location.protocol==='uks:'&&location.hostname==='editor')||(location.protocol==='http:'&&location.hostname==='127.0.0.1'));
  const key = 'uks.preferences.09';
  const media = matchMedia('(prefers-color-scheme: dark)');
  let saved=disk;
  if(!desktop) try {saved=JSON.parse(localStorage.getItem(key))}catch{}
  const flightDefaults=Object.freeze({lookSensitivity:100,flightSpeed:480});
  const control=(n,min,max,step,fallback)=>Number.isInteger(n)&&n>=min&&n<=max&&n%step===0?n:fallback;
  const colorSkins=['red','yellow','green','blue'];
  // The order is the on-disk format. Each position holds the chosen key for one action.
  const toolNames=Object.freeze({r:'3D 表面建造',t:'面推拉',v:'选择',b:'方块',p:'轮廓',c:'切割',e:'点实体',x:'顶点',h:'挖孔'});
  const defaultKeys=Object.keys(toolNames).join('');
  const reservedKeys=Object.freeze({a:'全图',f:'聚焦',g:'分组管理',i:'单独显示选区',z:'3D 飞行'});
  const validKeys=s=>typeof s==='string'&&s.length===defaultKeys.length&&new Set(s).size===s.length&&
    [...s].every(k=>/^[a-z]$/.test(k)&&!Object.hasOwn(reservedKeys,k));
  const prefs={
    ...(validKeys(saved?.toolKeys)?{toolKeys:saved.toolKeys}:{}),
    keyProfile: saved?.keyProfile==='jack'?'jack':'uks',
    language: ['zh-CN','en','ru'].includes(saved?.language)?saved.language:'zh-CN',
    theme: ['light','dark','system',...colorSkins].includes(saved?.theme)?saved.theme:'system',
    skipWelcome: saved?.skipWelcome===true,
    kzEnhanced: saved?.kzEnhanced!==false,
    lookSensitivity: control(saved?.lookSensitivity,25,300,5,flightDefaults.lookSensitivity),
    flightSpeed: control(saved?.flightSpeed,60,1920,30,flightDefaults.flightSpeed)
  };
  // Russian layouts emit Cyrillic e.key values for the same physical keys.
  // Use code for those shortcuts only. Never rewrite text or composition events.
  function shortcut(e){
    if(!e.isComposing&&/^[а-яё]$/i.test(e.key)&&/^Key[A-Z]$/.test(e.code||''))return e.code.slice(3).toLowerCase();
    return e.key.toLowerCase()
  }
  function toolKey(e){
    const k=shortcut(e);
    // Modifier combinations (including the fixed Shift+X alias) keep their own meaning.
    if(!prefs.toolKeys||e.ctrlKey||e.metaKey||e.altKey||(e.shiftKey&&k==='x')||k.length!==1)return k;
    const index=prefs.toolKeys.indexOf(k);
    return index>=0?defaultKeys[index]:defaultKeys.includes(k)?'':k;
  }
  function keyLabel(k){
    const index=defaultKeys.indexOf(k);
    return (index<0?k:(prefs.toolKeys||defaultKeys)[index]).toUpperCase();
  }
  function paint(){
    const {dataset}=document.documentElement;
    const skin=prefs.theme, colored=colorSkins.includes(skin);
    // The editor chrome can change without recoloring texture previews or map geometry.
    const theme=skin==='system' ? (media.matches?'dark':'light') : colored?'light':skin;
    dataset.skin=skin;
    dataset.kz=prefs.kzEnhanced?'on':'off';
    if(colored)dataset.colorSkin=skin;
    else delete dataset.colorSkin;
    if(dataset.theme!==theme){
      dataset.theme=theme;
      window.dispatchEvent(new CustomEvent('uks-theme',{detail:theme}));
    }
  }
  paint();
  media.addEventListener('change',()=>{if(prefs.theme==='system')paint()});
  return {prefs,paint,key,desktop,flightDefaults,toolNames,defaultKeys,reservedKeys,shortcut,toolKey,keyLabel};
})();
