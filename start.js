// Run before first paint. A new localhost port is used on every desktop launch.
const UKSPrefs = (() => {
  const disk = /*UKS_PREFS*/null;
  const desktop = location.protocol==='http:' && location.hostname==='127.0.0.1';
  const key = 'uks.preferences.09';
  const media = matchMedia('(prefers-color-scheme: dark)');
  let saved=disk;
  if(!desktop) try {saved=JSON.parse(localStorage.getItem(key))}catch{}
  const prefs={
    theme: ['light','dark','system'].includes(saved?.theme)?saved.theme:'system',
    skipWelcome: saved?.skipWelcome===true
  };
  function paint(){
    const theme = prefs.theme==='system' ? (media.matches?'dark':'light') : prefs.theme;
    if(document.documentElement.dataset.theme!==theme){
      document.documentElement.dataset.theme=theme;
      window.dispatchEvent(new CustomEvent('uks-theme',{detail:theme}));
    }
  }
  paint();
  media.addEventListener('change',()=>{if(prefs.theme==='system')paint()});
  return {prefs,paint,key,desktop};
})();
