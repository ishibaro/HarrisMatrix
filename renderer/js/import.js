// ── Import matrices from other programs ───────────────────
// Every file becomes a section. The readers are modules (js/importers/).
let impFiles=[];

// files: [{name, data: Uint8Array}]
async function openFiles(files){
  if(!files||!files.length)return;
  const big=files.find(f=>f.big);if(big){customAlert(`${big.name}: ${t('file_big')}`);return;}
  const ext=f=>(/\.([^.]+)$/.exec(f.name)||['',''])[1].toLowerCase();
  if(files.length===1&&ext(files[0])==='gpkg'){await openBack(files[0]);return;}
  if(files.length===1&&!importerFor(ext(files[0]))){await openProjectText(new TextDecoder().decode(files[0].data));return;}
  impFiles=files.map(f=>{
    const out={name:f.name.replace(/\.[^.]+$/,''),file:f.name,ext:ext(f)},m=importerFor(out.ext);
    if(!m){out.err=t('imp_alone');return out;}
    try{const d=m.read(f.data,out.ext);if(!d.units.length)throw new Error('empty');out.d=normalizeImport(d);}
    catch(e){console.error('Import',f.name,e);out.err=`${t('imp_bad')} [${e.message}]`;}
    return out;
  });
  importDialog();
}
// The same matrix must look the same whatever file it comes from, and ArchEd's two
// formats list the units in different order. So: relationships of equal units go to
// the first of them, and everything is sorted by level, then by what lies below, then by name.
function normalizeImport(d){
  const n=d.units.length,cmp=(a,b)=>a.localeCompare(b,undefined,{numeric:true})||(a<b?-1:a>b?1:0),nm=i=>d.units[i].name;
  const first=d.units.map((_,i)=>i),equal=d.equal.map(g=>[...new Set(g)].sort((a,b)=>cmp(nm(a),nm(b)))).filter(g=>g.length>1);
  equal.forEach(g=>g.forEach(i=>{first[i]=g[0];}));
  const seen=new Set(),above=[];
  d.above.forEach(([a,b])=>{const p=first[a],q=first[b],k=p+'>'+q;if(p!==q&&!seen.has(k)){seen.add(k);above.push([p,q]);}});
  const contemp=d.contemp.map(g=>[...new Set(g.map(i=>first[i]))].sort((a,b)=>cmp(nm(a),nm(b)))).filter(g=>g.length>1);
  // levels, contemporary units together
  const at=first.slice();contemp.forEach(g=>{const ids=new Set(g.map(i=>at[i])),r=at[g[0]];at.forEach((v,i)=>{if(ids.has(v))at[i]=r;});});
  const down=new Map(),deg=new Array(n).fill(0),lv=new Array(n).fill(0),kids=d.units.map(()=>[]);
  above.forEach(([a,b])=>{kids[a].push(b);const p=at[a],q=at[b];if(p===q)return;if(!down.has(p))down.set(p,[]);down.get(p).push(q);deg[q]++;});
  const todo=[];for(let i=0;i<n;i++)if(at[i]===i&&!deg[i])todo.push(i);
  for(let k=0;k<todo.length;k++)(down.get(todo[k])||[]).forEach(q=>{lv[q]=Math.max(lv[q],lv[todo[k]]+1);if(!--deg[q])todo.push(q);});
  const key=d.units.map((_,i)=>kids[first[i]].map(nm).sort(cmp).join('\u0001'));
  const order=d.units.map((_,i)=>i).sort((a,b)=>lv[at[a]]-lv[at[b]]||cmp(key[a],key[b])||cmp(nm(first[a]),nm(first[b]))||cmp(nm(a),nm(b))||a-b);
  const pos=[];order.forEach((i,k)=>{pos[i]=k;});
  const pair=(a,b)=>a[0]-b[0]||a[1]-b[1],re=g=>g.map(i=>pos[i]);
  return{units:order.map(i=>d.units[i]),above:above.map(re).sort(pair),equal:equal.map(re).sort(pair),contemp:contemp.map(re).sort(pair)};
}
function impTop(d){const low=new Set(d.above.map(r=>r[1]));return d.units.map((u,i)=>i).filter(i=>!low.has(i)&&d.above.some(r=>r[0]===i)).map(i=>(d.equal.find(g=>g[0]===i)||[i]).map(k=>d.units[k].name).join('='));}
function importDialog(){
  const ok=impFiles.filter(f=>f.d),into=hasProject(),lst=ok.some(f=>f.ext!=='hm');
  const row=f=>{
    if(!f.d)return `<li class="bad"><b>${esc(f.file)}</b><small>${esc(f.err)}</small></li>`;
    const top=impTop(f.d);
    return `<li><b>${esc(f.file)}</b><small>${f.d.units.length} ${t('imp_units')}, ${f.d.above.length} ${t('imp_rels')}${top.length?`. ${t('imp_top')}: ${esc(top.slice(0,6).join(', '))}${top.length>6?'…':''}`:''}</small></li>`;
  };
  document.getElementById('modal-root').innerHTML=`<div class="modal-bg"><div class="modal">
    <h2>${t('imp_title')}<button class="icon sm" onclick="closeModal()" aria-label="${t('cancel')}"><i class="ti ti-x"></i></button></h2>
    <ul class="imp-list">${impFiles.map(row).join('')}</ul>
    ${ok.length?`<p class="imp-note">${t('imp_sec')}</p>
    ${lst?`<label class="set-row"><input type="checkbox" id="imp-flip" onchange="impFlip()"><span>${t('imp_flip')}<small>${t('imp_flip_d')}</small></span></label>`:''}`:''}
    <div class="modal-actions"><button onclick="closeModal()">${t('cancel')}</button>
      ${ok.length&&into?`<button onclick="doImport(true)">${t('imp_new')}</button>`:''}
      ${ok.length?`<button class="primary" id="imp-ok" onclick="doImport(${!into})">${into?t('imp_add'):t('imp_open')}</button>`:''}</div>
  </div></div>`;
  setTimeout(()=>document.getElementById('imp-ok')?.focus(),30);
}
function impFlip(){
  impFiles.forEach(f=>{if(f.d&&f.ext!=='hm')f.d=normalizeImport({...f.d,above:f.d.above.map(([a,b])=>[b,a])});});
  const on=document.getElementById('imp-flip').checked;importDialog();document.getElementById('imp-flip').checked=on;
}
async function doImport(fresh){
  const ok=impFiles.filter(f=>f.d);if(!ok.length)return;
  if(fresh){
    if(!await confirmReplace(ok[0].name))return;
    DB.proyecto={id:uuid(),nombre:ok.length===1?ok[0].name:t('untitled'),director:'',temporada:'',fecha:''};
    DB.secciones=[];DB.unidades=[];DB.muestras=[];DB.relaciones=[];DB.capas=[];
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
    DB.unidades.push({id,seccion_id:sid,nombre:nm,tipo:u.surface?'Superficie':'Estrato',orden:'',pos_modo:'',pos_a:'',pos_b:'',etiqueta:u.note||'',descripcion:'',munsell:'',munsell_nombre:'',color:'',composicion:'',inclusiones:''});
    return id;
  });
  const rel=(a,tipo,b)=>DB.relaciones.push({id:uuid(),ue1_id:ids[a],tipo,ue2_id:ids[b]});
  d.above.forEach(([a,b])=>rel(a,'Sobre',b));
  d.equal.forEach(g=>{for(let i=1;i<g.length;i++)rel(g[0],'Igual a',g[i]);});
  d.contemp.forEach(g=>{for(let i=1;i<g.length;i++)rel(g[i-1],'Contemporánea',g[i]);});
  return sid;
}
