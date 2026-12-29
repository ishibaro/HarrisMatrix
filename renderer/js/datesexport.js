// ── Dialog: export the radiocarbon dates ───────────────────
// What goes in the files is decided in exporters/dates.js.
let dxIn=null; // {all: whole project, curve: chosen by the user, or ''}

// What the export needs from analyze(), which works on the active section
function sectionGraphs(secs){
  const at=activeSecId,out={};
  try{secs.forEach(id=>{activeSecId=id;const an=analyze();out[id]={edges:an.edges,cycle:!!an.cycle,errors:an.errors.some(e=>e.relId)};});}
  finally{activeSecId=at;}
  return out;
}
function datesPlan(){
  const withDates=new Set(DB.muestras.map(m=>ueById(m.ue_id)?.seccion_id));
  const secs=DB.secciones.filter(s=>dxIn.all?withDates.has(s.id):s.id===activeSecId),ids=secs.map(s=>s.id),prop=proposeCurve(secs);
  const curve=dxIn.curve||prop.curve;
  return{prop,curve,out:MODULES.exporter.find(m=>m.id==='dates').build(DB,{secs:ids,graphs:sectionGraphs(ids),curve})};
}
function openDates(){
  dxIn={all:!activeSecMuestras().length,curve:''};
  datesDialog();
  setTimeout(()=>document.getElementById('dx-ok')?.focus(),30);
}
function setDates(k,v){dxIn[k]=v;datesDialog();document.querySelector(k==='curve'?'#dx-curve':`[name=dx-all][value="${+v}"]`)?.focus();}
function datesDialog(){
  const{prop,curve,out}=datesPlan(),here=activeSecMuestras().length,sec=secById(activeSecId);
  const scope=(all,name,n)=>`<label class="set-row${n?'':' off'}"><input type="radio" name="dx-all" value="${+all}"${dxIn.all===all?' checked':''}${n?'':' disabled'} onchange="setDates('all',${all})"><span>${name}<small>${t('samples')}: ${n}</small></span></label>`;
  const warn=s=>`<div class="csv-bad">${s}</div>`,names=l=>l.map(esc).join(', ');
  const hint=curve==='Marine20'?'dx_marine':prop.mixed?'dx_mixed':prop.known?'dx_lat':'dx_nolat';
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal csv">
    <h2>${t('dx_title')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <p class="imp-note">${t('dx_note')}</p>
    ${scope(false,`${t('dx_sec')}${sec?': '+esc(sec.nombre):''}`,here)}${scope(true,t('dx_all'),DB.muestras.length)}
    <label class="field csv-title"><span class="lbl">${t('dx_curve')}</span><select id="dx-curve" onchange="setDates('curve',this.value)">${DATE_CURVES.map(c=>`<option value="${c}"${c===curve?' selected':''}>${c} (${t('dx_c_'+c)})</option>`).join('')}</select></label>
    ${curve==='Marine20'||prop.mixed?warn(t(hint)):`<p class="imp-note">${t(hint)}</p>`}
    ${out.cycles.length?warn(`${t('dx_cycle')} <b>${names(out.cycles)}</b>`):''}
    ${out.clashes.length?warn(`${t('dx_clash')} <b>${names(out.clashes)}</b>`):''}
    ${out.skipped.length?warn(`<b>${tParam('dx_skip',out.skipped.length)}</b><ul class="dx-skip">${out.skipped.map(x=>`<li>${esc(x.label)}: ${t('dx_e_'+x.why)}</li>`).join('')}</ul>`):''}
    <p class="imp-note" id="dx-sum">${tParam('dx_sum',out.count,out.pairs)}</p>
    <div class="modal-actions"><button onclick="closeModal()">${t('cancel')}</button><button class="primary" id="dx-ok" onclick="saveDates()"${out.count?'':' disabled'}>${t('dx_ok')}</button></div>
  </div></div>`;
}
async function saveDates(){
  try{
    const{out}=datesPlan(),script=await fetch(`r/${LANG==='es'?'es':'en'}.R`).then(r=>r.text());
    const files=[...out.files,{name:'analisis.R',text:script}],folder=fileName('_fechas');
    if(!window.electronAPI){
      files.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([f.text],{type:'text/plain'}));a.download=f.name;a.click();});
      closeModal();return;
    }
    const where=await window.electronAPI.saveDates(files,folder);
    if(!where)return; // no folder was chosen: the dialog stays
    closeModal();customAlert(tParam('dx_done',where));
  }catch(e){customAlert(t('save_err')+': '+e.message);}
}
