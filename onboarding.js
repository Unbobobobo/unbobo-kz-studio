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
  const languages=[$('settingsLanguage'),$('welcomeLanguage')];
  for(const control of languages){
    control.value=prefs.language;
    control.onchange=()=>{
      UKSI18N.set(control.value);
      persist();
    };
  }
  window.addEventListener('uks-language-change',()=>{
    for(const control of languages)control.value=prefs.language;
  });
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
  // A draft stays in this dialog until Apply. Cancel and Esc never modify the project or preferences.
  const {toolNames,defaultKeys,reservedKeys}=UKSPrefs;
  const hotkeys=$('hotkeysDialog'),keyStatus=$('toolKeyStatus'),swap=$('swapToolKey'),saveKeys=$('saveToolKeys');
  const keyProfile=$('toolKeyProfile'),profileHint=$('toolKeyProfileHint');
  let draft=[],editing=-1,conflict=-1;
  function showProfile(){
    profileHint.textContent=keyProfile.value==='jack'
      ?'启用 J.A.C.K. 常用组合键，可继续使用下方的单字母键。F5 仍为 UKS 试跳。'
      :'使用 UKS 原有键位。两种方案都支持 Shift+X 切割和 Alt+Backspace 撤销。';
  }
  const actionName=i=>toolNames[defaultKeys[i]];
  const keyButtons=[...defaultKeys].map((key,i)=>{
    const button=document.createElement('button');
    button.dataset.toolKey=key;
    button.append(actionName(i),document.createElement('kbd'));
    button.onclick=()=>{
      if(i===editing){endKeyEdit('已取消本次改键。');return}
      editing=i;
      showKeys('请为“'+actionName(i)+'”按一个字母键。');
    };
    $('toolKeyList').append(button);
    return button;
  });
  function showKeys(text,taken=-1){
    conflict=taken;
    swap.hidden=conflict<0;
    saveKeys.disabled=editing>=0;
    keyStatus.textContent=text;
    keyButtons.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===editing));
      button.querySelector('kbd').textContent=i===editing?'…':draft[i].toUpperCase();
    });
  }
  function endKeyEdit(text){
    editing=-1;
    showKeys(text);
  }
  $('settingsHotkeys').onclick=()=>{
    draft=[...(prefs.toolKeys||defaultKeys)];
    keyProfile.value=prefs.keyProfile;
    showProfile();
    endKeyEdit('修改后，点“应用”保存。');
    hotkeys.showModal();
    hotkeys.querySelector('.keysBody').scrollTop=0;
  };
  keyProfile.onchange=()=>{
    showProfile();
    endKeyEdit('点“应用”保存键位方案。');
  };
  hotkeys.addEventListener('keydown',e=>{
    if(editing<0||e.isComposing||['Tab','Enter',' '].includes(e.key))return;
    if(e.key==='Escape'){e.preventDefault();endKeyEdit('已取消本次改键。');return}
    if(e.repeat||['Control','Alt','Shift','Meta','CapsLock'].includes(e.key))return;
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!/^[a-z]$/i.test(UKSPrefs.shortcut(e))){
      showKeys('请单独按一个英文字母键，不要使用组合键。');
      return;
    }
    e.preventDefault();
    const k=UKSPrefs.shortcut(e),label=k.toUpperCase(),other=draft.indexOf(k);
    if(Object.hasOwn(reservedKeys,k)){
      showKeys(label+' 已保留给“'+reservedKeys[k]+'”，请换一个键。');
    }else if(other>=0&&other!==editing){
      showKeys(label+' 已用于“'+actionName(other)+'”。可交换按键或按其他字母。',other);
    }else{
      draft[editing]=k;
      endKeyEdit('“'+actionName(editing)+'”已设为 '+label+'。点“应用”保存。');
    }
  });
  swap.onclick=()=>{
    if(conflict<0||editing<0)return;
    [draft[editing],draft[conflict]]=[draft[conflict],draft[editing]];
    keyButtons[editing].focus();
    endKeyEdit('已交换两个工具的按键。点“应用”保存。');
  };
  $('resetToolKeys').onclick=()=>{
    draft=[...defaultKeys];
    keyProfile.value='uks';
    showProfile();
    endKeyEdit('已恢复默认按键。点“应用”保存。');
  };
  $('cancelToolKeys').onclick=()=>hotkeys.close();
  saveKeys.onclick=()=>{
    if(editing>=0)return;
    const next=draft.join('');
    if(next===defaultKeys)delete prefs.toolKeys;
    else prefs.toolKeys=next;
    prefs.keyProfile=keyProfile.value==='jack'?'jack':'uks';
    window.dispatchEvent(new Event('uks-hotkeys-change'));
    persist();
    hotkeys.close();
  };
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
    $('settingsLanguage').focus({preventScroll:true});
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
