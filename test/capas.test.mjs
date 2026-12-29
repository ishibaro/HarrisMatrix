// Capas del mapa: lectura de GeoJSON y lo que se acepta de un proyecto ajeno. KML y KMZ
// necesitan la ventana y se prueban en app.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { cargar } from './util/cargar.mjs'

const app = cargar()
const leer = o => app.datos('readGeoJSON(__a[0])', new TextEncoder().encode(typeof o === 'string' ? o : JSON.stringify(o)))
const motivo = o => { try { leer(o) } catch (e) { return e.why } return 'sin error' }
const con = (geometry, properties = {}, crs) => ({ type: 'FeatureCollection', ...crs && { crs: { type: 'name', properties: { name: crs } } }, features: [{ type: 'Feature', properties, geometry }] })

test('GeoJSON: todas las geometrías, en orden latitud, longitud', () => {
  const cuadro = [[-99, 19], [-98, 19], [-98, 20], [-99, 19]], v = cuadro.map(([x, y]) => [y, x])
  const f = g => { const { pts, lines, areas } = leer(con(g))[0]; return { pts, lines, areas } }
  assert.deepEqual(f({ type: 'Point', coordinates: [-99.1, 19.4, 2240] }), { pts: [[19.4, -99.1]], lines: [], areas: [] })
  assert.deepEqual(f({ type: 'MultiPoint', coordinates: cuadro }).pts, v)
  assert.deepEqual(f({ type: 'LineString', coordinates: cuadro }).lines, [v])
  assert.deepEqual(f({ type: 'MultiLineString', coordinates: [cuadro, cuadro] }).lines, [v, v])
  assert.deepEqual(f({ type: 'Polygon', coordinates: [cuadro, cuadro] }).areas, [[v, v]])
  assert.deepEqual(f({ type: 'MultiPolygon', coordinates: [[cuadro], [cuadro]] }).areas, [[v], [v]])
  assert.deepEqual(f({ type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [1, 2] }, { type: 'LineString', coordinates: cuadro }] }), { pts: [[2, 1]], lines: [v], areas: [] })
  assert.equal(leer({ type: 'Point', coordinates: [1, 2] }).length, 1)
})
test('GeoJSON: nombre y datos; se omite lo que no tiene geometría', () => {
  const [f] = leer(con({ type: 'Point', coordinates: [1, 2] }, { fid: 3, Sondeo: 'S1', vacio: null, lista: [1], n: 0 }))
  assert.equal(f.name, 'S1')
  assert.deepEqual(f.props, [['fid', '3'], ['Sondeo', 'S1'], ['lista', '[1]'], ['n', '0']])
  assert.deepEqual(leer(con(null)), [])
})
test('GeoJSON: WGS 84 y sus zonas UTM; lo demás se rechaza con su motivo', () => {
  const p = [486017.288, 2148644.893], pt = c => ({ type: 'Point', coordinates: c })
  for (const c of ['urn:ogc:def:crs:EPSG::32614', 'EPSG:32614']) {
    const [[lat, lon]] = leer(con(pt(p), {}, c))[0].pts
    assert.ok(Math.abs(lat - 19.4321) < 1e-7 && Math.abs(lon + 99.1332) < 1e-7)
  }
  for (const c of ['urn:ogc:def:crs:OGC:1.3:CRS84', 'urn:ogc:def:crs:EPSG::4326']) assert.deepEqual(leer(con(pt([-99, 19]), {}, c))[0].pts, [[19, -99]])
  assert.equal(motivo(con(pt(p), {}, 'urn:ogc:def:crs:EPSG::26714')), 'crs') // NAD27
  assert.equal(motivo(con(pt(p))), 'range')
  assert.equal(motivo('{"format":"harris-matrix"}'), 'bad')
  assert.equal(motivo('hola'), 'bad')
  assert.equal(motivo(con(pt(['a', 'b']))), 'bad')
  assert.equal(motivo(con({ type: 'LineString', coordinates: [1, 2] })), 'bad')
})

// Archivos escritos con GDAL, la librería con la que exporta QGIS
const dato = n => { const f = new URL('./datos/' + n, import.meta.url); return fs.existsSync(f) ? new Uint8Array(fs.readFileSync(f)) : undefined }
const shp = n => app.datos('readSHP(...__a)', dato(n + '.shp'), { side: { dbf: dato(n + '.dbf'), prj: dato(n + '.prj'), cpg: dato(n + '.cpg') } })
test('Shapefile: polígonos con hueco y de varias partes, con sus datos', () => {
  const [a, b] = shp('poligonos')
  assert.deepEqual(a.props, [['nombre', 'Límite'], ['área', '2.1'], ['fecha', '2024-05-01']])
  assert.deepEqual([a.areas.map(x => x.length), b.areas.map(x => x.length)], [[2], [2, 1]])
  assert.equal(b.name, 'Dos partes')
})
test('Shapefile: zonas UTM, acentos sin .cpg, sin .prj y otro datum', () => {
  const [l] = shp('linea_utm')
  assert.ok(Math.abs(l.lines[0][0][0] - 19.4112) < 1e-7 && Math.abs(l.lines[0][0][1] + 98.715) < 1e-7)
  const [p] = shp('punto_latin') // Latin-1, sin .cpg ni .prj
  assert.deepEqual(p.pts, [[19.4125, -98.7136]])
  assert.ok(p.props.some(([, v]) => v === 'punto'))
  const falla = f => { try { f() } catch (e) { return e.why } }
  assert.equal(falla(() => shp('nad27')), 'crs')
  assert.equal(falla(() => app.datos('readSHP(__a[0])', dato('nad27.shp'))), 'range')
  assert.equal(falla(() => app.datos('readSHP(__a[0])', dato('poligonos.shp').slice(0, 300))), 'bad')
  assert.equal(falla(() => app.datos('readSHP(__a[0])', new Uint8Array(200))), 'bad')
})
test('Shapefile: nombres de sistema de coordenadas de QGIS y de ArcGIS', () => {
  const c = s => { try { return app.datos('prjCode(__a[0])', s) } catch (e) { return e.why } }
  assert.equal(c(''), 0)
  assert.equal(c('GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]'), 4326)
  assert.equal(c('PROJCS["WGS_1984_UTM_Zone_14N",GEOGCS["GCS_WGS_1984"]]'), 32614)
  assert.equal(c('PROJCS["WGS 84 / UTM zone 19S",GEOGCS["WGS 84",AUTHORITY["EPSG","4326"]],AUTHORITY["EPSG","32719"]]'), 32719)
  assert.equal(c('PROJCS["WGS_1984_Web_Mercator_Auxiliary_Sphere",GEOGCS["GCS_WGS_1984"]]'), 3857)
  assert.equal(c('PROJCS["MEXICO_ITRF_2008_LCC",GEOGCS["GCS_ITRF_2008"]]'), 'crs')
})
test('Shapefile con trampa: un archivo pequeño que dice tener millones de puntos se rechaza', () => {
  const np = 4000, n = 4000, b = Buffer.alloc(152 + 4 * np + 16 * n)
  b.writeInt32BE(9994, 0); b.writeInt32BE(b.length / 2, 24); b.writeInt32BE((b.length - 108) / 2, 104)
  b.writeInt32LE(3, 108); b.writeInt32LE(np, 144); b.writeInt32LE(n, 148)
  for (let k = 0; k < np; k++) b.writeInt32LE(k % 2 ? n : 0, 152 + 4 * k) // las partes se repiten
  const falla = x => { try { app.run('readSHP(__a[0])', new Uint8Array(x)) } catch (e) { return e.why } }
  assert.equal(falla(b), 'bad')
  for (let k = 0; k < np; k++) b.writeInt32LE(0, 152 + 4 * k)
  assert.equal(falla(b), undefined) // partes vacías: raro, pero cabe
  b.writeInt32BE(30, 104)
  assert.equal(falla(b), 'bad') // el registro dice medir menos de lo que contiene
})
