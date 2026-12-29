// ── Export: radiocarbon dates for rcarbon and nimbleCarbon ──
// Pure functions: project in, text of the files out. The dialog is in datesexport.js.
//   fechas.csv    one row per date
//   orden.csv     which sample must be later than which, from the matrix
// The third file, analisis.R, is the same for every project: r/<language>.R. Nothing from
// the project is written in it, because a name could then be run as code.

// Column names are always in Spanish, as in the GeoPackage: the script reads them.
const DATE_CURVES=['IntCal20','SHCal20','Marine20'];

// edges: those of analyze() for one section. samples: [{id, ue_id}], only those exported.
// → [[later, earlier]] of sample ids, without the pairs that follow from the others.
// The caller has already ruled out a cycle.
function sampleOrder(edges,samples){
  const up=new Map(),find=x=>{while(up.has(x))x=up.get(x);return x;};
  // equal or contemporary units are one step of the sequence, as in the matrix
  edges.forEach(e=>{if(e.type==='sobre')return;const a=find(e.u1),b=find(e.u2);if(a!==b)up.set(a,b);});
  const below=new Map();
  edges.forEach(e=>{
    if(e.type!=='sobre')return;
    const a=find(e.u1),b=find(e.u2);if(a===b)return; // a contradiction, which the matrix does not draw either
    if(!below.has(a))below.set(a,new Set());below.get(a).add(b);
  });
  const at=new Map();
  samples.forEach(m=>{const g=find(m.ue_id);if(!at.has(g))at.set(g,[]);at.get(g).push(m.id);});
  // every step with dates that lies below each step with dates
  const deep=new Map();
  at.forEach((_,g)=>{
    const seen=new Set(),todo=[...below.get(g)||[]];
    while(todo.length){const x=todo.pop();if(seen.has(x))continue;seen.add(x);(below.get(x)||[]).forEach(y=>todo.push(y));}
    deep.set(g,[...seen].filter(x=>at.has(x)));
  });
  const out=[];
  at.forEach((later,g)=>{
    const under=deep.get(g),implied=new Set(under.flatMap(x=>deep.get(x)));
    under.filter(x=>!implied.has(x)).forEach(x=>later.forEach(a=>at.get(x).forEach(b=>out.push([a,b]))));
  });
  return out;
}

// Why a date cannot be used: 'age', 'error', or '' if it can
function dateProblem(m){
  const age=parseNum(m.bp),err=parseNum(m.error);
  return age===null||Number.isNaN(age)?'age':err===null||!(err>0)?'error':'';
}
const okCurve=c=>DATE_CURVES.includes(c)?c:''; // a project file may bring anything
// The curve to propose for a section, from its latitude
function proposeCurve(s){
  const lat=parseNum(s.lat),known=lat!==null&&Math.abs(lat)<=90;
  return{curve:known&&lat<0?'SHCal20':'IntCal20',known};
}
// The curve of a sample: its own, or that of its section, or the one proposed
const secCurve=s=>okCurve(s.curva)||proposeCurve(s).curve;
const dateCurve=(m,s)=>okCurve(m.curva)||secCurve(s);
// What calibrating a sample needs, or null if its age or its error is missing.
// ΔR only counts for marine samples; noDR: it is missing
function dateOf(m,s){
  if(dateProblem(m))return null;
  const curve=dateCurve(m,s),marine=curve==='Marine20',dr=marine?parseNum(m.dr):null,de=marine?parseNum(m.dr_err):null;
  return{age:parseNum(m.bp),error:parseNum(m.error),curve,dr:dr||0,drErr:de>0?de:0,noDR:marine&&(dr===null||Number.isNaN(dr))};
}
// Excel runs a cell that starts with = + - or @ as a formula, and the names may come from a
// project of someone else: those get an apostrophe. Also after ";", the separator in Spain
const noFormula=v=>/^[+-]?\d+([.,]\d+)?$/.test(v)?v:v.replace(/(^|;)(\s*)(?=[=+\-@＝＋－＠])/g,"$1$2'");
const csvCell=v=>{const s=typeof v==='string'?noFormula(v):String(v??'');return /[",\r\n]|^\s|\s$/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
const csvOut=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';

// data: the project. secs: ids of the sections. graphs: section id → {edges, cycle, errors}
// → {files:[{name,text}], count, pairs, curves:{curve: dates}, noDR: marine dates without ΔR,
// guess: sections with neither latitude nor curve, skipped:[{label,why}], cycles:[section name], clashes:[section name]}
function exportDates(data,{secs,graphs}){
  const units=new Map(data.unidades.map(u=>[u.id,u])),cmp=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
  const rows=[['id','muestra','sitio','seccion','ue','edad','error','material','curva','delta_r','delta_r_err']],order=[['mas_reciente','mas_antigua']];
  const skipped=[],cycles=[],clashes=[],guess=[],curves={},used=new Set(),site=data.proyecto.nombre||'';let withOrder=0,noDR=0;
  const line=v=>String(v??'').replace(/\s+/g,' ').trim(); // one row, one line
  data.secciones.filter(s=>secs.includes(s.id)).forEach(s=>{
    const mine=data.muestras.filter(m=>units.get(m.ue_id)?.seccion_id===s.id)
      .sort((a,b)=>cmp(units.get(a.ue_id).nombre,units.get(b.ue_id).nombre)||cmp(a.codigo,b.codigo));
    if(!mine.length)return;
    const ids=new Map();
    mine.forEach(m=>{
      const u=units.get(m.ue_id),label=[s.nombre,u.nombre,m.codigo].map(x=>line(x)||'?').join(':'),why=dateProblem(m),d=dateOf(m,s);
      if(why){skipped.push({label,why});return;}
      let id=label;for(let n=2;used.has(id);n++)id=`${label} (${n})`; // two sections may share a name
      used.add(id);ids.set(m.id,id);
      rows.push([id,line(m.codigo),line(site),line(s.nombre),line(u.nombre),d.age,d.error,line(m.material),d.curve,...d.curve==='Marine20'&&!d.noDR?[d.dr,d.drErr]:['','']]);
      curves[d.curve]=(curves[d.curve]||0)+1;if(d.noDR)noDR++;
      if(!okCurve(m.curva)&&!okCurve(s.curva)&&!proposeCurve(s).known&&!guess.includes(line(s.nombre)||'?'))guess.push(line(s.nombre)||'?');
    });
    if(!ids.size)return;
    if(graphs[s.id].cycle){cycles.push(line(s.nombre)||'?');return;}
    withOrder++;if(graphs[s.id].errors)clashes.push(line(s.nombre)||'?'); // relationships that do not count
    sampleOrder(graphs[s.id].edges,mine.filter(m=>ids.has(m.id))).forEach(([a,b])=>order.push([ids.get(a),ids.get(b)]));
  });
  const files=[{name:'fechas.csv',text:csvOut(rows)}];
  if(withOrder)files.push({name:'orden.csv',text:csvOut(order)});
  return{files,count:rows.length-1,pairs:order.length-1,curves,noDR,guess,skipped,cycles,clashes};
}
registerModule('exporter',{id:'dates',name:'rcarbon, nimbleCarbon',build:exportDates});
