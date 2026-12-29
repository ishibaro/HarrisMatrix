// ── Points from a CSV: reading ─────────────────────────────
// Pure functions: text in, data out. The dialog and the map are in maplayers.js.

// Excel saves CSV files in several encodings; UTF-8 is tried first
function csvText(bytes){
  if(bytes[0]===0xFF&&bytes[1]===0xFE)return new TextDecoder('utf-16le').decode(bytes);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch(e){return new TextDecoder('windows-1252').decode(bytes);}
}
// → {head:[…], rows:[[…]], from: number of the first row, as a spreadsheet shows it}. The separator is the one that appears most outside quotes
// in the first line: comma, semicolon or tab.
function parseCSV(text){
  let s=text.replace(/^\uFEFF/,''),sep=null;
  const own=/^sep=(.)\r?\n/i.exec(s);if(own){sep=own[1];s=s.slice(own[0].length);}
  s=s.replace(/^(\s*\r?\n)+/,'');
  if(!sep){
    const n={',':0,';':0,'\t':0};let q=false;
    for(const c of s){if(c==='"')q=!q;else if(!q){if(c==='\n')break;if(c in n)n[c]++;}}
    sep=Object.keys(n).reduce((a,b)=>n[b]>n[a]?b:a);
  }
  const rows=[];let row=[],cell='',q=false;
  const endRow=()=>{row.push(cell.trim());cell='';if(row.some(Boolean))rows.push(row);row=[];};
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(q){if(c!=='"')cell+=c;else if(s[i+1]==='"'){cell+='"';i++;}else q=false;}
    else if(c==='"'&&!cell.trim()){q=true;cell='';}
    else if(c===sep){row.push(cell.trim());cell='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;endRow();}
    else cell+=c;
  }
  if(cell||row.length)endRow();
  if(!rows.length)return{head:[],rows:[],from:1};
  const width=rows.reduce((m,r)=>Math.max(m,r.length),0),col=i=>`${LANG==='es'?'Columna':'Column'} ${i+1}`;
  // without a line of titles, the first one already has the coordinates
  const bare=rows[0].filter(c=>csvNum(c)!==null).length>=2,first=bare?[]:rows.shift();
  return{head:Array.from({length:width},(_,i)=>first[i]||col(i)),rows,from:bare?1:2};
}
// Decimal point or decimal comma. Anything that is not a plain number is null.
function csvNum(v){
  let s=String(v??'').replace(/[\s\u00A0\u202F]/g,'').replace(/^\u2212/,'-');
  if(!/^[+-]?[\d.,]*\d[\d.,]*$/.test(s))return null;
  const dots=s.split('.').length-1,commas=s.split(',').length-1;
  if(dots&&commas){const dec=s.lastIndexOf('.')>s.lastIndexOf(',')?'.':',',th=dec==='.'?',':'.';s=s.split(th).join('').replace(dec,'.');}
  else if(commas===1)s=s.replace(',','.');
  else if(commas>1)s=s.split(',').join('');
  else if(dots>1)s=s.split('.').join('');
  const n=Number(s);return Number.isFinite(n)?n:null;
}
// UTM → latitude and longitude, on WGS 84. Krüger series: error under a millimetre
// inside the zone. Checked against PROJ, the library QGIS uses.
function utmToLatLon(east,north,zone,south){
  const a=6378137,f=1/298.257223563,n=f/(2-f),n2=n*n,n3=n2*n,n4=n3*n;
  const A=a/(1+n)*(1+n2/4+n4/64),k0=.9996,rad=Math.PI/180;
  const b=[n/2-2*n2/3+37*n3/96-n4/360,n2/48+n3/15-437*n4/1440,17*n3/480-37*n4/840,4397*n4/161280];
  const d=[2*n-2*n2/3-2*n3+116*n4/45,7*n2/3-8*n3/5-227*n4/45,56*n3/15-136*n4/35,4279*n4/630];
  const xi=(north-(south?1e7:0))/(k0*A),eta=(east-5e5)/(k0*A);
  let x=xi,e=eta;
  b.forEach((v,i)=>{const j=2*(i+1);x-=v*Math.sin(j*xi)*Math.cosh(j*eta);e-=v*Math.cos(j*xi)*Math.sinh(j*eta);});
  const chi=Math.asin(Math.sin(x)/Math.cosh(e));
  let lat=chi;d.forEach((v,i)=>{lat+=v*Math.sin(2*(i+1)*chi);});
  return{lat:lat/rad,lon:zone*6-183+Math.atan2(Math.sinh(e),Math.cos(x))/rad};
}
// Which column is which, from the titles; UTM or degrees, from the titles and values
const CSV_NAMES={
  name:['nombre','name','sondeo','pozo','cala','unidad','seccion','section','trench','punto','point','sitio','site','etiqueta','label','codigo','code','id'],
  lat:['lat','latitud','latitude','latdec','latitudy','y','coordy','coordenaday','ycoord'],
  lon:['lon','long','lng','longitud','longitude','longdec','longitudex','x','coordx','coordenadax','xcoord'],
  north:['norte','northing','north','utmn','utmnorte','utmy','n','y','coordy','coordenaday','ycoord'],
  east:['este','easting','east','utme','utmeste','utmx','e','x','coordx','coordenadax','xcoord'],
  notes:['notas','notes','nota','descripcion','description','observaciones','comentarios','comments'],
};
const csvKey=s=>String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
function guessCSV(t){
  const h=t.head.map(csvKey),used=k=>CSV_NAMES[k].map(w=>h.indexOf(w)).find(i=>i>=0)??-1;
  const g={name:used('name'),notes:used('notes'),lat:used('lat'),lon:used('lon'),north:used('north'),east:used('east')};
  const big=i=>i>=0&&t.rows.some(r=>Math.abs(csvNum(r[i])??0)>180);
  g.utm=g.north>=0&&g.east>=0&&(g.lat<0||g.lon<0||big(g.north)||big(g.east));
  return g;
}
// opts: {utm, name, a, b, notes, zone, south}: a and b are the columns of latitude and
// longitude, or of north and east. → {points:[{row,name,lat,lon,notes,cells}], bad:[{row,why}]}
function csvPoints(t,o){
  const points=[],bad=[];
  t.rows.forEach((r,i)=>{
    const row=i+t.from,A=r[o.a]??'',B=r[o.b]??'',a=csvNum(A),b=csvNum(B);
    const no=why=>bad.push({row,name:r[o.name]||'',why});
    if(!A&&!B)return no('empty');
    if([A,B].some(v=>/[°º'"′″]|\d\s*[NSEWO]$/i.test(v)))return no(o.utm?'number':'dms');
    if(a===null||b===null)return no('number');
    let lat=a,lon=b;
    if(o.utm){
      if(b<1e5||b>9e5||a<0||a>1e7)return no('utm');
      ({lat,lon}=utmToLatLon(b,a,o.zone,o.south));
    }
    if(Math.abs(lat)>90||Math.abs(lon)>180)return no('range');
    points.push({row,name:r[o.name]||'',lat:+lat.toFixed(7),lon:+lon.toFixed(7),notes:o.notes>=0?r[o.notes]||'':'',cells:r});
  });
  return{points,bad};
}
