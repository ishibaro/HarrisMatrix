// ── Units tab: cards, list and levels ──────────────────────
// Two views (cards, list) and three orders. In stratigraphic order both views
// are grouped by level, F1 at the top as in the matrix, next to a large column
// of the section that works as an index. The column is schematic: it shows the
// order, never real thickness.
let uv={view:'cards',by:'name',rev:false};
try{const s=JSON.parse(localStorage.getItem('harris-ue-view'));if(s&&UE_SORTS.includes(s.by))uv={view:s.view==='list'?'list':'cards',by:s.by,rev:!!s.rev};}catch(e){}
const uvFolded=new Set();      // "sectionId:level", while the app is open
let uvAn=null,uvSel=null,uvSec=null,uvRO=null;

function uvSet(o){Object.assign(uv,o);try{localStorage.setItem('harris-ue-view',JSON.stringify(uv));}catch(e){}uvTools();uvBody(true);}
function uvSortBy(by){uvSet(uv.by===by?{rev:!uv.rev}:{by,rev:false});}
function uvKey(l){return activeSecId+':'+l;}
function uvMatch(u){const q=nrm(ueSearch);return !q||nrm(u.nombre).includes(q)||nrm(u.etiqueta).includes(q)||nrm(u.descripcion).includes(q);}

// Units drawn in the matrix, by level (most recent first) and left to right.
// `rest` holds the units without relations: they have no level.
function uvLevels(){
  const col=uvAn.layout.colOf,by=new Map(),rest=[];
  activeSecUEs().forEach(u=>{
    if(!col.has(u.id)){rest.push(u);return;}
    const l=uvAn.nodeLevel.get(u.id);if(!by.has(l))by.set(l,[]);by.get(l).push(u);
  });
  const levels=[...by.keys()].sort((a,b)=>a-b).map(n=>({n,units:by.get(n).sort((a,b)=>col.get(a.id)-col.get(b.id)||ueByName(a,b))}));
  return{levels,rest:rest.sort(ueByName)};
}

function renderUnidades(an){
  const pane=document.getElementById('pane-unidades');
  if(!activeSecId){noSecPane(pane);return;}
  uvAn=an;
  const same=uvSec===activeSecId;
  if(!same){uvSec=activeSecId;uvSel=null;}
  if(!document.getElementById('uv-body')||pane.dataset.lang!==t('search_ue')){
    pane.dataset.lang=t('search_ue');
    pane.innerHTML=`<div class="uv"><div class="uv-bar">
      <div class="uv-find"><i class="ti ti-search"></i><input id="uv-q" type="search" placeholder="${t('search_ue')}" aria-label="${t('search_ue')}" oninput="ueSearch=this.value;uvBody(true)"></div>
      <div id="uv-tools"></div>
      <button class="primary" onclick="openUEForm()"><i class="ti ti-plus"></i> ${t('new_ue')}</button>${helpBtn('unidades')}</div>
      <div id="uv-main"><aside id="uv-col"></aside><div id="uv-body"></div></div></div>`;
    const body=document.getElementById('uv-body');let tick=false;
    body.addEventListener('click',e=>{
      const f=e.target.closest('[data-fold]'),u=e.target.closest('[data-ue]');
      if(f)uvFold(f.dataset.fold);else if(u)openUEForm(u.dataset.ue);
    });
    body.addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(()=>{tick=false;uvSpy();});}});
    document.getElementById('uv-col').addEventListener('click',e=>{const s=e.target.closest('[data-go]');if(s)uvGo(+s.dataset.go,s.dataset.id||null);});
    if(uvRO)uvRO.disconnect();
    let last='';
    uvRO=new ResizeObserver(()=>{const c=document.getElementById('uv-col'),k=c?c.clientWidth+'x'+c.clientHeight:'';if(c&&k!==last){last=k;uvColumn();}});
    uvRO.observe(document.getElementById('uv-col'));
  }
  const q=document.getElementById('uv-q');if(q.value!==ueSearch)q.value=ueSearch;
  uvTools();uvBody(!same);
}

function uvTools(){
  const b=(on,fn,tx,ic)=>`<button type="button" class="${on?'on':''}" aria-pressed="${on}" onclick="${fn}">${tx}${ic?`<i class="ti ti-${ic}"></i>`:''}</button>`;
  document.getElementById('uv-tools').innerHTML=`<div class="uv-seg" role="group" aria-label="${t('uv_view')}">${['cards','list'].map(v=>b(uv.view===v,`uvSet({view:'${v}'})`,t('uv_'+v))).join('')}</div>
    <div class="uv-seg" role="group" aria-label="${t('sort_by')}"><span>${t('sort_by')}</span>${UE_SORTS.map(s=>b(uv.by===s,`uvSortBy('${s}')`,t('sort_'+s),uv.by===s?(uv.rev?'arrow-up':'arrow-down'):'')).join('')}</div>`;
}

// ── Pieces ─────────────────────────────────────────────────
function uvCounts(){
  const ids=activeSecUEIds(),rel=new Map(),sam=new Map(),add=(m,k)=>m.set(k,(m.get(k)||0)+1);
  DB.relaciones.forEach(r=>{if(!ids.has(r.ue1_id)||!ids.has(r.ue2_id))return;add(rel,r.ue1_id);if(r.ue2_id!==r.ue1_id)add(rel,r.ue2_id);});
  DB.muestras.forEach(m=>add(sam,m.ue_id));
  return{rel:id=>rel.get(id)||0,sam:id=>sam.get(id)||0};
}
function uvBadge(u){return `<span class="badge ${isCorteType(u.tipo)?'corte':'estrato'}">${typeLabel(u.tipo)}</span>`;}
function uvSwatch(u){return `<span class="swatch"${u.color?` style="background:${esc(u.color)}"`:''}></span>`;}
function uvCard(u,c){
  const meta=[];
  if(u.munsell)meta.push(u.munsell);
  if(u.inclusiones)meta.push(u.inclusiones.split(',')[0].trim());
  if(u.orden)meta.push(t('order_s')+' '+u.orden);
  if(c.sam(u.id))meta.push(c.sam(u.id)+' '+t('samples_s'));
  meta.push(c.rel(u.id)+' '+t('rels_s'));
  return `<div class="uv-card" data-ue="${esc(u.id)}">
    <div class="uv-ch"><span>${u.color?uvSwatch(u):''}<b>${esc(u.nombre)}</b></span>${uvBadge(u)}</div>
    ${u.etiqueta?`<div class="uv-et">${esc(u.etiqueta)}</div>`:''}${u.descripcion?`<div class="uv-de">${esc(u.descripcion)}</div>`:''}
    <div class="uv-me">${meta.map(esc).join(' · ')}</div></div>`;
}
function uvMini(u){
  return `<button type="button" class="uv-mini${u.id===uvSel?' hit':''}" data-ue="${esc(u.id)}" title="${esc([u.nombre,typeLabel(u.tipo),u.etiqueta].filter(Boolean).join(' · '))}">
    <span class="uv-mc${isCorteType(u.tipo)&&!u.color?' cut':''}"${u.color?` style="background:${esc(u.color)}"`:''}></span><span class="uv-mt"><b>${esc(u.nombre)}</b><small>${esc(u.etiqueta||typeLabel(u.tipo))}</small></span></button>`;
}
function uvRow(u,c){
  return `<tr class="${u.id===uvSel?'hit':''}" data-ue="${esc(u.id)}"><td>${uvSwatch(u)}</td><td><button type="button">${esc(u.nombre)}</button></td><td>${uvBadge(u)}</td><td>${esc(u.etiqueta)}</td><td>${esc(u.munsell)}</td><td class="n">${c.rel(u.id)}</td><td class="n">${c.sam(u.id)||''}</td></tr>`;
}
function uvHead(){return `<thead><tr><th><span class="uv-sr">${t('color')}</span></th><th>${t('name_num')}</th><th>${t('type')}</th><th>${t('label')}</th><th>${t('munsell')}</th><th class="n">${t('stat_rels')}</th><th class="n">${t('samples')}</th></tr></thead>`;}

// ── Body ───────────────────────────────────────────────────
function uvBody(top){
  const body=document.getElementById('uv-body'),main=document.getElementById('uv-main'),keep=top?0:body.scrollTop;
  const all=activeSecUEs(),list=all.filter(uvMatch),strat=uv.by==='strat',lev=strat&&!uvAn.cycle;
  const none=(ic,k)=>`<div class="empty"><i class="ti ti-${ic}"></i><span>${t(k)}</span></div>`;
  let h='';
  main.classList.toggle('has-col',lev&&uvAn.layout.colOf.size>0);
  if(!all.length)h=none('stack-2','no_units');
  else if(!list.length)h=none('search-off','no_results');
  else{
    const c=uvCounts(),table=rows=>`<table class="uv-table">${uvHead()}${rows}</table>`;
    if(strat&&!lev)h=`<p class="uv-note"><i class="ti ti-alert-triangle"></i> ${t('uv_cycle')}</p>`;
    if(lev){
      const{levels,rest}=uvLevels(),gs=levels.map(l=>({k:l.n,name:'F'+(l.n+1),units:l.units.filter(uvMatch)}));
      if(uv.rev)gs.reverse();
      gs.push({k:'x',name:t('uv_norel'),units:rest.filter(uvMatch)});
      const shown=gs.filter(g=>g.units.length),allFold=shown.every(g=>uvFolded.has(uvKey(g.k)));
      const head=g=>{const f=uvFolded.has(uvKey(g.k));
        return `<button type="button" class="uv-lh" data-fold="${g.k}" aria-expanded="${!f}"><i class="ti ti-chevron-${f?'right':'down'}"></i><b>${g.name}</b><span>${g.units.length} ${t('stat_ues')}</span>${f?`<span class="uv-strip">${g.units.slice(0,40).map(u=>`<i${u.color?` style="background:${esc(u.color)}"`:''}></i>`).join('')}</span>`:''}</button>`;};
      h=`<div class="uv-all"><button type="button" class="sm" data-fold="all">${t(allFold?'uv_unfold':'uv_fold')}</button></div>`;
      const open=g=>!uvFolded.has(uvKey(g.k));
      if(uv.view==='list')h+=table(shown.map(g=>`<tbody data-lv="${g.k}"><tr class="uv-ltr"><td colspan="7">${head(g)}</td></tr>${open(g)?g.units.map(u=>uvRow(u,c)).join(''):''}</tbody>`).join(''));
      else h+=shown.map(g=>`<section data-lv="${g.k}">${head(g)}${open(g)?`<div class="uv-minis">${g.units.map(uvMini).join('')}</div>`:''}</section>`).join('');
    }else{
      const s=sortUEs(list,uvAn,strat?{by:'name',rev:false}:uv);
      h+=uv.view==='list'?table(`<tbody>${s.map(u=>uvRow(u,c)).join('')}</tbody>`):`<div class="uv-cards">${s.map(u=>uvCard(u,c)).join('')}</div>`;
    }
  }
  body.innerHTML=h;body.scrollTop=keep;
  uvColumn();
}
function uvFold(k){
  if(k==='all'){
    const ks=[...document.querySelectorAll('#uv-body [data-lv]')].map(e=>uvKey(e.dataset.lv)),un=ks.every(x=>uvFolded.has(x));
    ks.forEach(x=>un?uvFolded.delete(x):uvFolded.add(x));uvBody(true);return;
  }
  const x=uvKey(k);if(!uvFolded.delete(x))uvFolded.add(x);
  uvBody();document.querySelector(`#uv-body [data-fold="${k}"]`)?.focus({preventScroll:true});
}

// ── Large column of the section ────────────────────────────
// Always most recent on top, whatever the order of the cards.
function uvColumn(){
  const el=document.getElementById('uv-col');if(!el)return;
  if(!document.getElementById('uv-main').classList.contains('has-col')){el.innerHTML='';return;}
  const old=el.querySelector('.uv-bands'),keep=old?old.scrollTop:0;
  el.innerHTML=`<div class="uv-cap"><b>${t('uv_col')}</b><span class="badge estrato" title="${t('uv_schem_d')}">${t('uv_schem')}</span><small>${t('uv_schem_d')}</small></div><div class="uv-bands"></div>`;
  const box=el.querySelector('.uv-bands'),W=box.clientWidth-38;if(W<20)return;
  const{levels}=uvLevels(),base=Math.max(24,Math.min(60,Math.floor((box.clientHeight-4)/levels.length)));
  box.innerHTML=levels.map(l=>{
    const w=W/l.units.length;let hh=base;
    const seg=l.units.map(u=>{
      const tw=_tw(u.nombre,12),cut=isCorteType(u.tipo),off=!uvMatch(u);let txt='',cls='';
      if(tw+6<=w){txt=esc(u.nombre);if(u.etiqueta&&tw+_tw(u.etiqueta,12)+22<=w)txt+=` <small>${esc(u.etiqueta)}</small>`;}
      else if(w>=14&&tw<=56){txt=esc(u.nombre);cls=' v';hh=Math.max(hh,Math.ceil(tw)+13);}
      return `<button type="button" tabindex="-1" class="uv-s${cls}${cut?' cut':''}${off?' off':''}${u.id===uvSel?' hit':''}" data-go="${l.n}" data-id="${esc(u.id)}" title="${esc([u.nombre,typeLabel(u.tipo),u.etiqueta].filter(Boolean).join(' · '))}"${u.color?` style="background:${esc(u.color)};color:${inkOn(u.color)}"`:''}><span>${txt}</span></button>`;
    }).join('');
    return `<div class="uv-b" data-b="${l.n}" style="height:${hh}px"><button type="button" class="uv-f" data-go="${l.n}" aria-label="${t('uv_go')} F${l.n+1}">F${l.n+1}</button><div class="uv-ss">${seg}</div></div>`;
  }).join('');
  box.scrollTop=keep;uvSpy();
}
// Marks in the column the level that is at the top of the cards
function uvSpy(){
  const body=document.getElementById('uv-body'),box=document.querySelector('#uv-col .uv-bands');if(!body||!box)return;
  const y=body.getBoundingClientRect().top+44,gs=[...body.querySelectorAll('[data-lv]')];
  const end=body.scrollTop>0&&body.scrollTop+body.clientHeight>=body.scrollHeight-2;
  let cur=gs.find(g=>g.getBoundingClientRect().bottom>y)||gs[gs.length-1];
  // near the end the last levels cannot reach the top: trust the one just chosen
  if(end&&uvGoing!==null)cur=gs.find(g=>+g.dataset.lv===uvGoing)||cur;else if(!end)uvGoing=null;
  box.querySelectorAll('.uv-b').forEach(b=>{
    const on=!!cur&&b.dataset.b===cur.dataset.lv;b.classList.toggle('on',on);
    if(on){const t0=b.offsetTop,t1=t0+b.offsetHeight;if(t0<box.scrollTop)box.scrollTop=t0;else if(t1>box.scrollTop+box.clientHeight)box.scrollTop=t1-box.clientHeight;}
  });
}
let uvGoing=null;
function uvGo(l,id){
  const u=id&&ueById(id);uvSel=id;uvFolded.delete(uvKey(l));
  const lv=uvLevels().levels.find(x=>x.n===l);
  if((u&&!uvMatch(u))||(lv&&!lv.units.some(uvMatch))){ueSearch='';document.getElementById('uv-q').value='';}
  uvBody();
  const body=document.getElementById('uv-body'),g=body.querySelector(`[data-lv="${l}"]`);if(!g)return;
  const top=e=>e.getBoundingClientRect().top-body.getBoundingClientRect().top+body.scrollTop;
  body.scrollTop=top(g)-(uv.view==='list'?34:0);
  const hit=body.querySelector('.hit');
  if(hit&&hit.getBoundingClientRect().bottom>body.getBoundingClientRect().bottom)body.scrollTop=top(hit)-body.clientHeight/2;
  uvGoing=l;uvSpy();
}
