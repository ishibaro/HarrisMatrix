// ── Modules ────────────────────────────────────────────────
// Each part of the program adds itself here, so a new one needs no changes in
// the others. Kinds so far:
//   importer  {id, name, exts:['hm'], read(bytes, ext) → see importers/arched.js}
//   layer     {id, exts:['kml'], read(bytes,{side,table}) → see layers/geojson.js,
//             tables(bytes) → [{table,name,count,kinds}], if a file may hold several}
//   exporter  {id, name, build(project,options) → {files:[{name,text}], …}, see exporters/dates.js}
const MODULES={importer:[],layer:[],exporter:[]};
function registerModule(kind,def){
  if(!MODULES[kind])throw new Error('Unknown kind of module: '+kind);
  MODULES[kind]=MODULES[kind].filter(m=>m.id!==def.id).concat(def);
}
function importerFor(ext){return MODULES.importer.find(m=>m.exts.includes(ext));}
