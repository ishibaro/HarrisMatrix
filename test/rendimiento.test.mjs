// Límites amplios: no miden la velocidad del equipo, avisan si algo se volvió mucho
// más lento. En un equipo modesto, la matriz de 300 unidades tarda unos 15 ms.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargar, json, matrizAlAzar } from './util/cargar.mjs'

const app = cargar()
function mediana(veces = 7) {
  const t = []
  for (let i = 0; i < veces; i++) { const a = performance.now(); app.run('buildMatrixSVG(analyze())'); t.push(performance.now() - a) }
  return t.sort((a, b) => a - b)[veces >> 1]
}
test('300 unidades de Monte Tláloc: menos de 250 ms', t => {
  app.abrir(json('data/ejemplo-monte-tlaloc.harris.json'), 2)
  const ms = mediana(); t.diagnostic(`${ms.toFixed(1)} ms`)
  assert.ok(ms < 250, `${ms} ms`)
})
test('1.000 unidades al azar: menos de 8 s', t => {
  app.abrir(matrizAlAzar(1000, 1))
  const ms = mediana(3); t.diagnostic(`${ms.toFixed(0)} ms`)
  assert.ok(ms < 8000, `${ms} ms`)
})
