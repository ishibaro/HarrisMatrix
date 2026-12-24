// ── Help ───────────────────────────────────────────────────
// Topics and titles are in help/index.json; each page is an HTML file in
// help/<language>/. A new page needs no changes here. In the pages:
//   data-t="key", data-rel="Sobre"   text taken from the interface, so both always match
//   <figure data-rels="A:Corte|Corta|B;…" [data-hide]>   matrix drawn by the program
//   <figure data-example="harris" data-sec="0">          a section of a bundled example
//     data-levels keeps F1, F2…; data-pos="D|entre|B|C" (or "D|alinear|A") places a unit
//   <figure data-shape="muro">                           the symbol of a type of unit
//   <button data-open="harris">, <a data-page="id">      open an example, or a page
let HELP=null,helpId=null,helpQ='',helpFig=0; // HELP: {lang, topics, pages:Map(id → page), examples}
async function loadHelp(){
  const lang=LANG,topics=await (await fetch('help/index.json')).json(),pages=new Map(),examples={};
  await Promise.all(topics.flatMap(tp=>tp.pages.map(async p=>{
    const pg={...p,topic:tp,name:p.title[lang]||p.title.es};pages.set(p.id,pg);
    const get=async l=>{try{const r=await fetch(`help/${l}/${p.id}.html`);return r.ok?r.text():'';}catch(e){return '';}};
    const box=document.createElement('div');box.innerHTML=await get(lang)||await get('es');
    box.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t(e.dataset.t);});
    box.querySelectorAll('[data-rel]').forEach(e=>{e.textContent=relLabel(e.dataset.rel);});
    if(/Mac/.test(navigator.platform))box.querySelectorAll('kbd').forEach(k=>{if(k.textContent==='Ctrl')k.textContent='⌘';});
    pg.box=box;
    // what the finder reads: one entry per heading
    pg.parts=[{h:'',id:'',text:''}];
    [...box.children].forEach((e,i)=>{
      if(e.tagName==='H2'){e.id='hp-'+i;pg.parts.push({h:e.textContent,id:e.id,text:''});}
      else pg.parts.at(-1).text+=' '+helpText(e);
    });
    await Promise.all([...box.querySelectorAll('[data-example]')].map(async f=>{
      const k=f.dataset.example,x=EXAMPLES.find(e=>e[0]===k);
      try{examples[k]=examples[k]||await (await fetch(`data/${x[1]}.harris.json`)).json();}catch(e){}
    }));
  })));
  if(lang!==LANG)return loadHelp();
  HELP={lang,topics,pages,examples};
}
// Text with spaces between cells and paragraphs, which textContent would join
function helpText(e){
  const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),out=[];
  while(w.nextNode()){const n=w.currentNode;out.push(/^(B|KBD|I|A)$/.test(n.parentNode.tagName)||/^(B|KBD|I|A)$/.test(n.nextSibling?.nodeName||'')||/^(B|KBD|I|A)$/.test(n.previousSibling?.nodeName||'')?n.data:' '+n.data+' ');}
  return out.join('').replace(/\s+/g,' ').trim();
}

// ── Drawings: the same calculation and drawing as the matrix ──
// The project is swapped only while the drawing is calculated.
function helpMatrix(d,secId,hide,levels){
  const keep=[DB.secciones,DB.unidades,DB.relaciones,activeSecId,filterRedundant];
  try{
    [DB.secciones,DB.unidades,DB.relaciones,activeSecId,filterRedundant]=[d.secciones,d.unidades,d.relaciones,secId,!!hide];
    const r=buildMatrixSVG(analyze(),{static:true});if(!r)return '';
    // without the margins, levels and labels of the full drawing; ids of its own,
    // because a marker defined in a hidden view is not drawn
    const n=++helpFig,x=MX-(levels?42:10),y=MY-10,w=r.W-r.LA-MX-x+10,h=r.H-2*MY-28+20;
    const c=r.content.replace(/<rect [^>]*fill="var\(--bg\)"\/>/,'').replace(/<text [^>]*>F\d+<\/text><line [^>]*\/>/g,levels?'$&':'').replace(/<line [^>]*stroke-dasharray="3 2"\/>/g,'').replace(/(id="|url\(#)([\w-]+)/g,`$1h${n}-$2`);
    return `<svg viewBox="${x} ${y} ${w} ${h}" width="${Math.round(w)}" height="${Math.round(h)}" aria-hidden="true">${c}</svg>`;
  }finally{[DB.secciones,DB.unidades,DB.relaciones,activeSecId,filterRedundant]=keep;}
}
function helpRels(text,pos){
  const us=new Map(),ue=s=>{const[n,tipo='Estrato']=s.split(':');if(!us.has(n))us.set(n,{id:'h-'+n,seccion_id:'h',nombre:n,tipo});return 'h-'+n;};
  const relaciones=text.split(';').map((r,i)=>{const[a,tipo,b]=r.split('|');return{id:'h'+i,ue1_id:ue(a),tipo,ue2_id:ue(b)};});
  if(pos){const[n,modo,a,b='']=pos.split('|');Object.assign(us.get(n),{pos_modo:modo,pos_a:'h-'+a,pos_b:b&&'h-'+b});}
  return{secciones:[{id:'h',nombre:''}],unidades:[...us.values()],relaciones};
}

// ── View ───────────────────────────────────────────────────
const helpFirst=()=>HELP.pages.keys().next().value;
function helpForView(v){return HELP&&[...HELP.pages.values()].find(p=>p.view===v)?.id;}
async function openHelp(id){
  if(!HELP||HELP.lang!==LANG)await loadHelp();
  const p=HELP.pages.get(id);
  if(p){helpId=id;helpQ='';}
  leaveHome();switchTab('help');
}
// F1 and the menu: the page of the view on screen, if it has one
async function openHelpHere(){
  if(!HELP||HELP.lang!==LANG)await loadHelp();
  openHelp(appState==='work'&&currentTab!=='help'?helpForView(currentTab):null);
}
function helpBtn(id){return `<button class="icon sm help-q" onclick="openHelp('${id}')" title="${t('tl_help')}" aria-label="${t('tl_help')}"><i class="ti ti-help"></i></button>`;}

function renderHelp(){
  const pane=document.getElementById('pane-help');
  if(!HELP||HELP.lang!==LANG){
    const lang=LANG;loadHelp().then(()=>{if(currentTab==='help'&&LANG===lang)renderHelp();}).catch(e=>console.error('Help',e));return;
  }
  if(!HELP.pages.has(helpId))helpId=helpFirst();
  const main=document.getElementById('hp-main'),keep=main&&main.dataset.id===helpId?main.scrollTop:0;
  pane.innerHTML=`<div class="hp"><nav class="hp-nav" aria-label="${t('tl_help')}">
      <input id="hp-q" type="search" value="${esc(helpQ)}" placeholder="${t('hp_find')}" aria-label="${t('hp_find')}" oninput="helpFind(this.value)" onkeydown="helpKey(event)">
      <div id="hp-list"></div></nav>
    <article id="hp-main" class="hp-main" tabindex="-1"></article></div>`;
  helpList();helpPage();document.querySelector('#hp-list .on')?.scrollIntoView({block:'nearest'});
  document.getElementById('hp-main').scrollTop=keep;
}
function helpList(){
  const el=document.getElementById('hp-list');
  el.innerHTML=helpQ.trim()?helpResults():HELP.topics.map(tp=>`<h3>${esc(tp.title[LANG]||tp.title.es)}</h3><ul>${tp.pages.map(p=>{
    const pg=HELP.pages.get(p.id);
    return `<li><button onclick="helpGo('${p.id}')"${p.id===helpId?' class="on" aria-current="page"':''}>${esc(pg.name)}</button></li>`;}).join('')}</ul>`).join('');
}
function helpPage(){
  const main=document.getElementById('hp-main'),p=HELP.pages.get(helpId);main.dataset.id=helpId;
  const box=p.box.cloneNode(true);
  box.querySelectorAll('[data-rels],[data-example]').forEach(f=>{
    const ex=f.dataset.example&&HELP.examples[f.dataset.example],d=ex||(f.dataset.rels&&helpRels(f.dataset.rels,f.dataset.pos));
    if(!d)return;
    f.setAttribute('role','img');
    f.setAttribute('aria-label',ex?t('ex_'+f.dataset.example):d.relaciones.map(r=>`${r.ue1_id.slice(2)} ${relLabel(r.tipo)} ${r.ue2_id.slice(2)}`).join(', '));
    f.insertAdjacentHTML('afterbegin',helpMatrix(d,d.secciones[+f.dataset.sec||0].id,'hide' in f.dataset,'levels' in f.dataset));
  });
  box.querySelectorAll('[data-shape]').forEach(f=>{
    const hatch=PREFS.hatch;PREFS.hatch=false; // the patterns are defined in the matrix
    try{f.innerHTML=`<svg width="59" height="32" viewBox="-7 -6 80 44" aria-hidden="true">${legendIcon(f.dataset.shape)}</svg>`;}finally{PREFS.hatch=hatch;}
  });
  box.querySelectorAll('[data-open]').forEach(b=>{b.className='primary';b.innerHTML=`<i class="ti ti-external-link" aria-hidden="true"></i> ${t('hp_open')}`;b.onclick=()=>openExample(b.dataset.open);});
  box.querySelectorAll('[data-page]').forEach(a=>{
    const q=HELP.pages.get(a.dataset.page);if(!a.textContent)a.textContent=q.name;
    a.href='#';a.onclick=e=>{e.preventDefault();helpQ='';document.getElementById('hp-q').value='';helpGo(q.id);};
  });
  main.innerHTML=`<div class="hp-head"><p>${esc(p.topic.title[LANG]||p.topic.title.es)}</p><h1>${esc(p.name)}</h1></div>`;
  main.append(...box.childNodes);
}
function helpGo(id,part){
  helpId=id;if(!helpQ.trim())helpList();else document.querySelectorAll('#hp-list button').forEach(b=>b.classList.toggle('on',b.dataset.k===id+part));
  document.querySelector('#hp-list .on')?.scrollIntoView({block:'nearest'});
  helpPage();
  const main=document.getElementById('hp-main'),h=part&&document.getElementById(part);
  main.scrollTop=h?h.offsetTop-main.offsetTop-16:0;
}

// ── Finder: every word must appear in the same part of a page ──
const helpNorm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function helpSearch(q){
  const ws=helpNorm(q).split(/\s+/).filter(Boolean),out=[];
  if(!ws.length)return out;
  HELP.pages.forEach(p=>{
    const name=helpNorm(p.name),extra=helpNorm(p.words?.[LANG]||'');
    p.parts.forEach((s,i)=>{
      const h=helpNorm(s.h),tx=helpNorm(s.text),own=i?'':name+' '+extra;
      if(!ws.every(w=>h.includes(w)||tx.includes(w)||own.includes(w)))return;
      out.push({p,s,score:ws.reduce((n,w)=>n+(own.includes(w)?4:0)+(h.includes(w)?3:0)+(tx.includes(w)?1:0),0),ws});
    });
  });
  return out.sort((a,b)=>b.score-a.score);
}
function helpMark(text,ws){ // the accents are kept: each letter is compared on its own
  const n=[...text].map(c=>helpNorm(c)[0]||' ').join(''),on=new Array(n.length).fill(false);
  ws.forEach(w=>{for(let i=n.indexOf(w);i>=0;i=n.indexOf(w,i+1))on.fill(true,i,i+w.length);});
  return [...text].map((c,i)=>(on[i]&&!on[i-1]?'<mark>':'')+esc(c)+(on[i]&&!on[i+1]?'</mark>':'')).join('');
}
function helpResults(){
  const r=helpSearch(helpQ);
  if(!r.length)return `<p class="hp-none">${t('no_results')}</p>`;
  return `<ul class="hp-res">${r.slice(0,20).map(({p,s,ws})=>{
    const n=helpNorm(s.text),at=Math.max(0,Math.min(...ws.map(w=>n.indexOf(w)).filter(i=>i>=0),n.length)),from=at>=n.length||at<30?0:s.text.lastIndexOf(' ',at-24)+1;
    const cut=s.text.slice(from,from+96),bit=(from?'… ':'')+cut+(from+96<s.text.length?'…':'');
    return `<li><button data-k="${p.id+s.id}" onclick="helpGo('${p.id}','${s.id}')"><b>${helpMark(s.h||p.name,ws)}</b>${s.h?`<small>${esc(p.name)}</small>`:''}<span>${helpMark(bit,ws)}</span></button></li>`;}).join('')}</ul>`;
}
function helpFind(v){helpQ=v;helpList();}
function helpKey(e){
  if(e.key==='Enter')document.querySelector('#hp-list .hp-res button')?.click();
  else if(e.key==='Escape'&&helpQ){e.stopPropagation();e.target.value='';helpFind('');}
}
