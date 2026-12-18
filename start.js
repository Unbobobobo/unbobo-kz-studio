// Validate both legacy and desktop preferences before first paint.
const UKSPrefs = (() => {
  const disk = /*UKS_PREFS*/null;
  const desktop = ((location.protocol==='uks:'&&location.hostname==='editor')||(location.protocol==='http:'&&location.hostname==='127.0.0.1'));
  const key = 'uks.preferences.09';
  const media = matchMedia('(prefers-color-scheme: dark)');
  let saved=disk;
  if(!desktop) try {saved=JSON.parse(localStorage.getItem(key))}catch{}
  const flightDefaults=Object.freeze({lookSensitivity:100,flightSpeed:480});
  const control=(n,min,max,step,fallback)=>Number.isInteger(n)&&n>=min&&n<=max&&n%step===0?n:fallback;
  const colorSkins=['red','yellow','green','blue'];
  const prefs={
    theme: ['light','dark','system',...colorSkins].includes(saved?.theme)?saved.theme:'system',
    skipWelcome: saved?.skipWelcome===true,
    kzEnhanced: saved?.kzEnhanced!==false,
    lookSensitivity: control(saved?.lookSensitivity,25,300,5,flightDefaults.lookSensitivity),
    flightSpeed: control(saved?.flightSpeed,60,1920,30,flightDefaults.flightSpeed)
  };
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
  return {prefs,paint,key,desktop,flightDefaults};
})();
