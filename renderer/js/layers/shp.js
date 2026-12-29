// ── Layers of the map: Shapefile ───────────────────────────
// A shapefile is several files with the same name. The user chooses the .shp and main.js
// adds the ones beside it in o.side: dbf (data), prj (coordinate system), cpg (encoding).
function prjCode(wkt){
  const w=(wkt||'').trim();if(!w)return 0; // none: taken as WGS 84, and the range is checked
  const own=/(?:AUTHORITY\["EPSG",\s*"?|ID\["EPSG",\s*)(\d+)"?\]\s*\]\s*$/i.exec(w);if(own)return +own[1];
  const name=(/^\w+\["([^"]*)"/.exec(w)||[,''])[1],n=name.toLowerCase().replace(/[^a-z0-9]/g,'');
  if(/^GEOG/i.test(w)&&/^(gcs)?(wgs84|wgs1984)$/.test(n))return 4326;
  const u=/^wgs(?:19)?84utmzone(\d{1,2})([ns])$/.exec(n);if(u)return(u[2]==='s'?32700:32600)+ +u[1];
  if(/^wgs(19)?84(pseudomercator|webmercatorauxiliarysphere)$/.test(n))return 3857;
  throw layerError('crs',name.slice(0,60)||'?');
}
function readDBF(b,cpg){
  if(!b||b.length<33)return null;
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),n=v.getUint32(4,true),head=v.getUint16(8,true),size=v.getUint16(10,true),cols=[];
  const utf=/utf-?8|65001/i.test(cpg||''),strict=new TextDecoder('utf-8',{fatal:true}),loose=new TextDecoder('utf-8'),west=new TextDecoder('windows-1252');
  // without a .cpg, or with another code page, UTF-8 is tried first
  const text=x=>{if(utf)return loose.decode(x);try{return strict.decode(x);}catch(e){return west.decode(x);}};
  for(let p=32,at=1;p+32<=head&&b[p]!==13;p+=32){
    const raw=b.subarray(p,p+11),z=raw.indexOf(0);
    cols.push({name:text(z<0?raw:raw.subarray(0,z)),type:String.fromCharCode(b[p+11]),at,len:b[p+16]});at+=b[p+16];
  }
  return i=>{
    const o=head+i*size;if(i>=n||o+size>b.length)return[];
    return cols.map(c=>{
      let s=text(b.subarray(o+c.at,o+c.at+c.len)).replace(/\0/g,'').trim();
      if(/^\*+$/.test(s))s='';
      else if(c.type==='D'&&/^\d{8}$/.test(s))s=`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6)}`;
      else if(/[NF]/.test(c.type)&&/^-?\d+\.\d+$/.test(s))s=s.replace(/\.?0+$/,'');
      return[c.name,s];
    }).filter(x=>x[1]&&x[1]!=='?');
  };
}
// Rings of a record → areas: outer rings run clockwise, and each hole goes with the
// outer ring around it
function ringsToAreas(rings){
  const turn=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+(q[0]-p[0])*(q[1]+p[1]);},0);
  const inside=(p,r)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>p[1]!==r[j][1]>p[1]&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0])k=!k;return k;};
  const outer=rings.filter(r=>turn(r)>=0).map(r=>[r]);
  rings.filter(r=>turn(r)<0).forEach(h=>{const o=outer.find(a=>inside(h[0],a[0]));if(o)o.push(h);else outer.push([h]);});
  return outer;
}
function readSHP(b,o={}){
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),side=o.side||{},txt=x=>x?csvText(x):'';
  if(b.length<100||v.getInt32(0)!==9994)throw layerError('bad');
  const at=crsReader(prjCode(txt(side.prj))),row=readDBF(side.dbf,txt(side.cpg)),out=[];
  const end=Math.min(b.length,v.getInt32(24)*2);
  try{
    for(let p=100,i=0;p+12<=end;i++){
      const len=v.getInt32(p+4)*2,s=p+8,type=v.getInt32(s,true)%10,xy=q=>[v.getFloat64(q,true),v.getFloat64(q+8,true)];
      const fits=n=>{if(n>len)throw layerError('bad');}; // what a record says it has must be inside it
      fits(4);
      p=s+len;
      if(![1,3,5,8].includes(type))continue; // no geometry, or 3D surfaces
      const props=row?row(i):[],f=newFeature(featureName(props),props);
      if(type===1){fits(20);f.pts.push(at(xy(s+4)));}
      else if(type===8){const n=v.getInt32(s+36,true);fits(40+16*n);for(let k=0;k<n;k++)f.pts.push(at(xy(s+40+16*k)));}
      else{
        const np=v.getInt32(s+36,true),n=v.getInt32(s+40,true),q=s+44+4*np,parts=[];
        fits(44+4*np+16*n);
        for(let k=0;k<np;k++){
          const a=v.getInt32(s+44+4*k,true),z=k+1<np?v.getInt32(s+48+4*k,true):n,l=[];
          if(a<0||z<a||z>n)throw layerError('bad'); // parts never overlap
          for(let j=a;j<z;j++)l.push(xy(q+16*j));
          if(l.length>1)parts.push(l);
        }
        if(type===3)f.lines=parts.map(l=>l.map(at));else f.areas=ringsToAreas(parts).map(a=>a.map(r=>r.map(at)));
      }
      if(f.pts.length||f.lines.length||f.areas.length)out.push(checkFeature(f));
    }
  }catch(e){throw e.why?e:layerError('bad');}
  return out;
}
registerModule('layer',{id:'shp',exts:['shp'],read:readSHP});
