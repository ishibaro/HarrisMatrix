// ── Import matrices from other programs ───────────────────
// Every file becomes a section. The readers are modules (js/importers/).
let impFiles=[];

// files: [{name, data: Uint8Array}]
async function openFiles(files){
  if(!files||!files.length)return;
  const ext=f=>(/\.([^.]+)$/.exec(f.name)||['',''])[1].toLowerCase();
  if(files.length===1&&!importerFor(ext(files[0]))){await openProjectText(new TextDecoder().decode(files[0].data));return;}
  impFiles=files.map(f=>{
    const out={name:f.name.replace(/\.[^.]+$/,''),file:f.name,ext:ext(f)},m=importerFor(out.ext);
    if(!m){out.err=t('imp_alone');return out;}
    try{out.d=m.read(f.data,out.ext);if(!out.d.units.length)throw new Error('empty');}
    catch(e){console.error('Import',f.name,e);out.err=t('imp_bad');}
    return out;
  });
  importDialog();
}
function impTop(d){const low=new Set(d.above.map(r=>r[1]));return d.units.filter((u,i)=>!low.has(i)&&d.above.some(r=>r[0]===i)).map(u=>u.name);}
function importDialog(){
  const ok=impFiles.filter(f=>f.d),into=hasProject(),lst=ok.some(f=>f.ext==='lst'),eq=ok.some(f=>f.d.equal.length);
  const row=f=>{
    if(!f.d)return `<li class="bad"><b>${esc(f.file)}</b><small>${esc(f.err)}</small></li>`;
    const top=impTop(f.d);
    return `<li><b>${esc(f.file)}</b><small>${f.d.units.length} ${t('imp_units')}, ${f.d.above.length} ${t('imp_rels')}${top.length?`. ${t('imp_top')}: ${esc(top.slice(0,6).join(', '))}${top.length>6?'…':''}`:''}</small></li>`;
  };
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal">
    <h2>${t('imp_title')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <ul class="imp-list">${impFiles.map(row).join('')}</ul>
    ${ok.length?`<p class="imp-note">${t('imp_sec')}${eq?' '+t('imp_eq'):''}</p>
    ${lst?`<label class="set-row"><input type="checkbox" id="imp-flip" onchange="impFlip()"><span>${t('imp_flip')}<small>${t('imp_flip_d')}</small></span></label>`:''}`:''}
    <div class="modal-actions"><button onclick="closeModal()">${t('cancel')}</button>
      ${ok.length&&into?`<button onclick="doImport(true)">${t('imp_new')}</button>`:''}
      ${ok.length?`<button class="primary" id="imp-ok" onclick="doImport(${!into})">${into?t('imp_add'):t('imp_open')}</button>`:''}</div>
  </div></div>`;
  setTimeout(()=>document.getElementById('imp-ok')?.focus(),30);
}
function impFlip(){
  impFiles.forEach(f=>{if(f.d&&f.ext==='lst')f.d.above=f.d.above.map(([a,b])=>[b,a]);});
  const on=document.getElementById('imp-flip').checked;importDialog();document.getElementById('imp-flip').checked=on;
}
async function doImport(fresh){
  const ok=impFiles.filter(f=>f.d);if(!ok.length)return;
  if(fresh){
    if(!await confirmReplace(ok[0].name))return;
    DB.proyecto={id:uuid(),nombre:ok.length===1?ok[0].name:t('untitled'),director:'',temporada:'',fecha:''};
    DB.secciones=[];DB.unidades=[];DB.muestras=[];DB.relaciones=[];
    _undoHist=[];_undoIdx=-1;
  }
  let first=null;
  ok.forEach(f=>{const id=addImported(f.name,f.d);if(!first)first=id;});
  activeSecId=first;impFiles=[];
  saveSnapshot();closeModal();leaveHome();switchTab('relmat');
}
function addImported(name,d){
  let n=name,k=2;while(DB.secciones.some(s=>s.nombre===n))n=`${name} (${k++})`;
  const sid=uuid(),used=new Set();
  DB.secciones.push({id:sid,proyecto_id:DB.proyecto.id,nombre:n,lat:'',lon:'',notes:''});
  const ids=d.units.map(u=>{
    let nm=u.name||'?',j=2;while(used.has(nm))nm=`${u.name||'?'} (${j++})`;used.add(nm);
    const id=uuid();
    DB.unidades.push({id,seccion_id:sid,nombre:nm,tipo:'Estrato',orden:'',pos_modo:'',pos_a:'',pos_b:'',etiqueta:u.note||'',descripcion:'',munsell:'',munsell_nombre:'',color:'',composicion:'',inclusiones:''});
    return id;
  });
  const rel=(a,tipo,b)=>DB.relaciones.push({id:uuid(),ue1_id:ids[a],tipo,ue2_id:ids[b]});
  d.above.forEach(([a,b])=>rel(a,'Sobre',b));
  // EchM has no "equal to" yet: contemporary, and the description keeps the original
  d.equal.forEach(g=>{
    g.forEach(i=>{ueById(ids[i]).descripcion=`${t('imp_equal')}: ${g.filter(q=>q!==i).map(q=>d.units[q].name).join(', ')}`;});
    for(let i=1;i<g.length;i++)rel(g[i-1],'Contemporánea',g[i]);
  });
  d.contemp.forEach(g=>{for(let i=1;i<g.length;i++)rel(g[i-1],'Contemporánea',g[i]);});
  return sid;
}
