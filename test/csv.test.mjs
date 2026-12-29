// Puntos desde un CSV: lectura del archivo, columnas y coordenadas.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargar } from './util/cargar.mjs'

const app = cargar(), tabla = t => { const { head, rows } = app.datos('parseCSV(__a[0])', t); return { head, rows } }
const puntos = (t, o) => app.datos('csvPoints(parseCSV(__a[0]),{notes:-1,...__a[1]})', t, o)

test('separadores, comillas, saltos de línea y fila de títulos', () => {
  const r = { head: ['nombre', 'lat', 'lon'], rows: [['P1', '19.4', '-98.7']] }
  assert.deepEqual(tabla('nombre,lat,lon\nP1,19.4,-98.7'), r)
  assert.deepEqual(tabla('\uFEFFnombre;lat;lon\r\nP1;19.4;-98.7\r\n\r\n'), r)
  assert.deepEqual(tabla('sep=;\nnombre;lat;lon\nP1;19.4;-98.7'), r)
  assert.deepEqual(tabla('nombre\tlat\tlon\rP1\t19.4\t-98.7'), r)
  assert.deepEqual(tabla('a,"b, ""c"""\n"x\ny",2').rows, [['x\ny', '2']])
  assert.deepEqual(tabla('a,"b, ""c"""\n1,2').head, ['a', 'b, "c"'])
  assert.deepEqual(tabla('P1,19.4,-98.7\nP2,19.5,-98.8'), { head: ['Columna 1', 'Columna 2', 'Columna 3'], rows: [['P1', '19.4', '-98.7'], ['P2', '19.5', '-98.8']] })
  assert.deepEqual(tabla(''), { head: [], rows: [] })
})
test('acentos en UTF-8, en el formato de Excel y en UTF-16', () => {
  const leer = b => app.run('csvText(__a[0])', new Uint8Array(b))
  assert.equal(leer(Buffer.from('Sección')), 'Sección')
  assert.equal(leer(Buffer.from('Sección', 'latin1')), 'Sección')
  assert.equal(leer(Buffer.from('\uFEFFSección', 'utf16le')), 'Sección')
})
test('números con punto o coma decimal', () => {
  for (const [s, n] of [['19.4321', 19.4321], ['-99,1332', -99.1332], ['2.148.644,89', 2148644.89], ['2,148,644.89', 2148644.89], ['486 017,29', 486017.29], ['\u221299.1', -99.1], ['', null], ['12a', null], ['19°25', null], ['1e5', null]])
    assert.equal(app.datos('csvNum(__a[0])', s), n, s)
})
test('UTM a grados: igual que PROJ, la librería de QGIS, con menos de 1 cm de diferencia', () => {
  const PROJ = [[530257.647, 2146462.786, 14, false, 19.4122, -98.7118], [486017.288, 2148644.893, 14, false, 19.4321, -99.1332], [766122.108, 8543528.626, 18, true, -13.1631, -72.545], [291945.994, 4640626.597, 33, false, 41.8902, 12.4922], [500000.0, 11.053, 17, false, 0.0001, -81], [454138.377, 7113689.869, 27, false, 64.1466, -21.9426], [544805.097, 3927029.885, 19, true, -54.8019, -68.303], [336704.856, 2287998.177, 16, false, 20.6843, -88.5678], [195409.989, 2147649.483, 14, false, 19.4, -101.9], [509788.655, 8870466.372, 33, false, 79.9, 15.5]]
  for (const [e, n, z, s, lat, lon] of PROJ) {
    const p = app.datos('utmToLatLon(...__a)', e, n, z, s)
    assert.ok(Math.abs(p.lat - lat) < 1e-7 && Math.abs(p.lon - lon) * Math.cos(lat * Math.PI / 180) < 1e-7, `${lat}, ${lon}: ${p.lat}, ${p.lon}`)
  }
})
test('reconoce las columnas y si son grados o UTM', () => {
  const g = t => { const { name, lat, lon, north, east, utm } = app.datos('guessCSV(parseCSV(__a[0]))', t); return utm ? ['utm', name, north, east] : ['grados', name, lat, lon] }
  assert.deepEqual(g('Nombre,Latitud,Longitud\nA,19,-99'), ['grados', 0, 1, 2])
  assert.deepEqual(g('id,X,Y\n1,-99.1,19.4'), ['grados', 0, 2, 1])
  assert.deepEqual(g('id,X,Y\n1,486017,2148644'), ['utm', 0, 2, 1])
  assert.deepEqual(g('Sondeo;Este;Norte\nA;486017,2;2148644,8'), ['utm', 0, 2, 1])
  assert.deepEqual(g('uno,dos\na,b'), ['grados', -1, -1, -1])
})
test('las filas que no se pueden leer se apartan con su motivo', () => {
  const r = puntos('n,lat,lon\nA,19.4,-98.7\nB,,\nC,19°25\'12"N,98°42\'W\nD,hola,3\nE,-98.7,19.4\nF,19.4 N,98.7 W\nG,19.4,', { name: 0, a: 1, b: 2 })
  assert.deepEqual(r.points.map(p => [p.row, p.name, p.lat, p.lon]), [[2, 'A', 19.4, -98.7]])
  assert.deepEqual(r.bad.map(b => b.name + ' ' + b.why), ['B empty', 'C dms', 'D number', 'E range', 'F dms', 'G number'])
  const u = puntos('n,e,n\nA,486017.288,2148644.893\nB,2148644,486017', { utm: true, name: 0, a: 2, b: 1, zone: 14, south: false })
  assert.deepEqual([u.points[0].lat, u.points[0].lon, u.bad[0].why], [19.4321, -99.1332, 'utm'])
})
test('un CSV de 200.000 filas se lee', () => {
  assert.equal(app.run('parseCSV(__a[0]).rows.length', 'n,lat,lon\n' + 'a,1,2\n'.repeat(200000)), 200000)
})
