// Cálculo de la matriz: niveles, redundancias, contradicciones, "Igual a" y posición.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargar, proyecto, json, matrizAlAzar } from './util/cargar.mjs'

const app = cargar()
function calcular(d, sec) {
  app.abrir(d, sec)
  return app.datos(`(()=>{const a=analyze();return{
    nivel:Object.fromEntries(a.nodes.map(n=>[a.nameOf[n],a.nodeLevel.get(n)])),
    col:Object.fromEntries([...a.layout.colOf].map(([n,c])=>[a.nameOf[n],c])),
    cajas:a.layout.named.map(n=>a.boxName(n)),errores:a.errors.map(e=>e.msg),avisos:a.warnings.map(w=>w.kind||'otro'),
    redundantes:[...a.redundantIds],duplicadas:[...a.dupIds],ciclo:!!a.cycle,lineas:a.drawEdges.map(e=>a.nameOf[e.u1]+'>'+a.nameOf[e.u2])}})()`)
}

test('cada unidad va en el nivel más bajo que piden sus relaciones', () => {
  const r = calcular(proyecto(['A sobre B', 'B corta C', 'A sobre D', 'D sobre E', 'E sobre C']))
  assert.deepEqual(r.nivel, { A: 0, B: 1, C: 3, D: 1, E: 2 })
  assert.deepEqual(r.errores, [])
})
test('"Anterior a" es "Sobre" al revés', () => {
  assert.deepEqual(calcular(proyecto(['B anterior A'])).nivel, { A: 0, B: 1 })
})
test('"Sin contacto" no cambia la matriz', () => {
  assert.deepEqual(calcular(proyecto(['A sobre B', 'A sincontacto C'])).nivel, { A: 0, B: 1, C: 0 })
})
test('las contemporáneas comparten nivel', () => {
  const { nivel } = calcular(proyecto(['A sobre B', 'B sobre C', 'C contemp D', 'D sobre E']))
  assert.equal(nivel.C, nivel.D)
  assert.equal(nivel.E, 3)
})
test('relación redundante y relación duplicada', () => {
  assert.deepEqual(calcular(proyecto(['A sobre B', 'B sobre C', 'A sobre C'])).redundantes, ['r2'])
  assert.deepEqual(calcular(proyecto(['A sobre B', 'A sobre B'])).duplicadas, ['r1'])
})
test('un ciclo se avisa y no bloquea el cálculo', () => {
  const r = calcular(proyecto(['A sobre B', 'B sobre C', 'C sobre A']))
  assert.ok(r.ciclo)
  assert.match(r.errores.join(), /Ciclo/)
})
test('sobre y contemporánea a la vez es una contradicción', () => {
  assert.match(calcular(proyecto(['A sobre B', 'A contemp B'])).errores.join(), /Contradicción/)
})
test('una unidad sobre sí misma es un error', () => {
  assert.match(calcular(proyecto(['A sobre B', 'A sobre A'])).errores.join(), /auto-referencia/)
})

test('"Igual a": una sola caja, y lo de un nombre vale para todos', () => {
  const r = calcular(proyecto(['X sobre A', 'A igual B', 'B igual C', 'C sobre Y']))
  assert.deepEqual(r.cajas.slice().sort(), ['A=B=C', 'X', 'Y'])
  assert.deepEqual(r.nivel, { X: 0, A: 1, B: 1, C: 1, Y: 2 })
  assert.equal(r.col.A, r.col.C)
})
test('"Igual a": la misma relación con dos nombres se dibuja una vez', () => {
  assert.equal(calcular(proyecto(['X sobre A', 'X sobre B', 'A igual B'])).lineas.length, 1)
})
test('"Igual a": si una está sobre la otra, se avisa', () => {
  assert.match(calcular(proyecto(['A sobre B', 'A igual B'])).errores.join(), /iguales/)
})

test('posición elegida: alineada con otra y entre dos', () => {
  const pos = { E: { pos_modo: 'alinear', pos_a: 'u-B' }, F: { pos_modo: 'entre', pos_a: 'u-B', pos_b: 'u-D' } }
  const { col } = calcular(proyecto(['A sobre B', 'A sobre C', 'A sobre D', 'C sobre E', 'E sobre F'], pos))
  assert.ok(Math.abs(col.E - col.B) < 1e-6)
  assert.ok(Math.abs(col.F - (col.B + col.D) / 2) < 1e-6)
})

test('invariantes en matrices al azar: el orden se respeta y ninguna caja se encima', () => {
  for (let s = 1; s <= 60; s++) {
    const d = matrizAlAzar(10 + s * 2, s), r = calcular(d), nom = new Map(d.unidades.map(u => [u.id, u.nombre]))
    d.relaciones.forEach(x => assert.ok(r.nivel[nom.get(x.ue1_id)] < r.nivel[nom.get(x.ue2_id)], `semilla ${s}`))
    const filas = {}
    Object.entries(r.col).forEach(([n, c]) => (filas[r.nivel[n]] ??= []).push(c))
    Object.values(filas).forEach(f => { f.sort((a, b) => a - b); f.forEach((c, i) => i && assert.ok(c - f[i - 1] > 1 - 1e-6, `cajas encimadas, semilla ${s}`)) })
  }
})

test('los ejemplos incluidos se calculan, y Monte Tláloc no tiene errores', () => {
  const tlaloc = json('data/ejemplo-monte-tlaloc.harris.json')
  assert.equal(tlaloc.unidades.length, 334)
  tlaloc.secciones.forEach((s, i) => assert.deepEqual(calcular(tlaloc, i).errores, [], s.nombre))
  const harris = json('data/ejemplo.harris.json')
  assert.deepEqual(harris.secciones.map((s, i) => calcular(harris, i).cajas.length > 0), [true, true, false]) // Ajaracas está vacía
})

test('los dos idiomas tienen los mismos textos', () => {
  const es = json('lang/es.json'), en = json('lang/en.json')
  for (const k of ['strings', 'rel_labels']) assert.deepEqual(Object.keys(es[k]).sort(), Object.keys(en[k]).sort())
  assert.equal(es.comp_labels.length, en.comp_labels.length)
})
