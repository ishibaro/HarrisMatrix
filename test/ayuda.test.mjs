// Las páginas de ayuda: que existan en los dos idiomas, con la misma estructura, y que
// lo que toman del programa (textos, relaciones, ejemplos, enlaces) exista.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { RAIZ, json } from './util/cargar.mjs'

const paginas = json('help/index.json').flatMap(t => t.pages), ids = new Set(paginas.map(p => p.id))
const IDIOMAS = json('lang/index.json').map(l => l.code), R = path.join(RAIZ, 'renderer')
const todos = (html, re) => [...html.matchAll(re)].map(m => m[1])
const relaciones = new Set(Object.keys(json('lang/es.json').rel_labels))
const ejemplos = new Set(todos(fs.readFileSync(path.join(R, 'js/main.js'), 'utf8').match(/const EXAMPLES=.*/)[0], /\['(\w+)'/g))

test('el índice de la ayuda: sin páginas repetidas y con título en cada idioma', () => {
  assert.equal(ids.size, paginas.length)
  for (const p of paginas) for (const l of IDIOMAS) assert.ok(p.title[l], `${p.id}: sin título en ${l}`)
})
for (const p of paginas) test(`ayuda, "${p.title.es}"`, () => {
  const forma = {}
  for (const l of IDIOMAS) {
    const h = fs.readFileSync(path.join(R, 'help', l, p.id + '.html'), 'utf8'), textos = json(`lang/${l}.json`).strings
    for (const k of todos(h, /data-t="([^"]*)"/g)) assert.ok(textos[k], `${l}: no existe el texto ${k}`)
    for (const k of todos(h, /data-rel="([^"]*)"/g)) assert.ok(relaciones.has(k), `${l}: no existe la relación ${k}`)
    for (const d of todos(h, /data-rels="([^"]*)"/g)) for (const r of d.split(';')) assert.ok(relaciones.has(r.split('|')[1]), `${l}: ${r}`)
    for (const k of todos(h, /data-(?:open|example)="([^"]*)"/g)) assert.ok(ejemplos.has(k), `${l}: no existe el ejemplo ${k}`)
    for (const k of todos(h, /data-page="([^"]*)"/g)) assert.ok(ids.has(k), `${l}: no existe la página ${k}`)
    for (const k of todos(h, /data-shape="([^"]*)"/g)) assert.ok(textos['shape_' + k], `${l}: no existe el símbolo ${k}`)
    assert.doesNotMatch(h, /<script|https?:|\son\w+=/i)
    forma[l] = todos(h, /<(h2|figure|table|tr|li|p|button|[^>]*data-(?:t|rel|rels|page|open|example|shape|pos)="[^"]*")/g)
  }
  for (const l of IDIOMAS) assert.deepEqual(forma[l], forma.es, `${l} no tiene la misma estructura que es`)
})
