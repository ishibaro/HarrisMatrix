// ── Layers of the map: GeoPackage ──────────────────────────
// One file may hold several layers: tables(bytes) lists them and read() takes one, o.table.
async function openGPKG(bytes){
  if(String.fromCharCode(...bytes.subarray(0,15))!=='SQLite format 3')throw layerError('bad');
  // a file open in QGIS, or closed badly, is marked to be read with its journal, which
  // is another file; the mark is removed from this copy, never from the file
  const b=new Uint8Array(bytes);b[18]=b[19]=1;
  const SQL=await getSQL(),db=new SQL.Database(b);
  try{db.exec('SELECT 1 FROM gpkg_contents LIMIT 1');}catch(e){db.close();throw layerError('bad');}
  return db;
}
// A layer is a normal table, or a view. Not a virtual table, which runs parts of SQLite that
// the app does not need, nor a view with WITH, which can go on for ever.
function checkTable(db,name){
  const all=db.exec('SELECT type,name,sql FROM sqlite_master')[0]?.values||[],x=all.find(r=>(r[0]==='table'||r[0]==='view')&&r[1]===name);
  if(!x)throw layerError('table',name||'?');
  if(x[0]==='table'?/^\s*CREATE\s+VIRTUAL/i.test(x[2]):all.some(r=>r[0]==='view'&&/\bWITH\b/i.test(r[2])))throw layerError('bad');
}
const sqlName=n=>'"'+String(n).replace(/"/g,'""')+'"';
async function gpkgTables(bytes){
  const db=await openGPKG(bytes);
  try{
    return(db.exec("SELECT c.table_name,c.identifier,g.geometry_type_name FROM gpkg_contents c JOIN gpkg_geometry_columns g ON g.table_name=c.table_name WHERE c.data_type='features' ORDER BY c.rowid")[0]?.values||[])
      .map(([table,name,type])=>(checkTable(db,table),{table,name:name||table,kinds:/POLYGON/i.test(type)?['areas']:/LINESTRING/i.test(type)?['lines']:/POINT/i.test(type)?['pts']:['areas','lines','pts'],count:db.exec(`SELECT count(*) FROM ${sqlName(table)}`)[0].values[0][0]}));
  }catch(e){throw layerError('bad');}finally{db.close();}
}
function wkbInto(f,b,start,at){
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let p=start;
  const geom=deep=>{
    const le=v.getUint8(p)===1;p++;let type=v.getUint32(p,le);p+=4;
    let dim=2;
    if(type&0x80000000)dim++;if(type&0x40000000)dim++;if(type&0x20000000)p+=4; // as PostGIS writes it
    type&=0x0fffffff;const k=Math.floor(type/1000);type%=1000;if(k===1||k===2)dim=3;else if(k===3)dim=4;
    const n=()=>{const x=v.getUint32(p,le);p+=4;return x;};
    const xy=()=>{const c=[v.getFloat64(p,le),v.getFloat64(p+8,le)];p+=8*dim;return c;};
    const line=()=>{const l=[];for(let i=n();i--;)l.push(at(xy()));return l;};
    if(type===1){const c=xy();if(!Number.isNaN(c[0]))f.pts.push(at(c));} // NaN: empty point
    else if(type===2){const l=line();if(l.length>1)f.lines.push(l);}
    else if(type===3){const a=[];for(let i=n();i--;)a.push(line());if(a.length&&a[0].length)f.areas.push(a);}
    else if(type>=4&&type<=7&&deep<8)for(let i=n();i--;)geom(deep+1);
    else throw layerError('curve');
  };
  geom(0);
}
async function readGPKG(bytes,o={}){
  const db=await openGPKG(bytes);let st=null;
  try{
    const g=db.exec('SELECT g.column_name,s.organization,s.organization_coordsys_id,s.srs_name FROM gpkg_geometry_columns g LEFT JOIN gpkg_spatial_ref_sys s ON s.srs_id=g.srs_id WHERE g.table_name=?',[o.table||''])[0]?.values[0];
    if(!g)throw layerError('table',o.table||'?');
    checkTable(db,o.table);
    const[col,org,code,srs]=g;
    if(code>0&&!/^epsg$/i.test(org||''))throw layerError('crs',srs||org);
    const at=crsReader(code>0?code:0),out=[];
    st=db.prepare(`SELECT * FROM ${sqlName(o.table)}`);
    while(st.step()){
      const r=st.getAsObject(),b=r[col];
      if(!(b instanceof Uint8Array)||b.length<13||b[0]!==0x47||b[1]!==0x50)continue;
      const props=Object.entries(r).filter(([k,x])=>k!==col&&x!==null&&x!==''&&!(x instanceof Uint8Array)).map(([k,x])=>[k,String(x)]);
      const f=newFeature(featureName(props),props);
      if(b[3]&16)continue; // empty geometry
      wkbInto(f,b,8+[0,32,48,48,64][b[3]>>1&7],at);
      if(f.pts.length||f.lines.length||f.areas.length)out.push(checkFeature(f));
    }
    return out;
  }catch(e){throw e.why?e:layerError('bad');}
  finally{st?.free();db.close();}
}
registerModule('layer',{id:'gpkg',exts:['gpkg'],read:readGPKG,tables:gpkgTables});
