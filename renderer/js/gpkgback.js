// ── Bring back what was edited in QGIS ─────────────────────
// Opening a GeoPackage exported by the app compares three things: the file, the project
// as it was when exported (kept inside, in the table echm_original) and the open project.
//   file ≠ original              → changed in QGIS
//   … and open project ≠ original → changed in both: it is shown, and not ticked
// Files of 0.10.0 have no original: the open project is used, and nothing is known
// about who made a change. Nothing is written until the user accepts the list.

// List of the project: its table and field → column (# is a number)
const BACK={
  proyecto:['proyecto',{nombre:'nombre',director:'director',temporada:'temporada',fecha:'fecha'}],
  secciones:['unidades_excavacion',{nombre:'nombre',lat:'#lat',lon:'#lon',notes:'notas'}],
  unidades:['ue',{seccion_id:'unidad_excavacion_id',nombre:'nombre',tipo:'tipo',etiqueta:'etiqueta',descripcion:'descripcion',munsell:'munsell',munsell_nombre:'munsell_nombre',color:'color',composicion:'composicion',inclusiones:'inclusiones',pos_modo:'pos_modo',pos_a:'pos_a',pos_b:'pos_b',orden:'orden'}],
  muestras:['muestras',{ue_id:'ue_id',codigo:'codigo',bp:'#c14_bp',error:'#error',cal:'cal',fecha_rel:'fecha_rel',material:'material',x:'#x',y:'#y',z:'#z'}],
  relaciones:['relaciones',{ue1_id:'ue1_id',tipo:'tipo',ue2_id:'ue2_id'}],
};
const BACK_LABEL={
  proyecto:{nombre:'site_name',director:'director',temporada:'season',fecha:'qg_date'},
  secciones:{nombre:'sec_name',lat:'lat',lon:'lon',notes:'notes'},
  unidades:{seccion_id:'qg_sec',nombre:'name_num',tipo:'type',etiqueta:'label',descripcion:'description',munsell:'munsell',munsell_nombre:'qg_munsell',color:'color',composicion:'composition',inclusiones:'inclusions',pos_modo:'bk_pos',pos_a:'bk_pos',pos_b:'bk_pos',orden:'bk_pos'},
  muestras:{ue_id:'ue_col',codigo:'sample_code',bp:'bp',error:'bp_err',cal:'cal',fecha_rel:'rel_date',material:'material'},
  relaciones:{ue1_id:'ue_origin',tipo:'relation',ue2_id:'ue_dest'},
};
const BACK_KIND={proyecto:'project',secciones:'qg_sec',unidades:'ue_col',muestras:'bk_sample',relaciones:'relation'};
const isNumField=(k,f)=>BACK[k][1][f][0]==='#';
// The same value, written in another way, is not a change
function backVal(k,f,o){
  if(isNumField(k,f))return numOrNull(o[f]);
  const v=String(o[f]??'').replace(/\r\n?/g,'\n');
  return f==='color'?v.toLowerCase():v;
}
const backLists=d=>({...d,proyecto:[{...d.proyecto,id:'proyecto'}]});

// → {project, original, stray}: the project in the file, as the app keeps it
async function readBack(bytes){
  const db=await openGPKG(bytes);
  try{
    const has=new Set((db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values||[]).flat());
    if(!Object.values(BACK).every(([n])=>has.has(n)))throw layerError('notours');
    const rows=n=>{const r=db.exec(`SELECT * FROM ${n}`)[0];return r?r.values.map(v=>Object.fromEntries(v.map((x,i)=>[r.columns[i],x]))):[];};
    const project={};
    for(const[k,[table,cols]]of Object.entries(BACK))project[k]=rows(table).map(r=>{
      const o={id:r.id||uuid()};
      for(const[f,c]of Object.entries(cols)){const num=c[0]==='#',v=r[num?c.slice(1):c];o[f]=num?numOrNull(v):v==null?'':String(v);}
      if(/^#[0-9a-f]{8}$/i.test(o.color))o.color='#'+o.color.slice(3); // QGIS writes the opacity first
      return o;
    });
    project.proyecto=project.proyecto[0]||{};
    let original=null;
    if(has.has('echm_original'))try{original=JSON.parse(db.exec('SELECT datos FROM echm_original')[0].values[0][0]);}catch(e){console.error('Original',e);}
    if(original&&!Object.keys(BACK).every(k=>k==='proyecto'?original[k]:Array.isArray(original[k])))original=null;
    if(original)_cleanProject(original); // the file may come from anyone
    // a section moved on the map: its coordinates, unless they were also typed in the table
    const pts=new Map();let stray=0;
    if(has.has('puntos'))rows('puntos').forEach(r=>{
      const b=r.geom,f={pts:[],lines:[],areas:[]};
      if(!(b instanceof Uint8Array)||b.length<29||b[3]&16)return;
      wkbInto(f,b,8+[0,32,48,48,64][b[3]>>1&7],c=>c);
      if(!f.pts.length)return;
      if(project.secciones.some(s=>s.id===r.ref_id))pts.set(r.ref_id,f.pts[0]);else if(!r.ref_id)stray++;
    });
    const first=new Map((original||DB).secciones.map(s=>[s.id,s]));
    project.secciones.forEach(s=>{
      const p=pts.get(s.id),o=first.get(s.id);if(!p)return;
      if((!o||s.lat===numOrNull(o.lat)&&s.lon===numOrNull(o.lon))&&(Math.abs(p[0]-s.lon)>1e-9||Math.abs(p[1]-s.lat)>1e-9||s.lat===null))[s.lon,s.lat]=p;
    });
    _cleanProject(project);
    // a new Munsell code brings its name and colour; those of the old one are never kept
    const units=new Map((original||DB).unidades.map(u=>[u.id,u]));
    project.unidades.forEach(u=>{
      const o=units.get(u.id)||{},m=munsellLookup(u.munsell),same=f=>backVal('unidades',f,u)===backVal('unidades',f,o);
      if(!same('munsell')&&same('color')&&same('munsell_nombre')){u.color=m?m.hex:'';u.munsell_nombre=m?m.name:'';}
    });
    return{project,original,stray};
  }catch(e){throw e.why?e:layerError('bad');}finally{db.close();}
}

// → [{k, id, kind:'new'|'edit'|'del', fields, why?, bad?, on}]
function backDiff({project,original}){
  const file=backLists(project),here=backLists(DB),was=original?backLists(original):here,out=[];
  const by=l=>new Map(l.map(o=>[o.id,o])),M={};
  for(const k in BACK)M[k]={file:by(file[k]),here:by(here[k]),was:by(was[k])};
  const units=id=>M.unidades.file.has(id)||M.unidades.here.has(id),secs=id=>M.secciones.file.has(id)||M.secciones.here.has(id);
  const badValue=(k,o,fs)=>
    k==='unidades'?(fs.includes('seccion_id')&&!secs(o.seccion_id)?'bk_nosec':fs.includes('tipo')&&!TIPOS_ES.includes(o.tipo)?'bk_notype':''):
    k==='muestras'?(fs.includes('ue_id')&&!units(o.ue_id)?'bk_noue':''):
    k==='relaciones'?(fs.some(f=>f!=='tipo'&&!units(o[f]))?'bk_noue':fs.includes('tipo')&&!REL_MAP[nrm(o.tipo)]?'bk_notype':''):'';
  for(const k in BACK){
    const F=Object.keys(BACK[k][1]),{file:f,here:h,was:w}=M[k],put=i=>out.push({...i,k,on:!i.why&&!i.bad});
    f.forEach((o,id)=>{
      const d=h.get(id),b=w.get(id),v=(x,n)=>backVal(k,n,x);
      if(k==='unidades'&&!o.tipo&&!M[k].was.get(id)?.tipo)o.tipo='Estrato'; // added in QGIS without a type
      if(!d){
        if(b&&F.every(n=>v(o,n)===v(b,n)))return; // deleted here, and QGIS did not touch it
        put({id,kind:'new',fields:F,bad:badValue(k,o,F),why:b?'bk_gone':''});return;
      }
      const ch=F.filter(n=>v(o,n)!==v(b||d,n)&&v(o,n)!==v(d,n)),both=ch.filter(n=>v(d,n)!==v(b||d,n)),only=ch.filter(n=>!both.includes(n));
      if(only.length)put({id,kind:'edit',fields:only,bad:badValue(k,o,only)});
      if(both.length)put({id,kind:'edit',fields:both,bad:badValue(k,o,both),why:'bk_both'});
    });
    if(k!=='proyecto')w.forEach((b,id)=>{
      const d=h.get(id);if(!d||f.has(id))return;
      const kid=(l,...ks)=>DB[l].some(x=>ks.some(n=>x[n]===id)&&!M[l].was.has(x.id));
      const more=k==='secciones'?kid('unidades','seccion_id'):k==='unidades'&&(kid('muestras','ue_id')||kid('relaciones','ue1_id','ue2_id'));
      put({id,kind:'del',fields:[],why:!original?'bk_unsure':more||F.some(n=>backVal(k,n,d)!==backVal(k,n,b))?'bk_edited':''});
    });
  }
  return{items:out,M};
}

// Applies the ticked items → how many could not be, because they need another one
function applyBack(items,M){
  let left=0;
  const NEW={secciones:{proyecto_id:DB.proyecto.id},unidades:{},muestras:{},relaciones:{}};
  const refs=(k,o)=>(k!=='unidades'||secById(o.seccion_id))&&(k!=='muestras'||ueById(o.ue_id))&&(k!=='relaciones'||['ue1_id','ue2_id'].every(f=>!o[f]||ueById(o[f])));
  items.filter(i=>i.kind!=='del').forEach(i=>{
    const src=M[i.k].file.get(i.id),val=f=>isNumField(i.k,f)&&i.k==='secciones'?(numOrNull(src[f])===null?'':String(src[f])):src[f];
    const now=i.k==='proyecto'?DB.proyecto:DB[i.k].find(o=>o.id===i.id);
    const next={...now||{id:i.id,...NEW[i.k]},...Object.fromEntries(i.fields.map(f=>[f,val(f)]))};
    if(!refs(i.k,next)){left++;return;}
    if(now)Object.assign(now,next);else DB[i.k].push(next);
  });
  const gone={};for(const k in BACK)gone[k]=new Set(items.filter(i=>i.kind==='del'&&i.k===k).map(i=>i.id));
  DB.secciones=DB.secciones.filter(s=>!gone.secciones.has(s.id));
  DB.unidades=DB.unidades.filter(u=>{if(gone.secciones.has(u.seccion_id))gone.unidades.add(u.id);return !gone.unidades.has(u.id);});
  DB.muestras=DB.muestras.filter(m=>!gone.muestras.has(m.id)&&!gone.unidades.has(m.ue_id));
  DB.relaciones=DB.relaciones.filter(r=>!gone.relaciones.has(r.id)&&!gone.unidades.has(r.ue1_id)&&!gone.unidades.has(r.ue2_id));
  if(!secById(activeSecId))activeSecId=DB.secciones[0]?.id||null;
  return left;
}

// ── The list ───────────────────────────────────────────────
let back=null;
async function openBack(file){
  if(file.wal){customAlert(t('bk_open'));return;}
  let r;
  try{r=await readBack(file.data);}catch(e){console.error('GeoPackage',e);customAlert(t(e.why==='notours'?'bk_notours':'imp_bad'));return;}
  const P=r.project,mine=new Set(DB.secciones.map(s=>s.id));
  if(!hasProject()||!(P.proyecto.id&&P.proyecto.id===DB.proyecto.id||P.secciones.some(s=>mine.has(s.id)))){
    if(!await confirmReplace(P.proyecto.nombre))return;
    P.secciones.forEach(s=>{s.proyecto_id=P.proyecto.id;['lat','lon'].forEach(f=>{if(s[f]===null||s[f]==='null')s[f]='';});});
    _loadProjectData(P);leaveHome();render();return;
  }
  back={...backDiff(r),name:file.name,old:!r.original,stray:r.stray};
  if(!back.items.length){customAlert(t('bk_none')+(r.stray?' '+tParam('bk_stray',r.stray):''));back=null;return;}
  backDialog();
}
function backGet(k,id){const m=back.M[k];return m.file.get(id)||m.here.get(id)||m.was.get(id);}
function backShow(k,f,o){
  const v=o[f];if(v===''||v==null)return'—';
  if(f==='seccion_id')return backGet('secciones',v)?.nombre||'?';
  if(['ue_id','ue1_id','ue2_id','pos_a','pos_b'].includes(f))return backGet('unidades',v)?.nombre||'?';
  if(f==='tipo')return k==='unidades'?typeLabel(v):relLabel(v);
  if(f==='composicion')return compLabel(v,COMPOSICIONES.indexOf(v));
  const s=String(v);return s.length>90?s.slice(0,90)+'…':s;
}
function backName(i){
  const o=(i.kind==='del'?back.M[i.k].here:back.M[i.k].file).get(i.id),ue=id=>backGet('unidades',id)?.nombre||'?';
  if(i.k==='relaciones')return`${ue(o.ue1_id)} · ${relLabel(o.tipo)||'?'} · ${ue(o.ue2_id)}`;
  if(i.k==='muestras')return`${ue(o.ue_id)}:${o.codigo||'?'}`;
  if(i.k==='unidades'&&back.M.secciones.file.size>1)return`${o.nombre||'?'} (${backGet('secciones',o.seccion_id)?.nombre||'?'})`;
  return o.nombre||'?';
}
function backDialog(){
  const groups=[['bk_g_both',i=>i.why&&!i.bad],['bk_g_new',i=>i.kind==='new'&&!i.why&&!i.bad],['bk_g_edit',i=>i.kind==='edit'&&!i.why&&!i.bad],['bk_g_del',i=>i.kind==='del'&&!i.why&&!i.bad],['bk_g_bad',i=>i.bad]];
  const chg=(i,f)=>{
    const m=back.M[i.k],now=esc(backShow(i.k,f,m.here.get(i.id))),qg=esc(backShow(i.k,f,m.file.get(i.id))),lb=BACK_LABEL[i.k][f];
    return`<span class="bk-f">${esc(lb?t(lb):f)}: ${i.why?`${t('bk_here')} <b>${now}</b>, ${t('bk_qgis')} <b>${qg}</b>`:`${now} → <b>${qg}</b>`}</span>`;};
  const row=i=>`<li><label><input type="checkbox" data-i="${back.items.indexOf(i)}"${i.on?' checked':''}${i.bad?' disabled':''} onchange="backTick()"><span><b>${esc(backName(i))}</b> <em>${t(BACK_KIND[i.k])}</em>
    ${i.kind==='edit'?i.fields.map(f=>chg(i,f)).join(''):i.kind==='new'&&i.k==='unidades'&&!i.bad?`<span class="bk-f">${esc(typeLabel(back.M.unidades.file.get(i.id).tipo))}</span>`:''}
    ${i.bad||i.why&&i.why!=='bk_both'?`<span class="bk-f bk-why">${t(i.bad||i.why)}</span>`:''}</span></label></li>`;
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal csv back">
    <h2>${t('bk_title')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <p class="imp-note">${esc(back.name)}. ${t('bk_note')}</p>
    ${back.old?`<p class="csv-bad">${t('bk_old')}</p>`:''}${back.stray?`<p class="csv-bad">${tParam('bk_stray',back.stray)}</p>`:''}
    ${groups.map(([g,is])=>{const l=back.items.filter(is);return l.length?`<section><h3><label><input type="checkbox" onchange="backAll(this)"${g==='bk_g_bad'?' disabled':''}> ${t(g)} <small>${l.length}</small></label></h3><ul>${l.map(row).join('')}</ul></section>`:'';}).join('')}
    <div class="modal-actions"><button onclick="closeModal()">${t('cancel')}</button><button class="primary" id="bk-ok" onclick="doBack()"></button></div></div></div>`;
  backTick();setTimeout(()=>document.getElementById('bk-ok')?.focus(),30);
}
function backTick(){
  let n=0;
  document.querySelectorAll('.back section').forEach(s=>{
    const c=[...s.querySelectorAll('li input')],on=c.filter(x=>x.checked).length,all=s.querySelector('h3 input');
    c.forEach(x=>{back.items[x.dataset.i].on=x.checked;});n+=on;
    all.checked=on===c.length;all.indeterminate=on>0&&on<c.length;
  });
  const ok=document.getElementById('bk-ok');ok.disabled=!n;ok.textContent=tParam('bk_ok',n);
}
function backAll(el){el.closest('section').querySelectorAll('li input').forEach(x=>{x.checked=el.checked;});backTick();}
function doBack(){
  const left=applyBack(back.items.filter(i=>i.on&&!i.bad),back.M);back=null;
  saveSnapshot();closeModal();leaveHome();render();
  if(left)customAlert(tParam('bk_left',left));
}
