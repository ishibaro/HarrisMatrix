// ── Settings ───────────────────────────────────────────────
// Preferences of this computer (they are not saved inside the project file).
const PREF_KEY='harris-prefs';
const PREFS={arrows:true,byType:false,colors:true,hatch:false,style:'estratos'}; // style: one of STYLES
try{const s=JSON.parse(localStorage.getItem(PREF_KEY));if(s)Object.keys(PREFS).forEach(k=>{if(typeof s[k]===typeof PREFS[k])PREFS[k]=s[k];});}catch(e){}
if(!STYLES.includes(PREFS.style))PREFS.style='estratos';
useColors=PREFS.colors;applyStyle();

function setPref(k,v){
  PREFS[k]=v;if(k==='colors')useColors=v;if(k==='style')applyStyle();
  try{localStorage.setItem(PREF_KEY,JSON.stringify(PREFS));}catch(e){}
  render();
}
function openSettings(){
  const dark=document.documentElement.getAttribute('data-theme')==='dark';
  const chk=(k,l,d,off)=>`<label class="set-row${off?' off':''}"><input type="checkbox" id="set-${k}" ${PREFS[k]?'checked':''} ${off?'disabled':''} onchange="setPref('${k}',this.checked)${k==='byType'?";openSettings();document.getElementById('set-byType').focus()":''}"><span>${t(l)}<small>${t(d)}</small></span></label>`;
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal">
    <h2>${t('settings')}<button class="icon sm" onclick="closeModal()" aria-label="OK"><i class="ti ti-x"></i></button></h2>
    <h3 class="set-h">${t('set_matrix')}</h3>
    ${chk('arrows','set_arrows','set_arrows_d')}${chk('byType','by_type','set_type_d')}${chk('hatch','set_hatch','set_hatch_d',!PREFS.byType)}${chk('colors','use_colors','set_colors_d')}
    <h3 class="set-h">${t('set_look')}</h3>
    <label class="field"><span class="lbl">${t('set_style')}</span><select id="set-style" onchange="setPref('style',this.value)">${STYLES.map(s=>`<option value="${s}"${PREFS.style===s?' selected':''}>${t('style_'+s)}</option>`).join('')}</select></label>
    <div class="grid2">
      <label class="field"><span class="lbl">${t('set_theme')}</span><select onchange="if(this.value!==document.documentElement.getAttribute('data-theme'))toggleTheme()"><option value="light"${dark?'':' selected'}>${t('set_light')}</option><option value="dark"${dark?' selected':''}>${t('set_dark')}</option></select></label>
      <label class="field"><span class="lbl">${t('set_lang')}</span><select onchange="setLang(this.value).then(openSettings)">${LANG_MANIFEST.map(l=>`<option value="${l.code}"${l.code===LANG?' selected':''}>${l.flag} ${l.name}</option>`).join('')}</select></label>
    </div>
    <div class="modal-actions"><button class="primary" onclick="closeModal()">${t('pos_done')}</button></div>
  </div></div>`;
}
