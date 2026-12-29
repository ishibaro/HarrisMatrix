// ── Layers of the map: KML, and KMZ, which is a KML in a zip ──
// Only what is drawn in the file itself: links to other files or to the internet are not
// followed. KML is always in WGS 84. Its colours are not used: each layer has its own.
const KML_MAX=300*1024*1024; // a small file can hold gigabytes of zeros
async function inflate(data){
  const r=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let n=0;
  for(;;){
    const{done,value}=await r.read();if(done)break;
    n+=value.length;if(n>KML_MAX){r.cancel().catch(()=>{});throw layerError('big');}
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
async function kmlFromZip(b){
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let end=b.length-22;
  while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;
  if(end<0)throw layerError('bad');
  let at=v.getUint32(end+16,true),found=null;
  for(let n=v.getUint16(end+10,true);n--;){
    if(v.getUint32(at,true)!==0x02014b50)break;
    const nl=v.getUint16(at+28,true),name=new TextDecoder().decode(b.subarray(at+46,at+46+nl));
    if(/\.kml$/i.test(name)&&(!found||/^doc\.kml$/i.test(name)))found={how:v.getUint16(at+10,true),size:v.getUint32(at+20,true),pos:v.getUint32(at+42,true)};
    at+=46+nl+v.getUint16(at+30,true)+v.getUint16(at+32,true);
  }
  if(!found)throw layerError('bad');
  const p=found.pos+30+v.getUint16(found.pos+26,true)+v.getUint16(found.pos+28,true),data=b.subarray(p,p+found.size);
  if(found.how===0)return data;
  if(found.how!==8)throw layerError('bad');
  return inflate(data);
}
async function readKML(bytes){
  if(bytes[0]===0x50&&bytes[1]===0x4B)try{bytes=await kmlFromZip(bytes);}catch(e){throw e.why?e:layerError('bad');}
  const doc=new DOMParser().parseFromString(csvText(bytes).replace(/^\uFEFF/,''),'text/xml');
  if(doc.querySelector('parsererror')||doc.documentElement.localName!=='kml')throw layerError('bad');
  const all=(e,n)=>[...e.getElementsByTagNameNS('*',n)],kid=(e,n)=>[...e.children].find(c=>c.localName===n)?.textContent.trim()||'';
  const list=(s,sep)=>s.trim().split(/\s+/).filter(Boolean).map(c=>c.split(sep)).map(c=>[parseFloat(c[1]),parseFloat(c[0])]);
  const ring=e=>e?list(all(e,'coordinates')[0]?.textContent||'',','):[];
  // descriptions are often HTML: only their text is kept
  const plain=s=>/<\w/.test(s)?new DOMParser().parseFromString(s.replace(/<(br|\/p|\/tr|\/td|\/th|\/div|\/li)\b/gi,' <$1'),'text/html').body.textContent.replace(/\s+/g,' ').trim():s;
  return all(doc,'Placemark').map(m=>{
    const props=[],desc=plain(kid(m,'description')).slice(0,600);
    if(desc)props.push([LANG==='es'?'Descripción':'Description',desc]);
    all(m,'Data').forEach(d=>{const v=kid(d,'value');if(v)props.push([kid(d,'displayName')||d.getAttribute('name')||'',v]);});
    all(m,'SimpleData').forEach(d=>{const v=d.textContent.trim();if(v)props.push([d.getAttribute('name')||'',v]);});
    const f=newFeature(kid(m,'name'),props);
    all(m,'Point').forEach(g=>f.pts.push(...ring(g).slice(0,1)));
    all(m,'LineString').forEach(g=>f.lines.push(ring(g)));
    all(m,'LinearRing').filter(g=>!/BoundaryIs$/.test(g.parentNode.localName)).forEach(g=>f.lines.push(ring(g)));
    all(m,'Track').forEach(g=>f.lines.push(all(g,'coord').flatMap(c=>{const[x,y]=c.textContent.trim().split(/\s+/).map(parseFloat);return[[y,x]];})));
    all(m,'Polygon').forEach(g=>f.areas.push([...all(g,'outerBoundaryIs'),...all(g,'innerBoundaryIs')].map(ring).filter(r=>r.length>2)));
    f.lines=f.lines.filter(l=>l.length>1);f.areas=f.areas.filter(a=>a.length);
    return checkFeature(f);
  }).filter(f=>f.pts.length||f.lines.length||f.areas.length);
}
registerModule('layer',{id:'kml',exts:['kml','kmz'],read:readKML});
