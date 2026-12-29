// ── Calibration of radiocarbon ages ────────────────────────
// Pure functions, except loadCurve. The same steps as rcarbon (calibrate and hpdi), and a
// test compares both. The curves are in curves/, with their source and licence.
const CAL_MAX=55000,CAL_EPS=1e-5; // what is below CAL_EPS counts as zero, as in rcarbon
const CAL_1S=.683,CAL_2S=.954;

// text of a curve → {mu, err}: age and error of the curve for each year cal BP
function parseCurve(text){
  const rows=text.split('\n').filter(l=>/^\d/.test(l)).map(l=>l.split(',').map(Number));
  const mu=new Float64Array(CAL_MAX+1),err=new Float64Array(CAL_MAX+1);let j=0;
  for(let y=0;y<=CAL_MAX;y++){
    while(j<rows.length-2&&rows[j+1][0]<y)j++;
    const[a,m,s]=rows[j],[b,n,r]=rows[j+1],f=(y-a)/(b-a);
    mu[y]=m+f*(n-m);err[y]=s+f*(r-s);
  }
  return{mu,err};
}
// dr, drErr: local correction (ΔR) of marine samples and its error
// → {from, p, median, r68, r95, edge}: p[i] is the probability of the year from+i, in cal BP;
// r68 and r95, the ranges [[earliest, latest, probability]]; edge, the date touches the end
// of the curve and is not complete. null if it is outside.
function calibrateDate(age,error,curve,dr=0,drErr=0){
  const x=age-dr,e2=error*error+drErr*drErr,n=CAL_MAX+1,p=new Float64Array(n),k=1/Math.sqrt(2*Math.PI);
  for(let y=0;y<n;y++){const v=e2+curve.err[y]**2,d=x-curve.mu[y],q=k/Math.sqrt(v)*Math.exp(-d*d/(2*v));p[y]=q<CAL_EPS?0:q;}
  for(let pass=0;pass<2;pass++){
    let sum=0;for(let y=0;y<n;y++)sum+=p[y];
    if(!(sum>0))return null;
    for(let y=0;y<n;y++){p[y]/=sum;if(!pass&&p[y]<CAL_EPS)p[y]=0;}
  }
  let from=0,to=n-1;while(!p[from])from++;while(!p[to])to--;
  const cut=p.slice(from,to+1);
  let c=0,median=to,best=2;
  for(let y=to;y>=from;y--){c+=p[y];const d=Math.abs(c-.5);if(d<best-1e-12){best=d;median=y;}}
  return{from,p:cut,median,r68:calRanges(cut,from,CAL_1S),r95:calRanges(cut,from,CAL_2S),edge:from===0||to===n-1};
}
// The most probable years that add up to "mass" (HPD)
function calRanges(p,from,mass){
  const s=Float64Array.from(p).sort().reverse();let c=0,h=0;
  for(const v of s){c+=v;h=v;if(c>=mass)break;}
  const out=[];let end=-1,q=0;
  for(let i=p.length-1;i>=-1;i--){
    if(i>=0&&p[i]>=h){if(end<0){end=i;q=0;}q+=p[i];}
    else if(end>=0){out.push([from+end,from+i+1,q]);end=-1;}
  }
  return out;
}
const _curves={};
function loadCurve(name){
  return _curves[name]||(_curves[name]=fetch(`curves/${name}.csv`).then(r=>r.text()).then(parseCurve).catch(e=>{delete _curves[name];throw e;}));
}
// Years cal BP as calendar years. There is no year 0
function calYear(bp){const y=Math.round(1950-bp);return y>=1?`${y} ${t('cal_ad')}`:`${1-y} ${t('cal_bc')}`;}
function calRange([a,b]){
  const A=calYear(a),B=calYear(b),era=s=>s.replace(/^\d+ /,'');
  return a===b?A:era(A)===era(B)?`${A.split(' ')[0]}–${B}`:`${A} – ${B}`;
}
const pct=q=>LANG==='es'?(q*100).toFixed(1).replace('.',',')+' %':(q*100).toFixed(1)+'%';
