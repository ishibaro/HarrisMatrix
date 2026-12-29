// Lo que va dentro del instalador: SQLite es la copia de npm, y nada trae licencia pendiente.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { RAIZ } from './util/cargar.mjs'

const leer = f => fs.readFileSync(path.join(RAIZ, f))
test('SQLite: la copia incluida es la de la versión de package.json', () => {
  assert.ok(leer('renderer/vendor/sql-wasm-inline.js').equals(leer('node_modules/sql.js/dist/sql-wasm-inline.js')), 'copia node_modules/sql.js/dist/sql-wasm-inline.js en renderer/vendor/')
})
test('cada librería incluida lleva su licencia, y la app lleva la suya', () => {
  const v = 'renderer/vendor'
  for (const x of fs.readdirSync(path.join(RAIZ, v), { withFileTypes: true }))
    assert.ok(fs.existsSync(path.join(RAIZ, v, x.isDirectory() ? x.name + '/LICENSE' : x.name.replace(/\.(js|LICENSE)$/, '.LICENSE'))), x.name)
  const pkg = JSON.parse(leer('package.json'))
  assert.ok(pkg.build.extraResources.includes('LICENSE'))
  assert.equal(pkg.dependencies, undefined) // todo lo que usa la app va en renderer/vendor
})
