(()=>{
  const {prefs,paint,key,desktop}=UKSPrefs;
  const welcome=$('welcomeDialog'), settings=$('settingsDialog'), skip=$('welcomeSkip');
  const radios=[...settings.querySelectorAll('input[name=uksTheme]')];
  const saveHint=$('settingsStatus');
  let saving=Promise.resolve(), revision=0, lastError='';
  function persist(){
    const snapshot={...prefs}, n=++revision;
    saveHint.textContent='正在保存…';
    saving=saving.then(async()=>{
      if(desktop){
        const r=await api('preferences',snapshot);
        if(!r.OK)throw Error(r.Detail||'本次设置未保存。');
      }else localStorage.setItem(key,JSON.stringify(snapshot));
      if(n===revision){lastError='';saveHint.textContent=desktop?'设置已保存到本机。':'设置已保存到浏览器。'}
    }).catch(err=>{
      if(n!==revision)return;
      lastError=desktop?'未能保存设置。请确认程序仍在运行，且解压目录可写。':'浏览器禁用了本地存储，设置仅在本次有效。';
      saveHint.textContent=lastError;
      $('bmsg').textContent=lastError;
      $('bmsg').classList.add('warn');
    });
    return saving;
  }
  const kzSwitch=$('kzEnhanced');
  function renderKZ(){
    kzSwitch.checked=prefs.kzEnhanced;
    $('kzModeHint').textContent=prefs.kzEnhanced
      ?'已开启 KZ 路线生成、数据速查、跳跃试算和 KZ 专项检查。'
      :'普通 CS 1.6 地图模式。保留通用建造和地图检查，隐藏 KZ 专属工具。';
  }
  kzSwitch.onchange=()=>{
    prefs.kzEnhanced=kzSwitch.checked;
    paint();
    renderKZ();
    window.dispatchEvent(new Event('uks-kz-change'));
    persist();
  };
  renderKZ();
  const controls=['lookSensitivity','flightSpeed'];
  function renderFlight(){
    for(const k of controls){
      const input=$(k),suffix=k==='lookSensitivity'?'%':' u/s';
      input.value=prefs[k];
      $(k+'Value').value=prefs[k]+suffix;
      input.setAttribute('aria-valuetext',prefs[k]+suffix);
    }
  }
  function changeFlight(patch){
    Object.assign(prefs,patch);
    if(Object.hasOwn(patch,'flightSpeed'))window.dispatchEvent(new Event('uks-flight-speed'));
    renderFlight()
  }
  for(const k of controls){
    const input=$(k);
    input.oninput=()=>changeFlight({[k]:input.valueAsNumber});
    input.onchange=()=>{changeFlight({[k]:input.valueAsNumber});persist()}
  }
  $('resetFlight').onclick=()=>{changeFlight(UKSPrefs.flightDefaults);persist()};
  renderFlight();
  function showIntro(){
    skip.checked=prefs.skipWelcome;
    welcome.showModal();
    welcome.scrollTop=0;
    $('welcomeCopy').scrollTop=0;
  }
  $('welcomeEnter').onclick=()=>{
    if(prefs.skipWelcome!==skip.checked||lastError){
      prefs.skipWelcome=skip.checked;
      persist();
    }
    welcome.close();
  };
  welcome.addEventListener('cancel',evt=>{evt.preventDefault();welcome.close()});
  $('bsettings').onclick=()=>{
    radios.forEach(r=>r.checked=r.value===prefs.theme);
    saveHint.textContent=lastError||'选择后立即生效，自动保存。';
    settings.showModal();
    settings.querySelector('.settingsBody').scrollTop=0;
    radios.find(r=>r.checked)?.focus({preventScroll:true});
  };
  $('settingsAbout').onclick=()=>{settings.close();showIntro()};
  $('settingsClose').onclick=()=>settings.close();
  radios.forEach(r=>r.onchange=()=>{
    if(!r.checked)return;
    prefs.theme=r.value;
    paint();
    persist();
  });
  if(!prefs.skipWelcome)showIntro();
})();
