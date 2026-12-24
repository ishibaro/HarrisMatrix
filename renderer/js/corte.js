// ── "Corte" style ──────────────────────────────────────────
// Variant of "Estratos": each view is a layer in the left rail and the active
// one sticks out. Sections are chosen in a vertical list with a finder.
let secPop=false;
function coreBar(levels){ // the section's column, lying down: top layer on the left
  if(!levels||!levels.length)return '<span class="cbar none" aria-hidden="true"></span>';
  return `<span class="cbar" aria-hidden="true">${levels.map(l=>{
    const cut=l.some(u=>isCorteType(u.tipo)),own=l.find(u=>u.color);
    return `<i class="${cut?'cut':''}"${own?` style="background:${esc(own.color)}"`:''}></i>`;}).join('')}</span>`;
}
function renderSideCorte(el){
  el.innerHTML=`<button class="sd-proj" onclick="openProject()" title="${t('project')}"><b>${esc(DB.proyecto.nombre||'—')}</b>${DB.proyecto.temporada?`<small>${t('season')} ${esc(DB.proyecto.temporada)}</small>`:''}</button>`;
  const area=document.getElementById('sec-selector-area'),s=secById(activeSecId);
  if(!DB.secciones.length){secPop=false;area.innerHTML=`<button class="primary" onclick="openSecForm()"><i class="ti ti-plus"></i> ${t('create_sec')}</button>`;return;}
  const old=document.getElementById('sd-list'),keep=old?old.scrollTop:0;
  area.innerHTML=`<button id="cs-btn" aria-expanded="${secPop}" aria-haspopup="true" onclick="toggleSecPop()" title="${t('active_sec')}">
      <span><b>${esc(s?s.nombre||'—':t('no_sec_sel'))}</b>${s?coreBar(sectionLevels()[s.id]):''}</span><i class="ti ti-chevron-down"></i></button>
    <div id="cs-pop"${secPop?'':' hidden'}>
      <button class="sd-h" onclick="secPop=false;switchTab('secciones')">${t('tl_sec')} <span>${DB.secciones.length}</span></button>
      <input id="sd-find" type="search" value="${esc(secFilter)}" placeholder="${t('sd_find')}" aria-label="${t('sd_find')}" oninput="filterSecs(this.value)">
      <div id="sd-list">${secPop?secListHTML():''}</div>
      <button class="sd-new" onclick="closeSecPop();openSecForm()"><i class="ti ti-plus"></i> ${t('new_sec')}</button></div>`;
  document.getElementById('sd-list').scrollTop=keep;
}
function toggleSecPop(){
  secPop=!secPop;secFilter='';renderSide();
  if(secPop){document.getElementById('sd-find').focus();document.querySelector('#sd-list .on')?.scrollIntoView({block:'nearest'});}else document.getElementById('cs-btn')?.focus();
}
function closeSecPop(){if(secPop){secPop=false;secFilter='';if(isCorte())renderSide();}}
document.addEventListener('pointerdown',e=>{if(secPop&&!e.target.closest('#sec-selector-area'))closeSecPop();});
document.addEventListener('keydown',e=>{if(secPop&&e.key==='Escape'){closeSecPop();document.getElementById('cs-btn')?.focus();}});

// Home: every option is a layer.
function renderHomeCorte(el){
  const n=DB.secciones.length,opts=[
    ['new','startNewProjectFlow()',t('hc_new'),t('hc_new_d')],['open','importProject()',t('hc_open'),t('hc_open_d')],
    ['ex','openExamples()',t('hc_ex'),t('hc_ex_d')],['help',"leaveHome();switchTab('help')",t('hc_help'),t('hc_help_d')]];
  if(hasProject())opts.unshift(['go','leaveHome();render()',t('he_continue'),`${DB.proyecto.nombre}, ${n} ${t(n===1?'he_sec1':'he_secs')}`]);
  const top={go:'M0 26C200 4 330 46 560 24 800 0 940 50 1360 14',new:'M0 16C260 44 420 6 700 26 960 46 1130 8 1360 30',open:'M0 30C180 8 460 44 690 18 900 0 1160 42 1360 18',ex:'M0 14C240 40 520 8 760 30 1000 48 1200 10 1360 26',help:'M0 28C300 6 500 40 780 18 1040 2 1180 38 1360 16'};
  el.innerHTML=`<div class="hk-top"><h1>${esc(t('app_title')).replace(' ','<br>')}</h1><p>${t('he_desc')}</p></div>
    <div class="hk-bands">${opts.map(([k,fn,a,b])=>`<button class="hk hk-${k}" onclick="${fn}"><svg viewBox="0 0 1360 160" preserveAspectRatio="none" aria-hidden="true"><path class="f" d="${top[k]}V160H0Z"/><path class="l" d="${top[k]}"/></svg><b>${esc(a)}</b><span>${esc(b)}</span></button>`).join('')}</div>
    <div id="he-foot">${homeFoot()}</div>`;
}
