// Líneas de la matriz: ninguna pasa detrás de una unidad, y dos solo comparten
// trazo si lo que parece unido está de verdad relacionado.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cargar, proyecto, json, matrizAlAzar } from './util/cargar.mjs'

const app = cargar(), MEDIO = 33, ALTO = 32

// "M10 20V40H60" → [[x1,y1,x2,y2],…]
function tramos(d) {
  const out = []
  let x = 0, y = 0
  for (const [, c, a, b] of d.matchAll(/([MVHL])(-?[\d.]+)(?:[ ,](-?[\d.]+))?/g)) {
    const nx = c === 'V' ? x : +a, ny = c === 'V' ? +a : c === 'H' ? y : +b
    if (c !== 'M') out.push([Math.min(x, nx), Math.min(y, ny), Math.max(x, nx), Math.max(y, ny)])
    x = nx; y = ny
  }
  return out
}
function revisar(nombre) {
  const r = app.datos(`(()=>{const an=analyze(),m=buildMatrixSVG(an);if(!m)return null;
    return{cajas:[...an.layout.named].map(n=>({n,...m.pos.get(n)})),rutas:m.routes,lineas:__ruta.lines,flechas:__ruta.arrows,guiones:__ruta.dashes,
      rels:an.drawEdges.filter(e=>e.type==='sobre'&&an.nodeLevel.get(e.u1)<an.nodeLevel.get(e.u2)).map(e=>e.u1+'>'+e.u2)}})()`)
  if (!r) return 0
  // 1. Ninguna línea atraviesa una caja (tocar el borde es llegar a ella)
  const trazos = [...r.lineas, ...r.flechas, ...r.guiones].flatMap(tramos)
  for (const [x1, y1, x2, y2] of trazos) for (const c of r.cajas)
    assert.ok(!(x2 > c.cx - MEDIO + 1 && x1 < c.cx + MEDIO - 1 && y2 > c.y + 1 && y1 < c.y + ALTO - 1), `${nombre}: una línea pasa por detrás de una unidad`)
  // 2. Cada relación tiene su camino, de la unidad de arriba a la de abajo
  const rel = new Set(r.rels), caja = new Map(r.cajas.map(c => [c.n, c]))
  assert.deepEqual(new Set(r.rutas.map(q => q.a + '>' + q.b)), rel, `${nombre}: relaciones dibujadas`)
  const cam = r.rutas.map(q => ({ ...q, t: tramos(q.d) }))
  cam.forEach(q => {
    const a = caja.get(q.a), b = caja.get(q.b), ini = q.t[0], fin = q.t[q.t.length - 1]
    assert.ok(Math.abs(ini[0] - a.cx) <= MEDIO + 5 && Math.abs(ini[1] - (a.y + ALTO)) <= 6, `${nombre}: sale de su unidad`)
    assert.ok(Math.abs(fin[2] - b.cx) <= MEDIO + 5 && Math.abs(fin[3] - b.y) <= 6, `${nombre}: llega a su unidad`)
  })
  // 3. Si A→B y C→D comparten trazo, también existen A→D y C→B
  const vert = new Map(), horz = new Map()
  cam.forEach((q, i) => q.t.forEach(([x1, y1, x2, y2]) => {
    const v = x1 === x2, m = v ? vert : horz, k = Math.round(v ? x1 : y1)
    if (!m.has(k)) m.set(k, [])
    m.get(k).push({ i, a: v ? y1 : x1, b: v ? y2 : x2 })
  }))
  for (const m of [vert, horz]) for (const [k, l] of m) {
    const cerca = [...l, ...(m.get(k + 1) || [])]
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < cerca.length; j++) {
      if (Math.min(l[i].b, cerca[j].b) - Math.max(l[i].a, cerca[j].a) <= 1) continue
      const p = cam[l[i].i], q = cam[cerca[j].i]
      assert.ok(rel.has(p.a + '>' + q.b) && rel.has(q.a + '>' + p.b), `${nombre}: dos líneas sin relación comparten trazo`)
    }
  }
  return r.rutas.length
}

test('ejemplos incluidos, con y sin relaciones redundantes', () => {
  for (const f of ['ejemplo', 'ejemplo-monte-tlaloc']) {
    const d = json(`data/${f}.harris.json`)
    d.secciones.forEach((s, i) => {
      app.abrir(d, i)
      for (const oculta of [false, true]) { app.run('filterRedundant=__a[0]', oculta); revisar(`${f}, ${s.nombre}`) }
    })
  }
  app.run('filterRedundant=false')
})
test('casos difíciles: líneas largas, abanicos y contemporáneas separadas', () => {
  const casos = {
    larga: ['A sobre B', 'B sobre C', 'C sobre D', 'A sobre D'],
    abanico: ['A sobre X', 'A sobre Y', 'A sobre Z', 'B sobre X', 'B sobre Y', 'B sobre Z', 'C sobre Y'],
    cruce: ['A sobre D', 'A sobre E', 'B sobre D', 'C sobre E', 'C sobre D', 'B sobre F', 'A sobre F'],
    contemporaneas: ['T sobre A', 'T sobre B', 'T sobre C', 'A contemp C', 'B sobre Z', 'C sobre Z'],
    iguales: ['X sobre A', 'A igual B', 'B sobre Y', 'X sobre Y', 'X sobre W', 'W sobre Y'],
  }
  for (const [n, r] of Object.entries(casos)) { app.abrir(proyecto(r)); assert.ok(revisar(n) > 0) }
})
test('200 matrices al azar, de 8 a 120 unidades', () => {
  let lineas = 0
  for (let s = 1; s <= 200; s++) { app.abrir(matrizAlAzar(8 + (s * 7) % 113, s)); lineas += revisar(`semilla ${s}`) }
  assert.ok(lineas > 5000)
})
test('sin flechas y con símbolos por tipo', () => {
  app.run('PREFS.arrows=false;PREFS.byType=true')
  for (let s = 300; s < 320; s++) { app.abrir(matrizAlAzar(40, s)); revisar(`semilla ${s}`) }
  app.run('PREFS.arrows=true;PREFS.byType=false')
})
