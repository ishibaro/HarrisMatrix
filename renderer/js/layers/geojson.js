// ── Layers of the map: GeoJSON ─────────────────────────────
// read(bytes) → [{name, props:[[title,value]], pts:[[lat,lon]], lines:[[[lat,lon]]], areas:[[ring,hole…]]}]
// An error thrown with a "why" has its own message, layer_e_<why>, for the user.
function layerError(why,arg){const e=new Error(why);e.why=why;e.arg=arg;return e;}
// Positions [x,y] of a reference system → [lat,lon]. QGIS writes the system in the file when
// it is not WGS 84; the UTM zones of WGS 84 are converted and any other one is refused.
function crsReader(code){
  if(!code||code===4326)return([x,y])=>[y,x];
  if(code>32600&&code<=32660||code>32700&&code<=32760)return([x,y])=>{const p=utmToLatLon(x,y,code%100,code>32700);return[p.lat,p.lon];};
  if(code===3857)return([x,y])=>[Math.atan(Math.sinh(y/6378137))*180/Math.PI,x/6378137*180/Math.PI];
  throw layerError('crs','EPSG:'+code);
}
function newFeature(name,props){return{name:name||'',props,pts:[],lines:[],areas:[]};}
function checkFeature(f){
  const ok=p=>Number.isFinite(p[0])&&Number.isFinite(p[1]);
  const all=[f.pts,...f.lines,...f.areas.flat()];
  if(!all.every(l=>l.every(ok)))throw layerError('bad');
  if(all.some(l=>l.some(p=>Math.abs(p[0])>90.0001||Math.abs(p[1])>360)))throw layerError('range');
  return f;
}
function featureName(props){
  const n=props.map(p=>csvKey(p[0]));
  for(const w of CSV_NAMES.name){const i=n.indexOf(w);if(i>=0&&props[i][1])return props[i][1];}
  return '';
}
function readGeoJSON(bytes){
  let d;try{d=JSON.parse(csvText(bytes).replace(/^\uFEFF/,''));}catch(e){throw layerError('bad');}
  const GEOM=['Point','MultiPoint','LineString','MultiLineString','Polygon','MultiPolygon','GeometryCollection'];
  if(!d||![...GEOM,'Feature','FeatureCollection'].includes(d.type))throw layerError('bad');
  const crs=String(d.crs?.properties?.name||''),m=/EPSG:+(?:[\d.]*:)?(\d+)$/i.exec(crs);
  if(crs&&!m&&!/CRS84$/i.test(crs))throw layerError('crs',crs.slice(0,60));
  const at=crsReader(m&&+m[1]);
  const add=(f,g,deep=0)=>{
    if(!g||deep>8)return;const c=g.coordinates;
    if(g.type==='GeometryCollection')(g.geometries||[]).forEach(x=>add(f,x,deep+1));
    else if(!Array.isArray(c)||!c.length)return;
    else if(g.type==='Point')f.pts.push(at(c));
    else if(g.type==='MultiPoint')c.forEach(p=>f.pts.push(at(p)));
    else if(g.type==='LineString')f.lines.push(c.map(at));
    else if(g.type==='MultiLineString')c.forEach(l=>f.lines.push(l.map(at)));
    else if(g.type==='Polygon')f.areas.push(c.map(r=>r.map(at)));
    else if(g.type==='MultiPolygon')c.forEach(a=>f.areas.push(a.map(r=>r.map(at))));
  };
  const list=d.type==='FeatureCollection'?d.features||[]:d.type==='Feature'?[d]:[{geometry:d}];
  return list.map(x=>{
    const props=Object.entries(x?.properties||{}).filter(([,v])=>v!==null&&v!=='').map(([k,v])=>[k,typeof v==='object'?JSON.stringify(v):String(v)]);
    const f=newFeature(featureName(props),props);
    try{add(f,x?.geometry);}catch(e){throw e.why?e:layerError('bad');}
    return checkFeature(f);
  }).filter(f=>f.pts.length||f.lines.length||f.areas.length);
}
registerModule('layer',{id:'geojson',exts:['geojson','json'],read:readGeoJSON});
