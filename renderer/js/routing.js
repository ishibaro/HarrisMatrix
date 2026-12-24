// ── Routing: the lines of the matrix ───────────────────────
// Pure geometry: it knows nothing about the project or the DOM. Rules:
//  · Units above exactly the same units share one line (a "net"). Two nets never
//    share a stretch of line, so what looks joined is really related. The only
//    exception: a net that ends in a single unit may join the line that already
//    goes down to it, just above the unit.
//  · Between two rows every net has a horizontal bar in its own lane; the space
//    between rows grows with the number of lanes.
//  · A relationship that skips rows goes down through the gaps between units.
//  · Where unrelated lines cross, the horizontal one is interrupted.
const RT={half:38,side:10,step:7,port:9,lane:8,top:14,bottom:26,cut:4};

// rows: [[id]] by level · cx: Map id→x · isCut: id→bool · edges: [{a,b}] (a above b)
// contemp: [{a,b}] same row · size: {NH,VGAP,y0,arrow}
function routeMatrix({rows,cx,isCut,edges,contemp,size}){
  const{NH,VGAP,y0,arrow}=size,n=rows.length,lvl=new Map();
  rows.forEach((r,l)=>r.forEach(id=>lvl.set(id,l)));
  const kids=new Map();
  edges.forEach(e=>{if(!(lvl.get(e.a)<lvl.get(e.b)))return;if(!kids.has(e.a))kids.set(e.a,new Set());kids.get(e.a).add(e.b);});
  const chans=[],through=rows.map(()=>[]); // through[l]: lines that cross row l between units
  const near=(a,b,d)=>Math.abs(a-b)<d;

  for(let l=0;l<n;l++){
    // 1. nets of this channel
    const by=new Map();
    const put=(s,S)=>{const k=[...S].sort().join('|');let N=by.get(k);if(!N)by.set(k,N={S,stems:[],drops:[],port:new Map(),lane:0});N.stems.push(s);s.net=N;};
    rows[l].forEach(id=>{if(kids.has(id))put({x:cx.get(id),id},kids.get(id));});
    through[l].forEach(d=>put(d,d.S));
    const nets=[...by.values()];
    const stems=nets.flatMap(N=>N.stems.map(s=>({x:s.x,N})));
    const next=l+1<n?rows[l+1].map(id=>cx.get(id)).sort((a,b)=>a-b):[];

    // 2. where long relationships cross the next row
    nets.forEach(N=>{
      const far=[...N.S].filter(c=>lvl.get(c)>l+1);if(!far.length)return;
      const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,from=mean(N.stems.map(s=>s.x)),to=mean(far.map(c=>cx.get(c)));
      const cand=[],m=RT.half+RT.side,used=through[l+1],k=used.length+2;
      const gap=(a,b)=>{ // free stretch of the row
        [from,to].forEach(v=>{if(v>=a&&v<=b)cand.push(v);});
        if(a===-Infinity)for(let i=0;i<k;i++)cand.push(b-i*RT.step);
        else if(b===Infinity)for(let i=0;i<k;i++)cand.push(a+i*RT.step);
        else for(let v=a,i=0;v<=b+0.01&&i<400;v+=RT.step,i++)cand.push(v);
      };
      if(!next.length)cand.push(from);
      else{gap(-Infinity,next[0]-m);for(let i=1;i<next.length;i++)gap(next[i-1]+m,next[i]-m);gap(next[next.length-1]+m,Infinity);}
      let best=null,bc=Infinity;
      cand.forEach(x=>{
        if(used.some(d=>near(d.x,x,RT.step-0.1)))return;
        const c=Math.abs(x-from)+Math.abs(x-to)+(x===from?0:12)+(stems.some(s=>s.N!==N&&near(s.x,x,4))?40:0);
        if(c<bc){bc=c;best=x;}
      });
      const d={x:best,S:new Set(far)};used.push(d);N.thru=d;N.drops.push({x:best});
    });

    // 3. where each net enters the units of the next row
    (rows[l+1]||[]).forEach(c=>{
      const ins=nets.filter(N=>N.S.has(c));if(!ins.length)return;
      const x0=cx.get(c),taken=[];
      const free=(want,N)=>{
        for(let i=0;i<=56;i++){const o=(i%2?1:-1)*Math.ceil(i/2),x=want+o;
          if(Math.abs(x-x0)<=RT.half-10&&!taken.some(v=>near(v,x,RT.step))&&!stems.some(s=>s.N!==N&&near(s.x,x,4)))return x;}
        return want;
      };
      const set=(N,x)=>{N.port.set(c,x);N.drops.push({x,c});if(!taken.includes(x))taken.push(x);};
      const one=ins.find(N=>N.S.size===1),many=ins.filter(N=>N!==one);
      const st=one&&one.stems.filter(s=>near(s.x,x0,RT.port+1)).sort((a,b)=>Math.abs(a.x-x0)-Math.abs(b.x-x0))[0];
      if(st)set(one,st.x);
      const mid=N=>N.stems.reduce((s,v)=>s+v.x,0)/N.stems.length;
      many.sort((a,b)=>mid(a)-mid(b));
      const w=many.length+(st?1:0);
      many.forEach((N,i)=>{
        let o=(i-(many.length-1)/2)*RT.port;
        if(st)o=(i<many.length/2?i-Math.ceil(many.length/2):i-Math.ceil(many.length/2)+1)*RT.port;
        set(N,free(x0+(w===1?0:o),N));
      });
      if(one&&!st){
        if(many.length){const m1=mid(one),N=many.reduce((a,b)=>Math.abs(b.port.get(c)-m1)<Math.abs(a.port.get(c)-m1)?b:a);one.joins=N;set(one,N.port.get(c));}
        else set(one,free(x0,one));
      }
    });

    // 4. lanes: fewest crossings first, then as few lanes as possible
    nets.forEach(N=>{const xs=[...N.stems,...N.drops].map(v=>v.x);N.L=Math.min(...xs);N.R=Math.max(...xs);N.flat=N.R-N.L<0.5;});
    const bars=nets.filter(N=>!N.flat).sort((a,b)=>a.L-b.L||a.R-b.R);
    const cost=new Map();
    const above=(A,B)=>{ // price of drawing the bar of A over the bar of B
      let m=cost.get(A);if(!m)cost.set(A,m=new Map());
      if(m.has(B))return m.get(B);
      let c=0;
      if(A.R>B.L-RT.lane&&B.R>A.L-RT.lane){
        B.stems.forEach(s=>{if(s.x>A.L&&s.x<A.R)c++;if(A.drops.some(d=>near(d.x,s.x,3)))c+=1000;});
        A.drops.forEach(d=>{if(d.x>B.L&&d.x<B.R)c++;});
        if(A.joins===B)c+=1000;
      }
      m.set(B,c);return c;
    };
    const ord=[];
    const place=N=>{
      let c=0;ord.forEach(o=>{c+=above(N,o);});
      let bi=0,bc=c;
      for(let i=0;i<ord.length;i++){c+=above(ord[i],N)-above(N,ord[i]);if(c<bc){bc=c;bi=i+1;}}
      ord.splice(bi,0,N);
    };
    bars.forEach(place);
    for(let k=0;k<2;k++)bars.forEach(N=>{ord.splice(ord.indexOf(N),1);place(N);});
    let lanes=0;
    ord.forEach((N,i)=>{let v=0;for(let j=0;j<i;j++){const o=ord[j];if(o.R>N.L-RT.lane&&N.R>o.L-RT.lane)v=Math.max(v,o.lane+1);}N.lane=v;lanes=Math.max(lanes,v+1);});

    // 5. contemporary units with others in between: the line goes under the row
    const arcs=[];
    contemp.forEach(e=>{
      if(lvl.get(e.a)!==l||lvl.get(e.b)!==l)return;
      const L=Math.min(cx.get(e.a),cx.get(e.b)),R=Math.max(cx.get(e.a),cx.get(e.b));
      if(!rows[l].some(id=>cx.get(id)>L+1&&cx.get(id)<R-1))return;
      let k=0;while(arcs.some(a=>a.k===k&&a.R>L&&a.L<R))k++;
      arcs.push({L,R,k,e});
    });
    const under=arcs.reduce((m,a)=>Math.max(m,a.k+1),0);
    chans.push({nets,lanes,arcs,under});
  }

  // 6. heights
  const ys=[];let y=y0;
  chans.forEach((C,l)=>{
    ys.push(y);const bot=y+NH,pad=RT.top+C.under*RT.step,span=Math.max(0,C.lanes-1)*RT.lane;
    const first=Math.max(pad,Math.round((VGAP-span)*0.42));
    C.nets.forEach(N=>{N.y=bot+first+N.lane*RT.lane;});
    C.arcs.forEach(a=>{a.y=bot+RT.top-3+a.k*RT.step;});
    y=bot+(l<n-1?Math.max(VGAP,first+span+RT.bottom):C.under?pad:0);
  });

  // 7. drawing
  const out={ys,bottom:y,lines:[],arrows:[],dashes:[],routes:[],left:Infinity,right:-Infinity};
  const exit=(s,l)=>ys[l]+NH+(s.id===undefined?1.5:isCut(s.id)?5:0); // 1.5: do not draw the joint twice
  const enter=(c,l)=>ys[l]-(isCut(c)?5:0);
  chans.forEach((C,l)=>{
    const vert=[];
    C.nets.forEach(N=>{
      if(N.flat){vert.push({x:N.L,a:-Infinity,b:Infinity,N});return;}
      N.stems.forEach(s=>vert.push({x:s.x,a:-Infinity,b:N.y,N}));
      N.drops.forEach(d=>vert.push({x:d.x,a:N.y,b:Infinity,N}));
    });
    const drawn=new Set(); // two nets joined at a unit draw the last stretch once
    [...C.nets].sort((a,b)=>a.y-b.y).forEach(N=>{
      out.left=Math.min(out.left,N.L);out.right=Math.max(out.right,N.R);
      let d='';
      if(!N.flat){
        N.stems.forEach(s=>{d+=`M${s.x} ${exit(s,l)}V${N.y}`;});
        const own=[...N.stems,...N.drops];let from=N.L;
        [...new Set(vert.filter(v=>v.N!==N&&v.x>N.L+1&&v.x<N.R-1&&v.a<N.y&&v.b>N.y&&!own.some(o=>near(o.x,v.x,RT.cut))).map(v=>v.x))].sort((a,b)=>a-b)
          .forEach(x=>{if(x-RT.cut>from)d+=`M${from} ${N.y}H${x-RT.cut}`;from=x+RT.cut;});
        if(N.R>from)d+=`M${from} ${N.y}H${N.R}`;
      }
      N.drops.forEach(p=>{
        const a=N.flat?exit(N.stems[0],l):N.y;
        if(p.c===undefined){d+=`M${p.x} ${a}V${ys[l+1]+NH}`;return;}
        const k=p.c+'@'+p.x;if(drawn.has(k))return;drawn.add(k);
        out.arrows.push(`M${p.x} ${a}V${enter(p.c,l+1)-arrow}`);
      });
      if(d)out.lines.push(d);
    });
    C.arcs.forEach(a=>{
      const c=ys[l]+NH/2,x1=a.L+RT.half+6,x2=a.R-RT.half-6;
      out.dashes.push(`M${a.L+RT.half} ${c}H${x1}V${a.y}H${x2}V${c}H${a.R-RT.half}`);
    });
  });
  // one full path per relationship, to highlight it
  kids.forEach((S,a)=>S.forEach(b=>{
    let l=lvl.get(a),s=chans[l].nets.flatMap(N=>N.stems).find(q=>q.id===a),d=`M${s.x} ${exit(s,l)}`;
    for(;;){
      const N=s.net;if(!N.flat)d+=`V${N.y}`;
      if(lvl.get(b)===l+1){d+=`H${N.port.get(b)}V${enter(b,l+1)}`;break;}
      d+=`H${N.thru.x}V${ys[l+1]+NH}`;s=N.thru;l++;
    }
    out.routes.push({a,b,d});
  }));
  out.chans=chans;
  return out;
}
