// ── Layers of the map, and the dialog for points from a CSV ──
// The project keeps, in DB.capas, the name of each layer, the path of its file and how to
// read it, never its data: {id, nombre, ruta, tipo, color, visible, columnas}. "tipo" is csv
// or the id of a module of kind "layer". "columnas", only for csv, holds titles, not
// positions, so the file may gain or reorder columns.
// What was read from the files is in layerData: id → {key, feats, kinds, box} or {key, err}; a csv
// also has its table. The features are described in layers/geojson.js.
const layerData=new Map();let csvIn=null;
const LAYER_COLORS=['#8a4fc4','#c26a00','#16805a','#b5306f'];
const CSV_MAX_SECS=500; // each section is one more item in the list on the left

// Layers written in a project file, which may come from anyone
function cleanLayers(list){
  const s=(v,n=300)=>typeof v==='string'?v.slice(0,n):'';
  return(Array.isArray(list)?list:[]).filter(l=>l&&(l.tipo==='csv'||MODULES.layer.some(m=>m.id===l.tipo))).slice(0,50).map(l=>{
    const c=l.columnas||{},zona=Math.trunc(+c.zona);
    return{id:/^[\w-]{1,64}$/.test(l.id)?l.id:uuid(),nombre:s(l.nombre),ruta:s(l.ruta,2000),tipo:l.tipo,...l.tabla&&{tabla:s(l.tabla)},color:/^#[0-9a-f]{6}$/i.test(l.color)?l.color:LAYER_COLORS[0],visible:l.visible!==false,
      ...l.tipo==='csv'&&{columnas:{utm:c.utm===true,a:s(c.a),b:s(c.b),nombre:s(c.nombre),notas:s(c.notas),zona:zona>=1&&zona<=60?zona:0,sur:c.sur===true}}};
  });
}
async function pickLayer(){
  if(window.electronAPI){
    const f=(await window.electronAPI.openFile('layer'))?.[0];
    if(f?.big){customAlert(`${f.name}: ${t('layer_e_big')}`);return null;}
    return f;
  }
  return new Promise(res=>{const el=document.getElementById('csv-input');el.value='';
    el.onchange=async()=>{const f=el.files[0];res(f&&{name:f.name,path:'',data:new Uint8Array(await f.arrayBuffer())});};el.click();});
}
function tableOf(f){const t=parseCSV(csvText(f.data));return t.rows.length&&t.head.length>1?t:null;}
const badCSV=()=>customAlert(t('csv_bad'));
// Positions in this table of the titles kept with a layer
function layerCols(c,head){
  if(!c)return{utm:false,a:-1,b:-1,name:-1,notes:-1,zone:0,south:null};
  const at=x=>x?head.indexOf(x):-1;
  return{utm:c.utm,a:at(c.a),b:at(c.b),name:at(c.nombre),notes:at(c.notas),zone:c.zona,south:c.sur};
}
const layerReader=name=>{const x=(/\.([^.\\/]+)$/.exec(name)||['',''])[1].toLowerCase();return MODULES.layer.find(m=>m.exts.includes(x));};
const layerWhy=e=>e.why?tParam('layer_e_'+e.why,e.arg||''):t('layer_e_bad');
// → the features, or null after telling the user why not
async function readFeatures(m,f,table){
  try{const feats=await m.read(f.data,{side:f.side,table});if(!feats.length)throw layerError('empty');return feats;}
  catch(e){console.error('Layer',e);customAlert(`${f.name}: ${layerWhy(e)}`);return null;}
}
// What a layer has, as in the legend of a GIS: polygon, line and point
function layerIcon(kinds,color){
  const G={areas:'<path d="M1.7 4.6 8 1.6l4.6 3.8-1.7 6.7-7.7-.7z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    lines:'<path d="M1.5 11.3 5.4 4.2 8.8 9l3.7-6.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    pts:'<circle cx="7" cy="7" r="4.6" fill="currentColor"/>'};
  const on=['areas','lines','pts'].filter(k=>kinds?.includes(k));
  return `<i class="map-sym" style="color:${color}" aria-hidden="true">${(on.length?on:['pts']).map(k=>`<svg width="14" height="14" viewBox="0 0 14 14">${G[k]}</svg>`).join('')}</i>`;
}
const tableRow=(x,i,type,on)=>`<label class="set-row"><input type="${type}" name="tbl" value="${i}"${on?' checked':''}>${layerIcon(x.kinds,'var(--text2)')}<span>${esc(x.name)}<small>${tParam('layer_count',x.count)}</small></span></label>`;
// Which layers of a file with several. → [{table,name}], or null if none was chosen
async function pickTables(m,f,many){
  if(!m.tables)return[{}];
  let list;
  try{list=await m.tables(f.data);if(!list.length)throw layerError('empty');}
  catch(e){customAlert(`${f.name}: ${layerWhy(e)}`);return null;}
  if(list.length===1)return[{table:list[0].table,name:baseName(f.name)}];
  return new Promise(done=>{
    const root=document.getElementById('modal-root');
    root.innerHTML=`<div class="modal-bg"><div class="modal csv"><h2>${t(many?'layer_which':'layer_which1')}</h2><p class="imp-note"><b>${esc(f.name)}</b></p>
      ${list.map((x,i)=>tableRow(x,i,many?'checkbox':'radio',!i)).join('')}
      <div class="modal-actions"><button id="tbl-no">${t('cancel')}</button><button class="primary" id="tbl-ok">${t(many?'map_add':'csv_ok_edit')}</button></div></div></div>`;
    const got=()=>[...root.querySelectorAll('input[name=tbl]:checked')].map(e=>list[+e.value]),ok=document.getElementById('tbl-ok');
    root.querySelectorAll('input[name=tbl]').forEach(e=>{e.onchange=()=>{ok.disabled=!got().length;};});
    ok.onclick=()=>{const g=got();closeModal();done(g);};
    document.getElementById('tbl-no').onclick=()=>{closeModal();done(null);};
    root.querySelector('input').focus();
  });
}
const newLayer=()=>({id:uuid(),color:LAYER_COLORS[DB.capas.length%LAYER_COLORS.length],visible:true});
const baseName=n=>n.replace(/\.[^.]+$/,'');
async function openLayer(){
  const f=await pickLayer();if(!f)return;
  const m=layerReader(f.name);
  if(m){
    const tables=await pickTables(m,f,true);if(!tables)return;
    let any=false;
    for(const x of tables){
      const feats=await readFeatures(m,f,x.table);if(!feats)continue;
      const l=Object.assign(newLayer(),{nombre:x.name||baseName(f.name),ruta:f.path||'',tipo:m.id,...x.table&&{tabla:x.table}});
      DB.capas.push(l);putFeatures(l,feats);any=true;
    }
    if(any){saveSnapshot();save();renderMapa();}
    return;
  }
  const table=tableOf(f);if(!table)return badCSV();
  const g=guessCSV(table);
  csvIn={file:f.name,path:f.path||'',table,g,utm:g.utm,name:g.name,notes:g.notes,zone:0,south:null,as:hasProject()?'layer':'sections',title:baseName(f.name)};
  csvCols();csvDialog();
}
function csvCols(){const c=csvIn;c.a=c.utm?c.g.north:c.g.lat;c.b=c.utm?c.g.east:c.g.lon;}
const csvReady=c=>c.a>=0&&c.b>=0&&c.a!==c.b&&(!c.utm||(c.zone&&c.south!==null));

// Change the name, the columns or the file of a layer
function editLayer(id){
  const l=DB.capas.find(x=>x.id===id),d=layerData.get(id);if(!l)return;
  if(d?.table)layerDialog(l,d.table,l.ruta);else nameDialog(l);
}
function nameDialog(l){
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal csv" data-layer="${l.id}">
    <h2>${t('csv_edit')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <p class="imp-note csv-file"><span><b>${esc(l.ruta.split(/[\\/]/).pop()||l.nombre)}</b>${l.ruta?`<small>${esc(l.ruta)}</small>`:''}</span><button class="sm" onclick="locateLayer('${l.id}')">${t('csv_change')}</button></p>
    <label class="field csv-title"><span class="lbl">${t('csv_lname')}</span><input id="layer-name" maxlength="120" value="${esc(l.nombre)}" onkeydown="if(event.key==='Enter')saveLayerName('${l.id}')"></label>
    <div id="layer-tables"></div>
    <div class="modal-actions"><button onclick="closeModal()">${t('cancel')}</button><button class="primary" onclick="saveLayerName('${l.id}')">${t('csv_ok_edit')}</button></div>
  </div></div>`;
  setTimeout(()=>document.getElementById('layer-name')?.focus(),30);
  fileTables(l);
}
// The other layers of the same file: ticked if they are on the map
let layerFile=null; // {id, f, list} of the dialog on screen
const layersOf=(l,table)=>DB.capas.filter(x=>x.tipo===l.tipo&&x.ruta===l.ruta&&x.tabla===table);
async function fileTables(l){
  const m=MODULES.layer.find(x=>x.id===l.tipo);layerFile=null;
  if(!m?.tables||!l.ruta||!window.electronAPI)return;
  let f=null,list=[];
  try{f=await window.electronAPI.readLayer(l.ruta);if(f?.data)list=await m.tables(f.data);}catch(e){console.error('Layer',e);}
  const el=document.getElementById('layer-tables');
  if(list.length<2||!el||!document.querySelector(`[data-layer="${l.id}"]`))return; // closed meanwhile
  layerFile={id:l.id,f:{...f,name:l.ruta.split(/[\\/]/).pop()},list};
  el.innerHTML=`<fieldset class="layer-tables"><legend class="lbl">${t('layer_tables')}</legend>${list.map((x,i)=>tableRow(x,i,'checkbox',layersOf(l,x.table).length)).join('')}</fieldset>`;
}
async function saveLayerName(id){
  const l=DB.capas.find(x=>x.id===id),n=document.getElementById('layer-name').value.trim(),lf=layerFile?.id===id?layerFile:null;
  const want=lf&&new Set([...document.querySelectorAll('#layer-tables input:checked')].map(e=>lf.list[+e.value]));
  layerFile=null;closeModal();if(!l)return;
  if(n)l.nombre=n;
  if(lf){
    const m=MODULES.layer.find(x=>x.id===l.tipo);
    let at=DB.capas.indexOf(l)+1;
    for(const x of lf.list){
      const now=layersOf(l,x.table);
      if(want.has(x)&&!now.length){
        const feats=await readFeatures(m,lf.f,x.table);if(!feats)continue;
        const y=Object.assign(newLayer(),{nombre:x.name,ruta:l.ruta,tipo:l.tipo,tabla:x.table});
        DB.capas.splice(at++,0,y);putFeatures(y,feats);
      }
    }
    const out=new Set(lf.list.filter(x=>!want.has(x)).flatMap(x=>layersOf(l,x.table)));
    DB.capas=DB.capas.filter(x=>!out.has(x));
  }
  saveSnapshot();save();renderMapTools();drawLayers();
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
  const f=await pickLayer(),l=DB.capas.find(x=>x.id===id);if(!f||!l)return;
  const m=layerReader(f.name);
  if(m){
    // the same table, if the file has it; otherwise the user chooses
    let table=l.tabla;
    if(m.tables&&!(await m.tables(f.data).catch(()=>[])).some(x=>x.table===table)){
      const g=await pickTables(m,f);if(!g)return;table=g[0].table;
    }
    const feats=await readFeatures(m,f,table);if(!feats)return;
    l.tipo=m.id;l.ruta=f.path||'';delete l.columnas;delete l.tabla;if(m.tables)l.tabla=table;putFeatures(l,feats);
  }else{
    const table=tableOf(f);if(!table)return badCSV();
    if(l.tipo!=='csv'||!csvReady(layerCols(l.columnas,table.head)))return layerDialog(l,table,f.path||'');
    l.ruta=f.path||'';putLayer(l,table);
  }
  closeModal();saveSnapshot();save();renderMapa();
}
// Another file, from the dialog of a layer
async function csvChange(){
  const f=await pickLayer(),l=csvIn&&DB.capas.find(x=>x.id===csvIn.layer);if(!f||!l)return;
  if(layerReader(f.name))return customAlert(t('csv_bad'));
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
    const l=old||newLayer();
    delete l.tabla;Object.assign(l,{tipo:'csv',nombre:c.title.trim()||c.file,ruta:c.path,columnas:{utm:c.utm,a:h(c.a),b:h(c.b),nombre:h(c.name),notas:h(c.notes),zona:c.utm?c.zone:0,sur:c.utm&&c.south===true}});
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
const layerKey=l=>JSON.stringify([l.tipo,l.ruta,l.columnas,l.tabla]);
function putFeatures(l,feats,table){
  let s=90,w=360,n=-90,e=-360;
  const see=p=>{s=Math.min(s,p[0]);n=Math.max(n,p[0]);w=Math.min(w,p[1]);e=Math.max(e,p[1]);};
  feats.forEach(f=>{f.pts.forEach(see);f.lines.forEach(x=>x.forEach(see));f.areas.forEach(a=>a[0].forEach(see));});
  const kinds=['areas','lines','pts'].filter(k=>feats.some(f=>f[k].length));
  layerData.set(l.id,{key:layerKey(l),table,feats,kinds,box:s>n?[]:s===n&&w===e?[[s,w]]:[[s,w],[n,e]]});
}
function putLayer(l,table){
  const c=layerCols(l.columnas,table.head);
  if(!csvReady(c)){layerData.set(l.id,{key:layerKey(l),table,err:t('map_nocols'),cols:true});return;}
  putFeatures(l,csvPoints(table,c).points.map(p=>({name:p.name,props:table.head.map((h,i)=>[h,p.cells[i]]).filter(x=>x[1]),pts:[[p.lat,p.lon]],lines:[],areas:[]})),table);
}
// Files are read when the map opens, once for each project opened
async function loadLayers(){
  const todo=DB.capas.filter(l=>layerData.get(l.id)?.key!==layerKey(l));if(!todo.length)return;
  await Promise.all(todo.map(async l=>{
    const key=layerKey(l),m=MODULES.layer.find(x=>x.id===l.tipo);layerData.set(l.id,{key,wait:true});
    let got=null,err=t('map_nofile');
    try{
      const f=l.ruta&&window.electronAPI?await window.electronAPI.readLayer(l.ruta):null;
      if(f?.big)err=t('layer_e_big');
      else if(f){err=t('layer_e_bad');got=m?await m.read(f.data,{side:f.side,table:l.tabla}):tableOf(f);}
    }catch(e){console.error('Layer',e);err=layerWhy(e);}
    if(layerKey(l)!==key)return; // changed meanwhile
    if(!got)layerData.set(l.id,{key,err});else if(m)putFeatures(l,got);else putLayer(l,got);
  }));
  if(currentTab==='mapa'){renderMapTools();initOrRefreshMap();}
}
function layerShow(id,on){DB.capas.find(l=>l.id===id).visible=on;save();drawLayers();}
function layerRemove(id){DB.capas=DB.capas.filter(l=>l.id!==id);saveSnapshot();save();renderMapTools();drawLayers();}
function renderMapTools(){
  let b=document.getElementById('map-tools');
  if(!b){b=document.createElement('div');b.id='map-tools';document.getElementById('pane-mapa').appendChild(b);}
  const row=l=>{
    const d=layerData.get(l.id)||{},bad=!!d.err,n=esc(l.nombre);
    return `<li${bad?' class="bad"':''}><label><input type="checkbox"${l.visible?' checked':''}${bad?' disabled':''} onchange="layerShow('${l.id}',this.checked)">${layerIcon(d.kinds,l.color)}<span title="${n}">${n}</span>${d.feats?`<small>${d.feats.length}</small>`:''}</label>
      <button class="icon sm" onclick="editLayer('${l.id}')" title="${t('map_edit')}" aria-label="${t('map_edit')}: ${n}"><i class="ti ti-pencil"></i></button><button class="icon sm" onclick="layerRemove('${l.id}')" title="${t('map_remove')}" aria-label="${t('map_remove')}: ${n}"><i class="ti ti-x"></i></button>
      ${bad?`<p>${esc(d.err[0].toUpperCase()+d.err.slice(1))}${l.ruta?`<small>${esc(l.ruta)}</small>`:''}<button class="sm" onclick="${d.cols?'editLayer':'locateLayer'}('${l.id}')">${t(d.cols?'map_cols':'map_find')}</button></p>`:''}</li>`;};
  b.innerHTML=`<div class="map-bar"><button class="sm" onclick="openLayer()"><i class="ti ti-plus" aria-hidden="true"></i> ${t('map_add')}</button>${helpBtn('mapa')}</div>
    ${DB.capas.length?`<ul class="map-layers" aria-label="${t('map_layers')}">${DB.capas.map(row).join('')}</ul>`:''}`;
}
let layerGroup=null;
// → corners of what is on screen, to fit the map to them
function drawLayers(){
  if(!leafletMap)return[];
  layerGroup?.remove();layerGroup=L.layerGroup();
  const all=[],renderer=drawLayers.canvas||(drawLayers.canvas=L.canvas({padding:.3})); // thousands of points
  const on=DB.capas.filter(l=>l.visible&&layerData.get(l.id)?.feats).map(l=>[l,layerData.get(l.id)]);
  on.forEach(([,d])=>all.push(...d.box));
  // areas first and points last, so that each one can be clicked
  const each=(k,make)=>on.forEach(([l,d])=>d.feats.forEach(f=>f[k].forEach(g=>make(g,l).bindPopup(()=>featurePopup(l,f),{maxWidth:320,maxHeight:260}).addTo(layerGroup))));
  each('areas',(g,l)=>L.polygon(g,{renderer,weight:2,color:l.color,fillOpacity:.18}));
  each('lines',(g,l)=>L.polyline(g,{renderer,weight:3,color:l.color}));
  each('pts',(g,l)=>L.circleMarker(g,{renderer,radius:6,weight:2,color:'#fff',fillColor:l.color,fillOpacity:1}));
  layerGroup.addTo(leafletMap);
  return all;
}
function featurePopup(l,f){
  const d=document.createElement('div');d.className='map-attr';
  d.innerHTML=`<b>${esc(f.name||l.nombre)}</b><dl>${f.props.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  return d;
}
