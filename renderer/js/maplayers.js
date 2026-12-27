// ── Layers of the map, and the dialog for points from a CSV ──
// A layer belongs to the open project but is not saved with it: it lasts until the
// app is closed. {id, project, name, color, on, head, points}
let mapLayers=[],csvIn=null;
const LAYER_COLORS=['#8a4fc4','#c26a00','#16805a','#b5306f'];
const CSV_MAX_SECS=500; // each section is one more item in the list on the left
const projectLayers=()=>mapLayers.filter(l=>l.project===DB.proyecto.id);

function openCSV(){
  if(window.electronAPI)window.electronAPI.openFile('csv').then(f=>f&&readCSV(f[0])).catch(e=>console.error('CSV',e));
  else document.getElementById('csv-input').click();
}
function onCSVLoad(el){
  const f=el.files[0];if(!f)return;
  f.arrayBuffer().then(b=>readCSV({name:f.name,data:new Uint8Array(b)}));el.value='';
}
function readCSV(f){
  const table=parseCSV(csvText(f.data));
  if(!table.rows.length||table.head.length<2){customAlert(t('csv_bad'));return;}
  const g=guessCSV(table);
  csvIn={file:f.name,table,g,utm:g.utm,name:g.name,notes:g.notes,zone:0,south:null,as:hasProject()?'layer':'sections'};
  csvCols();csvDialog();
}
function csvCols(){const c=csvIn;c.a=c.utm?c.g.north:c.g.lat;c.b=c.utm?c.g.east:c.g.lon;}
const csvReady=c=>c.a>=0&&c.b>=0&&c.a!==c.b&&(!c.utm||(c.zone&&c.south!==null));

function csvDialog(){
  const c=csvIn,cols=(k,none)=>`<select id="csv-${k}" onchange="csvSet('${k}',+this.value)"><option value="-1">${none}</option>${c.table.head.map((h,i)=>`<option value="${i}"${i===c[k]?' selected':''}>${esc(h)}</option>`).join('')}</select>`;
  const field=(label,x)=>`<label class="field"><span class="lbl">${label}</span>${x}</label>`,pick='—';
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal wide csv">
    <h2>${t('csv_title')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <p class="imp-note"><b>${esc(c.file)}</b>, ${c.table.rows.length} ${t('csv_rows')}</p>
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
function csvSet(k,v){csvIn[k]=v;csvPreview();}
// Sections with the same name get the coordinates; the rest are new
function csvPlan(points){
  const free=new Map(DB.secciones.map(s=>[s.nombre,s])),out={fresh:[],known:[]};
  points.forEach(p=>{const s=p.name&&free.get(p.name);if(s){free.delete(p.name);out.known.push([s,p]);}else out.fresh.push(p);});
  return out;
}
function csvPreview(){
  const c=csvIn,out=document.getElementById('csv-out'),ok=document.getElementById('csv-ok');
  if(!csvReady(c)){out.innerHTML=`<p class="csv-wait">${t(c.utm?'csv_wait_utm':'csv_wait')}</p>`;ok.disabled=true;ok.textContent=t('csv_ok_layer');return;}
  const r=c.res=csvPoints(c.table,c),many=r.points.length>CSV_MAX_SECS;
  if(many)c.as='layer';
  const plan=csvPlan(r.points),num=v=>v.toFixed(5);
  const mode=(v,label,small,off)=>`<label class="set-row${off?' off':''}"><input type="radio" name="csv-as" value="${v}"${c.as===v?' checked':''}${off?' disabled':''} onchange="csvSet('as','${v}')"><span>${label}<small>${small}</small></span></label>`;
  out.innerHTML=(r.points.length?`<table class="csv-prev"><thead><tr><th>${t('csv_name')}</th><th>${t('lat')}</th><th>${t('lon')}</th></tr></thead><tbody>${r.points.slice(0,3).map(p=>`<tr><td>${esc(p.name||'—')}</td><td>${num(p.lat)}</td><td>${num(p.lon)}</td></tr>`).join('')}</tbody></table>
    ${r.points.length>3?`<p class="imp-note">${tParam('csv_more',r.points.length-3)}</p>`:''}`:'')
    +(r.bad.length?`<div class="csv-bad"><b>${tParam('csv_skip',r.bad.length)}</b><ul>${r.bad.slice(0,4).map(b=>`<li>${t('csv_row')} ${b.row}${b.name?` (${esc(b.name)})`:''}: ${t('csv_e_'+b.why)}</li>`).join('')}${r.bad.length>4?'<li>…</li>':''}</ul></div>`:'')
    +(r.points.length?mode('layer',t('csv_as_layer'),t('csv_as_layer_d'))+mode('sections',t('csv_as_secs'),many?tParam('csv_many',CSV_MAX_SECS):plan.known.length?tParam('csv_known',plan.fresh.length,plan.known.length):t('csv_as_secs_d'),many):'');
  ok.disabled=!r.points.length;ok.textContent=t(c.as==='layer'?'csv_ok_layer':'csv_ok_secs');
}
function doCSV(){
  const c=csvIn;if(!c||!csvReady(c)||!c.res?.points.length)return;
  if(c.as==='layer')addLayer(c.file.replace(/\.[^.]+$/,''),c.table.head,c.res.points);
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
function addLayer(name,head,points){
  const mine=projectLayers();
  mapLayers.push({id:uuid(),project:DB.proyecto.id,name,head,points,on:true,color:LAYER_COLORS[mine.length%LAYER_COLORS.length]});
}
function layerShow(id,on){mapLayers.find(l=>l.id===id).on=on;drawLayers();}
function layerRemove(id){mapLayers=mapLayers.filter(l=>l.id!==id);renderMapTools();drawLayers();}
function renderMapTools(){
  let b=document.getElementById('map-tools');
  if(!b){b=document.createElement('div');b.id='map-tools';document.getElementById('pane-mapa').appendChild(b);}
  const ls=projectLayers();
  b.innerHTML=`<div class="map-bar"><button class="sm" onclick="openCSV()"><i class="ti ti-plus" aria-hidden="true"></i> ${t('csv_btn')}</button>${helpBtn('mapa')}</div>
    ${ls.length?`<ul class="map-layers" aria-label="${t('map_layers')}">${ls.map(l=>`<li><label><input type="checkbox"${l.on?' checked':''} onchange="layerShow('${l.id}',this.checked)"><i style="background:${l.color}"></i><span title="${esc(l.name)}">${esc(l.name)}</span><small>${l.points.length}</small></label><button class="icon sm" onclick="layerRemove('${l.id}')" title="${t('map_remove')}" aria-label="${t('map_remove')}: ${esc(l.name)}"><i class="ti ti-x"></i></button></li>`).join('')}</ul>`:''}`;
}
let layerGroup=null;
// → the points on screen, to fit the map to them
function drawLayers(){
  if(!leafletMap)return[];
  layerGroup?.remove();layerGroup=L.layerGroup();
  const all=[],renderer=drawLayers.canvas||(drawLayers.canvas=L.canvas({padding:.3})); // thousands of points
  projectLayers().filter(l=>l.on).forEach(l=>l.points.forEach(p=>{
    all.push([p.lat,p.lon]);
    L.circleMarker([p.lat,p.lon],{renderer,radius:6,weight:2,color:'#fff',fillColor:l.color,fillOpacity:1}).bindPopup(()=>layerPopup(l,p),{maxWidth:320,maxHeight:260}).addTo(layerGroup);
  }));
  layerGroup.addTo(leafletMap);
  return all;
}
function layerPopup(l,p){
  const d=document.createElement('div');d.className='map-attr';
  d.innerHTML=`<b>${esc(p.name||l.name)}</b><dl>${l.head.map((h,i)=>p.cells[i]?`<dt>${esc(h)}</dt><dd>${esc(p.cells[i])}</dd>`:'').join('')}</dl>`;
  return d;
}
