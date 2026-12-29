// Importadores de ArchEd: .hm y .lst con matrices inventadas.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargar, azar } from './util/cargar.mjs'
import { escribirHM, escribirLST, INVENTADA } from './util/arched.mjs'

const app = cargar()
const leer = (bytes, ext) => app.datos('normalizeImport(importerFor(__a[1]).read(__a[0],__a[1]))', bytes, ext)
// Lo que tienen en común los dos formatos (el .lst no distingue superficies)
const comun = d => ({ nombres: d.units.map(u => u.name), notas: d.units.map(u => u.note), above: d.above, equal: d.equal, contemp: d.contemp })

test('.hm: unidades, notas, superficies y relaciones', () => {
  const d = leer(escribirHM(INVENTADA), 'hm'), i = n => d.units.findIndex(u => u.name === n)
  assert.equal(d.units.length, 9) // 7 cajas; una tiene tres nombres
  assert.equal(d.units[i('2')].note, 'Relleno con carbón')
  assert.equal(d.units[i('3')].surface, true)
  assert.equal(d.above.length, INVENTADA.above.length)
  assert.ok(d.above.some(([a, b]) => a === i('1') && b === i('2')))
  assert.deepEqual(d.equal.map(g => g.map(k => d.units[k].name)), [['5', '5A', '5B']])
  assert.deepEqual(d.contemp.map(g => g.map(k => d.units[k].name)), [['4', '5']])
})
test('.hm, .hm de una versión posterior y .lst dan la misma matriz', () => {
  const base = comun(leer(escribirHM(INVENTADA), 'hm'))
  assert.deepEqual(comun(leer(escribirHM(INVENTADA, { v2: true }), 'hm')), base)
  assert.deepEqual(comun(leer(escribirLST(INVENTADA), 'lst')), base)
  assert.deepEqual(comun(leer(escribirLST(INVENTADA, { bom: true, sep: '\n' }), 'txt')), base)
})
test('.hm y .lst coinciden en 40 matrices al azar', () => {
  for (let s = 1; s <= 40; s++) {
    const r = azar(s), n = 5 + s, above = []
    for (let i = 1; i < n; i++) new Set([Math.floor(r() * i), Math.floor(r() * i)]).forEach(a => above.push([a, i]))
    const m = { units: Array.from({ length: n }, (_, i) => ({ name: 'U' + i, note: '' })), above }
    assert.deepEqual(comun(leer(escribirHM(m), 'hm')), comun(leer(escribirLST(m), 'lst')), `semilla ${s}`)
  }
})
test('.hm: una versión desconocida es un error, no una suposición', () => {
  assert.throws(() => leer(escribirHM(INVENTADA, { versionMala: 'HMCRelation' }), 'hm'), /version/)
})
test('.hm cortado en cualquier punto: error, sin colgarse', () => {
  const b = escribirHM(INVENTADA)
  for (let n = 0; n < b.length; n++) assert.throws(() => leer(b.slice(0, n), 'hm'), `cortado en ${n}`)
})
test('.hm con bytes cambiados al azar: nunca se cuelga', { timeout: 60000 }, () => {
  const b = escribirHM(INVENTADA), r = azar(7)
  for (let k = 0; k < 1500; k++) {
    const c = b.slice()
    for (let j = 0; j < 3; j++) c[Math.floor(r() * c.length)] = Math.floor(r() * 256)
    try { leer(c, 'hm') } catch (e) { assert.ok(!/Maximum call stack|out of memory/i.test(e.message), e.message) }
  }
})
test('.lst: un texto cualquiera no se toma por una matriz', () => {
  assert.throws(() => leer(new TextEncoder().encode('Una lista\nde la\ncompra\npan, leche'), 'lst'), /empty/)
})
test('al importar se crea una sección nueva, y los nombres repetidos se distinguen', () => {
  const r = app.datos(`(()=>{DB.secciones=[];DB.unidades=[];DB.relaciones=[];
    const d=normalizeImport(importerFor('hm').read(__a[0],'hm'));addImported('M',d);addImported('M',d);
    return{sec:DB.secciones.map(s=>s.nombre),ue:DB.unidades.length,tipos:DB.unidades.filter(u=>u.tipo==='Superficie').length,rel:DB.relaciones.map(r=>r.tipo)}})()`, escribirHM(INVENTADA))
  assert.deepEqual(r.sec, ['M', 'M (2)'])
  assert.equal(r.ue, 18)
  assert.equal(r.tipos, 2)
  assert.equal(r.rel.filter(x => x === 'Igual a').length, 4)
  assert.equal(r.rel.filter(x => x === 'Contemporánea').length, 2)
})
test('.lst con líneas larguísimas de espacios: no se atasca', () => {
  const hueco = ' '.repeat(200000), t = performance.now()
  assert.equal(leer(new TextEncoder().encode(`t\n\n\nName\nA  n${hueco}x\n  above: B${hueco}x\n${hueco}x\n`), 'lst').units.length > 1, true)
  assert.ok(performance.now() - t < 2000)
})
