
// ── App state ──────────────────────────────────────────────
const APP_VERSION='0.13.0';
let appState='home'; // 'home' | 'work'

function goHome(){
  appState='home';
  document.getElementById('home-screen').classList.add('active');
  const wa=document.getElementById('work-area');
  wa.style.display='none';
  renderHomeLabels();
}
function leaveHome(){
  appState='work';
  document.getElementById('home-screen').classList.remove('active');
  const wa=document.getElementById('work-area');
  wa.style.display='flex';
  wa.style.flexDirection='column';
}
// Bundled examples: file name in data/ and icon. Texts: ex_<key> and ex_<key>_d.
const EXAMPLES=[['harris','ejemplo','ti-book'],['tlaloc','ejemplo-monte-tlaloc','ti-mountain']];
function openExamples(){
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg" onclick="if(event.target===this)closeModal()"><div class="modal">
    <h2>${t('hc_ex')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <div class="ex-list">${EXAMPLES.map(([k,,ic])=>`<button class="ex-item" onclick="openExample('${k}')"><i class="ti ${ic}" aria-hidden="true"></i><span><b>${t('ex_'+k)}</b><small>${t('ex_'+k+'_d')}</small></span></button>`).join('')}</div>
  </div></div>`;
  setTimeout(()=>document.querySelector('.ex-item')?.focus(),30);
}
async function openExample(key){
  const ex=EXAMPLES.find(e=>e[0]===key);if(!ex)return;
  let d=null;
  try{d=await (await fetch(`data/${ex[1]}.harris.json`)).json();_checkProject(d);}
  catch(e){
    console.error('Could not load bundled example',e);d=null;
    if(key!=='harris'){customAlert(t('ex_err')+': '+e.message);return;}
  }
  if(!await confirmReplace(d?d.proyecto&&d.proyecto.nombre:t('ex_'+key)))return;
  if(d)_loadProjectData(d);else loadSampleFallback();
  closeModal();leaveHome();switchTab('relmat');
}
async function startNewProjectFlow(){
  const created=await newProject();
  if(!created)return; // user cancelled the discard-changes prompt
  projectFlow=true;openProject();
}

// ── Section activation ─────────────────────────────────────
function setActiveSec(id){activeSecId=id||null;render();}

// ── Relations ──────────────────────────────────────────────
function addRelation(){
  if(!activeSecId)return;
  const n1=(document.getElementById('new-ue1')?.value||'').trim();
  const n2=(document.getElementById('new-ue2')?.value||'').trim();
  const rel=document.getElementById('new-rel')?.value||'Sobre';
  if(!n1){document.getElementById('new-ue1')?.focus();return;}
  const u1=ensureUE(n1);
  const u2=n2?ensureUE(n2):null;
  DB.relaciones.push({id:uuid(),ue1_id:u1.id,tipo:rel,ue2_id:u2?u2.id:null});saveSnapshot();
  render();
  setTimeout(()=>document.getElementById('new-ue1')?.focus(),50);
}
function updateRel(id,field,value){const r=DB.relaciones.find(r=>r.id===id);if(r){r[field]=value;saveSnapshot();render();}}
function deleteRel(id){DB.relaciones=DB.relaciones.filter(r=>r.id!==id);saveSnapshot();render();}

// split view handled by collapse buttons on divider

// ── Tab switching ──────────────────────────────────────────
function switchTab(tab){
  currentTab=tab;
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
  // Handle map pane specially (must stay in DOM for Leaflet)
  document.querySelectorAll('.pane').forEach(p=>{
    p.classList.remove('active','split-pane');
    p.style.display='none';
  });
  const pane=document.getElementById('pane-'+tab);
  if(pane){
    pane.classList.add('active');
    if(tab!=='relmat')pane.style.display=tab==='mapa'?'flex':'block';
  }
  render();
}

// ── Render ─────────────────────────────────────────────────
function render(){
  if(appState==='home'){renderHomeLabels();save();return;}
  const an=analyze();
  // Header counts
  const secIds=activeSecUEIds();
  document.getElementById('cnt-sec').textContent=DB.secciones.length;
  document.getElementById('cnt-ue').textContent=activeSecUEs().length;
  document.getElementById('cnt-sam').textContent=activeSecMuestras().length;
  document.getElementById('proj-label').textContent=DB.proyecto.nombre;
  // Diag badge
  const ec=an.errors.length,wc=an.warnings.filter(w=>w.kind!=='redundant'&&w.kind!=='orphan').length;
  document.getElementById('diag-badge').innerHTML=ec?`<span class="badge err">${ec}</span>`:wc?`<span class="badge warn">${wc}</span>`:'';
  // Tab labels
  document.getElementById('tl-sec').textContent=t('tl_sec');
  document.getElementById('tl-ue').textContent=t('tl_ue');
  document.getElementById('tl-samples').textContent=t('tl_samples');
  document.getElementById('tl-relmat').textContent=t('tl_relmat');
  document.getElementById('tl-map').textContent=t('tl_map');
  document.getElementById('tl-diag').textContent=t('tl_diag');
  document.getElementById('tl-help').textContent=t('tl_help');
  // Header
  document.getElementById('ui-title').textContent=t('app_title');
  document.querySelector('#btn-save .btn-lbl').textContent=t('save');
  document.querySelector('#btn-gpkg .btn-lbl').textContent=t('export_gpkg');
  document.querySelector('#btn-open .btn-lbl').textContent=t('open_file');
  const wsel=document.getElementById('work-lang-select');
  if(wsel)wsel.value=LANG;
  const bs=document.getElementById('btn-set');bs.title=t('settings');bs.setAttribute('aria-label',t('settings'));
  renderSecSelector();renderSide();
  [['btn-gpkg','export_gpkg'],['btn-save','save'],['btn-open','open_file']].forEach(([id,k])=>{const b=document.getElementById(id);b.title=t(k);b.setAttribute('aria-label',t(k));});
  // Pane
  if(currentTab==='secciones')renderSecciones();
  else if(currentTab==='unidades')renderUnidades(an);
  else if(currentTab==='muestras')renderMuestras();
  else if(currentTab==='relmat')renderRelmat(an);
  else if(currentTab==='mapa')renderMapa();
  else if(currentTab==='diagnostico')renderDiagnostico(an);
  else if(currentTab==='help')renderHelp();
  save();
}

function renderHomeLabels(){
  const hsel=document.getElementById('home-lang-select');
  if(hsel)hsel.value=LANG;
  const hti=document.getElementById('home-theme-icon2');
  const thm=document.documentElement.getAttribute('data-theme');
  if(hti)hti.className=thm==='dark'?'ti ti-moon':'ti ti-sun';
  document.querySelector('.home-logo').textContent=t('app_title');
  document.getElementById('home-sub').textContent=(LANG==='es'?'editor estratigráfico':'stratigraphic editor')+' · v'+APP_VERSION;
  document.getElementById('hc-new').textContent=t('hc_new');
  document.getElementById('hc-new-d').textContent=t('hc_new_d');
  document.getElementById('hc-open').textContent=t('hc_open');
  document.getElementById('hc-open-d').textContent=t('hc_open_d');
  document.getElementById('hc-ex').textContent=t('hc_ex');
  document.getElementById('hc-ex-d').textContent=t('hc_ex_d');
  document.getElementById('hc-help').textContent=t('hc_help');
  document.getElementById('hc-help-d').textContent=t('hc_help_d');
  renderHomeEstratos();
}

function populateLangSelectors(){
  const opts=LANG_MANIFEST.map(l=>`<option value="${l.code}">${l.flag} ${l.name}</option>`).join('');
  const hsel=document.getElementById('home-lang-select');
  const wsel=document.getElementById('work-lang-select');
  if(hsel){hsel.innerHTML=opts;hsel.value=LANG;}
  if(wsel){wsel.innerHTML=opts;wsel.value=LANG;}
}

// ── Leaflet ────────────────────────────────────────────────
let leafletMap=null,leafletMarkers=[];
function initOrRefreshMap(){
  if(typeof L==='undefined')return;
  const mapDiv=document.getElementById('map-div');
  if(!mapDiv)return;
  if(!leafletMap){
    leafletMap=L.map('map-div',{zoomControl:true});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://openstreetmap.org">OpenStreetMap</a>',maxZoom:19}).addTo(leafletMap);
  }else{leafletMap.invalidateSize();}
  leafletMarkers.forEach(m=>m.remove());leafletMarkers=[];
  const locs=DB.secciones.filter(s=>s.lat&&s.lon&&!isNaN(parseFloat(s.lat))&&!isNaN(parseFloat(s.lon)));
  const bounds=drawLayers(),at=new Map(); // sections in the same place share one point
  locs.forEach(s=>{const k=parseFloat(s.lat)+','+parseFloat(s.lon);if(!at.has(k))at.set(k,[]);at.get(k).push(s);});
  at.forEach(secs=>{
    const p=[parseFloat(secs[0].lat),parseFloat(secs[0].lon)],on=secs.some(s=>s.id===activeSecId),names=secs.map(s=>s.nombre||'—').join(', ');
    const icon=L.divIcon({className:'map-pt'+(on?' on':''),html:'<i></i>',iconSize:[26,26],iconAnchor:[13,13],popupAnchor:[0,-8]});
    const m=L.marker(p,{icon,title:names,alt:names}).addTo(leafletMap).bindPopup(()=>mapPopup(secs),{maxWidth:340,maxHeight:260});
    leafletMarkers.push(m);bounds.push(p);
  });
  if(!bounds.length)return;
  if(bounds.length===1)leafletMap.setView(bounds[0],15);
  else leafletMap.fitBounds(bounds,{padding:[40,40]});
}

// What a point shows: the column of layers of each section, which opens its matrix
function mapPopup(secs){
  const lv=sectionLevels(),box=document.createElement('div');box.className='map-pop';
  secs.forEach(s=>{
    const b=document.createElement('button');b.type='button';b.className='map-sec';
    b.innerHTML=`${coreSVG(lv[s.id])}<span><b>${esc(s.nombre||'—')}</b><small>${DB.unidades.filter(u=>u.seccion_id===s.id).length} ${t('stat_ues')}</small><em>${t('map_open')} <i class="ti ti-arrow-right" aria-hidden="true"></i></em></span>`;
    b.onclick=()=>{leafletMap.closePopup();selUE=null;activeSecId=s.id;switchTab('relmat');};
    box.appendChild(b);
  });
  return box;
}

// ── GeoJSON export ─────────────────────────────────────────
function exportGeoJSON(){
  const features=DB.secciones.filter(s=>s.lat&&s.lon&&!isNaN(parseFloat(s.lat))&&!isNaN(parseFloat(s.lon))).map(s=>({type:"Feature",geometry:{type:"Point",coordinates:[parseFloat(s.lon),parseFloat(s.lat)]},properties:{id:s.id,nombre:s.nombre||'',proyecto:DB.proyecto.nombre,temporada:DB.proyecto.temporada||'',director:DB.proyecto.director||'',num_ues:DB.unidades.filter(u=>u.seccion_id===s.id).length,notes:s.notes||''}}));
  const gj={type:"FeatureCollection",name:DB.proyecto.nombre||"Harris Matrix",crs:{type:"name",properties:{name:"urn:ogc:def:crs:OGC:1.3:CRS84"}},features};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(gj,null,2)],{type:'application/geo+json'}));a.download=fileName('_secciones.geojson');a.click();
}

// ── Project persistence ────────────────────────────────────
let saveWarned=false;
function save(){
  try{localStorage.setItem('harris-db-v5',JSON.stringify({...DB,_activeSecId:activeSecId}));saveWarned=false;}
  catch(e){console.error('Autosave',e);if(!saveWarned){saveWarned=true;customAlert(t('autosave_err'));}} // the copy kept between sessions is full
}
function loadDB(){
  try{const r=localStorage.getItem('harris-db-v5');if(r){const d=JSON.parse(r);_cleanProject(d);DB.proyecto=d.proyecto||DB.proyecto;DB.secciones=d.secciones||[];DB.unidades=d.unidades||[];DB.muestras=d.muestras||[];DB.relaciones=d.relaciones||[];DB.capas=cleanLayers(d.capas);activeSecId=d._activeSecId||DB.secciones[0]?.id||null;return true;}}catch(e){}return false;
}
async function exportProject(){
  const out={format:'harris-matrix',version:DB.relaciones.some(r=>r.tipo==='Igual a')?SCHEMA_VERSION:6,exported:new Date().toISOString(),...DB};
  const data=JSON.stringify(out,null,2);
  const name=fileName('.harris.json');
  if(window.electronAPI){
    try{await window.electronAPI.saveFile(data,name);}
    catch(e){customAlert(t('save_err')+': '+e.message);}
  }
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=name;a.click();}
}
async function importProject(){
  if(window.electronAPI){
    try{await openFiles(await window.electronAPI.openFile());}
    catch(e){console.error('Open',e);customAlert(t('invalid_file')+': '+e.message);}
  }else{document.getElementById('file-input').click();}
}
// Opening a file or an example replaces the current project: ask first.
let replacing=false;
async function confirmReplace(name){
  if(!DB.secciones.length&&!DB.unidades.length)return true;
  if(replacing)return false; // the question is already on screen
  replacing=true;
  try{return await customConfirm(tParam('replace_q',DB.proyecto.nombre||t('untitled'),name||t('untitled')),t('replace_ok'));}
  finally{replacing=false;}
}
async function openProjectText(text){
  let was=null;
  try{
    const d=JSON.parse(text);_checkProject(d);
    if(!await confirmReplace(d.proyecto&&d.proyecto.nombre))return;
    was={db:{...DB},sec:activeSecId,hist:_undoHist,at:_undoIdx,home:appState==='home'};
    _loadProjectData(d);leaveHome();render();
  }catch(e){
    if(was){ // it could not be shown: the project that was open comes back
      Object.assign(DB,was.db);activeSecId=was.sec;_undoHist=was.hist;_undoIdx=was.at;layerData.clear();
      if(was.home)goHome();else render();
    }
    customAlert(t('invalid_file')+': '+e.message);
  }
}
function _checkProject(d){
  if(!d||![d.secciones,d.localizaciones,d.unidades].some(Array.isArray))throw new Error(LANG==='es'?'no es un proyecto de esta aplicación':'not a project of this app');
  if(d.version>SCHEMA_VERSION)throw new Error(LANG==='es'?`archivo de una versión más nueva (${d.version}); actualiza la aplicación`:`file from a newer version (${d.version}); please update the app`);
}
// A project file may come from anyone, and its ids and colours are written into the
// page as they are: ids with other characters are replaced and odd colours dropped. So are
// ids such as "__proto__", which every object already has, and rows that are not objects.
const okId=v=>/^[\w-]{1,64}$/.test(v)&&!(v in {});
function _cleanProject(d){
  const LISTS=['secciones','localizaciones','unidades','muestras','relaciones'];
  LISTS.forEach(k=>{if(k in d)d[k]=Array.isArray(d[k])?d[k].filter(o=>o&&typeof o==='object'&&!Array.isArray(o)):undefined;});
  if(d.proyecto&&(typeof d.proyecto!=='object'||Array.isArray(d.proyecto)))d.proyecto=undefined;
  LISTS.forEach(k=>d[k]?.forEach(o=>{if(o.id==null||o.id==='')o.id=uuid();if(k!=='muestras'&&k!=='relaciones')o.nombre=String(o.nombre??'');}));
  const ren=new Map(),fix=v=>{
    if(v==null||v==='')return v;v=String(v);if(okId(v))return v;
    if(!ren.has(v))ren.set(v,uuid());return ren.get(v);};
  const KEYS=['id','proyecto_id','seccion_id','localizacion_id','ue_id','ue1_id','ue2_id','pos_a','pos_b'];
  [[d.proyecto||{}],...LISTS.map(k=>d[k]||[])].forEach(l=>l.forEach(o=>{
    KEYS.forEach(k=>{if(k in o)o[k]=fix(o[k]);});
    if('color' in o&&!/^#[0-9a-f]{3,8}$/i.test(o.color))o.color='';
    ['nombre','etiqueta','descripcion','munsell','munsell_nombre','composicion','inclusiones','notes','lat','lon'].forEach(k=>{if(o[k]!=null&&typeof o[k]!=='string')o[k]=String(o[k]);});
    if('tipo' in o)o.tipo=String(o.tipo??'').replace(/[<>"'&`]/g,'');
  }));
}
function _loadProjectData(d){
  _checkProject(d);_cleanProject(d);
  DB.proyecto=d.proyecto||DB.proyecto;
  DB.secciones=d.secciones||d.localizaciones||[];
  DB.unidades=d.unidades||[];DB.relaciones=d.relaciones||[];
  DB.unidades.forEach(u=>{if(u.localizacion_id&&!u.seccion_id){u.seccion_id=u.localizacion_id;delete u.localizacion_id;}});
  DB.muestras=(d.muestras||[]).filter(m=>m&&m.ue_id&&ueById(m.ue_id)); // v4/v5 files have none
  DB.capas=cleanLayers(d.capas);layerData.clear();
  activeSecId=DB.secciones[0]?.id||null;
  saveSnapshot();
}
function onFileLoad(el){
  const fs=[...el.files];if(!fs.length)return;
  Promise.all(fs.map(async f=>({name:f.name,data:new Uint8Array(await f.arrayBuffer())}))).then(openFiles);
  el.value='';
}
async function newProject(){
  if(DB.unidades.length||DB.relaciones.length){
    const ok=await customConfirm(t('new_proj_q'));
    if(!ok)return false;
  }
  DB.proyecto={id:uuid(),nombre:t('untitled'),director:'',temporada:'',fecha:''};
  DB.secciones=[];DB.unidades=[];DB.muestras=[];DB.relaciones=[];DB.capas=[];activeSecId=null;
  _undoHist=[];_undoIdx=-1; // reset history on new project
  return true;
}

// ── Matrix export ──────────────────────────────────────────
function exportSVG(){
  const an=analyze(),r=buildMatrixSVG(an,{transparent:true,colors:useColors,legend:true});if(!r)return;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.W} ${r.H}" width="${r.W}" height="${r.H}" style="font-family:sans-serif">${r.content}</svg>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));a.download='matriz_harris.svg';a.click();
}
function exportPNG(){
  const an=analyze(),r=buildMatrixSVG(an,{transparent:true,colors:useColors,legend:true});if(!r)return;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.W} ${r.H}" width="${r.W}" height="${r.H}" style="font-family:sans-serif">${r.content}</svg>`;
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const z=Math.min(2,16000/r.W,16000/r.H,Math.sqrt(2.4e8/(r.W*r.H)));c.width=r.W*z;c.height=r.H*z;const ctx=c.getContext('2d');ctx.scale(z,z);ctx.drawImage(img,0,0);URL.revokeObjectURL(url);const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='matriz_harris.png';a.click();};img.src=url;
}

// ── Theme / Language ───────────────────────────────────────
function toggleTheme(){const cur=document.documentElement.getAttribute('data-theme'),next=cur==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',next);localStorage.setItem('harris-theme',next);document.getElementById('theme-icon').className=next==='dark'?'ti ti-moon':'ti ti-sun';const hti=document.getElementById('home-theme-icon2');if(hti)hti.className=next==='dark'?'ti ti-moon':'ti ti-sun';}
// ── Sample data ────────────────────────────────────────────
function loadSampleFallback(){
  const pid=uuid(),secId=uuid();
  DB.proyecto={id:pid,nombre:LANG==='es'?'Ejemplo — muro romano':'Example — Roman wall',director:'',temporada:'2026',fecha:''};
  DB.secciones=[{id:secId,proyecto_id:pid,nombre:LANG==='es'?'Sección A':'Section A',lat:'54.99171218',lon:'-2.36090826',notes:''}];
  DB.unidades=[];DB.muestras=[];DB.relaciones=[];activeSecId=secId;
  const defs=[
    ['400','Estrato','2','Topsoil','10YR 3/2'],['402','Estrato','2','',''],
    ['403','Estrato','1','',''],['404','Estrato','3','',''],
    ['407','Estrato','1','',''],['408','Estrato','1','',''],
    ['409','Estrato','3','',''],['410','Estrato','1','',''],
    ['412','Corte','2','Cut for foundation wall',''],['413','Estrato','2','',''],
    ['414','Estrato','2','',''],['415','Roca madre','2','Natural soil / Bedrock','10YR 8/2']
  ];
  defs.forEach(([n,tp,o,e,mun])=>{
    const m=mun?munsellLookup(mun):null;
    DB.unidades.push({id:uuid(),seccion_id:secId,nombre:n,tipo:tp,orden:o,etiqueta:e,descripcion:'',munsell:mun,munsell_nombre:m?m.name:'',color:m?m.hex:'',composicion:'',inclusiones:''});
  });
  const R=[['400','Sobre','403'],['400','Sobre','402'],['400','Sobre','404'],
    ['403','Sobre','407'],['407','Sobre','408'],['408','Sobre','410'],
    ['404','Sobre','409'],['409','Sobre','413'],['402','Sobre','413'],
    ['410','Sobre','413'],['410','Sobre','414'],['413','Sobre','412'],
    ['412','Corta','414'],['409','Sobre','414'],['414','Sobre','415']];
  R.forEach(([a,rel,b])=>{
    const u1=DB.unidades.find(u=>u.nombre===a&&u.seccion_id===secId);
    const u2=DB.unidades.find(u=>u.nombre===b&&u.seccion_id===secId);
    if(u1&&u2)DB.relaciones.push({id:uuid(),ue1_id:u1.id,tipo:rel,ue2_id:u2.id});
  });
}

// Undo works on the text being typed; otherwise, on the project. Never on the
// project behind an open form.
function undoAny(what){
  const el=document.activeElement,typing=el&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&!['checkbox','radio','color','file'].includes(el.type)));
  const form=['modal-root','modal-root-2'].some(i=>document.getElementById(i).innerHTML);
  if(form||(typing&&el.value!==el.defaultValue)){if(typing)document.execCommand(what);return;}
  what==='undo'?undo():redo();
}

// ── Keyboard shortcuts ─────────────────────────────────────
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();addRelation();}
  if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();if(appState==='work')exportProject();}
  if((e.ctrlKey||e.metaKey)&&e.key==='z'&&!e.shiftKey){e.preventDefault();undoAny('undo');}
  if((e.ctrlKey||e.metaKey)&&(e.key==='y'||(e.key==='z'&&e.shiftKey))){e.preventDefault();undoAny('redo');}
  if(e.key==='Escape'){const m2=document.getElementById('modal-root-2');if(m2&&m2.innerHTML){tryCloseSample();return;}const m=document.getElementById('modal-root');if(m&&m.innerHTML)closeModal();}
});
// The menu can be used with a form open: close it first, asking if it has changes.
async function menuGo(go){
  if(document.querySelector('#cc-ok,#ca-ok'))return; // a question is waiting for an answer
  const open=i=>document.getElementById(i).innerHTML;
  if(open('modal-root-2')){await tryCloseSample();if(open('modal-root-2'))return;}
  if(open('modal-root')){await tryClose();if(open('modal-root'))return;}
  go();
}
// Electron menu actions
if(window.electronAPI){
  window.electronAPI.onMenuAction(action=>{
    if(action==='new'){startNewProjectFlow();}
    else if(action==='open')importProject();
    else if(action==='save')exportProject();
    else if(action==='undo'||action==='redo')undoAny(action);
    else if(action==='settings')menuGo(openSettings);
    else if(action==='examples')menuGo(openExamples);
    else if(action==='help')menuGo(openHelpHere);
  });
}

// ── Init ───────────────────────────────────────────────────
(async function init(){
  const theme=localStorage.getItem('harris-theme')||'dark';
  document.documentElement.setAttribute('data-theme',theme);
  document.getElementById('theme-icon').className=theme==='dark'?'ti ti-moon':'ti ti-sun';
  document.querySelectorAll('.pane').forEach(p=>{p.style.display='none';});
  document.getElementById('pane-secciones').style.display='block';
  document.getElementById('pane-mapa').style.display='none';

  // Load language manifest + active dictionary before first render
  await loadLangManifest();
  LANG_DICT=await loadLangDict(LANG);
  populateLangSelectors();
  if(window.electronAPI)window.electronAPI.setLang(LANG); // the menu starts in Spanish

  const found=loadDB();
  if(found&&(DB.secciones.length||DB.unidades.length)){
    saveSnapshot();leaveHome();render();
  }else{
    saveSnapshot(); // baseline empty state for undo history
    renderHomeLabels();goHome();
  }
})();
