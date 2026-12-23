// ── Unit picker: searchable, scrollable, sortable list ─────
// One floating list serves the "new relation" fields (free text allowed: an
// unknown name creates the unit) and the cells of the relations table.
const UE_SORTS=['name','created','strat'];
let ueSort={by:'name',rev:false};
try{const s=JSON.parse(localStorage.getItem('harris-ue-sort'));if(s&&UE_SORTS.includes(s.by))ueSort={by:s.by,rev:!!s.rev};}catch(e){}

function ueByName(a,b){return a.nombre.localeCompare(b.nombre,undefined,{numeric:true});}
// strat = as drawn: top to bottom, then left to right. Units that are not in
// the matrix have no stratigraphic position: always last, whatever the direction.
function sortUEs(list,an){
  const d=ueSort.rev?-1:1;
  if(ueSort.by==='name')return list.slice().sort((a,b)=>d*ueByName(a,b));
  if(ueSort.by==='created'){const i=new Map(DB.unidades.map((u,n)=>[u.id,n]));return list.slice().sort((a,b)=>d*(i.get(a.id)-i.get(b.id)));}
  const col=an.layout.colOf,lv=an.nodeLevel;
  return list.slice().sort((a,b)=>{
    const ia=col.has(a.id),ib=col.has(b.id);
    if(ia!==ib)return ia?-1:1;
    if(!ia)return ueByName(a,b);
    return d*(lv.get(a.id)-lv.get(b.id)||col.get(a.id)-col.get(b.id))||ueByName(a,b);
  });
}

let pk=null; // {anchor,input,free,current,onPick,an,items,sel,el}

function openUEPicker(anchor,o){
  closeUEPicker();
  const el=document.createElement('div');el.className='ue-pk';
  const seg=UE_SORTS.map(s=>`<button type="button" data-s="${s}">${t('sort_'+s)}<i class="ti"></i></button>`).join('');
  el.innerHTML=`${o.input?'':`<input class="ue-pk-q" placeholder="${t('pk_search')}" aria-label="${t('pk_search')}" autocomplete="off">`}
    <div class="ue-pk-sort" role="group" aria-label="${t('sort_by')}">${seg}</div>
    <div class="ue-pk-list" role="listbox" id="ue-pk-list"></div>`;
  document.body.appendChild(el);
  pk={anchor,el,free:!!o.input,input:o.input||el.querySelector('.ue-pk-q'),current:o.current,onPick:o.onPick,an:analyze(),items:[],sel:-1,all:true};
  // keep the focus in the text field while clicking around the list
  el.addEventListener('mousedown',e=>{if(e.target.tagName!=='INPUT'&&!e.target.classList.contains('ue-pk-list'))e.preventDefault();});
  el.querySelectorAll('[data-s]').forEach(b=>b.addEventListener('click',()=>{
    const by=b.dataset.s;ueSort=ueSort.by===by?{by,rev:!ueSort.rev}:{by,rev:false};
    try{localStorage.setItem('harris-ue-sort',JSON.stringify(ueSort));}catch(e){}
    pkRender();
  }));
  el.querySelector('.ue-pk-list').addEventListener('click',e=>{const r=e.target.closest('[data-i]');if(r)pkChoose(+r.dataset.i);});
  if(!pk.free){pk.input.addEventListener('input',()=>{pk.all=false;pkRender();});pk.input.addEventListener('keydown',pkKey);pk.input.focus();}
  pkRender();pkPlace();
}
function closeUEPicker(){if(pk){pk.el.remove();pk=null;}}

function pkPlace(){
  const b=pk.anchor.getBoundingClientRect(),w=Math.max(b.width,300),h=pk.el.offsetHeight;
  const below=window.innerHeight-b.bottom-8,up=below<h&&b.top>below;
  pk.el.style.width=w+'px';
  pk.el.style.left=Math.max(8,Math.min(b.left,window.innerWidth-w-8))+'px';
  pk.el.style.top=(up?Math.max(8,b.top-h-4):b.bottom+4)+'px';
  pk.el.style.maxHeight=Math.max(180,(up?b.top:below+8)-12)+'px';
}
function pkRender(){
  const raw=pk.input.value.trim(),q=pk.all?'':nrm(raw);
  let list=activeSecUEs().filter(u=>!q||nrm(u.nombre).includes(q)||nrm(u.etiqueta).includes(q));
  pk.items=sortUEs(list,pk.an).map(u=>({u}));
  if(pk.free&&raw&&!pk.all&&!ueByNameInSec(raw,activeSecId))pk.items.push({create:raw});
  const ex=pk.items.findIndex(i=>i.u&&(pk.all?i.u.id===pk.current||i.u.nombre===raw:i.u.nombre===raw));
  // an unknown name must stay what the user typed: Enter adds it, it never picks another unit
  pk.sel=ex>=0?ex:(!pk.free&&q&&pk.items.length?0:-1);
  pk.el.querySelectorAll('[data-s]').forEach(b=>{const on=b.dataset.s===ueSort.by;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.querySelector('i').className='ti'+(on?(ueSort.rev?' ti-arrow-up':' ti-arrow-down'):'');});
  const col=pk.an.layout.colOf;
  pk.el.querySelector('.ue-pk-list').innerHTML=pk.items.map((it,i)=>{
    if(it.create)return `<div class="ue-pk-row new" role="option" data-i="${i}"><i class="ti ti-plus"></i> ${esc(tParam('pk_create',it.create))}</div>`;
    const u=it.u,inM=col.has(u.id);
    return `<div class="ue-pk-row" role="option" data-i="${i}"><span class="swatch"${u.color?` style="background:${esc(u.color)}"`:''}></span><b>${esc(u.nombre)}</b><span class="d">${esc(u.etiqueta||typeLabel(u.tipo))}</span><span class="f">${inM?'F'+(pk.an.nodeLevel.get(u.id)+1):'—'}</span></div>`;
  }).join('')||`<div class="ue-pk-none">${t('no_results')}</div>`;
  pkMark();
}
function pkMark(){
  pk.el.querySelectorAll('[data-i]').forEach(r=>{const on=+r.dataset.i===pk.sel;r.classList.toggle('sel',on);r.setAttribute('aria-selected',on);if(on)r.scrollIntoView({block:'nearest'});});
}
function pkChoose(i){const it=pk.items[i];if(!it)return;const f=pk.onPick;closeUEPicker();f(it.u||null,it.create);}
function pkKey(e){
  if(!pk)return;
  const n=pk.items.length,go=i=>{e.preventDefault();pk.sel=Math.max(0,Math.min(n-1,i));pkMark();};
  if(e.key==='ArrowDown')go(pk.sel+1);
  else if(e.key==='ArrowUp')go(pk.sel-1);
  else if(e.key==='PageDown')go(pk.sel+8);
  else if(e.key==='PageUp')go(pk.sel-8);
  else if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey){if(pk.sel>=0){e.preventDefault();pkChoose(pk.sel);}else closeUEPicker();}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeUEPicker();}
  else if(e.key==='Tab')closeUEPicker();
}
document.addEventListener('mousedown',e=>{if(pk&&!pk.el.contains(e.target)&&!pk.anchor.contains(e.target))closeUEPicker();});
window.addEventListener('resize',closeUEPicker);
document.addEventListener('scroll',e=>{if(pk&&!pk.el.contains(e.target))closeUEPicker();},true);

// "New relation" fields
function ueFieldHTML(id){
  return `<div class="ue-field" id="${id}-f"><input id="${id}" placeholder="${t('name_num')}…" autocomplete="off" role="combobox" aria-controls="ue-pk-list"
    onclick="ueFieldOpen('${id}',true)" oninput="ueFieldOpen('${id}',false)" onkeydown="ueFieldKey(event,'${id}')"><button type="button" tabindex="-1" aria-label="${t('pk_open')}" title="${t('pk_open')}" onclick="ueFieldToggle('${id}')"><i class="ti ti-chevron-down"></i></button></div>`;
}
function ueFieldOpen(id,all){
  const inp=document.getElementById(id),box=document.getElementById(id+'-f');
  if(pk&&pk.anchor===box){pk.all=all;pkRender();return;}
  openUEPicker(box,{input:inp,onPick:(u,create)=>{inp.value=u?u.nombre:create;const nx=document.getElementById(id==='new-ue1'?'new-rel':'new-add');if(nx)nx.focus();}});
  if(!all){pk.all=false;pkRender();}
}
function ueFieldToggle(id){const open=pk&&pk.anchor.id===id+'-f';closeUEPicker();document.getElementById(id).focus();if(!open)ueFieldOpen(id,true);}
function ueFieldKey(e,id){
  if(pk&&pk.anchor.id===id+'-f'){pkKey(e);return;}
  if(e.key==='ArrowDown'){e.preventDefault();ueFieldOpen(id,true);}
}
// Cells of the relations table
function ueCellHTML(relId,field,ueId){
  const u=ueById(ueId);
  return `<button type="button" class="ue-cell" onclick="ueCellOpen(this,'${relId}','${field}')"><span>${esc(u?u.nombre:'—')}${u&&isCorteType(u.tipo)?' ⬭':''}</span><i class="ti ti-chevron-down"></i></button>`;
}
function ueCellOpen(btn,relId,field){
  if(pk&&pk.anchor===btn){closeUEPicker();return;}
  const r=DB.relaciones.find(x=>x.id===relId);
  openUEPicker(btn,{current:r&&r[field],onPick:u=>{if(u&&r&&u.id!==r[field])updateRel(relId,field,u.id);}});
}
