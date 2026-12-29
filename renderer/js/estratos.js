// ── "Estratos" style ───────────────────────────────────────
// A second look for the app. "Clásico" keeps the original screens; everything
// here only runs, or only shows, while <html data-style="estratos">.
// "Corte" is a variant: same screens, but the layers are the navigation.
const STYLES=['estratos','corte','clasico'];
function isEstratos(){return PREFS.style!=='clasico';}
function isCorte(){return PREFS.style==='corte';}
function applyStyle(){
  const d=document.documentElement;
  d.setAttribute('data-style',isEstratos()?'estratos':'clasico');
  if(isCorte())d.setAttribute('data-variant','corte');else d.removeAttribute('data-variant');
}

// Matrix colours. Exports need fixed colours; on screen they follow the theme.
function matPal(fixed){
  if(!isEstratos())return{CB:'#3B8BD4',CG:'#1D9E75',CC:'#D85A30',HL:'#F5A623',CCink:'#D85A30'};
  return fixed?{CB:'#22335C',CG:'#22335C',CC:'#7D1E42',HL:'#0D7487',CCink:'#7D1E42'}
    :{CB:'var(--mat-line)',CG:'var(--mat-line)',CC:'var(--coral)',HL:'var(--accent)',CCink:'#7D1E42'};
}

// ── Hatching by type (optional, in every style) ────────────
const HATCH={
  deposito:[14,14,'',c=>`<circle cx="3" cy="3" r="1.1" fill="${c}"/><circle cx="10" cy="10" r="1.1" fill="${c}"/>`],
  relleno:[7,7,'rotate(45)',c=>`<path d="M0 0V7" stroke="${c}" stroke-width="1.4"/>`],
  piso:[14,8,'',c=>`<path d="M1 2H8M8 6H14" stroke="${c}" stroke-width="1.1"/>`],
  muro:[16,10,'',c=>`<path d="M0 .5H16M0 5.5H16M4 .5V5.5M12 5.5V10.5" stroke="${c}" stroke-width=".9"/>`],
  columna:[5,5,'',c=>`<path d="M2.5 0V5" stroke="${c}" stroke-width="1"/>`],
  derrumbe:[16,12,'',c=>`<path d="M2 4l3-3 4 1-1 4-4 1zM10 9l3-2 3 2-2 3-3 0z" fill="none" stroke="${c}" stroke-width=".9"/>`]
};
const HATCH_INK={v:'var(--mat-line,var(--text2))',d:'#22335C',l:'#ffffff'}; // follows the theme, dark, light
function hatchOn(){return PREFS.byType&&PREFS.hatch;}
// Clip paths keep the hatching inside each symbol; they are drawn at the origin.
function hatchDefs(){
  return '<defs>'+Object.entries(HATCH).map(([k,[w,h,tr,f]])=>Object.entries(HATCH_INK).map(([i,c])=>
    `<pattern id="h-${k}-${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${tr?` patternTransform="${tr}"`:''}>${f(c)}</pattern>`).join('')
    +`<clipPath id="hc-${k}">${shapeSVG(k,0,0,'#000','none',0)}</clipPath>`).join('')+'</defs>';
}
// Only the sides are hatched: the name always sits on a clean background.
function hatchSides(kind,x,y,name,ink){
  if(!HATCH[kind])return'';
  const w=wrapName(name,SHAPE_TEXT[kind]),tw=Math.max(...w.lines.map(l=>_tw(l,w.fs))),s=(NW-tw)/2-3;
  if(s<4)return'';
  // dots are never cut in half beside the name
  const dot=kind==='deposito',l=dot?Math.floor(s/7)*7:s,rx=dot?Math.ceil((NW-s)/7)*7:NW-s;
  return `<g class="hx" transform="translate(${x} ${y})" clip-path="url(#hc-${kind})" opacity=".55"><path d="M-6 -8H${l}V${NH+2}H-6ZM${rx} -8H${NW+6}V${NH+2}H${rx}Z" fill="url(#h-${kind}-${ink})"/></g>`;
}
function hatchFull(kind,x,y,ink){return hatchOn()&&HATCH[kind]?`<g opacity=".7">${shapeSVG(kind,x,y,`url(#h-${kind}-${ink})`,'none',0)}</g>`:'';}
function legendIcon(kind){return shapeSVG(kind,0,0,'none',kind==='corte'?(isEstratos()?'var(--coral)':'#D85A30'):'var(--text2)',2.5)+hatchFull(kind,0,0,'v');}

// ── Selected unit: outline, connected lines and rows ───────
let selUE=null,matRes=null;
function hasFicha(){const f=document.getElementById('ue-ficha');return !!(f&&f.offsetWidth);}
function selectUE(id){selUE=selUE===id?null:id;paintSel();renderFicha();}
function paintSel(){
  if(!isEstratos())return;
  document.querySelectorAll('.rel-row').forEach(r=>r.classList.toggle('is-sel',!!selUE&&(r.dataset.a===selUE||r.dataset.b===selUE)));
  const hl=document.getElementById('mat-hl'),ol=document.getElementById('mat-ol');
  if(!hl||!ol||!matRes)return;
  const q=selUE&&matRes.pos.get(selUE),box=selUE&&matRes.an.eq.get(selUE);
  if(!q){hl.innerHTML=ol.innerHTML='';return;}
  hl.innerHTML=matRes.routes.filter(r=>r.a===box||r.b===box).map(r=>`<path d="${r.d}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>`).join('');
  ol.innerHTML=`<rect x="${q.x-8}" y="${q.y-8}" width="${NW+16}" height="${NH+16}" fill="none" stroke="var(--accent)" stroke-width="3"/>`;
}
function renderFicha(){
  const box=document.getElementById('ue-ficha');if(!box)return;
  const u=selUE&&ueById(selUE);
  if(!u){box.innerHTML=`<p class="fi-none">${t('fi_none')}</p>`;return;}
  const an=matRes&&matRes.an,above=[],below=[],same=[],me=an?an.eq.get(u.id):u.id,equal=an?(an.groupOf.get(u.id)||[]).filter(n=>n!==u.id):[];
  (an?an.drawEdges:[]).forEach(e=>{ // what is known of one name holds for its equals
    if(e.type==='contemp'){if(e.u1===me)same.push(e.u2);else if(e.u2===me)same.push(e.u1);}
    else if(e.u1===me)below.push(e.u2);else if(e.u2===me)above.push(e.u1);
  });
  const names=l=>l.map(n=>an.boxName(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).join(', ');
  let pos='';try{pos=posLabelFor(u.id,an||undefined);}catch(e){}
  const rows=[[t('munsell'),[u.munsell,u.munsell_nombre].filter(Boolean).join(', ')],[t('fi_under'),names(above)],[t('fi_over'),names(below)],[relLabel('Contemporánea'),names(same)],
    [t('composition'),u.composicion?compLabel(u.composicion,COMPOSICIONES.indexOf(u.composicion)):''],[t('inclusions'),u.inclusiones],[t('pos_h'),pos]].filter(r=>r[1]);
  const ms=muestrasOfUE(u.id);
  box.innerHTML=`${u.color?`<div class="fi-chip" style="background:${esc(u.color)}"></div>`:''}
    <h2>${esc(u.nombre)}</h2>
    <p class="fi-type">${[typeLabel(u.tipo),u.etiqueta].filter(Boolean).map(esc).join(', ')}</p>
    ${equal.length?`<p class="fi-eq">${esc(relLabel('Igual a'))} ${equal.map(n=>`<button type="button" onclick="selectUE('${n}')">${esc(ueName(n))}</button>`).join(' ')}</p>`:''}
    <dl>${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${u.descripcion?`<p class="fi-desc">${esc(u.descripcion)}</p>`:''}
    ${ms.length?`<h3>${t('samples')}</h3>${ms.map(m=>`<div class="fi-sam"><b>${esc([m.codigo,fmtBP(m)].filter(Boolean).join(', '))}</b><span>${esc([m.material,m.fecha_rel].filter(Boolean).join(', '))}</span></div><div data-cal="${m.id}"></div>`).join('')}`:''}
    <button class="primary" onclick="openUEForm('${u.id}')"><i class="ti ti-pencil"></i> ${t('edit_unit')}</button>`;
  fillCals(box);
}

// ── Sidebar: sections, each with its column of layers ──────
let secFilter='';
function sectionLevels(){ // {sectionId: [[unit,…] per level, top first]}
  const sec=new Map(),out={},adj=new Map(),deg=new Map(),lvl=new Map(),par=new Map(),twin=new Set();
  const find=i=>{while(par.get(i)!==i)i=par.get(i);return i;}; // equal or contemporary units share a level
  DB.unidades.forEach(u=>{sec.set(u.id,u);adj.set(u.id,[]);deg.set(u.id,0);lvl.set(u.id,0);par.set(u.id,u.id);});
  DB.relaciones.forEach(r=>{
    const b=REL_MAP[nrm(r.tipo)],x=sec.get(r.ue1_id),y=sec.get(r.ue2_id);
    if((b!=='contemp'&&b!=='equal')||!x||!y||x===y||x.seccion_id!==y.seccion_id)return;
    if(b==='equal')twin.add(DB.unidades.indexOf(x)>DB.unidades.indexOf(y)?x:y); // drawn once
    const p=find(x.id),q=find(y.id);if(p!==q)par.set(p,q);
  });
  DB.relaciones.forEach(r=>{
    const k=nrm(r.tipo),b=REL_MAP[k],x=sec.get(r.ue1_id),y=sec.get(r.ue2_id);
    if(!x||!y||x===y||x.seccion_id!==y.seccion_id||(b!=='sobre'&&b!=='sobre_inv'))return;
    const[a,c]=(b==='sobre_inv'?[y,x]:[x,y]).map(u=>find(u.id));if(a===c)return;adj.get(a).push(c);deg.set(c,deg.get(c)+1);
  });
  const q=[...deg.keys()].filter(i=>!deg.get(i));
  for(let i=0;i<q.length;i++)adj.get(q[i]).forEach(c=>{lvl.set(c,Math.max(lvl.get(c),lvl.get(q[i])+1));deg.set(c,deg.get(c)-1);if(!deg.get(c))q.push(c);});
  DB.unidades.forEach(u=>{if(twin.has(u))return;const l=out[u.seccion_id]||(out[u.seccion_id]=[]),n=lvl.get(find(u.id));(l[n]||(l[n]=[])).push(u);});
  Object.keys(out).forEach(k=>{out[k]=out[k].filter(Boolean);});
  return out;
}
function coreSVG(levels){
  const W=24,H=60;
  if(!levels||!levels.length)return `<svg class="core" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect x=".5" y=".5" width="${W-1}" height="${H-1}" fill="none" stroke="currentColor" stroke-dasharray="3 3"/></svg>`;
  const cutOnly=l=>l.every(u=>isCorteType(u.tipo)&&!u.color),solid=levels.filter(l=>!cutOnly(l)).length||1,h=(H-2)/solid,sw=solid>14?0:.8,cw=Math.min(3,Math.max(.6,h*.4)).toFixed(1);
  let y=1,body='',cuts='';
  levels.forEach(l=>{
    if(cutOnly(l)){cuts+=`<path d="M1 ${y.toFixed(1)}H${W-1}" stroke="var(--coral)" stroke-width="${cw}"/>`;return;}
    const few=l.slice(0,6),w=(W-2)/few.length;
    few.forEach((u,i)=>{body+=`<rect x="${(1+i*w).toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${esc(u.color||'var(--node-fill)')}" stroke="currentColor" stroke-width="${sw}"/>`;});
    y+=h;
    if(l.some(u=>isCorteType(u.tipo)))cuts+=`<path d="M1 ${y.toFixed(1)}H${W-1}" stroke="var(--coral)" stroke-width="${cw}"/>`;
  });
  return `<svg class="core" viewBox="0 0 ${W} ${H}" aria-hidden="true">${body}${cuts}<rect x=".5" y=".5" width="${W-1}" height="${H-1}" fill="none" stroke="currentColor"/></svg>`;
}
function secListHTML(){
  const lv=sectionLevels(),q=nrm(secFilter),list=DB.secciones.filter(s=>!q||nrm(s.nombre).includes(q)),count={};
  DB.unidades.forEach(u=>{count[u.seccion_id]=(count[u.seccion_id]||0)+1;});
  if(!list.length)return `<p class="sd-none">${t(DB.secciones.length?'no_results':'no_secs')}</p>`;
  return list.map(s=>`<div class="sd-item${s.id===activeSecId?' on':''}">
    <button class="sd-go" ${s.id===activeSecId?'aria-current="true"':''} onclick="pickSec('${s.id}')">${coreSVG(lv[s.id])}<span><b>${esc(s.nombre||'—')}</b><small>${count[s.id]||0} ${t('stat_ues')}</small></span></button>
    <button class="sd-ed icon sm" onclick="openSecForm('${s.id}')" title="${t('edit_sec')}" aria-label="${t('edit_sec')}: ${esc(s.nombre||'')}"><i class="ti ti-pencil"></i></button></div>`).join('');
}
function pickSec(id){selUE=null;secPop=false;setActiveSec(id);if(currentTab==='secciones'||currentTab==='help')switchTab('relmat');}
function filterSecs(v){secFilter=v;document.getElementById('sd-list').innerHTML=secListHTML();}
function renderSide(){
  const el=document.getElementById('side');if(!el||!isEstratos())return;
  if(isCorte()){renderSideCorte(el);return;}
  const old=document.getElementById('sd-list'),keep=old?old.scrollTop:0,find=DB.secciones.length>6;
  if(!find)secFilter='';
  const typing=document.activeElement&&document.activeElement.id==='sd-find';
  el.innerHTML=`<button class="sd-proj" onclick="openProject()" title="${t('project')}"><b>${esc(DB.proyecto.nombre||'—')}</b>${DB.proyecto.temporada?`<small>${t('season')} ${esc(DB.proyecto.temporada)}</small>`:''}</button>
    <button class="sd-h${currentTab==='secciones'?' on':''}" onclick="switchTab('secciones')">${t('tl_sec')} <span>${DB.secciones.length}</span></button>
    ${find?`<input id="sd-find" type="search" value="${esc(secFilter)}" placeholder="${t('sd_find')}" aria-label="${t('sd_find')}" oninput="filterSecs(this.value)">`:''}
    <div id="sd-list">${secListHTML()}</div>
    <button class="sd-new" onclick="openSecForm()"><i class="ti ti-plus"></i> ${t(DB.secciones.length?'new_sec':'create_sec')}</button>
    ${sideArt()}`;
  document.getElementById('sd-list').scrollTop=keep;
  if(typing)document.getElementById('sd-find')?.focus();
}

// ── Cut-paper drawings ─────────────────────────────────────
function paperDefs(id,rough,scale,grain,shadow){
  return `<defs><filter id="${id}p" x="-5%" y="-15%" width="110%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${grain} ${-grain*0.42}" result="g"/><feComposite in="g" in2="SourceAlpha" operator="in" result="gg"/><feMerge result="m"><feMergeNode in="SourceGraphic"/><feMergeNode in="gg"/></feMerge><feDropShadow in="m" dx="0" dy="${-shadow}" stdDeviation="${shadow*1.2}" flood-color="#1a0a12" flood-opacity=".5"/></filter>
    <filter id="${id}b" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${rough}" numOctaves="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="${scale}"/></filter></defs>`;
}
const PAPER=['#7D1E42','#DACA06','#0D7487','#376082','#2A3B65'];
function sideArt(){
  const d=['M-5 30C50 14 110 40 165 24 210 12 240 26 268 20','M-5 60C40 74 100 50 150 64 200 78 235 56 268 60','M-5 92C60 80 100 106 160 94 210 84 240 98 268 92','M-5 122C50 134 110 112 165 126 210 136 240 118 268 124','M-5 150C60 140 110 158 170 148 215 141 245 152 268 148'];
  return `<svg class="sd-art" viewBox="0 0 260 170" preserveAspectRatio="none" aria-hidden="true">${paperDefs('sa',.06,6,1,2)}${d.map((p,i)=>`<g filter="url(#sap)"><path filter="url(#sab)" d="${p}V180H-5Z" fill="${PAPER[i]}" stroke="var(--torn)" stroke-width="3"/></g>`).join('')}</svg>`;
}
// A cut (6) through 3, 4, 7 and 8, filled by 5 and 2, and sealed by 1.
function homeArt(){
  const col={1:PAPER[0],3:PAPER[1],4:PAPER[1],2:'#B8862B',5:'#F4E3CA',7:PAPER[2],8:PAPER[2],9:PAPER[3],10:PAPER[4]};
  const lay=[[9,'M-20 336C200 350 430 326 680 340 930 352 1160 328 1380 342V570H-20Z'],[10,'M-20 440C200 424 420 456 660 438 900 422 1140 454 1380 436V570H-20Z'],
    [7,'M-20 214C200 200 420 226 760 212V350H-20Z'],[8,'M600 212C860 226 1140 202 1380 216V350H600Z'],[3,'M-20 116C160 128 340 106 700 118V214C420 226 200 200-20 214Z'],[4,'M640 118C860 108 1120 130 1380 114V216C1140 202 860 226 640 212Z'],
    [5,'M478 100H882L828 340H532Z'],[2,'M478 100H882L864 166C790 184 580 188 494 164Z'],['cut','M479 104L532 340H828L881 104'],[1,'M-20 40C180 24 320 56 520 38 720 20 900 52 1100 34 1200 26 1290 40 1380 32V114C1200 130 960 104 680 118 400 128 200 106-20 116Z']];
  const lab=[[1,680,86],[3,240,172],[4,1120,172],[2,680,156],[5,680,266],[7,240,284],[8,1120,284],[9,680,398],[10,680,500]];
  return `<svg viewBox="0 0 1360 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${paperDefs('ha',.035,11,1.1,4)}${lay.map(([k,d])=>k==='cut'?`<path filter="url(#hab)" d="${d}" fill="none" stroke="#C2235F" stroke-width="9" stroke-linejoin="round"/>`:`<g filter="url(#hap)"><path filter="url(#hab)" d="${d}" fill="${col[k]}" stroke="var(--torn)" stroke-width="6"/></g>`).join('')}
    <g font-size="30" font-weight="800" text-anchor="middle">${lab.map(([k,x,y])=>`<text x="${x}" y="${y}" fill="${[2,3,4,5].includes(k)?'#2A2233':'#fff'}">${k}</text>`).join('')}</g>
    <circle cx="853" cy="226" r="21" fill="#fff" stroke="#7D1E42" stroke-width="4"/><text x="853" y="234" text-anchor="middle" font-size="23" font-weight="800" fill="#7D1E42">6</text></svg>`;
}

// ── Home screen ────────────────────────────────────────────
function hasProject(){return !!(DB.secciones.length||DB.unidades.length);}
function homeFoot(){
  const dark=document.documentElement.getAttribute('data-theme')==='dark';
  return `<span>v${APP_VERSION}</span><span>© 2026 iRO, GPL v3</span><span class="he-sp"></span>
    <select class="lang-select" aria-label="${t('set_lang')}" onchange="setLang(this.value)">${LANG_MANIFEST.map(l=>`<option value="${l.code}"${l.code===LANG?' selected':''}>${l.flag} ${l.name}</option>`).join('')}</select>
    <button class="icon" onclick="toggleTheme();renderHomeEstratos()" title="${t('set_theme')}" aria-label="${t('set_theme')}"><i class="ti ti-${dark?'moon':'sun'}"></i></button>
    <button class="icon" onclick="openSettings()" title="${t('settings')}" aria-label="${t('settings')}"><i class="ti ti-settings"></i></button>`;
}
function renderHomeEstratos(){
  const el=document.getElementById('home-es');if(!el)return;
  if(el.dataset.v!==PREFS.style){el.innerHTML='';el.dataset.v=PREFS.style;}
  if(!isEstratos())return;
  if(isCorte()){renderHomeCorte(el);return;}
  if(!document.getElementById('he-top'))el.innerHTML=`<div id="he-top"></div><div class="he-art">${homeArt()}<div id="he-foot"></div></div>`;
  const n=DB.secciones.length;
  const b=(fn,k)=>`<button onclick="${fn}">${t(k)}</button>`;
  document.getElementById('he-top').innerHTML=`<div class="he-name"><h1>${esc(t('app_title')).replace(' ','<br>')}</h1><p>${t('he_desc')}</p></div>
    <div class="he-menu">${hasProject()?`<button class="he-go" onclick="leaveHome();render()"><b>${t('he_continue')}</b><span>${esc(DB.proyecto.nombre)}, ${n} ${t(n===1?'he_sec1':'he_secs')}</span></button>`:''}
    ${b('startNewProjectFlow()','hc_new')}${b('importProject()','hc_open')}${b('openExamples()','hc_ex')}${b("leaveHome();switchTab('help')",'hc_help')}</div>`;
  document.getElementById('he-foot').innerHTML=homeFoot();
}
