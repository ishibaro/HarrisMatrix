// ── Drawing of a calibrated date ───────────────────────────
// The age on the left, the curve across, and the calibrated date at the bottom.
// Everything takes its colours from the style (css/cal.css).
function niceStep(span,n){const p=10**Math.floor(Math.log10(span/n)),f=span/n/p;return(f<=1?1:f<=2?2:f<=5?5:10)*p;}
// Round calendar years between two dates in cal BP: [{bp, label}]
function calTicks(old,young,n){
  const step=Math.max(1,niceStep(old-young,n)),out=[],a=1950-old,b=1950-young;
  for(let y=Math.ceil(a/step)*step;y<=b;y+=step){
    if(y>0)out.push({bp:1950-y,label:calYear(1950-y)});
    else{const r=y===0?1:-y,at=1949+r; // there is no year 0: 1 BC is 1950 cal BP
      if(at<=old)out.push({bp:at,label:calYear(at)});}
  }
  return out;
}
// The years to draw, [earliest, latest]: the 95.4 % range and a little more. A tail far
// away that hardly shows would leave the date squeezed on one side
function calSpan(r){
  const a=r.r95[0][0],b=r.r95[r.r95.length-1][1],m=Math.round((a-b)*.12)+5;
  return[Math.min(a+m,r.from+r.p.length-1),Math.max(b-m,r.from)];
}
// Outline of the probability from the year a (earliest) to b, every "step" years
function calArea(r,X,base,height,a,b,step){
  a=Math.min(a,r.from+r.p.length-1);b=Math.max(b,r.from);if(a<b)return'';
  if(!r.top)r.top=r.p.reduce((m,v)=>Math.max(m,v),0);
  const f=v=>v.toFixed(1),at=y=>`L${f(X(y))} ${f(base-height*r.p[y-r.from]/r.top)}`;
  let s=`M${f(X(a))} ${f(base)}`;for(let y=a;y>b;y-=step)s+=at(y);
  return s+at(b)+`V${f(base)}Z`;
}
// d: {age, error, dr, drErr}; r: result of calibrateDate; curve: that of loadCurve
function calPlotSVG(d,r,curve){
  const W=520,H=300,L=50,R=508,T=20,B=262,sd=Math.hypot(d.error,d.drErr||0),age=d.age-(d.dr||0);
  const[hi,lo]=calSpan(r);
  const pad=Math.max(20,(hi-lo)*.12),young=Math.max(0,Math.round(lo-pad)),old=Math.min(CAL_MAX,Math.round(hi+pad));
  const X=bp=>L+(old-bp)/(old-young)*(R-L),step=Math.max(1,Math.floor((old-young)/400));
  let mn=age-3.2*sd,mx=age+3.2*sd;
  for(let y=young;y<=old;y+=step){mn=Math.min(mn,curve.mu[y]-curve.err[y]);mx=Math.max(mx,curve.mu[y]+curve.err[y]);}
  // the lower part is for the calibrated date
  const Y=a=>T+(mx-a)/(mx-mn)*(B-T-62),f=v=>v.toFixed(1),up=[],down=[],mid=[];
  for(let y=old;y>=young;y-=step){up.push(`${f(X(y))} ${f(Y(curve.mu[y]+curve.err[y]))}`);down.push(`${f(X(y))} ${f(Y(curve.mu[y]-curve.err[y]))}`);mid.push(`${f(X(y))} ${f(Y(curve.mu[y]))}`);}
  const g=[];for(let i=0;i<=60;i++){const z=-3.2+i*6.4/60;g.push(`${f(L+70*Math.exp(-z*z/2))} ${f(Y(age+z*sd))}`);}
  const area=(a,b)=>calArea(r,X,B,88,a,b,Math.max(1,Math.floor((old-young)/1200)));
  const bar=(z,y)=>z.map(([a,b])=>`M${f(X(a))} ${y-3}V${y}H${f(Math.max(X(b),X(a)+1))}V${y-3}`).join('');
  const ys=niceStep(mx-mn,4),yt=[];for(let a=Math.ceil(mn/ys)*ys;a<=mx;a+=ys)yt.push(a);
  return `<svg class="cal-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(calSummary(r))}">
    <path class="cal-grid" d="${yt.map(a=>`M${L} ${f(Y(a))}H${R}`).join('')}"/>
    <path class="cal-c14" d="M${L} ${f(Y(age-3.2*sd))}${g.map(q=>'L'+q).join('')}L${L} ${f(Y(age+3.2*sd))}Z"/>
    <path class="cal-guide" d="M${L} ${f(Y(age))}H${f(X(r.median))}V${B}"/>
    <path class="cal-band" d="M${up.join('L')}L${down.reverse().join('L')}Z"/><path class="cal-line" d="M${mid.join('L')}"/>
    <path class="cal-all" d="${area(old,young)}"/>
    <path class="cal-95" d="${r.r95.map(z=>area(z[0],z[1])).join('')}"/><path class="cal-68" d="${r.r68.map(z=>area(z[0],z[1])).join('')}"/>
    <path class="cal-bar" d="${bar(r.r68,B+7)}${bar(r.r95,B+13)}"/>
    <path class="cal-axis" d="M${L} ${T}V${B}H${R}"/>
    ${yt.map(a=>`<text x="${L-6}" y="${f(Y(a))}" text-anchor="end" dominant-baseline="central">${a}</text>`).join('')}
    <text x="${L}" y="10" text-anchor="middle">BP</text>
    ${calTicks(old,young,5).map(k=>`<path class="cal-axis" d="M${f(X(k.bp))} ${B}v4"/><text x="${f(Math.min(R-22,Math.max(L+22,X(k.bp))))}" y="${B+30}" text-anchor="middle">${k.label}</text>`).join('')}
  </svg>`;
}
const calSummary=r=>`${pct(CAL_2S)}: ${r.r95.map(calRange).join('; ')}`;
// Chart and ranges, in text
function calHTML(d,r,curve,name){
  const row=(m,z,k)=>`<tr><th><i class="cal-key ${k}"></i>${pct(m)}</th><td>${z.map(q=>`<span>${calRange(q)}${z.length>1?` <small>(${pct(q[2])})</small>`:''}</span>`).join('')}</td></tr>`;
  return `<figure class="cal-fig">${calPlotSVG(d,r,curve)}<figcaption>
    <table>${row(CAL_1S,r.r68,'k68')}${row(CAL_2S,r.r95,'k95')}<tr><th>${t('cal_median')}</th><td>${calYear(r.median)}</td></tr></table>
    <small>${t('cal_with')} ${name} (${t('dx_c_'+name)})${d.dr||d.drErr?`, ΔR ${d.dr} ± ${d.drErr}`:''}${r.edge?`. ${t('cal_edge')}`:''}</small>${d.noDR?`<p class="csv-bad">${t('cal_nodr')}</p>`:''}</figcaption></figure>`;
}
const curveOptions=(v,auto)=>`<option value="">${auto}</option>`+DATE_CURVES.map(c=>`<option value="${c}"${c===v?' selected':''}>${c} (${t('dx_c_'+c)})</option>`).join('');

// ── Dates of the project ───────────────────────────────────
const _cals=new Map(); // what was already calibrated, by its data
function calOf(d,curve){
  const k=[d.curve,d.age,d.error,d.dr,d.drErr].join('|');
  if(!_cals.has(k)){if(_cals.size>4000)_cals.clear();_cals.set(k,calibrateDate(d.age,d.error,curve,d.dr,d.drErr));}
  return _cals.get(k);
}
// samples → [{m, u, d, r}], once their curves are read. Those that cannot be calibrated have r null
async function calibrateSamples(list){
  const all=list.map(m=>{const u=ueById(m.ue_id);return{m,u,d:u?dateOf(m,secById(u.seccion_id)):null,r:null};}),curves={};
  await Promise.all([...new Set(all.filter(x=>x.d).map(x=>x.d.curve))].map(async c=>{curves[c]=await loadCurve(c);}));
  all.forEach(x=>{if(x.d)x.r=calOf(x.d,curves[x.d.curve]);});
  return all;
}
// The chart in the form of a sample, as its data are typed
let calTurn=0;
async function drawSampleCal(ueId){
  const g=i=>document.getElementById(i),box=g('sm-plot');if(!box)return;
  const turn=++calTurn,d=dateOf({bp:g('sm-bp').value,error:g('sm-err').value,curva:g('sm-cur').value,dr:g('sm-dr').value,dr_err:g('sm-dre').value},secById(ueById(ueId).seccion_id));
  const marine=dateCurve({curva:g('sm-cur').value},secById(ueById(ueId).seccion_id))==='Marine20';
  document.querySelectorAll('.sm-dr').forEach(e=>{e.hidden=!marine;});
  if(!d){box.innerHTML='';return;}
  try{
    const curve=await loadCurve(d.curve);if(turn!==calTurn||!box.isConnected)return; // something else was typed meanwhile
    const r=calOf(d,curve);
    box.innerHTML=r?calHTML(d,r,curve,d.curve):`<p class="imp-note">${tParam('cal_out',d.curve)}</p>`;
  }catch(e){console.error('Calibration',e);box.innerHTML='';}
}
// Small charts: <div data-cal="id of a sample">, beside the matrix. data-name: with its code
async function fillCals(root){
  const els=[...root.querySelectorAll('[data-cal]')];if(!els.length)return;
  try{
    const all=await calibrateSamples(els.map(e=>muestraById(e.dataset.cal)).filter(Boolean)),by=new Map(all.map(x=>[x.m.id,x]));
    els.forEach(e=>{
      const x=by.get(e.dataset.cal);if(!x||!x.r||!e.isConnected)return;
      const[hi,lo]=calSpan(x.r),pad=Math.max(10,(hi-lo)*.08),old=hi+pad,young=Math.max(0,lo-pad),X=bp=>4+(old-bp)/(old-young)*232,step=Math.max(1,Math.floor((old-young)/400));
      const ar=(a,b)=>calArea(x.r,X,42,38,a,b,step);
      e.className='cal-mini';
      e.innerHTML=`${e.dataset.name?`<b>${esc(x.m.codigo)}</b>`:''}<svg class="cal-plot" viewBox="0 0 240 60" role="img" aria-label="${esc(calSummary(x.r))}"><path class="cal-all" d="${ar(Math.floor(old),Math.ceil(young))}"/><path class="cal-95" d="${x.r.r95.map(z=>ar(z[0],z[1])).join('')}"/><path class="cal-68" d="${x.r.r68.map(z=>ar(z[0],z[1])).join('')}"/><path class="cal-axis" d="M4 42H236"/>${calTicks(old,young,3).map(k=>`<path class="cal-axis" d="M${X(k.bp).toFixed(1)} 42v3"/><text x="${Math.min(212,Math.max(28,X(k.bp))).toFixed(1)}" y="56" text-anchor="middle">${k.label}</text>`).join('')}</svg>
        <span>${esc(calSummary(x.r))}</span>`;
    });
  }catch(e){console.error('Calibration',e);}
}

// ── View "Samples", as a chart: every date of the section ──
let calOrder='date'; // or 'matrix'
const segButtons=(name,on,list,fn)=>`<div class="seg cal-seg" role="group" aria-label="${name}">${list.map(([v,l])=>`<button type="button" class="${v===on?'on':''}" aria-pressed="${v===on}" onclick="${fn}('${v}')">${l}</button>`).join('')}</div>`;
const samplesTools=()=>`<div class="cal-tools">${segButtons(t('cal_view'),samplesView,[['table',t('cal_table')],['chart',t('cal_chart')]],'setSamplesView')}
  <button id="btn-dates" onclick="openDates()"${DB.muestras.length?'':' disabled'}><i class="ti ti-file-export"></i> ${t('dx_title')}</button></div>`;
function setSamplesView(v){samplesView=v;renderMuestras();document.querySelector('.cal-seg .on')?.focus();}
function setCalOrder(v){calOrder=v;renderMuestras();document.querySelectorAll('.cal-seg .on')[1]?.focus();}
async function renderDatesChart(pane,list){
  pane.innerHTML=`<div class="cal-view"><div class="cal-head"><span>${t('samp_intro')} ${helpBtn('calibrar')}</span>${samplesTools()}</div><div id="cal-all"></div></div>`;
  const box=document.getElementById('cal-all');
  let all;try{all=await calibrateSamples(list);}catch(e){console.error('Calibration',e);return;}
  if(!box.isConnected)return;
  const on=all.filter(x=>x.r),off=all.length-on.length;
  if(!on.length){box.innerHTML=`<div class="empty"><i class="ti ti-flask"></i><span>${t('cal_none')}</span></div>`;return;}
  if(calOrder==='matrix'){
    const an=analyze(),lv=x=>an.nodeLevel.get(x.u.id)??an.nodeLevel.get(an.eq.get(x.u.id))??1e9;
    on.forEach(x=>{x.lv=lv(x);});on.sort((a,b)=>a.lv-b.lv||a.r.median-b.r.median);
  }else on.sort((a,b)=>a.r.median-b.r.median);
  box.innerHTML=`<div class="cal-bar-top"><span>${t('cal_order')}</span>${segButtons(t('cal_order'),calOrder,[['date',t('cal_o_date')],['matrix',t('cal_o_matrix')]],'setCalOrder')}</div>
    ${datesChartSVG(on)}<p class="cal-foot">${t('cal_chart_note')}${off?`<br>${tParam('cal_left',off)}`:''}</p>`;
}
function datesChartSVG(on){
  const W=1000,L=170,R=770,RH=30,T=30,B=T+on.length*RH+6,cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
  let old=0,young=CAL_MAX;on.forEach(x=>{const[a,b]=calSpan(x.r);old=Math.max(old,a);young=Math.min(young,b);});
  const pad=Math.max(20,(old-young)*.03);old=Math.min(CAL_MAX,old+pad);young=Math.max(0,young-pad);
  const X=bp=>L+(old-bp)/(old-young)*(R-L),step=Math.max(1,Math.floor((old-young)/900)),ticks=calTicks(old,young,6),f=v=>v.toFixed(1);
  const label=y=>ticks.map(k=>`<text x="${f(Math.min(R-24,Math.max(L+24,X(k.bp))))}" y="${y}" text-anchor="middle">${k.label}</text>`).join('');
  return `<svg class="cal-plot cal-many" viewBox="0 0 ${W} ${B+24}">
    <path class="cal-grid" d="${ticks.map(k=>`M${f(X(k.bp))} ${T-6}V${B}`).join('')}"/>${label(14)}
    ${on.map((x,i)=>{const y=T+(i+1)*RH-3,ar=z=>z.map(q=>calArea(x.r,X,y,RH-7,q[0],q[1],step)).join(''),name=`${x.u.nombre}:${x.m.codigo}`,rg=x.r.r95,txt=rg.length>1?calRange([rg[0][0],rg[rg.length-1][1]]):calRange(rg[0]);
      return `<g class="cal-row" role="button" tabindex="0" onclick="openSampleForm('${x.u.id}','${x.m.id}')" onkeydown="if(event.key==='Enter')openSampleForm('${x.u.id}','${x.m.id}')"><title>${esc(`${name}, ${fmtBP(x.m)}. ${calSummary(x.r)}`)}</title>
        <rect class="cal-hit" x="0" y="${y-RH+3}" width="${W}" height="${RH}"/>
        <text x="${L-12}" y="${y-8}" text-anchor="end" class="cal-name">${esc(cut(name,24))}</text>
        <path class="cal-base" d="M${L} ${y}H${R}"/><path class="cal-all" d="${ar([[Math.floor(old),Math.ceil(young)]])}"/><path class="cal-95" d="${ar(rg)}"/><path class="cal-68" d="${ar(x.r.r68)}"/>
        <path class="cal-med" d="M${f(X(x.r.median))} ${y-RH+8}V${y}"/><text x="${R+14}" y="${y-8}">${txt}</text></g>`;}).join('')}
    <path class="cal-axis" d="M${L} ${B}H${R}${ticks.map(k=>`M${f(X(k.bp))} ${B}v4`).join('')}"/>${label(B+18)}
  </svg>`;
}
