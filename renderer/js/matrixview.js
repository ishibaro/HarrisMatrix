// ── Matrix viewport: pan and zoom ──────────────────────────
// The matrix is drawn once; moving around only changes the transform of the
// <g id="mat-g"> group. Each section remembers its own view. While the user has
// not moved it ("auto"), the view keeps fitting the whole matrix.
const MV_MAX=4,MV_FAR=0.55,MV_TINY=0.3;
const matViews={};
let matCur=null,matRO=null;

function mvState(){return matViews[activeSecId]||(matViews[activeSecId]={k:1,x:0,y:0,auto:true});}

function matViewHTML(r){
  const b=(fn,ic,tx)=>`<button class="icon sm" onclick="${fn}" title="${tx}" aria-label="${tx}"><i class="ti ti-${ic}"></i></button>`;
  return `<div id="mat-vp" class="mat-vp" tabindex="0" aria-label="${t('mv_hint')}">
    <svg id="matrix-svg" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><g id="mat-g">${r.content}</g></svg>
    <svg id="mat-mini" class="mat-mini" aria-hidden="true"></svg>
    <div class="mat-ctl">
      ${b('mvZoomBy(1/1.25)','minus',t('mv_out'))}
      <button class="sm mat-pct" id="mat-pct" onclick="mvSet100()" title="${t('mv_100')}">100%</button>
      ${b('mvZoomBy(1.25)','plus',t('mv_in'))}
      ${b('mvFit()','arrows-maximize',t('mv_fit'))}
    </div>
  </div>`;
}

// When the whole matrix is so small that labels are hidden, their column on the
// right is left out of the fit, so the drawing itself can be larger.
function mvFitScale(){
  const{vp,W,H,LA}=matCur,k=Math.min(vp.clientWidth/W,vp.clientHeight/H);
  return k<MV_TINY?Math.max(k,Math.min(MV_TINY-0.001,vp.clientWidth/(W-LA+20),vp.clientHeight/H)):k;
}
function mvWide(k){return k<MV_TINY?matCur.W-matCur.LA+20:matCur.W;}
function mvMin(){return Math.min(0.1,mvFitScale());}

function mvApply(){
  if(!matCur)return;
  const{vp,g,W,H,mini}=matCur,s=mvState(),vw=vp.clientWidth,vh=vp.clientHeight;
  if(!vw||!vh)return;
  if(s.auto){s.k=Math.min(1,mvFitScale());s.x=(vw-mvWide(s.k)*s.k)/2;s.y=(vh-H*s.k)/2;}
  // always keep a piece of the drawing on screen, so it cannot get lost
  const m=60;
  s.x=Math.min(vw-m,Math.max(m-W*s.k,s.x));s.y=Math.min(vh-m,Math.max(m-H*s.k,s.y));
  g.setAttribute('transform',`translate(${s.x} ${s.y}) scale(${s.k})`);
  // graph paper of the "Estratos" style moves with the drawing
  let gs=10*s.k;while(gs<6)gs*=5;while(gs>24)gs/=2;
  vp.style.setProperty('--gx',s.x+'px');vp.style.setProperty('--gy',s.y+'px');vp.style.setProperty('--g',gs+'px');
  g.classList.toggle('mv-far',s.k<MV_FAR);
  g.classList.toggle('mv-tiny',s.k<MV_TINY);
  document.getElementById('mat-pct').textContent=Math.round(s.k*100)+'%';
  const fits=s.x>=-1&&s.y>=-1&&s.x+mvWide(s.k)*s.k<=vw+1&&s.y+H*s.k<=vh+1;
  mini.style.display=fits?'none':'block';
  if(!fits){
    const f=document.getElementById('mat-mini-f'),x0=Math.max(0,-s.x/s.k),y0=Math.max(0,-s.y/s.k);
    f.setAttribute('x',x0);f.setAttribute('y',y0);
    f.setAttribute('width',Math.max(0,Math.min(W,(vw-s.x)/s.k)-x0));f.setAttribute('height',Math.max(0,Math.min(H,(vh-s.y)/s.k)-y0));
  }
}
function mvZoomAt(factor,px,py){
  const s=mvState(),k=Math.min(MV_MAX,Math.max(mvMin(),s.k*factor));
  s.x=px-(px-s.x)*k/s.k;s.y=py-(py-s.y)*k/s.k;s.k=k;s.auto=false;mvApply();
}
function mvZoomBy(f){if(matCur)mvZoomAt(f,matCur.vp.clientWidth/2,matCur.vp.clientHeight/2);}
function mvSet100(){if(matCur)mvZoomBy(1/mvState().k);}
function mvFit(){if(matCur){mvState().auto=true;mvApply();}}
function mvPan(dx,dy){const s=mvState();s.x+=dx;s.y+=dy;s.auto=false;mvApply();}

function initMatrixView(r){
  if(matRO){matRO.disconnect();matRO=null;}
  matCur=null;
  const vp=document.getElementById('mat-vp');if(!vp||!r)return;
  const mini=document.getElementById('mat-mini');
  matCur={vp,g:document.getElementById('mat-g'),mini,W:r.W,H:r.H,LA:r.LA};

  // overview map
  const ms=Math.min(170/r.W,130/r.H);
  mini.setAttribute('viewBox',`0 0 ${r.W} ${r.H}`);
  mini.setAttribute('width',Math.max(24,r.W*ms));mini.setAttribute('height',Math.max(24,r.H*ms));
  let nodes='';r.pos.forEach(q=>{nodes+=`<rect x="${q.x}" y="${q.y}" width="${NW}" height="${NH}"/>`;});
  mini.innerHTML=`<g class="mm-n">${nodes}</g><rect id="mat-mini-f" class="mm-f"/>`;
  const jump=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(mini.getScreenCTM().inverse()),s=mvState();
    s.x=vp.clientWidth/2-p.x*s.k;s.y=vp.clientHeight/2-p.y*s.k;s.auto=false;mvApply();
  };
  mini.addEventListener('pointerdown',e=>{e.stopPropagation();mini.setPointerCapture(e.pointerId);jump(e);});
  mini.addEventListener('pointermove',e=>{if(e.buttons&1)jump(e);});

  // wheel or pinch zooms at the pointer; Shift+wheel moves sideways
  vp.addEventListener('wheel',e=>{
    e.preventDefault();
    const u=e.deltaMode===1?16:e.deltaMode===2?vp.clientHeight:1;
    if(e.shiftKey){mvPan(-(e.deltaX||e.deltaY)*u,0);return;}
    const b=vp.getBoundingClientRect(),d=Math.max(-120,Math.min(120,e.deltaY*u));
    mvZoomAt(Math.exp(-d*(e.ctrlKey?0.01:0.0018)),e.clientX-b.left,e.clientY-b.top);
  },{passive:false});

  // drag from anywhere, units included: under 4 px it is still a click
  let start=null,moved=false;const touch=new Map();
  vp.addEventListener('pointerdown',e=>{
    if(e.target.closest('.mat-ctl')||(e.button!==0&&e.button!==1))return;
    if(e.button===1)e.preventDefault();
    touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touch.size===1){start={x:e.clientX,y:e.clientY};moved=false;}
  });
  vp.addEventListener('pointermove',e=>{
    const last=touch.get(e.pointerId);if(!last||!start)return;
    if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<4)return;
    if(!moved){moved=true;vp.classList.add('dragging');}
    if(!vp.hasPointerCapture(e.pointerId))vp.setPointerCapture(e.pointerId);
    if(touch.size===2){
      const o=[...touch.entries()].find(([id])=>id!==e.pointerId)[1],b=vp.getBoundingClientRect();
      const d0=Math.hypot(last.x-o.x,last.y-o.y),d1=Math.hypot(e.clientX-o.x,e.clientY-o.y);
      if(d0>0)mvZoomAt(d1/d0,(e.clientX+o.x)/2-b.left,(e.clientY+o.y)/2-b.top);
      mvPan((e.clientX-last.x)/2,(e.clientY-last.y)/2);
    }else mvPan(e.clientX-last.x,e.clientY-last.y);
    touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
  });
  const end=e=>{touch.delete(e.pointerId);if(!touch.size){start=null;vp.classList.remove('dragging');}};
  vp.addEventListener('pointerup',end);vp.addEventListener('pointercancel',end);
  vp.addEventListener('pointerleave',e=>{if(!vp.hasPointerCapture(e.pointerId))end(e);});
  vp.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false;}},true);
  vp.addEventListener('dblclick',e=>{if(!e.target.closest('.mat-ctl,.mat-mini,[onclick]'))mvFit();});

  vp.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const a={'+':()=>mvZoomBy(1.25),'=':()=>mvZoomBy(1.25),'-':()=>mvZoomBy(1/1.25),'0':mvFit,'1':mvSet100,
      ArrowLeft:()=>mvPan(60,0),ArrowRight:()=>mvPan(-60,0),ArrowUp:()=>mvPan(0,60),ArrowDown:()=>mvPan(0,-60)}[e.key];
    if(a){e.preventDefault();a();}
  });
  matRO=new ResizeObserver(mvApply);matRO.observe(vp);
  mvApply();
}
