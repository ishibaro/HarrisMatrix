// ── Importer: ArchEd (.hm) and Bonn / BASP Harris / Stratify (.lst) ──
// Pure functions: bytes in, plain data out. Both return
//   {units:[{name,note,surface}], above:[[upper,lower]], equal:[[…]], contemp:[[…]]}
// where the numbers are positions in `units`.
//
// .hm is a Windows document written by the MFC library ("CArchive"): a tree of
// objects in which every class and every object gets a number the first time it
// appears and is referred to by that number afterwards. There is no public
// description of it; this was worked out from files made with ArchEd.
//   HMCObject       level, column, width of the drawing
//   HMCStratum      object + name, note, width, roundness of the corners (across, down;
//                   both at the maximum = an oval, a "surface"), contemporaries, relations above, relations below
//   HMCComposite    stratum + the names it groups ("equal to") and the note of each one
//   HMCRelation     upper stratum, lower stratum, bends of the line, stretches of the line
//   HMCConRelation  list of contemporary strata
//   HMCSubRelation, HMCDummy   stretches and bends of the lines (only for drawing)
// Each class carries a version. Newer files have version 2 of HMCConRelation (adds its
// label) and of HMCSubRelation (adds a number). An unknown version is an error, never a guess.
class ArchEdError extends Error{}

function readArchEdHM(bytes){
  const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
  let p=0;
  const need=n=>{if(p+n>b.length)throw new ArchEdError('short');};
  const u8=()=>{need(1);return b[p++];},u16=()=>{need(2);p+=2;return dv.getUint16(p-2,true);},u32=()=>{need(4);p+=4;return dv.getUint32(p-4,true);},i32=()=>{need(4);p+=4;return dv.getInt32(p-4,true);};
  const count=()=>{const n=u16();const v=n===0xFFFF?u32():n;if(v>b.length)throw new ArchEdError('count');return v;};
  const dec=new TextDecoder('windows-1252');
  const str=()=>{let n=u8();if(n===0xFF){n=u16();if(n===0xFFFF)n=u32();}need(n);p+=n;return dec.decode(b.subarray(p-n,p));};
  const map=[null]; // number → class {cls} or object {type,…}

  // Reads the tag in front of an object: null, a known object, or the class of a new one
  function tag(){
    let w=u16();
    if(w===0xFFFF){
      const ver=u16(),n=u16();need(n);p+=n;const c={cls:dec.decode(b.subarray(p-n,p)),ver};
      if(ver<1||ver>(['HMCConRelation','HMCSubRelation'].includes(c.cls)?2:1))throw new ArchEdError('version '+c.cls+' '+ver);
      map.push(c);return c;
    }
    let big=false,id=w;
    if(w===0x7FFF){id=u32();big=(id&0x80000000)!==0;id=id&0x7FFFFFFF;}else if(w&0x8000){big=true;id=w&0x7FFF;}
    if(big){const c=map[id];if(!c||!c.cls)throw new ArchEdError('class');return c;}
    if(id===0)return{obj:null};
    const o=map[id];if(!o||o.cls)throw new ArchEdError('object');
    return{obj:o};
  }
  const base=name=>{const t=tag();if(t.cls!==name)throw new ArchEdError('base');};
  // Generators instead of recursion: long lines nest thousands of objects deep
  const list=function*(){const n=count(),a=[];for(let i=0;i<n;i++)a.push(yield);return a;};
  const pos=o=>{base('HMCObject');o.y=i32();o.x=i32();o.w=i32();};
  const stratum=function*(o){pos(o);o.name=str();o.note=str();i32();const rx=i32(),ry=i32();o.surface=rx>=0x7FFF&&ry>=0x7FFF;o.con=yield;o.up=yield* list();o.down=yield* list();};
  const READ={
    HMCStratum:stratum,
    HMCComposite:function*(o){base('HMCStratum');yield* stratum(o);const texts=()=>{const n=count(),a=[];for(let i=0;i<n;i++)a.push(str());return a;};o.names=texts();o.notes=texts();},
    HMCRelation:function*(o){o.a=yield;o.b=yield;yield* list();yield* list();},
    HMCSubRelation:function*(o,ver){yield;yield;yield* list();if(ver>1)i32();},
    HMCDummy:function*(o){yield* list();pos(o);},
    HMCConRelation:function*(o,ver){o.members=yield* list();if(ver>1)str();},
  };
  function object(){
    const stack=[];let val;
    const open=()=>{ // returns true when a value is ready
      const t=tag();if('obj' in t){val=t.obj;return true;}
      const f=READ[t.cls];if(!f)throw new ArchEdError('class '+t.cls);
      const o={type:t.cls};map.push(o);stack.push({o,g:f(o,t.ver),new:true});return false;
    };
    let ready=open();
    while(stack.length){
      const s=stack[stack.length-1];
      const r=s.new?s.g.next():ready?s.g.next(val):null;s.new=false;
      if(r.done){val=s.o;stack.pop();ready=true;continue;}
      ready=open();
    }
    return val;
  }

  p=8;const t=tag();if(t.cls!=='CHarrisMatrixDoc')throw new ArchEdError('signature');
  i32();i32();
  for(let k=0;k<2;k++){const n=count();for(let i=0;i<n;i++)i32();} // units and bends per level
  const n=count(),objs=[];for(let i=0;i<n;i++)objs.push(object());
  // What follows (a list of all lines, fonts, page and view options) is not needed.

  const units=[],at=new Map(),above=[],equal=[],contemp=[];
  const strata=map.filter(o=>o&&(o.type==='HMCStratum'||o.type==='HMCComposite'));
  strata.forEach(o=>{
    const names=o.type==='HMCComposite'&&o.names.length?o.names:[o.name],ix=[];
    names.forEach((name,k)=>{ix.push(units.length);units.push({name:name.trim(),note:((o.notes&&o.notes[k])||o.note).trim(),surface:o.surface,level:o.y});});
    at.set(o,ix);if(ix.length>1)equal.push(ix);
  });
  map.forEach(o=>{
    if(!o||o.type!=='HMCRelation')return;
    if(!at.has(o.a)||!at.has(o.b))throw new ArchEdError('relation');
    if(above.length+at.get(o.a).length*at.get(o.b).length>1e6)throw new ArchEdError('count'); // two huge composites in a small file
    at.get(o.a).forEach(i=>at.get(o.b).forEach(j=>above.push([i,j])));
  });
  map.forEach(o=>{if(o&&o.type==='HMCConRelation')contemp.push(o.members.map(m=>{if(!at.has(m))throw new ArchEdError('contemporary');return at.get(m)[0];}));});
  return{units,above,equal,contemp};
}

// .lst is text. After a title and the word "Name", each unit starts at the margin
// ("P      its note") and is followed by indented lines such as "above: Q, B".
// "above: Q" under P means that Q is above P.
function readLST(bytes){
  let txt;
  try{txt=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(e){txt=new TextDecoder('windows-1252').decode(bytes);}
  const lines=txt.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/);
  let k=lines.findIndex(l=>/^\s*name\s*$/i.test(l));k=k<0?3:k+1;
  const raw=[],KEY=/^\s+(above|below|contemporary with|contemporary|equal to|equal)\s*:\s*(.*)$/i,OTHER=/^\s+[^\s:,][^:,]*:(?!:)(\s|$)/;
  let u=null,key='';
  for(;k<lines.length;k++){
    if(/^\*{5}/.test(lines[k]))break; // ArchEd's .txt ends with statistics
    const l=lines[k].replace(/\u001a/g,'').trimEnd();if(!l)continue;
    if(!/^\s/.test(l)){const m=/^(.*?)(?:\s{2,}|\t+)(.*)$/.exec(l);u={name:(m?m[1]:l).trim(),note:m?m[2].trim():'',above:'',below:'',contemporary:'',equal:''};raw.push(u);key='';continue;}
    if(!u)continue;
    const m=KEY.exec(l);
    if(m){key=m[1].toLowerCase().split(' ')[0];u[key]+=','+m[2];}
    else if(OTHER.test(l))key='';
    else if(key)u[key]+=(u[key].endsWith(',')?'':',')+l.trim(); // a long list goes on in the next line
  }
  if(!raw.length||!raw.some(r=>r.above||r.below||r.contemporary||r.equal))throw new ArchEdError('empty');
  const units=[],ix=new Map(),get=n=>{if(!ix.has(n)){ix.set(n,units.length);units.push({name:n,note:''});}return ix.get(n);};
  raw.forEach(r=>{const i=get(r.name);if(r.note)units[i].note=r.note;});
  const seen=new Set(),above=[],eq=[],ct=[],names=s=>s.split(',').map(v=>v.trim()).filter(Boolean);
  const put=(a,b)=>{const q=a+'>'+b;if(!seen.has(q)){seen.add(q);above.push([a,b]);}};
  raw.forEach(r=>{
    const i=get(r.name);
    names(r.above).forEach(n=>put(get(n),i));names(r.below).forEach(n=>put(i,get(n)));
    names(r.equal).forEach(n=>eq.push([i,get(n)]));names(r.contemporary).forEach(n=>ct.push([i,get(n)]));
  });
  const groups=pairs=>{ // [[a,b],[b,c]] → [[a,b,c]]
    const g=new Map();
    pairs.forEach(([a,b])=>{const A=g.get(a)||[a],B=g.get(b)||[b];if(A===B||a===b)return;const m=[...new Set([...A,...B])];m.forEach(v=>g.set(v,m));});
    return[...new Set(g.values())].map(m=>m.sort((a,b)=>a-b));
  };
  return{units,above,equal:groups(eq),contemp:groups(ct)};
}

registerModule('importer',{id:'arched',name:'ArchEd',exts:['hm','lst','txt'],read:(bytes,ext)=>ext==='hm'?readArchEdHM(bytes):readLST(bytes)});
