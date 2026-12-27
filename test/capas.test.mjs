// Capas del mapa: lectura de GeoJSON y lo que se acepta de un proyecto ajeno. KML y KMZ
// necesitan la ventana y se prueban en app.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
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
