// Carga los archivos de renderer/js en Node, sin ventana, para probar el cálculo,
// las líneas y los importadores. Son scripts normales, no módulos: comparten un
// mismo contexto, como en la página.
import vm from 'node:vm'
import fs from 'node:fs'
import path from 'node:path'

export const RAIZ = path.resolve(import.meta.dirname, '..', '..')
const leer = f => fs.readFileSync(path.join(RAIZ, 'renderer', f), 'utf8')
export const json = f => JSON.parse(leer(f))

const PARTES = ['munsell-data', 'i18n', 'data', 'routing', 'modules', 'importers/arched', 'import', 'csv', 'layers/geojson', 'layers/shp', 'exporters/dates', 'calibrate', 'calplot', 'matrix', 'estratos', 'settings']

export function cargar(lang = 'es') {
  const nada = { setAttribute() {}, removeAttribute() {}, getAttribute: () => 'dark' }
  const ctx = vm.createContext({
    console, crypto: globalThis.crypto, TextDecoder, setTimeout, fetch: () => Promise.reject(new Error('sin red')),
    localStorage: { getItem: k => (k === 'harris-lang' ? lang : null), setItem() {} },
    document: { documentElement: nada, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), esc: s => String(s).replace(/[&<>"']/g, ''), render() {},
  })
  ctx.window = ctx
  for (const p of PARTES) vm.runInContext(leer(`js/${p}.js`), ctx, { filename: p + '.js' })
  const run = (code, ...args) => {
    ctx.__a = args
    return vm.runInContext(code, ctx)
  }
  run('LANG_DICT=__a[0]', json(`lang/${lang}.json`))
  // Guarda la última distribución de líneas, que buildMatrixSVG no devuelve entera
  run('var __ruta=null;{const f=routeMatrix;routeMatrix=o=>(__ruta=f(o));}')
  return {
    run,
    // Copia en objetos de este lado, para poder compararlos
    datos: (code, ...args) => JSON.parse(JSON.stringify(run(code, ...args) ?? null)),
    abrir(d, sec = 0) {
      run('for(const k of ["secciones","unidades","muestras","relaciones"])DB[k]=__a[0][k]||[];activeSecId=DB.secciones[__a[1]].id;', structuredClone(d), sec)
    },
  }
}

// Proyecto de una sección a partir de relaciones escritas en texto:
//   proyecto(['A sobre B', 'B corta C', 'C igual D'])
const TIPOS = { sobre: 'Sobre', corta: 'Corta', contemp: 'Contemporánea', igual: 'Igual a', sincontacto: 'Sin contacto', anterior: 'Anterior a' }
export function proyecto(rels, extra = {}) {
  const u = new Map()
  const ue = n => {
    if (!u.has(n)) u.set(n, { id: 'u-' + n, seccion_id: 's1', nombre: n, tipo: 'Estrato', orden: '', pos_modo: '', pos_a: '', pos_b: '', etiqueta: '', ...extra[n] })
    return u.get(n).id
  }
  const relaciones = rels.map((r, i) => {
    const [a, tipo, b] = r.split(' ')
    if (!TIPOS[tipo]) throw new Error('relación desconocida: ' + r)
    return { id: 'r' + i, ue1_id: ue(a), tipo: TIPOS[tipo], ue2_id: ue(b) }
  })
  return { proyecto: { id: 'p', nombre: 'Prueba' }, secciones: [{ id: 's1', nombre: 'S1', lat: '', lon: '' }], unidades: [...u.values()], muestras: [], relaciones }
}

// Azar repetible: la misma semilla da siempre la misma matriz
export function azar(semilla) {
  let s = semilla >>> 0
  return () => {
    s = (s + 0x6D2B79F5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// Matriz al azar, sin contradicciones: cada unidad queda bajo una o varias anteriores
export function matrizAlAzar(n, semilla) {
  const r = azar(semilla), rels = [], tipos = {}, ent = m => Math.floor(r() * m), alcance = 3 + ent(Math.max(4, n / 4))
  for (let i = 1; i < n; i++) {
    const k = 1 + (r() < 0.35) + (r() < 0.12), arriba = new Set()
    for (let j = 0; j < k; j++) arriba.add(Math.max(0, i - 1 - ent(alcance)))
    arriba.forEach(a => rels.push(`${a} ${r() < 0.2 ? 'corta' : 'sobre'} ${i}`))
    if (r() < 0.15) tipos[i] = { tipo: 'Corte' }
  }
  return proyecto(rels, tipos)
}
