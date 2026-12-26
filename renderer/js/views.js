
let currentTab='secciones',ueSearch='',splitView=window.innerWidth>1024;
function esc(s){return String(s??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}

function noSecPane(pane){
  pane.innerHTML=`<div class="empty"><i class="ti ti-layers-subtract"></i><span>${t('need_sec')}</span><button class="primary" onclick="openSecForm()">${t('create_sec')}</button></div>`;
}

// Lists in long tables carry only their current option until they are used: 300
// rows with a full list each are tens of thousands of hidden elements.
function lazySelect(kind,val,label,change){
  return `<select data-lazy="${kind}" onpointerdown="fillLazy(this)" onfocus="fillLazy(this)" onchange="${change}"><option value="${esc(val)}" selected>${esc(label)}</option></select>`;
}
function fillLazy(el){
  const k=el.dataset.lazy;if(!k)return;
  const v=el.value;delete el.dataset.lazy;
  el.innerHTML=k==='rel'?RELACIONES.map(x=>`<option value="${x}">${relLabel(x)}</option>`).join(''):secUESelect(v);
  el.value=v;
}
function secUESelect(selectedId){
  const opts=['<option value="">— '+t('ue_col')+' —</option>'];
  activeSecUEs().sort((a,b)=>a.nombre.localeCompare(b.nombre,undefined,{numeric:true})).forEach(u=>{
    opts.push(`<option value="${u.id}"${u.id===selectedId?' selected':''}>${esc(u.nombre)}${isCorteType(u.tipo)?' ⬭':''}</option>`);
  });
  return opts.join('');
}

// ── Secciones ───────────────────────────────────────────────
function renderSecciones(){
  const pane=document.getElementById('pane-secciones');
  let h=`<div style="padding:14px 16px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:10px">
      <div style="font-size:12px;color:var(--text2)">${LANG==='es'?'Perfiles o sondeos del proyecto. Cada sección tiene su propia matriz independiente.':'Profiles or trenches of the project. Each section has its own independent matrix.'} ${helpBtn('secciones')}</div>
      <div style="display:flex;gap:8px">
        <button class="sm" onclick="exportGeoJSON()"><i class="ti ti-world"></i> ${t('export_geojson')}</button>
        <button class="primary" onclick="openSecForm()"><i class="ti ti-plus"></i> ${t('new_sec')}</button>
      </div>
    </div>`;
  if(!DB.secciones.length){
    h+=`<div class="empty"><i class="ti ti-layers-subtract"></i><span>${t('no_secs')}</span><button class="primary" onclick="openSecForm()"><i class="ti ti-plus"></i> ${t('create_sec')}</button></div>`;
  }else{
    h+=`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px">`;
    DB.secciones.forEach(s=>{
      const isActive=s.id===activeSecId;
      const ueCount=DB.unidades.filter(u=>u.seccion_id===s.id).length;
      const hasCoords=s.lat&&s.lon;
      h+=`<div class="sec-card${isActive?' is-active':''}" onclick="${isActive?'':` setActiveSec('${s.id}') `}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
          <div style="display:flex;align-items:center;gap:7px;min-width:0">
            <i class="ti ti-layers-subtract" style="color:${isActive?'var(--coral)':'var(--text3)'};flex-shrink:0"></i>
            <span style="font-size:14px;font-weight:500">${esc(s.nombre||'—')}</span>
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0">
            ${isActive?`<span class="badge active-b">${t('sec_active_lbl')}</span>`:''}
            <button class="icon sm" onclick="event.stopPropagation();openSecForm('${s.id}')" title="${t('edit_sec')}"><i class="ti ti-pencil"></i></button>
          </div>
        </div>
        <div style="font-size:11px;color:var(--text2);margin-top:6px;line-height:1.6">
          ${hasCoords?`<span style="color:var(--ok)">✓</span> ${esc(s.lat)}, ${esc(s.lon)}`:`<span style="color:var(--text3)">${LANG==='es'?'sin coordenadas':'no coordinates'}</span>`}
          <br>${ueCount} ${t('stat_ues')}${s.notes?` · ${esc(s.notes).substring(0,40)}`:'' }
        </div>
      </div>`;
    });
    h+=`</div>`;
  }
  h+=`</div>`;pane.innerHTML=h;
}

// ── Relaciones panel (used in split and single) ─────────────
// The rows go in blocks of 40, each one a table with the same fixed columns: the
// browser only lays out the blocks that are on screen.
const REL_BLOCK=40;
let relRowH=36; // real height of a row, to size the blocks not drawn yet
function buildRelPanel(an){
  const errRel=new Set([...an.selfIds,...an.dupIds]);
  const secIds=activeSecUEIds();
  const secRels=DB.relaciones.filter(r=>r.ue1_id&&r.ue2_id&&secIds.has(r.ue1_id)&&secIds.has(r.ue2_id));
  let h=`<div style="padding:14px 16px">
    <div style="font-size:12px;color:var(--text2);margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:8px"><span>${t('rel_intro')}</span>${helpBtn('relaciones')}</div>
    <div style="background:var(--bg2);border-radius:var(--r-lg);padding:12px;margin-bottom:14px">
      <div class="rel-new" style="display:grid;grid-template-columns:1fr 160px 1fr auto;gap:8px;align-items:end">
        <div><div style="font-size:11px;color:var(--text2);margin-bottom:3px">${t('ue_origin')}</div>
          ${ueFieldHTML('new-ue1')}</div>
        <div><div style="font-size:11px;color:var(--text2);margin-bottom:3px">${t('relation')}</div>
          <select id="new-rel">${RELACIONES.map(r=>`<option value="${r}">${relLabel(r)}</option>`).join('')}</select></div>
        <div><div style="font-size:11px;color:var(--text2);margin-bottom:3px">${t('ue_dest')}</div>
          ${ueFieldHTML('new-ue2')}</div>
        <button class="primary" id="new-add" onclick="addRelation()" style="height:34px"><i class="ti ti-plus"></i> ${t('add')}</button>
      </div>
    </div>`;
  if(!secRels.length){h+=`<div class="empty"><i class="ti ti-arrows-join"></i><span>${t('no_rels')}</span></div>`;}
  else{
    const open='<table class="rel-table" style="width:100%;border-collapse:collapse"><colgroup><col><col><col><col><col></colgroup>',rows=[];
    h+=open+`<thead><tr style="font-size:11px;color:var(--text2)">
      <th style="padding:5px 8px;width:28px">#</th>
      <th style="padding:5px 8px">${t('ue_origin')}</th>
      <th style="padding:5px 8px;width:190px">${t('relation')}</th>
      <th style="padding:5px 8px">${t('ue_dest')}</th>
      <th style="padding:5px 8px;width:44px"></th>
    </tr></thead></table>`;
    secRels.forEach((r,i)=>{
      const isErr=errRel.has(r.id),isRed=an.redundantIds.has(r.id);
      let marker='';
      if(an.selfIds.has(r.id))marker=`<span title="${LANG==='es'?'Consigo misma':'Related to itself'}" style="margin-left:4px">‼️</span>`;
      else if(an.dupIds.has(r.id))marker=`<span title="${LANG==='es'?'Duplicada':'Duplicate'}" style="margin-left:4px">❗</span>`;
      else if(isRed&&!filterRedundant)marker=`<span title="${LANG==='es'?'Redundante':'Redundant'}" style="margin-left:4px;font-size:10px;opacity:0.6">🔁</span>`;
      rows.push(`<tr class="rel-row" data-a="${r.ue1_id}" data-b="${r.ue2_id}" style="border-bottom:0.5px solid var(--border)${isErr?';background:var(--danger-bg)':''}${isRed&&filterRedundant?';opacity:0.4':''}">
        <td style="padding:4px 8px;color:var(--text3);font-size:11px">${i+1}${marker}</td>
        <td style="padding:4px 8px">${ueCellHTML(r.id,'ue1_id',r.ue1_id)}</td>
        <td style="padding:4px 8px">${lazySelect('rel',r.tipo,relLabel(r.tipo),`updateRel('${r.id}','tipo',this.value)`)}</td>
        <td style="padding:4px 8px">${ueCellHTML(r.id,'ue2_id',r.ue2_id)}</td>
        <td style="padding:4px 8px"><button class="danger sm icon" onclick="deleteRel('${r.id}')"><i class="ti ti-trash"></i></button></td>
      </tr>`);
    });
    for(let i=0;i<rows.length;i+=REL_BLOCK){
      const part=rows.slice(i,i+REL_BLOCK);
      h+=`<div class="rel-block" style="contain-intrinsic-size:auto ${Math.round(part.length*relRowH)}px">${open}<tbody>${part.join('')}</tbody></table></div>`;
    }
  }
  h+=`</div>`;return h;
}

function buildMatPanel(an,r){
  const sec=secById(activeSecId);
  let h=`<div style="padding:9px 16px;border-bottom:0.5px solid var(--border);display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap" class="mat-bar">
    <span class="mat-sec" style="font-size:11px;color:var(--text2)"><i class="ti ti-layers-subtract" style="color:var(--coral)"></i> ${esc(sec?.nombre||'—')}</span>
    <label style="font-size:12px;color:var(--text2);display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${filterRedundant?'checked':''} onchange="filterRedundant=this.checked;render()" style="width:auto;accent-color:var(--blue)"> ${t('hide_red')}</label>
    <label style="font-size:12px;color:var(--text2);display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${useColors?'checked':''} onchange="setPref('colors',this.checked)" style="width:auto;accent-color:var(--blue)"> ${t('use_colors')}</label>
    <label style="font-size:12px;color:var(--text2);display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${PREFS.byType?'checked':''} onchange="setPref('byType',this.checked)" style="width:auto;accent-color:var(--blue)"> ${t('by_type')}</label>
    <div style="margin-left:auto;display:flex;gap:8px">
    <button class="sm" onclick="exportSVG()"><i class="ti ti-download"></i> SVG</button>
    <button class="sm" onclick="exportPNG()"><i class="ti ti-photo"></i> PNG</button></div>
  </div>
  ${r&&PREFS.byType?`<div class="mat-leg">${matrixLegend(an).map(l=>`<span><svg width="42" height="24" viewBox="-7 -6 80 44" aria-hidden="true">${legendIcon(l.kind)}</svg>${l.label}</span>`).join('')}</div>`:''}
  ${r?matViewHTML(r):`<div class="empty"><i class="ti ti-binary-tree"></i><span>${t('mat_empty')}</span></div>`}`;
  return h;
}

let leftCollapsed=false,rightCollapsed=false;

function toggleCollapse(side){
  if(side==='left'){leftCollapsed=!leftCollapsed;if(leftCollapsed)rightCollapsed=false;}
  else{rightCollapsed=!rightCollapsed;if(rightCollapsed)leftCollapsed=false;}
  render();
}

let splitRatio=null; // kept across renders
function applySplit(){
  const left=document.getElementById('rm-left'),right=document.getElementById('rm-right');
  if(left&&right&&splitRatio===null&&isEstratos()&&!leftCollapsed&&!rightCollapsed){left.style.flex='0 0 360px';return;}
  if(!left||!right||splitRatio===null||leftCollapsed||rightCollapsed)return;
  left.style.flex=`0 0 ${splitRatio*100}%`;
  right.style.flex=`0 0 calc(${(1-splitRatio)*100}% - 12px)`;
}
function initDrag(){
  const handle=document.getElementById('rm-handle'),left=document.getElementById('rm-left');
  if(!handle||!left)return;
  handle.addEventListener('mousedown',e=>{
    if(e.target.classList.contains('split-collapse-btn')||leftCollapsed||rightCollapsed)return;
    const total=handle.parentElement.offsetWidth,startX=e.clientX,r0=left.offsetWidth/total;
    const move=ev=>{splitRatio=Math.max(0.2,Math.min(0.8,r0+(ev.clientX-startX)/total));applySplit();};
    const up=()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);};
    document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);
    e.preventDefault();
  });
}

function renderRelmat(an){
  const pane=document.getElementById('pane-relmat');
  if(!activeSecId){noSecPane(pane);return;}
  closeUEPicker();
  const r=buildMatrixSVG(an);
  matRes=r;
  const oldLeft=document.getElementById('rm-left'),keep=oldLeft?oldLeft.scrollTop:0; // edits must not jump back to the top
  const row=[...document.querySelectorAll('.rel-row')].find(e=>e.offsetHeight);if(row)relRowH=row.offsetHeight;
  const mobile=window.innerWidth<(isEstratos()?1100:1024);
  if(mobile){
    pane.classList.remove('rm-split');
    pane.style.display='block';pane.style.overflow='auto';
    pane.innerHTML=buildRelPanel(an)+`<div style="border-top:2px solid var(--border)">${buildMatPanel(an,r)}</div>`;
    initMatrixView(r);
    return;
  }
  // Desktop: side by side
  pane.classList.add('rm-split');
  pane.style.display='flex';pane.style.flexDirection='row';pane.style.overflow='hidden';
  const lc=leftCollapsed,rc=rightCollapsed;
  const lArrow=lc?'→':'←';
  const rArrow=rc?'←':'→';
  pane.innerHTML=`
    <div id="rm-left" class="split-left" style="${lc?'display:none':'flex:1'}">
      ${buildRelPanel(an)}
    </div>
    <div id="rm-handle" class="split-handle">
      <button class="split-collapse-btn" onclick="toggleCollapse('left')" title="${lc?'Expand':'Collapse'}">${lArrow}</button>
      <button class="split-collapse-btn" onclick="toggleCollapse('right')" title="${rc?'Expand':'Collapse'}">${rArrow}</button>
    </div>
    <div id="rm-right" class="split-right" style="${rc?'display:none':'flex:1'}">
      ${isEstratos()?`<div class="mat-col">${buildMatPanel(an,r)}</div><aside id="ue-ficha"></aside>`:buildMatPanel(an,r)}
    </div>`;
  applySplit();initDrag();
  document.getElementById('rm-left').scrollTop=keep;
  initMatrixView(r);
  if(isEstratos()){if(selUE&&!activeSecUEIds().has(selUE))selUE=null;paintSel();renderFicha();}
}

// ── Mapa ────────────────────────────────────────────────────
function renderMapa(){
  let b=document.getElementById('map-help');
  if(!b){b=document.createElement('div');b.id='map-help';document.getElementById('pane-mapa').appendChild(b);}
  b.innerHTML=helpBtn('mapa');
  setTimeout(initOrRefreshMap,100);}

// ── Diagnóstico ──────────────────────────────────────────────
function renderDiagnostico(an){
  const pane=document.getElementById('pane-diagnostico');
  const{errors,warnings,redundantIds,nodes,edges,numPhases,orphanCount}=an;
  const ow=warnings.filter(w=>w.kind!=='redundant'&&w.kind!=='orphan'&&w.kind!=='bedrock');
  const bw=warnings.filter(w=>w.kind==='bedrock');
  const orphW=warnings.filter(w=>w.kind==='orphan');
  const sec=secById(activeSecId);
  let h=`<div style="padding:16px;max-width:640px;position:relative"><div style="position:absolute;right:16px;top:8px">${helpBtn('diagnostico')}</div>`;
  if(sec)h+=`<div style="font-size:12px;color:var(--text2);margin-bottom:12px"><i class="ti ti-layers-subtract" style="color:var(--coral)"></i> ${esc(sec.nombre)}</div>`;
  if(!activeSecId){h+=`<div class="empty"><i class="ti ti-layers-subtract"></i><span>${t('need_sec')}</span></div></div>`;pane.innerHTML=h;return;}
  if(!errors.length&&!warnings.length)h+=`<div style="padding:12px;background:var(--ok-bg);border-radius:var(--r);color:var(--ok);font-size:13px;margin-bottom:14px"><i class="ti ti-circle-check"></i> ${t('diag_clean')}</div>`;
  const section=(title,items,color)=>{if(!items.length)return'';return`<div style="margin-bottom:14px"><div style="font-size:12px;font-weight:500;color:${color};margin-bottom:7px">${title} (${items.length})</div>${items.map(e=>`<div style="font-size:12px;padding:6px 10px;border-left:3px solid ${color};background:${color}22;color:${color};margin-bottom:4px;border-radius:0 var(--r) var(--r) 0">${esc(e.msg)}</div>`).join('')}</div>`;};
  h+=section(`<i class="ti ti-alert-circle"></i> ${t('errors')}`,errors,'var(--danger)');
  h+=section(`<i class="ti ti-alert-triangle"></i> ${t('warnings')}`,ow,'var(--warn)');
  h+=section(`<i class="ti ti-mountain"></i> Bedrock`,bw,'var(--coral)');
  if(redundantIds.size)h+=`<div style="margin-bottom:14px"><div style="font-size:12px;font-weight:500;color:var(--text2);margin-bottom:7px"><i class="ti ti-git-fork"></i> ${t('redundancies')} (${redundantIds.size})</div><div style="font-size:12px;padding:8px 10px;border-left:3px solid var(--border2);background:var(--bg2);color:var(--text2);border-radius:0 var(--r) var(--r) 0">${t('red_expl')}</div></div>`;
  h+=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-top:8px">`;
  [[t('stat_ues'),nodes.length],[t('stat_rels'),edges.length],[t('stat_red'),redundantIds.size],[t('stat_phases'),numPhases],[t('stat_orphan'),orphanCount]].forEach(([k,v])=>h+=`<div style="background:var(--bg2);border-radius:var(--r);padding:11px"><div style="font-size:11px;color:var(--text2)">${k}</div><div style="font-size:20px;font-weight:500">${v}</div></div>`);
  h+=`</div></div>`;pane.innerHTML=h;
}

// ── Sec selector ─────────────────────────────────────────────
function renderSecSelector(){
  const area=document.getElementById('sec-selector-area');
  if(!area||isCorte())return; // renderSide draws its own
  if(!DB.secciones.length){
    area.innerHTML=`<button class="primary sm" onclick="openSecForm()"><i class="ti ti-map-pin"></i> ${t('create_sec')}</button>`;
  }else{
    const active=secById(activeSecId);
    area.innerHTML=`<div style="display:flex;align-items:center;gap:6px">
      <span style="font-size:11px;color:var(--text2);white-space:nowrap">${t('active_sec')}:</span>
      <select onchange="setActiveSec(this.value)" style="background:var(--bg2);border:0.5px solid var(--border);border-radius:20px;padding:3px 10px;font-size:12px;color:var(--coral);cursor:pointer;max-width:150px">
        ${DB.secciones.map(s=>`<option value="${s.id}"${s.id===activeSecId?' selected':''}>${esc(s.nombre||'—')}</option>`).join('')}
      </select>
    </div>`;
  }
}
