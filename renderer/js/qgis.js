// ── QGIS project stored inside the exported GeoPackage ─────
// QGIS keeps projects in the table qgis_projects: a .qgs file, zipped, as hexadecimal text.
// qgis/matriz.qgs was written by QGIS (tools/proyecto-qgis.py). Here its marks are filled:
// {{key}} a text of the language, {{rel:…}} and {{comp:…}} a label, {{@…}} a value.
// The layers point to the GeoPackage by its file name, so it has to be the final one.

const CRC_TABLE=Uint32Array.from({length:256},(_,n)=>{for(let k=8;k--;)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n;});
function crc32(b){let c=-1;for(let i=0;i<b.length;i++)c=CRC_TABLE[(c^b[i])&255]^(c>>>8);return ~c>>>0;}

// A .zip with a single file
async function zipOne(name,data){
  const z=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const n=new TextEncoder().encode(name),crc=crc32(data),out=new Uint8Array(30+n.length+z.length+46+n.length+22),v=new DataView(out.buffer);
  // version, flags, method (deflate), time, date (1 Jan 1980), CRC, sizes, name length
  const head=p=>[[0,20],[2,0],[4,8],[6,0],[8,33]].forEach(([o,x])=>v.setUint16(p+o,x,true))||[[10,crc],[14,z.length],[18,data.length]].forEach(([o,x])=>v.setUint32(p+o,x,true))||v.setUint16(p+22,n.length,true);
  v.setUint32(0,0x04034b50,true);head(4);out.set(n,30);out.set(z,30+n.length);
  const c=30+n.length+z.length,e=c+46+n.length;
  v.setUint32(c,0x02014b50,true);v.setUint16(c+4,20,true);head(c+6);out.set(n,c+46);
  v.setUint32(e,0x06054b50,true);v.setUint16(e+8,1,true);v.setUint16(e+10,1,true);v.setUint32(e+12,e-c,true);v.setUint32(e+16,c,true);
  return out;
}

// box: [minx,miny,maxx,maxy] of the points, or null
async function qgisProject(title,file,box){
  const m=box?Math.max((box[2]-box[0])*.25,(box[3]-box[1])*.25,.0005):0,[x0,y0,x1,y1]=box||[-180,-90,180,90];
  const values={title,file,xmin:x0-m,ymin:y0-m,xmax:x1+m,ymax:y1+m};
  const safe=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
  return (await (await fetch('qgis/matriz.qgs')).text()).replace(/\{\{(.+?)\}\}/g,(_,k)=>safe(
    k[0]==='@'?values[k.slice(1)]:k.startsWith('rel:')?relLabel(k.slice(4)):k.startsWith('comp:')?compLabel(k.slice(5),COMPOSICIONES.indexOf(k.slice(5))):t(k)));
}

async function addQgisProject(run,title,file,box){
  const zip=await zipOne('matriz.qgs',new TextEncoder().encode(await qgisProject(title,file,box)));
  let hex='';for(const b of zip)hex+=(b<16?'0':'')+b.toString(16);
  run('CREATE TABLE qgis_projects(name TEXT PRIMARY KEY, metadata BLOB, content BLOB)');
  run('INSERT INTO qgis_projects VALUES(?,?,?)',[t('app_title'),JSON.stringify({last_modified_time:new Date().toISOString().slice(0,19),last_modified_user:''}),hex]);
}
