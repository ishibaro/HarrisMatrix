// ── Layers of the map, and the dialog for points from a CSV ──
// The project keeps, in DB.capas, the name of each layer, the path of its file and how to
// read it, never its data: {id, nombre, ruta, tipo:'csv', color, visible, columnas}.
// "columnas" holds titles, not positions, so the file may gain or reorder columns.
// What was read from the files is in layerData: id → {key, table, points} or {key, err}.
const layerData=new Map();let csvIn=null;
const LAYER_COLORS=['#8a4fc4','#c26a00','#16805a','#b5306f'];
const CSV_MAX_SECS=500; // each section is one more item in the list on the left

// Layers written in a project file, which may come from anyone
function cleanLayers(list){
  const s=(v,n=300)=>typeof v==='string'?v.slice(0,n):'';
  return(Array.isArray(list)?list:[]).filter(l=>l&&l.tipo==='csv').slice(0,50).map(l=>{
    const c=l.columnas||{},zona=Math.trunc(+c.zona);
    return{id:/^[\w-]{1,64}$/.test(l.id)?l.id:uuid(),nombre:s(l.nombre),ruta:s(l.ruta,2000),tipo:'csv',color:/^#[0-9a-f]{6}$/i.test(l.color)?l.color:LAYER_COLORS[0],visible:l.visible!==false,
      columnas:{utm:c.utm===true,a:s(c.a),b:s(c.b),nombre:s(c.nombre),notas:s(c.notas),zona:zona>=1&&zona<=60?zona:0,sur:c.sur===true}};
  });
}
async function pickCSV(){
  if(window.electronAPI){const f=await window.electronAPI.openFile('csv');return f&&f[0];}
  return new Promise(res=>{const el=document.getElementById('csv-input');el.value='';
    el.onchange=async()=>{const f=el.files[0];res(f&&{name:f.name,path:'',data:new Uint8Array(await f.arrayBuffer())});};el.click();});
}
function tableOf(f){const t=parseCSV(csvText(f.data));return t.rows.length&&t.head.length>1?t:null;}
const badCSV=()=>customAlert(t('csv_bad'));
// Positions in this table of the titles kept with a layer
function layerCols(c,head){
  const at=x=>x?head.indexOf(x):-1;
  return{utm:c.utm,a:at(c.a),b:at(c.b),name:at(c.nombre),notes:at(c.notas),zone:c.zona,south:c.sur};
}
async function openCSV(){
  const f=await pickCSV();if(!f)return;
  const table=tableOf(f);if(!table)return badCSV();
  const g=guessCSV(table);
  csvIn={file:f.name,path:f.path||'',table,g,utm:g.utm,name:g.name,notes:g.notes,zone:0,south:null,as:hasProject()?'layer':'sections',title:f.name.replace(/\.[^.]+$/,'')};
  csvCols();csvDialog();
}
function csvCols(){const c=csvIn;c.a=c.utm?c.g.north:c.g.lat;c.b=c.utm?c.g.east:c.g.lon;}
const csvReady=c=>c.a>=0&&c.b>=0&&c.a!==c.b&&(!c.utm||(c.zone&&c.south!==null));

// Change the name, the columns or the file of a layer
function editLayer(id){
  const l=DB.capas.find(x=>x.id===id),d=layerData.get(id);if(!l)return;
  if(!d?.table)return locateLayer(id);
  layerDialog(l,d.table,l.ruta);
}
function layerDialog(l,table,path){
  const c=layerCols(l.columnas,table.head);
  csvIn={file:path.split(/[\\/]/).pop()||l.nombre,path,table,g:guessCSV(table),...c,south:c.zone?c.south:null,as:'layer',title:l.nombre,layer:l.id};
  if(c.a<0||c.b<0)csvCols();
  csvDialog();
}
// The file was moved, or the project comes from another computer: choose it again. If its
// columns are the ones the layer expects, nothing else is asked.
async function locateLayer(id){
  const f=await pickCSV(),l=DB.capas.find(x=>x.id===id);if(!f||!l)return;
  const table=tableOf(f);if(!table)return badCSV();
  if(!csvReady(layerCols(l.columnas,table.head)))return layerDialog(l,table,f.path||'');
  l.ruta=f.path||'';putLayer(l,table);saveSnapshot();save();renderMapa();
}
// Another file, from the dialog of a layer
async function csvChange(){
  const f=await pickCSV(),l=csvIn&&DB.capas.find(x=>x.id===csvIn.layer);if(!f||!l)return;
  const table=tableOf(f);if(!table)return badCSV();
  const title=csvIn.title;layerDialog(l,table,f.path||'');csvIn.title=title;csvDialog();
}

function csvDialog(){
  const c=csvIn,cols=(k,none)=>`<select id="csv-${k}" onchange="csvSet('${k}',+this.value)"><option value="-1">${none}</option>${c.table.head.map((h,i)=>`<option value="${i}"${i===c[k]?' selected':''}>${esc(h)}</option>`).join('')}</select>`;
  const field=(label,x)=>`<label class="field"><span class="lbl">${label}</span>${x}</label>`,pick='—';
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal wide csv">
    <h2>${t(c.layer?'csv_edit':'csv_title')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <p class="imp-note csv-file"><span><b>${esc(c.file)}</b>, ${c.table.rows.length} ${t('csv_rows')}${c.layer&&c.path?`<small>${esc(c.path)}</small>`:''}</span>${c.layer?`<button class="sm" onclick="csvChange()">${t('csv_change')}</button>`:''}</p>
    <div class="seg" role="group" aria-label="${t('csv_coords')}">${[[false,'csv_deg'],[true,'csv_utm']].map(([v,k])=>`<button class="${c.utm===v?'on':''}" aria-pressed="${c.utm===v}" onclick="csvType(${v})">${t(k)}</button>`).join('')}</div>
    <div class="grid2">
      ${c.utm?field(t('csv_east'),cols('b',pick))+field(t('csv_north'),cols('a',pick)):field(t('lat'),cols('a',pick))+field(t('lon'),cols('b',pick))}
      ${c.utm?field(t('csv_zone'),`<select id="csv-zone" onchange="csvSet('zone',+this.value)"><option value="0">—</option>${Array.from({length:60},(_,i)=>`<option${c.zone===i+1?' selected':''}>${i+1}</option>`).join('')}</select>`)
        +field(t('csv_hemi'),`<select id="csv-south" onchange="csvSet('south',this.value===''?null:this.value==='1')"><option value="">—</option><option value="0"${c.south===false?' selected':''}>${t('csv_n')}</option><option value="1"${c.south?' selected':''}>${t('csv_s')}</option></select>`):''}
      ${field(t('csv_name'),cols('name',t('csv_none')))}${field(t('csv_notes'),cols('notes',t('csv_none')))}
    </div>
    <p class="imp-note">${t('csv_datum')}</p>
    <div id="csv-out" aria-live="polite"></div>
    <div class="modal-actions"><button onclick="closeModal()">${t('cancel')}</button><button class="primary" id="csv-ok" onclick="doCSV()"></button></div>
  </div></div>`;
  csvPreview();
}
function csvType(utm){csvIn.utm=utm;csvCols();csvDialog();}
function csvSet(k,v){csvIn[k]=v;csvPreview();if(k==='as')document.querySelector(`input[name=csv-as][value=${v}]`)?.focus();}
// Sections with the same name get the coordinates; the rest are new
function csvPlan(points){
  const free=new Map(DB.secciones.map(s=>[s.nombre,s])),out={fresh:[],known:[]};
  points.forEach(p=>{const s=p.name&&free.get(p.name);if(s){free.delete(p.name);out.known.push([s,p]);}else out.fresh.push(p);});
  return out;
}
function csvPreview(){
  const c=csvIn,out=document.getElementById('csv-out'),ok=document.getElementById('csv-ok');
  if(!csvReady(c)){out.innerHTML=`<p class="csv-wait">${t(c.utm?'csv_wait_utm':'csv_wait')}</p>`;ok.disabled=true;ok.textContent=t(c.layer?'csv_ok_edit':'csv_ok_layer');return;}
  const r=c.res=csvPoints(c.table,c),many=r.points.length>CSV_MAX_SECS;
  if(many)c.as='layer';
  const plan=csvPlan(r.points),num=v=>v.toFixed(5);
  const mode=(v,label,small,off)=>`<label class="set-row${off?' off':''}"><input type="radio" name="csv-as" value="${v}"${c.as===v?' checked':''}${off?' disabled':''} onchange="csvSet('as','${v}')"><span>${label}<small>${small}</small></span></label>`;
  out.innerHTML=(r.points.length?`<table class="csv-prev"><thead><tr><th>${t('csv_name')}</th><th>${t('lat')}</th><th>${t('lon')}</th></tr></thead><tbody>${r.points.slice(0,3).map(p=>`<tr><td>${esc(p.name||'—')}</td><td>${num(p.lat)}</td><td>${num(p.lon)}</td></tr>`).join('')}</tbody></table>
    ${r.points.length>3?`<p class="imp-note">${tParam('csv_more',r.points.length-3)}</p>`:''}`:'')
    +(r.bad.length?`<div class="csv-bad"><b>${tParam('csv_skip',r.bad.length)}</b><ul>${r.bad.slice(0,4).map(b=>`<li>${t('csv_row')} ${b.row}${b.name?` (${esc(b.name)})`:''}: ${t('csv_e_'+b.why)}</li>`).join('')}${r.bad.length>4?'<li>…</li>':''}</ul></div>`:'')
    +(r.points.length&&!c.layer?mode('layer',t('csv_as_layer'),t('csv_as_layer_d'))+mode('sections',t('csv_as_secs'),many?tParam('csv_many',CSV_MAX_SECS):plan.known.length?tParam('csv_known',plan.fresh.length,plan.known.length):t('csv_as_secs_d'),many):'')
    +(r.points.length&&c.as==='layer'?`<label class="field csv-title"><span class="lbl">${t('csv_lname')}</span><input id="csv-title" maxlength="120" value="${esc(c.title)}" oninput="csvIn.title=this.value"></label>`:'');
  ok.disabled=!r.points.length;ok.textContent=t(c.layer?'csv_ok_edit':c.as==='layer'?'csv_ok_layer':'csv_ok_secs');
}
function doCSV(){
  const c=csvIn;if(!c||!csvReady(c)||!c.res?.points.length)return;
  if(c.as==='layer'){
    const h=i=>i>=0?c.table.head[i]:'',old=DB.capas.find(l=>l.id===c.layer);
    const l=old||{id:uuid(),tipo:'csv',color:LAYER_COLORS[DB.capas.length%LAYER_COLORS.length],visible:true};
    Object.assign(l,{nombre:c.title.trim()||c.file,ruta:c.path,columnas:{utm:c.utm,a:h(c.a),b:h(c.b),nombre:h(c.name),notas:h(c.notes),zona:c.utm?c.zone:0,sur:c.utm&&c.south===true}});
    if(!old)DB.capas.push(l);
    putLayer(l,c.table);saveSnapshot();save();
  }
  else{
    const plan=csvPlan(c.res.points),used=new Set(DB.secciones.map(s=>s.nombre));let first=null;
    plan.known.forEach(([s,p])=>{s.lat=String(p.lat);s.lon=String(p.lon);});
    plan.fresh.forEach((p,i)=>{
      const base=p.name||`${t('csv_point')} ${i+1}`;let n=base,k=2;while(used.has(n))n=`${base} (${k++})`;used.add(n);
      const id=uuid();if(!first)first=id;
      DB.secciones.push({id,proyecto_id:DB.proyecto.id,nombre:n,lat:String(p.lat),lon:String(p.lon),notes:p.notes});
    });
    if(!activeSecId)activeSecId=first;
    saveSnapshot();
  }
  csvIn=null;closeModal();leaveHome();switchTab('mapa');
}

// ── Layers ─────────────────────────────────────────────────
const layerKey=l=>JSON.stringify([l.ruta,l.columnas]);
function putLayer(l,table){
  const c=layerCols(l.columnas,table.head),key=layerKey(l);
  layerData.set(l.id,csvReady(c)?{key,table,points:csvPoints(table,c).points}:{key,table,err:'cols'});
}
// Files are read when the map opens, once for each project opened
async function loadLayers(){
  const todo=DB.capas.filter(l=>layerData.get(l.id)?.key!==layerKey(l));if(!todo.length)return;
  await Promise.all(todo.map(async l=>{
    const key=layerKey(l);layerData.set(l.id,{key,err:'wait'});
    let table=null;
    try{const data=l.ruta&&window.electronAPI?await window.electronAPI.readLayer(l.ruta):null;table=data&&tableOf({data});}catch(e){console.error('Layer',e);}
    if(layerKey(l)!==key)return; // changed meanwhile
    if(table)putLayer(l,table);else layerData.set(l.id,{key,err:'file'});
  }));
  if(currentTab==='mapa'){renderMapTools();initOrRefreshMap();}
}
function layerShow(id,on){DB.capas.find(l=>l.id===id).visible=on;save();drawLayers();}
function layerRemove(id){DB.capas=DB.capas.filter(l=>l.id!==id);saveSnapshot();save();renderMapTools();drawLayers();}
function renderMapTools(){
  let b=document.getElementById('map-tools');
  if(!b){b=document.createElement('div');b.id='map-tools';document.getElementById('pane-mapa').appendChild(b);}
  const row=l=>{
    const d=layerData.get(l.id)||{err:'wait'},bad=d.err==='file'||d.err==='cols',n=esc(l.nombre);
    return `<li${bad?' class="bad"':''}><label><input type="checkbox"${l.visible?' checked':''}${bad?' disabled':''} onchange="layerShow('${l.id}',this.checked)"><i style="background:${l.color}"></i><span title="${n}">${n}</span>${d.points?`<small>${d.points.length}</small>`:''}</label>
      <button class="icon sm" onclick="editLayer('${l.id}')" title="${t('map_edit')}" aria-label="${t('map_edit')}: ${n}"><i class="ti ti-pencil"></i></button><button class="icon sm" onclick="layerRemove('${l.id}')" title="${t('map_remove')}" aria-label="${t('map_remove')}: ${n}"><i class="ti ti-x"></i></button>
      ${bad?`<p>${t(d.err==='file'?'map_nofile':'map_nocols')}${l.ruta?`<small>${esc(l.ruta)}</small>`:''}<button class="sm" onclick="${d.err==='file'?'locateLayer':'editLayer'}('${l.id}')">${t(d.err==='file'?'map_find':'map_cols')}</button></p>`:''}</li>`;};
  b.innerHTML=`<div class="map-bar"><button class="sm" onclick="openCSV()"><i class="ti ti-plus" aria-hidden="true"></i> ${t('csv_btn')}</button>${helpBtn('mapa')}</div>
    ${DB.capas.length?`<ul class="map-layers" aria-label="${t('map_layers')}">${DB.capas.map(row).join('')}</ul>`:''}`;
}
let layerGroup=null;
// → the points on screen, to fit the map to them
function drawLayers(){
  if(!leafletMap)return[];
  layerGroup?.remove();layerGroup=L.layerGroup();
  const all=[],renderer=drawLayers.canvas||(drawLayers.canvas=L.canvas({padding:.3})); // thousands of points
  DB.capas.filter(l=>l.visible).forEach(l=>(layerData.get(l.id)?.points||[]).forEach(p=>{
    all.push([p.lat,p.lon]);
    L.circleMarker([p.lat,p.lon],{renderer,radius:6,weight:2,color:'#fff',fillColor:l.color,fillOpacity:1}).bindPopup(()=>layerPopup(l,p),{maxWidth:320,maxHeight:260}).addTo(layerGroup);
  }));
  layerGroup.addTo(leafletMap);
  return all;
}
function layerPopup(l,p){
  const d=document.createElement('div');d.className='map-attr';
  d.innerHTML=`<b>${esc(p.name||l.nombre)}</b><dl>${layerData.get(l.id).table.head.map((h,i)=>p.cells[i]?`<dt>${esc(h)}</dt><dd>${esc(p.cells[i])}</dd>`:'').join('')}</dl>`;
  return d;
}
