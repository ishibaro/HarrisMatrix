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
// d: {age, error, dr, drErr}; r: result of calibrateDate; curve: that of loadCurve
function calPlotSVG(d,r,curve){
  const W=520,H=300,L=50,R=508,T=20,B=262,sd=Math.hypot(d.error,d.drErr||0),age=d.age-(d.dr||0);
  // the years with something to see: the 99.9 %, and some room
  let lo=0,hi=r.p.length-1,c=0;
  while(c+r.p[lo]<5e-4)c+=r.p[lo++];c=0;while(c+r.p[hi]<5e-4)c+=r.p[hi--];
  const pad=Math.max(20,(hi-lo)*.12),young=Math.max(0,Math.round(r.from+lo-pad)),old=Math.min(CAL_MAX,Math.round(r.from+hi+pad));
  const X=bp=>L+(old-bp)/(old-young)*(R-L),step=Math.max(1,Math.floor((old-young)/400));
  let mn=age-3.2*sd,mx=age+3.2*sd;
  for(let y=young;y<=old;y+=step){mn=Math.min(mn,curve.mu[y]-curve.err[y]);mx=Math.max(mx,curve.mu[y]+curve.err[y]);}
  // the lower part is for the calibrated date
  const Y=a=>T+(mx-a)/(mx-mn)*(B-T-62),f=v=>v.toFixed(1),up=[],down=[],mid=[];
  for(let y=old;y>=young;y-=step){up.push(`${f(X(y))} ${f(Y(curve.mu[y]+curve.err[y]))}`);down.push(`${f(X(y))} ${f(Y(curve.mu[y]-curve.err[y]))}`);mid.push(`${f(X(y))} ${f(Y(curve.mu[y]))}`);}
  const g=[];for(let i=0;i<=60;i++){const z=-3.2+i*6.4/60;g.push(`${f(L+70*Math.exp(-z*z/2))} ${f(Y(age+z*sd))}`);}
  let top=0;for(const v of r.p)top=Math.max(top,v);
  const area=(a,b)=>{ // from the year a (earliest) to b
    const s=[`M${f(X(a))} ${B}`],k=Math.max(1,Math.floor((old-young)/1200));
    for(let y=a;y>b;y-=k)s.push(`L${f(X(y))} ${f(B-88*(r.p[y-r.from]||0)/top)}`);
    s.push(`L${f(X(b))} ${f(B-88*(r.p[b-r.from]||0)/top)}V${B}Z`);return s.join('');};
  const bar=(z,y)=>z.map(([a,b])=>`M${f(X(a))} ${y-3}V${y}H${f(Math.max(X(b),X(a)+1))}V${y-3}`).join('');
  const ys=niceStep(mx-mn,4),yt=[];for(let a=Math.ceil(mn/ys)*ys;a<=mx;a+=ys)yt.push(a);
  return `<svg class="cal-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(calSummary(r))}">
    <path class="cal-grid" d="${yt.map(a=>`M${L} ${f(Y(a))}H${R}`).join('')}"/>
    <path class="cal-c14" d="M${L} ${f(Y(age-3.2*sd))}${g.map(q=>'L'+q).join('')}L${L} ${f(Y(age+3.2*sd))}Z"/>
    <path class="cal-guide" d="M${L} ${f(Y(age))}H${f(X(r.median))}V${B}"/>
    <path class="cal-band" d="M${up.join('L')}L${down.reverse().join('L')}Z"/><path class="cal-line" d="M${mid.join('L')}"/>
    <path class="cal-all" d="${area(Math.min(old,r.from+r.p.length-1),Math.max(young,r.from))}"/>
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
    <small>${t('cal_with')} ${name} (${t('dx_c_'+name)})${r.edge?`. ${t('cal_edge')}`:''}</small></figcaption></figure>`;
}
// The chart in the form of a sample, as its age and error are typed
let calTurn=0;
async function drawSampleCal(ueId){
  const box=document.getElementById('sm-plot');if(!box)return;
  const turn=++calTurn,age=parseNum(document.getElementById('sm-bp').value),error=parseNum(document.getElementById('sm-err').value);
  if(age===null||Number.isNaN(age)||error===null||!(error>0)){box.innerHTML='';return;}
  const name=proposeCurve([secById(ueById(ueId).seccion_id)]).curve;
  try{
    const curve=await loadCurve(name);if(turn!==calTurn||!box.isConnected)return; // something else was typed meanwhile
    const d={age,error},r=calibrateDate(age,error,curve);
    box.innerHTML=r?calHTML(d,r,curve,name):`<p class="imp-note">${tParam('cal_out',name)}</p>`;
  }catch(e){console.error('Calibration',e);box.innerHTML='';}
}
