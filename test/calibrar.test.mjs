// Calibración: igual que rcarbon. datos/rcarbon.json tiene 120 fechas calibradas con
// rcarbon 1.5.2: mediana y rangos del 68,3 y del 95,4 %, en años cal BP.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { cargar, RAIZ } from './util/cargar.mjs'

const app = cargar()
const curva = Object.fromEntries(['IntCal20', 'SHCal20', 'Marine20'].map(n => [n, fs.readFileSync(path.join(RAIZ, 'renderer/curves', n + '.csv'), 'utf8')]))
app.run('var C=Object.fromEntries(Object.entries(__a[0]).map(([k,v])=>[k,parseCurve(v)]))', curva)
const cal = (c, ...a) => app.datos('(()=>{const r=calibrateDate(__a[1],__a[2],C[__a[0]],__a[3],__a[4]);if(r)r.p=[...r.p];return r})()', c, ...a)

test('medianas y rangos iguales que rcarbon, en las tres curvas', () => {
  const ref = JSON.parse(fs.readFileSync(path.join(RAIZ, 'test/datos/rcarbon.json'), 'utf8'))
  assert.equal(ref.length, 120)
  for (const x of ref) {
    const r = cal(x.curva, x.edad, x.error, x.dr, x.drErr), que = `${x.curva} ${x.edad} ± ${x.error}`
    assert.equal(r.median, x.mediana, que)
    for (const k of ['r68', 'r95']) assert.deepEqual(r[k].map(z => z.slice(0, 2)), x[k], `${que}, ${k}`)
  }
})
test('fuera de la curva no hay fecha; en el borde se avisa', () => {
  assert.equal(cal('IntCal20', -200, 20), null)
  assert.equal(cal('IntCal20', 60000, 100), null)
  assert.equal(cal('IntCal20', 120, 30).edge, true)
  assert.equal(cal('IntCal20', 1565, 35).edge, false)
})
test('la parte dibujada deja fuera las colas y conserva el rango del 95 %', () => {
  const r = app.datos('(()=>{const r=calibrateDate(460,30,C.IntCal20);return{s:calSpan(r),r95:r.r95}})()')
  assert.ok(r.s[0] >= r.r95[0][0] && r.s[1] <= r.r95.at(-1)[1] && r.s[1] > 1950 - 1560) // sin la cola hacia 1600
})
test('años de calendario: no hay año 0', () => {
  const y = (...a) => app.datos('__a.map(calYear)', ...a)
  assert.deepEqual(y(1949, 1950, 0, 2449), ['1 d. C.', '1 a. C.', '1950 d. C.', '500 a. C.'])
  assert.equal(app.datos('calRange([2000,1900])'), '51 a. C. – 50 d. C.')
  assert.equal(app.datos('calRange([1500,1400])'), '450–550 d. C.')
})
test('cada curva lleva su cita y su licencia', () => {
  for (const [n, s] of Object.entries(curva)) { assert.match(s, /doi:10\.1017\/RDC\.2020\.\d+/, n); assert.match(s, /CC BY 4\.0/, n) }
})
