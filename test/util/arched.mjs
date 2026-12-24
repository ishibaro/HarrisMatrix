// Escribe archivos .hm y .lst de ArchEd con matrices inventadas, para probar los
// importadores. El formato .hm está explicado en renderer/js/importers/arched.js.
//   m = {units:[{name,note,surface,names?}], above:[[i,j]], contemp:[[i,j]]}
// `names`: los nombres de una unidad "igual a" (HMCComposite).
export function escribirHM(m, { v2 = false, versionMala = null } = {}) {
  const out = [], clases = new Map(), objetos = new Map()
  let num = 1
  const u8 = v => out.push(v & 255), u16 = v => { u8(v); u8(v >> 8) }, i32 = v => { u16(v); u16(v >> 16) }
  const latin = s => [...s].map(c => { const k = c.charCodeAt(0); if (k > 255) throw new Error('fuera de latin-1'); return k })
  const str = s => { const b = latin(s); if (b.length < 255) u8(b.length); else { u8(255); u16(b.length) } b.forEach(u8) }
  const version = c => (c === versionMala ? 9 : v2 && ['HMCConRelation', 'HMCSubRelation'].includes(c) ? 2 : 1)
  const clase = c => {
    if (clases.has(c)) return u16(0x8000 | clases.get(c))
    u16(0xFFFF); u16(version(c)); u16(c.length); latin(c).forEach(u8); clases.set(c, num++)
  }
  const obj = o => {
    if (!o) return u16(0)
    if (objetos.has(o)) return u16(objetos.get(o))
    clase(o.t); objetos.set(o, num++); ESCRIBE[o.t](o)
  }
  const lista = a => { u16(a.length); a.forEach(obj) }
  const pos = o => { clase('HMCObject'); i32(o.y || 0); i32(o.x || 0); i32(66) }
  const estrato = o => { pos(o); str(o.name); str(o.note || ''); i32(66); const r = o.surface ? 0x7FFF : 0; i32(r); i32(r); obj(o.con); lista(o.up); lista(o.down) }
  const ESCRIBE = {
    HMCStratum: estrato,
    HMCComposite: o => { clase('HMCStratum'); estrato(o); u16(o.names.length); o.names.forEach(str); u16(o.names.length); o.names.forEach(() => str('')) },
    HMCRelation: o => { obj(o.a); obj(o.b); lista(o.dobleces); lista(o.tramos) },
    HMCSubRelation: () => { obj(null); obj(null); lista([]); if (v2) i32(1) },
    HMCDummy: o => { lista([]); pos(o) },
    HMCConRelation: o => { lista(o.members); if (v2) str('') },
  }
  const est = m.units.map(u => ({ t: u.names ? 'HMCComposite' : 'HMCStratum', con: null, up: [], down: [], ...u }))
  m.above.forEach(([a, b], i) => {
    const largo = i % 3 === 0 // algunas líneas llevan dobleces, como en los archivos reales
    const r = { t: 'HMCRelation', a: est[a], b: est[b], dobleces: largo ? [{ t: 'HMCDummy' }] : [], tramos: largo ? [{ t: 'HMCSubRelation' }] : [] }
    est[a].down.push(r); est[b].up.push(r)
  })
  ;(m.contemp || []).forEach(g => { const c = { t: 'HMCConRelation', members: g.map(i => est[i]) }; c.members.forEach(o => { o.con = c }) })
  for (let i = 0; i < 8; i++) u8(0)
  clase('CHarrisMatrixDoc'); i32(0); i32(0); u16(0); u16(0)
  lista(est)
  return Uint8Array.from(out)
}

export function escribirLST(m, { bom = false, sep = '\r\n' } = {}) {
  const nombre = u => (u.names ? u.names[0] : u.name), l = ['Matriz inventada', '', 'Name']
  m.units.forEach((u, i) => {
    l.push(nombre(u) + (u.note ? '      ' + u.note : ''))
    const de = (k, a) => l.push(`            ${k}: ${a.map(j => nombre(m.units[j])).join(', ')}`)
    de('above', m.above.filter(r => r[1] === i).map(r => r[0]))
    de('contemporary with', (m.contemp || []).filter(g => g.includes(i)).flatMap(g => g.filter(j => j !== i)))
    l.push('            equal to: ' + (u.names || []).slice(1).join(', '))
    de('below', m.above.filter(r => r[0] === i).map(r => r[1]))
  })
  const texto = l.join(sep) + sep
  if (bom) return new TextEncoder().encode('\uFEFF' + texto)
  return Uint8Array.from([...texto].map(c => c.charCodeAt(0))) // Windows-1252
}

export const INVENTADA = {
  units: [
    { name: '1', note: 'Capa superficial' }, { name: '2', note: 'Relleno con carbón' }, { name: '3', note: '', surface: true },
    { name: '4', note: '' }, { name: '5', names: ['5', '5A', '5B'], note: '' }, { name: '6', note: 'Piso' }, { name: '7', note: 'Roca madre' },
  ],
  above: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5], [5, 6]],
  contemp: [[3, 4]],
}
