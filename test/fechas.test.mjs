// Exportar fechas: qué muestras salen, qué orden dan las relaciones y qué curva se propone.
// El script de R se prueba aparte, con R; aquí, que sea el mismo en los dos idiomas.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { cargar, proyecto, json, matrizAlAzar, azar, RAIZ } from './util/cargar.mjs'

const app = cargar()
// Una muestra por unidad, salvo que se diga otra cosa: 'A', 'A' da dos muestras en A
const conFechas = (d, ues) => {
  const n = {}
  d.muestras = ues.map((u, i) => ({ id: 'm' + i, ue_id: 'u-' + u, codigo: String(n[u] = (n[u] || 0) + 1), bp: 1000 + i, error: 30, material: 'Carbón' }))
  return d
}
const exportar = (d, op = {}) => {
  app.abrir(d)
  app.run('DB.proyecto=__a[0]', d.proyecto)
  return app.datos(`(()=>{const g={};DB.secciones.forEach(s=>{activeSecId=s.id;const a=analyze();g[s.id]={edges:a.edges,cycle:!!a.cycle};});
    return exportDates(DB,{secs:DB.secciones.map(s=>s.id),graphs:g,...__a[0]})})()`, op)
}
const archivo = (r, n) => r.files.find(f => f.name === n)?.text
const filas = x => app.datos('parseCSV(__a[0]).rows', x)
const pares = (rels, ues) => filas(archivo(exportar(conFechas(proyecto(rels), ues)), 'orden.csv')).map(r => r.map(x => x.replace(/^S1:/, '')).join('>')).sort()

test('orden: atraviesa las unidades sin fecha y no repite lo que se deduce', () => {
  assert.deepEqual(pares(['A sobre B', 'B sobre C', 'C sobre D', 'A sobre D'], ['A', 'C', 'D']), ['A:1>C:1', 'C:1>D:1'])
  assert.deepEqual(pares(['A sobre B', 'A sobre C', 'B corta D', 'C sobre D'], ['A', 'D']), ['A:1>D:1'])
  assert.deepEqual(pares(['B anterior A'], ['A', 'B']), ['A:1>B:1'])
})
test('orden: dos muestras de la misma unidad no tienen orden entre ellas, pero sí con las demás', () => {
  assert.deepEqual(pares(['A sobre B'], ['A', 'B', 'B']), ['A:1>B:1', 'A:1>B:2'])
})
test('orden: las iguales y las contemporáneas van juntas; "Sin contacto" no ordena', () => {
  assert.deepEqual(pares(['A sobre B', 'B igual C', 'C sobre D'], ['A', 'B', 'C', 'D']), ['A:1>B:1', 'A:1>C:1', 'B:1>D:1', 'C:1>D:1'])
  assert.deepEqual(pares(['A sobre B', 'B contemp C', 'C sobre D'], ['A', 'D']), ['A:1>D:1'])
  assert.deepEqual(pares(['A sincontacto B'], ['A', 'B']), [])
})
test('orden: una fecha que no se exporta no corta la secuencia', () => {
  const d = conFechas(proyecto(['A sobre B', 'B sobre C']), ['A', 'B', 'C'])
  d.muestras[1].error = null
  const r = exportar(d)
  assert.deepEqual(filas(archivo(r, 'orden.csv')), [['S1:A:1', 'S1:C:1']])
  assert.deepEqual(r.skipped, [{ label: 'S1:B:1', why: 'error' }])
})
test('orden en matrices al azar: ni falta ninguno ni sobra ninguno', () => {
  for (let s = 1; s <= 40; s++) {
    const d = matrizAlAzar(12 + s, s), r = azar(s), ues = d.unidades.map(u => u.nombre).filter(() => r() < 0.4)
    const hijos = new Map(d.unidades.map(u => [u.nombre, []])), nom = new Map(d.unidades.map(u => [u.id, u.nombre]))
    d.relaciones.forEach(x => hijos.get(nom.get(x.ue1_id)).push(nom.get(x.ue2_id)))
    const alcanza = (a, b, h) => { const v = new Set(), p = [...h.get(a) || []]; while (p.length) { const x = p.pop(); if (x === b) return true; if (!v.has(x)) { v.add(x); p.push(...h.get(x) || []) } } return false }
    const out = filas(archivo(exportar(conFechas(d, ues)), 'orden.csv')).map(f => f.map(x => x.split(':')[1])), red = new Map(ues.map(u => [u, []]))
    out.forEach(([a, b]) => red.get(a).push(b))
    for (const a of ues) for (const b of ues) assert.equal(alcanza(a, b, red), alcanza(a, b, hijos), `semilla ${s}: ${a} y ${b}`)
    for (const [a, b] of out) { const sin = new Map(red); sin.set(a, red.get(a).filter(x => x !== b)); assert.ok(!alcanza(a, b, sin), `semilla ${s}: sobra ${a}>${b}`) }
  }
})
test('con un ciclo no sale el orden de esa sección, pero sí sus fechas', () => {
  const d = conFechas(proyecto(['A sobre B', 'B sobre C', 'C sobre A']), ['A', 'B'])
  let r = exportar(d)
  assert.deepEqual([r.count, r.cycles, r.files.map(f => f.name)], [2, ['S1'], ['fechas.csv']])
  d.secciones.push({ id: 's2', nombre: 'S2' })
  d.unidades.push({ id: 'x', seccion_id: 's2', nombre: 'X' }, { id: 'y', seccion_id: 's2', nombre: 'Y' })
  d.relaciones.push({ id: 'rx', ue1_id: 'x', tipo: 'Sobre', ue2_id: 'y' })
  d.muestras.push({ id: 'mx', ue_id: 'x', codigo: '1', bp: 1, error: 1 }, { id: 'my', ue_id: 'y', codigo: '1', bp: 1, error: 1 })
  r = exportar(d)
  assert.deepEqual([r.count, r.cycles, filas(archivo(r, 'orden.csv'))], [4, ['S1'], [['S2:X:1', 'S2:Y:1']]])
})
test('fechas.csv: columnas, comillas, coma decimal y sin id repetidos', () => {
  const d = conFechas(proyecto(['A sobre B']), ['A', 'B', 'B', 'B', 'B'])
  d.proyecto.nombre = 'Sitio, "uno"\n2'
  Object.assign(d.muestras[0], { bp: '1565,5', error: '35' })
  d.muestras[2].codigo = '1'
  Object.assign(d.muestras[3], { bp: null }); Object.assign(d.muestras[4], { error: 0 })
  const r = exportar(d), t = app.datos('parseCSV(__a[0])', archivo(r, 'fechas.csv'))
  assert.deepEqual(t.head, ['id', 'muestra', 'sitio', 'seccion', 'ue', 'edad', 'error', 'material', 'curva', 'delta_r', 'delta_r_err'])
  assert.deepEqual(t.rows.map(x => x[0]), ['S1:A:1', 'S1:B:1', 'S1:B:1 (2)'])
  assert.deepEqual(t.rows[0].slice(1), ['1', 'Sitio, "uno" 2', 'S1', 'A', '1565.5', '35', 'Carbón', 'IntCal20', '', ''])
  assert.deepEqual(r.skipped.map(x => x.why), ['age', 'error'])
})
test('Monte Tláloc: salen las 65 fechas, con su orden', () => {
  const r = exportar(json('data/ejemplo-monte-tlaloc.harris.json'))
  assert.deepEqual([r.count, r.skipped, r.cycles], [65, [], []])
  assert.ok(r.pairs > 40)
})
test('la curva: la de la muestra, la de la sección o, si no, por la latitud', () => {
  const c = (m, sec) => app.datos('dateCurve(...__a)', m, sec)
  assert.equal(c({}, { lat: '19.4' }), 'IntCal20'); assert.equal(c({}, { lat: '-13.16' }), 'SHCal20'); assert.equal(c({}, {}), 'IntCal20')
  assert.equal(c({}, { lat: '19', curva: 'SHCal20' }), 'SHCal20')
  assert.equal(c({ curva: 'Marine20' }, { lat: '19', curva: 'SHCal20' }), 'Marine20')
  assert.equal(c({ curva: '../x' }, { lat: '19', curva: '<b>' }), 'IntCal20') // un archivo puede traer cualquier cosa
})
test('cada fecha sale con su curva, y ΔR solo en las marinas', () => {
  const d = conFechas(proyecto(['A sobre B']), ['A', 'B', 'B'])
  Object.assign(d.muestras[0], { curva: 'Marine20', dr: -120, dr_err: 45 })
  Object.assign(d.muestras[1], { curva: 'Marine20' })
  Object.assign(d.muestras[2], { curva: 'SHCal20', dr: 50, dr_err: 5 })
  const r = exportar(d)
  assert.deepEqual(filas(archivo(r, 'fechas.csv')).map(x => x.slice(8)), [['Marine20', '-120', '45'], ['Marine20', '', ''], ['SHCal20', '', '']])
  assert.deepEqual([r.curves, r.noDR, r.guess], [{ Marine20: 2, SHCal20: 1 }, 1, []])
  assert.deepEqual(exportar(conFechas(proyecto(['A sobre B']), ['A'])).guess, ['S1'])
})
test('el script de R es el mismo en los dos idiomas, salvo los textos', () => {
  const codigo = l => fs.readFileSync(path.join(RAIZ, 'renderer/r', l + '.R'), 'utf8')
    .replace(/"(?:\\.|[^"\\])*"/g, s => /[\s]|^"[^"]*:/.test(s) ? '"…"' : s).replace(/\s*#.*$/gm, '').replace(/^\s*\n/gm, '')
  assert.equal(codigo('en'), codigo('es'))
})
test('un nombre que Excel tomaría por fórmula lleva un apóstrofo; los números no cambian', () => {
  assert.equal(app.run('csvOut([["=1+1","@SUM(A1)","+x","-A1","-5","-12,5",-50,"A=1","S;=1+1","=\\"a\\""]])'), `'=1+1,'@SUM(A1),'+x,'-A1,-5,"-12,5",-50,A=1,S;'=1+1,"'=""a"""\r\n`)
  const d = conFechas(proyecto(['A sobre B']), ['A', 'B']); d.secciones[0].nombre = '=HYPERLINK("http://x")'
  const [f, o] = exportar(d).files.map(x => x.text)
  assert.ok(!/(^|\n)"?=/.test(f + o))
  const id = l => l.split(':A:')[0]
  assert.equal(id(f.split('\r\n')[1]), id(o.split('\r\n')[1])) // el mismo id en los dos archivos
})
