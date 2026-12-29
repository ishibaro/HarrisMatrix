// Pruebas con la app abierta en Electron: vistas, estilos, idiomas, deshacer,
// archivos manipulados, guardar y abrir. Usa una carpeta de datos temporal: no
// toca los proyectos de quien las ejecuta.
import test, { before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { _electron } from 'playwright-core'
import { RAIZ, json, proyecto } from './util/cargar.mjs'
import { escribirHM, INVENTADA } from './util/arched.mjs'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echm-')), datos = path.join(tmp, 'datos')
const exe = createRequire(import.meta.url)('electron'), pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'))
const netlog = path.join(tmp, 'red.json') // todo lo que Chromium intenta por la red, también por su cuenta
let app, win, errores = [], veces = 0

async function abrirApp() {
  app = await _electron.launch({ executablePath: exe, args: [RAIZ, `--user-data-dir=${datos}`, `--log-net-log=${netlog}.${veces++}`], timeout: 60000 })
  win = await app.firstWindow()
  win.on('pageerror', e => errores.push(e.message))
  await win.waitForFunction(() => typeof LANG_DICT !== 'undefined' && LANG_DICT.strings && document.querySelector('#home-screen.active, .tab.active'))
  await win.waitForTimeout(300)
}
// Respuesta a los diálogos del sistema, y lo que la app les pidió
const responder = (abrir, guardar) => app.evaluate(({ dialog }, r) => {
  globalThis.__dlg = []
  dialog.showOpenDialog = async (_, o) => { globalThis.__dlg.push(o); return { canceled: !r.abrir, filePaths: r.abrir || [] } }
  dialog.showSaveDialog = async (_, o) => { globalThis.__dlg.push(o); return { canceled: !r.guardar, filePath: r.guardar || '' } }
}, { abrir, guardar })
const pedido = () => app.evaluate(() => globalThis.__dlg.at(-1).defaultPath)
const poner = d => win.evaluate(d => { closeModal(); document.getElementById('modal-root-2').innerHTML = ''; _undoHist = []; _undoIdx = -1; _loadProjectData(d); leaveHome(); switchTab('relmat') }, d)
const cuenta = () => win.evaluate(() => [DB.secciones.length, DB.unidades.length, DB.relaciones.length])

before(abrirApp)
after(async () => { await app?.close().catch(() => {}); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }) })
beforeEach(() => { errores = [] })

test('arranca, con la versión y el Electron que dice package.json', async t => {
  assert.equal(await win.evaluate(() => APP_VERSION), pkg.version)
  const v = await app.evaluate(() => process.versions)
  t.diagnostic(`Electron ${v.electron}, Chromium ${v.chrome}`)
  assert.equal(v.electron.split('.')[0], pkg.devDependencies.electron.match(/\d+/)[0])
})
test('la ventana está aislada del sistema', async () => {
  assert.deepEqual(await win.evaluate(() => [typeof require, typeof process, typeof window.electronAPI]), ['undefined', 'undefined', 'object'])
})

// Un GeoPackage exportado y después cambiado con SQL, como lo haría QGIS
const editado = async (nombre, sql) => {
  const f = path.join(tmp, nombre)
  await responder(null, f)
  await win.evaluate(() => exportGPKG())
  const out = await win.evaluate(async ([b, sql]) => {
    const db = new (await getSQL()).Database(new Uint8Array(b)); db.run('PRAGMA foreign_keys=ON')
    for (const q of sql) db.run(q)
    const o = [...db.export()]; db.close(); return o
  }, [[...fs.readFileSync(f)], sql])
  fs.writeFileSync(f, Buffer.from(out))
  await responder([f], null)
  return f
}
const lista = () => win.evaluate(() => [...document.querySelectorAll('.back li')].map(l => [l.closest('section').querySelector('h3').innerText.replace(/\s*\d+$/, '').trim(), l.querySelector('b').innerText, l.querySelector('input').checked]))
const aviso = async () => { const x = await win.locator('#ca-msg').innerText(); await win.locator('#ca-ok').click(); return x }
const base = () => {
  const d = proyecto(['A sobre B', 'B sobre C', 'C sobre D'])
  Object.assign(d.secciones[0], { lat: '19.40', lon: '-99.10', notes: 'uno\ndos' })
  d.muestras = [{ id: 'm1', ue_id: 'u-B', codigo: '1', bp: 3780, error: 35, cal: '', fecha_rel: '', material: '', x: null, y: 1.5, z: null }]
  return d
}

test('traer de QGIS: un archivo sin cambios no propone nada, aunque se siga trabajando aquí', async () => {
  for (const d of [base(), json('data/ejemplo-monte-tlaloc.harris.json')]) {
    await poner(d)
    await editado('igual.gpkg', [])
    await win.evaluate(() => { DB.unidades[0].etiqueta = 'cambio de aquí'; deleteRel(DB.relaciones[0].id) })
    await win.evaluate(() => importProject())
    assert.match(await aviso(), /QGIS no cambió nada/)
  }
})
test('traer de QGIS: nuevos, modificados y borrados; se deshace de una vez', async () => {
  await poner(base())
  await editado('cambios.gpkg', [
    "UPDATE ue SET tipo='Muro', munsell='10YR 5/4' WHERE id='u-A'", "UPDATE muestras SET c14_bp=3800, x=2 WHERE id='m1'",
    "UPDATE unidades_excavacion SET lat=19.5", "UPDATE proyecto SET director='Ana'",
    "INSERT INTO ue(id,unidad_excavacion_id,nombre) VALUES('u-E','s1','E')", "INSERT INTO relaciones(id,ue1_id,tipo,ue2_id) VALUES('rE','u-C','Corta','u-E')",
    "DELETE FROM relaciones WHERE ue2_id='u-D'", "DELETE FROM ue WHERE id='u-D'",
  ])
  await win.evaluate(() => importProject())
  assert.deepEqual((await lista()).map(x => x.join('|')), ['Nuevos|E|true', 'Nuevos|C · Corta · E|true', 'Modificados|Prueba|true', 'Modificados|S1|true', 'Modificados|A|true', 'Modificados|B:1|true', 'Borrados|D|true', 'Borrados|C · Sobre · D|true'])
  assert.equal(await win.locator('#bk-ok').innerText(), 'Traer los cambios (8)')
  const antes = await win.evaluate(() => JSON.stringify(DB))
  await win.locator('#bk-ok').click()
  const db = await win.evaluate(() => DB), u = n => db.unidades.find(x => x.nombre === n)
  assert.equal(u('A').tipo, 'Muro'); assert.match(u('A').color, /^#[0-9a-f]{6}$/); assert.equal(u('A').munsell_nombre, 'yellowish brown')
  assert.deepEqual([db.muestras[0].bp, db.muestras[0].x, db.muestras[0].y, db.muestras[0].error], [3800, 2, 1.5, 35])
  assert.deepEqual([db.secciones[0].lat, db.secciones[0].lon, db.secciones[0].notes, db.proyecto.director], ['19.5', '-99.10', 'uno\ndos', 'Ana'])
  assert.deepEqual([u('E').tipo, u('E').seccion_id, u('D')], ['Estrato', 's1', undefined])
  assert.deepEqual(db.relaciones.map(r => r.id), ['r0', 'r1', 'rE'])
  await win.evaluate(() => undo()); assert.equal(await win.evaluate(() => JSON.stringify(DB)), antes)
  await win.evaluate(() => redo())
  await win.evaluate(() => importProject()); assert.match(await aviso(), /ya tiene esos cambios/)
  assert.deepEqual(errores, [])
})
test('traer de QGIS: lo que cambió en los dos lados se pregunta, y no viene marcado', async () => {
  await poner(base())
  await editado('dos.gpkg', [
    "UPDATE ue SET tipo='Muro', etiqueta='de QGIS' WHERE id='u-A'", "UPDATE ue SET etiqueta='editada' WHERE id='u-C'",
    "DELETE FROM relaciones WHERE id='r2'", "DELETE FROM ue WHERE id='u-D'", "INSERT INTO ue(id,unidad_excavacion_id,nombre,tipo) VALUES('u-X',NULL,'X','Muro')",
    "INSERT INTO relaciones(id,ue1_id,tipo,ue2_id) VALUES('rX','u-A','cualquiera','u-B')",
  ])
  await win.evaluate(() => {
    ueById('u-A').etiqueta = 'de aquí'; DB.unidades = DB.unidades.filter(u => u.id !== 'u-C'); DB.relaciones = DB.relaciones.filter(r => r.id === 'r0')
    DB.muestras.push({ id: 'm2', ue_id: 'u-D', codigo: '9', bp: null }); saveSnapshot()
  })
  await win.evaluate(() => importProject())
  assert.deepEqual((await lista()).map(x => x.join('|')), ['Por decidir|A|false', 'Por decidir|C|false', 'Por decidir|D|false', 'Modificados|A|true', 'No se pueden traer|X|false', 'No se pueden traer|A · cualquiera · B|false'])
  assert.match(await win.locator('.back section').first().innerText(), /aquí de aquí, en QGIS de QGIS/)
  await win.locator('#bk-ok').click()
  assert.deepEqual(await win.evaluate(() => [ueById('u-A').tipo, ueById('u-A').etiqueta, DB.unidades.length, DB.muestras.length]), ['Muro', 'de aquí', 3, 2])
  await win.evaluate(() => importProject())
  await win.locator('.back section').first().locator('h3 input').check()
  await win.locator('#bk-ok').click()
  assert.deepEqual(await win.evaluate(() => [ueById('u-A').etiqueta, ueById('u-C').etiqueta, !!ueById('u-D'), DB.muestras.map(m => m.id)]), ['de QGIS', 'editada', false, ['m1']])
})
test('traer de QGIS: un punto movido cambia las coordenadas; lo que depende de algo sin marcar se omite', async () => {
  await poner(base())
  await win.evaluate(() => Object.assign(ueById('u-C'), { munsell: '10YR 5/4', munsell_nombre: 'yellowish brown', color: '#94764f' }))
  await editado('punto.gpkg', ["UPDATE ue SET munsell='10YR 4/3' WHERE id='u-C'", "UPDATE puntos SET geom=x'" + Buffer.from(await win.evaluate(() => [...gpkgPoint(-99.2, 19.6, 4326)])).toString('hex') + "'",
    "INSERT INTO ue(id,unidad_excavacion_id,nombre,tipo) VALUES('u-E','s1','<img src=x onerror=alert(1)>','Muro')", "INSERT INTO relaciones(id,ue1_id,tipo,ue2_id) VALUES('rE','u-D','Sobre','u-E')",
    "INSERT INTO puntos(geom,tipo) SELECT geom,'otro' FROM puntos"])
  await win.evaluate(() => importProject())
  assert.match(await win.locator('.back').innerText(), /sin sección, que no se traen: 1/)
  assert.equal(await win.locator('.back img').count(), 0)
  await win.locator('.back li input').first().uncheck()
  await win.locator('#bk-ok').click()
  assert.match(await aviso(), /No se trajeron 1/)
  assert.deepEqual(await win.evaluate(() => [DB.secciones[0].lat, DB.secciones[0].lon, DB.unidades.length, DB.relaciones.length]), ['19.6', '-99.2', 4, 3])
  // un código que no está en la tabla no conserva el color del anterior
  assert.deepEqual(await win.evaluate(() => { const u = ueById('u-C'); return [u.munsell, u.munsell_nombre, u.color] }), ['10YR 4/3', '', ''])
})
test('traer de QGIS: archivos de la 0.10.0, de otro proyecto, ajenos o abiertos en QGIS', async () => {
  await poner(base())
  const f = await editado('viejo.gpkg', ['DROP TABLE echm_original', "UPDATE ue SET tipo='Piso' WHERE id='u-B'"])
  await win.evaluate(() => { DB.unidades.push({ ...ueById('u-A'), id: 'u-N', nombre: 'N' }) })
  await win.evaluate(() => importProject())
  assert.match(await win.locator('.back').innerText(), /versión anterior/)
  assert.deepEqual((await lista()).map(x => x.join('|')), ['Por decidir|N|false', 'Modificados|B|true'])
  await win.keyboard.press('Escape')
  // de otro proyecto: se abre como proyecto, y se pregunta antes
  const o = proyecto(['X sobre Y']); o.proyecto.id = 'otro'; o.secciones[0].id = 's9'; o.unidades.forEach(u => { u.seccion_id = 's9' })
  await poner(o)
  await win.evaluate(() => { importProject() })
  await win.locator('#cc-ok').click()
  await win.waitForFunction(() => DB.unidades.length === 4)
  assert.deepEqual(await win.evaluate(() => [DB.proyecto.nombre, DB.secciones[0].lat, DB.muestras[0].bp, ueById('u-B').tipo, DB.relaciones.length]), ['Prueba', '19.4', 3780, 'Piso', 3])
  // abierto en QGIS: ni se lee ni se reemplaza
  fs.writeFileSync(f + '-wal', 'x')
  await win.evaluate(() => importProject()); assert.match(await aviso(), /tiene abierto este archivo/)
  const antes = fs.readFileSync(f)
  await responder([f], f); await win.evaluate(() => exportGPKG()); assert.match(await aviso(), /tiene abierto ese archivo/)
  assert.ok(antes.equals(fs.readFileSync(f)))
  fs.rmSync(f + '-wal')
  // ajeno o dañado
  await editado('ajeno.gpkg', ['DROP TABLE relaciones']); await win.evaluate(() => importProject()); assert.match(await aviso(), /no se exportó desde este programa/)
  fs.writeFileSync(f, 'nada'); await responder([f], null); await win.evaluate(() => importProject()); assert.match(await aviso(), /No se pudo leer/)
  assert.deepEqual(errores, [])
})

test('todas las vistas, en los tres estilos, dos temas y dos idiomas, sin errores ni textos sin traducir', { timeout: 180000 }, async () => {
  await poner(json('data/ejemplo.harris.json'))
  for (const lang of ['es', 'en']) {
    await win.evaluate(l => setLang(l), lang)
    for (const estilo of ['estratos', 'corte', 'clasico']) for (const tema of ['light', 'dark']) {
      await win.evaluate(([e, t]) => { setPref('style', e); if (document.documentElement.getAttribute('data-theme') !== t) toggleTheme() }, [estilo, tema])
      for (const tab of ['secciones', 'unidades', 'muestras', 'relmat', 'diagnostico', 'help']) {
        const texto = await win.evaluate(v => { switchTab(v); return document.getElementById('work-area').innerText }, tab)
        const donde = `${tab}, ${estilo}, ${tema}, ${lang}`
        assert.ok(texto.length > 40, donde + ': vacía')
        const claves = await win.evaluate(x => Object.keys(LANG_DICT.strings).filter(k => k.includes('_') && new RegExp('(^|\\s)' + k + '(\\s|$)').test(x)), texto)
        assert.deepEqual(claves, [], donde + ': texto sin traducir')
      }
    }
  }
  await win.evaluate(async () => { setPref('style', 'estratos'); await setLang('es') })
  assert.deepEqual(errores, [])
})
test('deshacer y rehacer: añadir y borrar relaciones', async () => {
  await poner(proyecto(['A sobre B', 'B sobre C']))
  await win.evaluate(() => { deleteRel(DB.relaciones[0].id) })
  assert.deepEqual(await cuenta(), [1, 3, 1])
  await win.evaluate(() => undo()); assert.deepEqual(await cuenta(), [1, 3, 2])
  await win.evaluate(() => redo()); assert.deepEqual(await cuenta(), [1, 3, 1])
  await win.evaluate(() => { undo(); undo(); undo() }); assert.deepEqual(await cuenta(), [1, 3, 2]) // no pasa del principio
})
test('deshacer lleva a la sección del cambio, y no guarda más de 50 pasos', async () => {
  const d = proyecto(['A sobre B'])
  d.secciones.push({ id: 's2', nombre: 'S2', lat: '', lon: '' })
  await poner(d)
  assert.equal(await win.evaluate(() => { setActiveSec('s2'); ensureUE('Z'); saveSnapshot(); setActiveSec('s1'); undo(); return activeSecId }), 's2')
  assert.equal(await win.evaluate(() => { for (let i = 0; i < 70; i++) { ensureUE('N' + i); saveSnapshot() } return _undoHist.length }), 50)
})
test('crear una sección o cambiar el proyecto se deshace y se rehace', async () => {
  await poner(proyecto(['A sobre B']))
  const nombres = () => win.evaluate(() => [DB.proyecto.nombre, ...DB.secciones.map(s => s.nombre)])
  await win.evaluate(() => { ensureUE('C'); saveSnapshot(); openSecForm(); document.getElementById('s-nom').value = 'S2'; saveSec(null) })
  await win.evaluate(() => { openProject(); document.getElementById('p-nom').value = 'Otro'; saveProject() })
  assert.deepEqual(await nombres(), ['Otro', 'S1', 'S2'])
  await win.evaluate(() => undo()); assert.deepEqual(await nombres(), ['Prueba', 'S1', 'S2'])
  await win.evaluate(() => undo()); assert.deepEqual(await nombres(), ['Prueba', 'S1'])
  assert.deepEqual(await cuenta(), [1, 3, 1])
  await win.evaluate(() => { redo(); redo() }); assert.deepEqual(await nombres(), ['Otro', 'S1', 'S2'])
})
test('Ctrl+Z mientras se escribe deshace el texto, no el proyecto', async () => {
  await poner(proyecto(['A sobre B']))
  await win.evaluate(() => { ensureUE('C'); saveSnapshot(); render(); const i = document.createElement('input'); i.id = 'prueba'; document.body.appendChild(i); i.focus() })
  await win.keyboard.type('hola')
  await win.evaluate(() => undoAny('undo'))
  assert.deepEqual(await cuenta(), [1, 3, 1])
  assert.notEqual(await win.evaluate(() => { const i = document.getElementById('prueba'), v = i.value; i.remove(); return v }), 'hola')
})

test('un archivo manipulado no ejecuta código en ninguna vista', { timeout: 120000 }, async () => {
  const malo = `x"'><img src=x onerror="window.__xss=1">`, js = `');window.__xss=1;('`
  const ue = (id, n) => ({ id, seccion_id: malo, nombre: malo + n, tipo: malo, orden: malo, pos_modo: 'alinear', pos_a: js, pos_b: malo, etiqueta: malo, descripcion: malo, munsell: malo, munsell_nombre: malo, color: '#fff"' + malo, composicion: malo, inclusiones: malo })
  const d = {
    format: 'harris-matrix', version: 6, proyecto: { id: malo, nombre: malo, director: malo, temporada: malo, fecha: malo },
    secciones: [{ id: malo, nombre: malo, lat: malo, lon: malo, notes: malo }],
    unidades: [ue(js, 1), ue(malo, 2), { ...ue('ok', 3), nombre: 7, descripcion: { a: 1 } }],
    muestras: [{ id: js, ue_id: js, codigo: malo, material: malo, bp: malo, error: malo, cal: malo, x: malo, y: malo, z: malo, notas: malo }],
    relaciones: [{ id: js, ue1_id: js, tipo: 'Sobre', ue2_id: malo }, { id: malo, ue1_id: malo, tipo: malo, ue2_id: 'ok' }, { id: 'q', ue1_id: malo, tipo: 'Sobre', ue2_id: 'ok' }],
  }
  await poner(d)
  for (const estilo of ['estratos', 'corte', 'clasico']) {
    await win.evaluate(e => setPref('style', e), estilo)
    for (const tab of ['secciones', 'unidades', 'muestras', 'relmat', 'diagnostico', 'mapa']) { await win.evaluate(v => switchTab(v), tab); await win.waitForTimeout(60) }
    for (const f of ['openUEPopup', 'openUEForm']) await win.evaluate(f => { window[f](DB.unidades[0].id) }, f)
    await win.waitForTimeout(100)
    // todo lo que se puede pulsar con datos del proyecto dentro
    await win.evaluate(() => { document.querySelectorAll('[onclick]').forEach(e => new Function(e.getAttribute('onclick'))); closeModal() })
  }
  assert.equal(await win.evaluate(() => window.__xss), undefined)
  assert.equal(await win.evaluate(() => document.querySelectorAll('img[src="x"]').length), 0)
  await win.evaluate(() => setPref('style', 'estratos'))
})
test('un archivo con ids reservados o filas que no son objetos no estropea la app', async () => {
  const d = proyecto(['A sobre B', 'B sobre C'])
  d.secciones[0].id = '__proto__'; d.unidades.forEach(u => { u.seccion_id = '__proto__' }); d.unidades[0].id = 'constructor'; d.relaciones[0].ue1_id = 'constructor'
  d.unidades.push(null, 7, 'x', []); d.relaciones.push(null); d.muestras = [null, { ue_id: 'u-B' }]; delete d.unidades[1].nombre
  await poner(d)
  for (const tab of ['secciones', 'unidades', 'muestras', 'relmat', 'diagnostico']) await win.evaluate(v => switchTab(v), tab)
  assert.deepEqual(await cuenta(), [1, 3, 2])
  assert.deepEqual(await win.evaluate(() => [[][0] === undefined, ({}).k === undefined, analyze().numPhases, !!DB.muestras[0].id]), [true, true, 3, true])
  assert.deepEqual(errores, [])
})
test('un archivo que no se puede dibujar no reemplaza el proyecto abierto', async () => {
  await poner(proyecto(['A sobre B']))
  const n = 30000, d = proyecto(Array.from({ length: n }, (_, i) => `${i} sobre ${i + 1}`)) // más niveles de los que caben en el cálculo
  win.evaluate(t => { openProjectText(t) }, JSON.stringify(d))
  await win.locator('#cc-ok').click()
  await win.locator('#ca-ok').click({ timeout: 60000 })
  assert.deepEqual(await cuenta(), [1, 2, 1])
  assert.deepEqual(await win.evaluate(() => _undoHist.length), 1)
})
test('la página solo puede cargar sus archivos y el fondo del mapa, y no tiene cámara, micrófono ni ubicación', async () => {
  const r = await win.evaluate(async () => {
    const no = []; document.addEventListener('securitypolicyviolation', e => no.push(e.effectiveDirective))
    const pide = f => f().then(() => 'sí', () => 'no')
    const i = new Image(); i.src = 'https://example.com/x.png'
    const f = document.createElement('iframe'); f.src = 'data:text/html,x'; document.body.append(f)
    const s = document.createElement('script'); s.src = 'https://example.com/x.js'; document.body.append(s)
    const red = await pide(() => fetch('https://example.com/')), propio = await pide(() => fetch('lang/es.json'))
    const camara = await pide(() => navigator.mediaDevices.getUserMedia({ audio: true }))
    const permiso = (await navigator.permissions.query({ name: 'geolocation' })).state
    await new Promise(r => setTimeout(r, 200)); f.remove(); s.remove()
    return { red, propio, camara, permiso, no: [...new Set(no)].sort() }
  })
  assert.deepEqual(r, { red: 'no', propio: 'sí', camara: 'no', permiso: 'denied', no: ['connect-src', 'frame-src', 'img-src', 'script-src-elem'] })
  errores = []
})
test('un archivo de una versión futura, o que no es un proyecto, no reemplaza el actual', async () => {
  await poner(proyecto(['A sobre B']))
  for (const x of ['{"version":99,"secciones":[],"unidades":[]}', '{"a":1}', 'nada']) {
    win.evaluate(t => { openProjectText(t) }, x)
    await win.locator('#ca-ok').click()
  }
  assert.deepEqual(await cuenta(), [1, 2, 1])
})

test('guardar y volver a abrir da el mismo proyecto; el esquema 7 solo si usa "Igual a"', async () => {
  for (const [rels, version] of [[['A sobre B', 'B sobre C'], 6], [['A sobre B', 'B igual C'], 7]]) {
    const f = path.join(tmp, `p${version}.harris.json`)
    await poner(proyecto(rels))
    await responder(null, f)
    await win.evaluate(() => exportProject())
    const d = JSON.parse(fs.readFileSync(f, 'utf8'))
    assert.equal(d.version, version)
    await poner(proyecto(['X sobre Y']))
    await responder([f], null)
    win.evaluate(() => { importProject() })
    await win.locator('#cc-ok').click()
    await win.waitForFunction(n => DB.unidades.length === n, 3)
    assert.deepEqual(await win.evaluate(() => DB.relaciones), d.relaciones)
  }
})
test('importar un .hm desde "Abrir" añade una sección al proyecto', async () => {
  const f = path.join(tmp, 'inventada.hm')
  fs.writeFileSync(f, escribirHM(INVENTADA))
  await poner(proyecto(['A sobre B']))
  await responder([f], null)
  win.evaluate(() => { importProject() })
  await win.locator('#imp-ok').click()
  await win.waitForFunction(() => DB.secciones.length === 2)
  assert.deepEqual(await win.evaluate(() => analyze().layout.named.map(analyze().boxName).filter(n => n.includes('='))), ['5=5A=5B'])
})
test('eliminar una sección elimina lo que contiene, y se puede deshacer', async () => {
  await poner(json('data/ejemplo.harris.json'))
  const antes = await cuenta()
  win.evaluate(() => { doDelSec(DB.secciones[0].id) })
  await win.locator('#cc-ok').click()
  await win.waitForFunction(n => DB.secciones.length === n - 1, antes[0])
  assert.equal(await win.evaluate(() => DB.unidades.filter(u => !secById(u.seccion_id)).length + DB.relaciones.filter(r => !ueById(r.ue1_id)).length), 0)
  await win.evaluate(() => undo())
  assert.deepEqual(await cuenta(), antes)
})
test('exportar fechas: propone la curva, avisa de lo que falta y guarda sin reemplazar nada', async () => {
  const d = proyecto(['A sobre B', 'B sobre C']), dir = path.join(tmp, 'salida')
  fs.mkdirSync(dir, { recursive: true })
  Object.assign(d.secciones[0], { lat: '-13.16', lon: '-72.54' })
  d.secciones.push({ id: 's2', nombre: 'S2 <b>', lat: '19', lon: '-99' })
  d.unidades.push({ id: 'x', seccion_id: 's2', nombre: 'X', tipo: 'Estrato' }, { id: 'y', seccion_id: 's2', nombre: 'Y', tipo: 'Estrato' })
  d.relaciones.push({ id: 'c1', ue1_id: 'x', tipo: 'Sobre', ue2_id: 'y' }, { id: 'c2', ue1_id: 'y', tipo: 'Sobre', ue2_id: 'x' })
  d.muestras = [['u-A', 900, 30], ['u-B', 1000, null], ['u-C', 1100, 30], ['x', 500, 30]].map(([u, bp, error], i) => ({ id: 'm' + i, ue_id: u, codigo: '1', bp, error, material: '' }))
  await poner(d)
  await win.evaluate(() => switchTab('muestras'))
  await win.locator('#btn-dates').click()
  const texto = () => win.locator('.modal').innerText()
  assert.match(await win.locator('#dx-curves').innerText(), /SHCal20 \(2\)/)
  assert.match(await texto(), /Fechas que se exportan: 2\. Pares de orden: 1/); assert.match(await texto(), /S1:B:1: sin error/)
  await win.locator('[name=dx-all][value="1"]').check()
  assert.match(await texto(), /SHCal20 \(2\), IntCal20 \(1\)/); assert.match(await texto(), /ciclo[^]*S2 <b>/)
  await responder(null, null); await win.locator('#dx-ok').click(); await win.waitForTimeout(200) // cancelar deja el cuadro abierto
  assert.equal(await win.locator('#dx-ok').count(), 1)
  await responder([dir], null)
  await win.locator('#dx-ok').click(); assert.match(await aviso(), /prueba_fechas/)
  const leer = (c, f) => fs.readFileSync(path.join(dir, c, f), 'utf8')
  assert.deepEqual(fs.readdirSync(path.join(dir, 'prueba_fechas')).sort(), ['analisis.R', 'fechas.csv', 'orden.csv'])
  assert.equal(leer('prueba_fechas', 'orden.csv'), 'mas_reciente,mas_antigua\r\nS1:A:1,S1:C:1\r\n')
  assert.equal(leer('prueba_fechas', 'fechas.csv').trim().split('\r\n').length, 4)
  assert.equal(leer('prueba_fechas', 'analisis.R'), fs.readFileSync(path.join(RAIZ, 'renderer/r/es.R'), 'utf8'))
  await win.evaluate(() => openDates()); await win.locator('#dx-ok').click(); await aviso()
  assert.deepEqual(fs.readdirSync(dir).sort(), ['prueba_fechas', 'prueba_fechas_2'])
  assert.equal(await win.evaluate(() => window.electronAPI.saveDates([{ name: '../x', text: '' }], 'x')), null)
  assert.equal(await win.evaluate(() => activeSecId), 's1')
  assert.deepEqual(errores, [])
})
test('ficha de la muestra: la fecha se calibra al escribir, con la curva de su hemisferio', async () => {
  const d = proyecto(['A sobre B'])
  d.secciones[0].lat = '-13.16'
  await poner(d)
  await win.evaluate(() => openSampleForm('u-A'))
  assert.equal(await win.locator('#sm-plot svg').count(), 0)
  await win.locator('#sm-bp').fill('1565'); assert.equal(await win.locator('#sm-plot svg').count(), 0) // falta el error
  await win.locator('#sm-err').fill('35')
  await win.locator('#sm-plot svg').waitFor()
  assert.match(await win.locator('#sm-plot').innerText(), /95,4 %[^]*d\. C\.[^]*Mediana[^]*SHCal20/)
  assert.doesNotMatch(await win.locator('#sm-plot').innerHTML(), /NaN|undefined/)
  await win.locator('#sm-bp').fill('-500')
  await win.waitForFunction(() => /fuera de SHCal20/.test(document.getElementById('sm-plot').innerText))
  await win.locator('#sm-err').fill('')
  await win.waitForFunction(() => !document.getElementById('sm-plot').innerHTML)
  assert.deepEqual(errores, [])
})
test('gráfica de la sección, curva de cada muestra y ficha de la unidad', async () => {
  const d = proyecto(['A sobre B', 'B sobre C'])
  d.secciones[0].lat = '19'
  d.muestras = [['A', 1500, 30], ['B', 900, 30], ['C', 1800, null]].map(([u, bp, error], i) => ({ id: 'm' + i, ue_id: 'u-' + u, codigo: 'k' + i, bp, error, cal: 'mío' }))
  await poner(d)
  await win.evaluate(() => { switchTab('muestras'); setSamplesView('chart') })
  await win.locator('.cal-row').first().waitFor()
  const filas = () => win.locator('.cal-row .cal-name').allTextContents()
  assert.deepEqual(await filas(), ['B:k1', 'A:k0']) // por fecha: la más reciente, arriba
  await win.evaluate(() => setCalOrder('matrix')); await win.waitForFunction(() => document.querySelector('.cal-row .cal-name')?.textContent === 'A:k0')
  assert.deepEqual(await filas(), ['A:k0', 'B:k1'])
  assert.match(await win.locator('.cal-foot').innerText(), /rcarbon[^]*sin fecha calibrada: 1/)
  await win.locator('.cal-row').first().click()
  assert.equal(await win.locator('#sm-dr').isVisible(), false)
  await win.locator('#sm-cur').selectOption('Marine20'); await win.locator('#sm-dr').waitFor()
  await win.waitForFunction(() => /Falta la corrección/.test(document.getElementById('sm-plot').innerText))
  await win.locator('#sm-dr').fill('-120'); await win.locator('#sm-dre').fill('45')
  await win.waitForFunction(() => /ΔR -120 ± 45/.test(document.getElementById('sm-plot').innerText))
  await win.evaluate(() => saveSample('u-A', 'm0'))
  assert.deepEqual(await win.evaluate(() => { const m = muestraById('m0'); return [m.curva, m.dr, m.dr_err, m.cal] }), ['Marine20', -120, 45, 'mío'])
  await win.evaluate(() => { openSampleForm('u-A', 'm0'); saveSample('u-A', 'm0') }) // abrir y guardar no cambia nada
  assert.deepEqual(await win.evaluate(() => { const m = muestraById('m0'); return [m.curva, m.dr, m.dr_err] }), ['Marine20', -120, 45])
  await win.evaluate(() => { openSampleForm('u-B', 'm1'); document.getElementById('sm-cur').value = 'Marine20'; onSampleCurve('u-B', 'm1') }) // propone la ΔR ya escrita
  assert.equal(await win.locator('#sm-dr').inputValue(), '-120')
  await win.evaluate(() => { closeModal2(); openSecForm('s1') })
  await win.locator('#s-cur').selectOption('SHCal20'); await win.evaluate(() => saveSec('s1'))
  assert.equal(await win.evaluate(() => dateCurve(muestraById('m1'), secById('s1'))), 'SHCal20')
  await win.evaluate(() => { setSamplesView('table'); switchTab('relmat'); openUEPopup('u-B') }) // al lado de la matriz o, si la ventana es estrecha, en un cuadro
  await win.locator('.cal-mini svg').first().waitFor()
  assert.match(await win.locator('.cal-mini').first().innerText(), /95,4 %/)
  await win.evaluate(() => closeModal())
  assert.deepEqual(errores, [])
})
test('mapa: el punto muestra la columna de su sección, y al pulsarla se abre su matriz', async () => {
  const d = proyecto(['A sobre B', 'B sobre C'])
  d.secciones[0].lat = '19.4'; d.secciones[0].lon = '-98.7'
  d.secciones.push({ id: 's2', nombre: '<b>S2</b>', lat: '19.4', lon: '-98.7' }, { id: 's3', nombre: 'S3', lat: '19.5', lon: '-98.6' })
  await poner(d)
  await win.evaluate(() => { setActiveSec('s3'); switchTab('mapa') })
  await win.waitForFunction(() => document.querySelectorAll('.map-pt').length === 2) // dos secciones en el mismo sitio
  await win.waitForTimeout(500)
  await win.locator('.map-pt').first().click()
  assert.deepEqual(await win.locator('.map-sec b').allInnerTexts(), ['S1', '<b>S2</b>'])
  assert.equal(await win.locator('.map-sec').first().locator('svg.core rect').count(), 4)
  await win.locator('.map-sec').first().click()
  assert.deepEqual(await win.evaluate(() => [activeSecId, currentTab, document.querySelectorAll('#mat-g path').length > 1]), ['s1', 'relmat', true])
})
test('CSV: como capa se recuerda dónde está el archivo, y se corrige en otra máquina; como secciones añade, actualiza y se deshace', async () => {
  await poner({ ...proyecto(['A sobre B']), proyecto: { id: 'p-csv', nombre: 'CSV' } })
  const f = path.join(tmp, 'sondeos.csv')
  fs.writeFileSync(f, 'Sondeo;Este;Norte;Notas\nS1;486017,288;2148644,893;uno\nP2;530257,647;2146462,786;<img src=x onerror=window.__xss=1>\nP2;530300;2146500;\nMal;5;5;\n')
  const abrir = async () => {
    await responder([f])
    await win.evaluate(() => switchTab('mapa'))
    await win.locator('.map-bar button').first().click()
    await win.locator('#csv-zone').waitFor()
    assert.ok(await win.locator('#csv-ok').isDisabled()) // falta la zona, que es obligatoria
    await win.selectOption('#csv-zone', '14'); await win.selectOption('#csv-south', '0')
    assert.equal(await win.locator('.csv-bad li').count(), 1)
  }
  const antes = await win.evaluate(() => JSON.stringify(DB))
  await abrir(); await win.fill('#csv-title', 'Mis sondeos'); await win.locator('#csv-ok').click()
  await win.waitForFunction(() => leafletMap && layerGroup?.getLayers().length === 3)
  // el proyecto guarda el nombre y la ruta, no los datos
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => [c.nombre, c.ruta])), [['Mis sondeos', f]])
  assert.ok(!(await win.evaluate(() => JSON.stringify(DB))).includes('530257'))
  await win.evaluate(() => layerGroup.getLayers()[1].openPopup())
  await win.locator('.map-attr dd').first().waitFor()
  await win.locator('.map-layers input').uncheck()
  assert.equal(await win.evaluate(() => layerGroup.getLayers().length), 0)
  await win.locator('.map-layers input').check()

  // en otra máquina: la ruta no existe, se elige el archivo y la capa vuelve igual
  const otra = await win.evaluate(() => { const d = JSON.parse(JSON.stringify(DB)); d.capas[0].ruta = 'C:\\\\Users\\\\otra\\\\sondeos.csv'; return d })
  await poner(otra); await win.evaluate(() => switchTab('mapa'))
  await win.locator('.map-layers .bad p button').click()
  await win.waitForFunction(() => !document.querySelector('.map-layers .bad') && layerGroup?.getLayers().length === 3)
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => [c.nombre, c.ruta])), [['Mis sondeos', f]])
  // una ruta escrita en un proyecto solo se lee si ese archivo se eligió antes en este equipo
  const ajeno = path.join(tmp, 'ajeno.csv'); fs.writeFileSync(ajeno, 'a,b\n1,2')
  assert.equal(await win.evaluate(r => window.electronAPI.readLayer(r), ajeno), null)
  // al abrir de nuevo el proyecto se lee otra vez el archivo
  await poner(await win.evaluate(() => JSON.parse(JSON.stringify(DB)))); await win.evaluate(() => switchTab('mapa'))
  await win.waitForFunction(() => layerData.get(DB.capas[0].id)?.feats?.length === 3)
  await win.locator('.map-layers button').last().click()
  assert.equal(await win.locator('.map-layers').count(), 0)
  await win.evaluate(() => undo()); assert.equal(await win.locator('.map-layers li').count(), 1)
  await win.evaluate(d => { _undoHist = []; _undoIdx = -1; _loadProjectData(JSON.parse(d)); render() }, antes)

  await abrir(); await win.locator('input[value=sections]').check(); await win.locator('#csv-ok').click()
  assert.deepEqual(await win.evaluate(() => DB.secciones.map(s => [s.nombre, s.lat])), [['S1', '19.4321'], ['P2', '19.4122'], ['P2 (2)', '19.4125357']])
  assert.deepEqual(await cuenta(), [3, 2, 1])
  await win.evaluate(() => undo())
  assert.equal(await win.evaluate(() => JSON.stringify(DB)), antes)
  assert.equal(await win.evaluate(() => window.__xss), undefined)
  assert.deepEqual(errores, [])
})
test('capas GeoJSON, KML y KMZ: se dibujan, se recuerdan y no ejecutan nada', async () => {
  await poner(proyecto(['A sobre B']))
  await win.evaluate(() => { layerData.clear(); switchTab('mapa') })
  const malo = '<img src=x onerror=window.__xss=1>', cd = s => `<![CDATA[${s}]]>`
  const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document>
    <NetworkLink><Link><href>https://example.com/x.kml</href></Link></NetworkLink>
    <Folder><Placemark><name>${cd('Cala ' + malo)}</name><description>${cd('<b>Nivel</b><br>dos' + malo)}</description><ExtendedData><Data name="tipo"><value>pozo</value></Data><SchemaData><SimpleData name="prof">1.2</SimpleData></SchemaData></ExtendedData><Point><coordinates>-98.71,19.41,0</coordinates></Point></Placemark>
    <Placemark><MultiGeometry><LineString><coordinates>-98.71,19.41 -98.70,19.42</coordinates></LineString><Polygon><outerBoundaryIs><LinearRing><coordinates>-98.72,19.40 -98.71,19.40 -98.71,19.41 -98.72,19.40</coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>-98.715,19.402 -98.712,19.402 -98.712,19.405 -98.715,19.402</coordinates></LinearRing></innerBoundaryIs></Polygon></MultiGeometry></Placemark>
    <Placemark><gx:Track><gx:coord>-98.71 19.41 0</gx:coord><gx:coord>-98.72 19.42 0</gx:coord></gx:Track></Placemark></Folder></Document></kml>`
  // un KMZ mínimo: cabecera, datos comprimidos e índice
  const kmz = t => {
    const d = Buffer.from(t), z = deflateRawSync(d), n = Buffer.from('doc.kml'), h = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22)
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt16LE(n.length, 26)
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28)
    e.writeUInt32LE(0x06054b50); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + n.length, 12); e.writeUInt32LE(30 + n.length + z.length, 16)
    return Buffer.concat([h, n, z, c, n, e])
  }
  const archivos = { 'a.kml': kml, 'b.kmz': kmz(kml), 'c.geojson': JSON.stringify({ type: 'Feature', properties: { nombre: malo, dato: malo }, geometry: { type: 'Point', coordinates: [-98.7, 19.4] } }) }
  let i = 0
  for (const [n, d] of Object.entries(archivos)) {
    fs.writeFileSync(path.join(tmp, n), d); await responder([path.join(tmp, n)])
    await win.locator('.map-bar button').first().click()
    await win.waitForFunction(k => DB.capas.length === k && layerData.get(DB.capas[k - 1].id)?.feats, ++i)
  }
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => [c.nombre, c.tipo, layerData.get(c.id).feats.length])), [['a', 'kml', 3], ['b', 'kml', 3], ['c', 'geojson', 1]])
  const [uno, dos] = await win.evaluate(() => DB.capas.slice(0, 2).map(c => layerData.get(c.id).feats))
  assert.deepEqual(uno, dos)
  assert.deepEqual(uno[0].props, [['Descripción', 'Nivel dos'], ['tipo', 'pozo'], ['prof', '1.2']])
  assert.deepEqual(uno.map(f => [f.pts.length, f.lines.length, f.areas.map(a => a.length)]), [[1, 0, []], [0, 1, [2]], [0, 1, []]])
  await win.waitForFunction(() => layerGroup?.getLayers().length === 9)
  for (const k of [6, 7, 8]) { await win.evaluate(k => layerGroup.getLayers()[k].openPopup(), k); await win.locator('.map-attr b').first().waitFor() }

  // un KMZ pequeño que al abrirse ocuparía más de 300 MB
  fs.writeFileSync(path.join(tmp, 'e.kmz'), kmz(Buffer.alloc(301 * 1024 * 1024, 32))); await responder([path.join(tmp, 'e.kmz')])
  await win.locator('.map-bar button').first().click()
  assert.match(await win.locator('#ca-msg').innerText(), /300 MB/); await win.keyboard.press('Escape')
  // uno dañado no se añade; uno que se daña después, avisa
  fs.writeFileSync(path.join(tmp, 'd.kml'), '<kml><Placemark>'); await responder([path.join(tmp, 'd.kml')])
  await win.locator('.map-bar button').first().click()
  await win.locator('.modal').waitFor(); await win.keyboard.press('Escape')
  assert.equal(await win.evaluate(() => DB.capas.length), 3)
  fs.writeFileSync(path.join(tmp, 'a.kml'), 'nada')
  await poner(await win.evaluate(() => JSON.parse(JSON.stringify(DB)))); await win.evaluate(() => switchTab('mapa'))
  await win.waitForFunction(() => layerData.get(DB.capas[2].id)?.feats && layerData.get(DB.capas[0].id)?.err)
  await win.waitForFunction(() => document.querySelectorAll('.map-layers .bad').length === 1)
  // cambiar el nombre
  await win.locator('.map-layers li').nth(2).locator('button').first().click()
  await win.fill('#layer-name', 'Límite'); await win.keyboard.press('Enter')
  assert.equal(await win.evaluate(() => DB.capas[2].nombre), 'Límite')
  assert.equal(await win.evaluate(() => window.__xss), undefined)
  assert.deepEqual(errores, [])
})
test('capas GeoPackage y Shapefile: elegir entre varias, recordarlas y corregir la ruta', async () => {
  const datos = path.join(import.meta.dirname, 'datos'), anadir = async f => { await responder([f]); await win.locator('.map-bar button').first().click() }
  const listas = n => win.waitForFunction(n => DB.capas.length === n && DB.capas.every(c => layerData.get(c.id)?.feats), n)
  await poner(proyecto(['A sobre B'])); await win.evaluate(() => switchTab('mapa'))
  const f = path.join(tmp, 'varias.gpkg'); fs.copyFileSync(path.join(datos, 'varias.gpkg'), f)
  await anadir(f); await win.locator('#tbl-ok').waitFor()
  assert.equal(await win.locator('input[name=tbl]').count(), 4)
  await win.locator('input[name=tbl]').nth(1).check(); await win.locator('#tbl-ok').click(); await listas(2)
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => [c.nombre, c.tabla, layerData.get(c.id).feats.map(f => f.name)])), [['límites', 'límites', ['Límite', 'Dos partes']], ['caminos', 'caminos', ['Calzada']]])
  const [lat, lon] = await win.evaluate(() => layerData.get(DB.capas[1].id).feats[0].lines[0][0]) // está en UTM
  assert.ok(Math.abs(lat - 19.4112) < 1e-7 && Math.abs(lon + 98.715) < 1e-7)
  await anadir(path.join(datos, 'uno_z.gpkg')); await listas(3) // una sola capa: no pregunta; con altura y sin cerrar en QGIS
  await anadir(path.join(datos, 'poligonos.shp')); await listas(4) // con los archivos que lo acompañan
  assert.equal(await win.evaluate(() => layerData.get(DB.capas[3].id).feats[0].name), 'Límite')

  // el símbolo de cada capa dice qué tiene
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => layerData.get(c.id).kinds)), [['areas'], ['lines'], ['lines'], ['areas']])
  assert.equal(await win.locator('.map-layers li').first().locator('.map-sym path').count(), 1)
  // con el lápiz: otras capas del mismo archivo, sin tocar las de otros
  const lapiz = async () => { await win.locator('.map-layers li').first().locator('button').first().click(); await win.locator('#layer-tables input').first().waitFor() }
  const marcas = () => win.locator('#layer-tables input').evaluateAll(e => e.map(x => x.checked))
  await lapiz(); assert.deepEqual(await marcas(), [true, true, false, false])
  await win.locator('#layer-tables input').nth(1).uncheck(); await win.locator('#layer-tables input').nth(2).check()
  await win.fill('#layer-name', 'Contorno'); await win.locator('.modal .primary').click()
  await win.waitForFunction(() => DB.capas.length === 4 && DB.capas[1].nombre === 'bancos')
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => c.nombre)), ['Contorno', 'bancos', 'uno_z', 'poligonos'])
  await lapiz(); assert.deepEqual(await marcas(), [true, false, true, false])
  await win.keyboard.press('Escape')
  await win.evaluate(() => undo()); await listas(4)
  assert.deepEqual(await win.evaluate(() => DB.capas.map(c => c.nombre)), ['límites', 'caminos', 'uno_z', 'poligonos'])

  // el archivo se mueve: al elegirlo de nuevo se recupera la misma capa, sin preguntar
  const g = path.join(tmp, 'movido.gpkg'); fs.renameSync(f, g)
  await poner(await win.evaluate(() => JSON.parse(JSON.stringify(DB)))); await win.evaluate(() => switchTab('mapa'))
  await win.waitForFunction(() => document.querySelectorAll('.map-layers .bad').length === 2)
  await responder([g]); await win.locator('.map-layers .bad p button').nth(1).click()
  await win.waitForFunction(() => document.querySelectorAll('.map-layers .bad').length === 1)
  assert.deepEqual(await win.evaluate(() => [DB.capas[1].tabla, layerData.get(DB.capas[1].id).feats[0].name]), ['caminos', 'Calzada'])
  assert.deepEqual(errores, [])
})
test('GeoPackage con trampa: una vista sin fin o una tabla virtual no se leen; una vista normal, sí', async () => {
  const r = await win.evaluate(async () => {
    const S = await getSQL(), prueba = async sql => {
      const db = new S.Database()
      db.run("CREATE TABLE gpkg_contents(table_name,data_type,identifier);CREATE TABLE gpkg_geometry_columns(table_name,column_name,geometry_type_name,srs_id);CREATE TABLE gpkg_spatial_ref_sys(srs_id,srs_name,organization,organization_coordsys_id);INSERT INTO gpkg_contents VALUES('x','features','x');INSERT INTO gpkg_geometry_columns VALUES('x','geom','POINT',4326);INSERT INTO gpkg_spatial_ref_sys VALUES(4326,'w','EPSG',4326);CREATE TABLE y(geom,nombre)")
      db.run('INSERT INTO y VALUES(?,?)', [gpkgPoint(-98.7, 19.4, 4326), 'uno']); db.run(sql)
      const b = db.export(); db.close()
      try { return [(await gpkgTables(b))[0].count, (await readGPKG(b, { table: 'x' })).length] } catch (e) { return e.why }
    }
    return [await prueba('CREATE VIEW x AS SELECT * FROM y'), await prueba('CREATE VIEW x AS WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n) SELECT i AS geom FROM n'), await prueba('CREATE VIRTUAL TABLE x USING fts3(geom)')]
  })
  assert.deepEqual(r, [[1, 1], 'bad', 'bad'])
})
test('ayuda: "?" abre la página de la vista, el buscador lleva al apartado y los dibujos no tocan el proyecto', async () => {
  await poner(proyecto(['A sobre B', 'B sobre C', 'A sobre C']))
  const antes = await win.evaluate(() => JSON.stringify([DB, activeSecId, filterRedundant]))
  await win.locator('#pane-relmat .help-q').click()
  await win.waitForFunction(() => currentTab === 'help' && document.querySelector('#hp-main h1'))
  assert.equal(await win.locator('#hp-main h1').innerText(), 'Relaciones')
  assert.equal(await win.locator('.hp-rels figure svg').count(), 6)
  // el dibujo del ejemplo es su matriz: diez unidades
  assert.equal(await win.locator('[data-example] svg g:not([id])').count(), 10)
  // con la relación redundante hay más trazos que sin ella
  const [con, sin] = await win.locator('.hp-pair figure').evaluateAll(f => f.map(x => x.querySelectorAll('svg > path').length))
  assert.ok(con > sin && sin >= 2, `${con} y ${sin}`)
  await win.locator('#hp-q').fill('LINEA discontinua') // sin acentos ni mayúsculas
  assert.equal(await win.locator('.hp-res b').first().innerText(), 'Tipos de relación')
  await win.locator('#hp-q').press('Enter')
  assert.ok(await win.evaluate(() => document.getElementById('hp-main').scrollTop > 100))
  await win.locator('#hp-q').fill('zzz')
  assert.equal(await win.locator('.hp-res').count(), 0)
  assert.equal(await win.evaluate(() => JSON.stringify([DB, activeSecId, filterRedundant])), antes)
  await win.locator('[data-open]').click() // pregunta antes de reemplazar
  await win.locator('#cc-ok').click()
  await win.waitForFunction(() => currentTab === 'relmat' && DB.secciones.length === 3)
  assert.deepEqual(errores, [])
})
test('ayuda: el "?" de cada vista abre su página, y cada página se dibuja en los dos idiomas', async () => {
  await poner(json('data/ejemplo.harris.json'))
  for (const v of ['secciones', 'unidades', 'muestras', 'relmat', 'mapa', 'diagnostico']) {
    await win.evaluate(v => switchTab(v), v)
    await win.locator(`#pane-${v} .help-q`).click()
    await win.waitForFunction(v => currentTab === 'help' && HELP.pages.get(helpId).view === v, v)
  }
  for (const l of ['en', 'es']) {
    await win.evaluate(async l => { await setLang(l); await openHelp('que-es') }, l)
    const mal = await win.evaluate(() => [...HELP.pages.keys()].filter(id => {
      helpGo(id)
      const m = document.getElementById('hp-main')
      return m.innerText.length < 300 || [...m.querySelectorAll('figure')].some(f => !f.querySelector('svg')) || [...m.querySelectorAll('[data-t],[data-rel],[data-page]')].some(e => !e.textContent)
    }))
    assert.deepEqual(mal, [], l)
  }
  assert.deepEqual(errores, [])
})
test('los enlaces no sacan a la app de su página', async () => {
  await app.evaluate(({ shell }) => { shell.openExternal = async u => { globalThis.__fuera = u } })
  await win.evaluate(() => { const a = document.createElement('a'); a.href = 'https://www.openstreetmap.org/'; document.body.appendChild(a); a.click(); a.remove() })
  await win.waitForTimeout(400)
  assert.equal(await app.evaluate(() => globalThis.__fuera), 'https://www.openstreetmap.org/')
  assert.match(win.url(), /^file:/)
})
test('GeoPackage con el proyecto grande', async () => {
  await poner(json('data/ejemplo-monte-tlaloc.harris.json'))
  assert.equal(await win.evaluate(async () => { const b = await buildGPKG(DB); return b.length > 50000 && new TextDecoder().decode(b.slice(0, 15)) }), 'SQLite format 3')
})
test('GeoPackage: los nombres de tablas y columnas son un contrato y no cambian', async () => {
  const v1 = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'datos', 'geopackage-v1.json'), 'utf8'))
  const d = json('data/ejemplo-monte-tlaloc.harris.json')
  d.unidades[2].pos_modo = 'alinear'; d.unidades[2].pos_a = d.unidades[0].id
  await poner(d)
  const r = await win.evaluate(async tablas => {
    const db = new (await getSQL()).Database(await buildGPKG(DB)), q = s => db.exec(s)[0]?.values || []
    const out = {
      tablas: Object.fromEntries(tablas.map(t => [t, q(`PRAGMA table_info(${t})`).map(c => [c[1], c[2]])])),
      otras: q("SELECT table_name FROM gpkg_contents").flat(), version: q('SELECT version, programa_version FROM esquema'),
      filas: ['unidades_excavacion', 'ue', 'muestras', 'relaciones'].map(t => q(`SELECT count(*) FROM ${t}`)[0][0]),
      sueltas: q('PRAGMA foreign_key_check').length, pos: q("SELECT pos_modo, pos_a FROM ue WHERE pos_modo<>''"),
    }
    db.close(); return out
  }, Object.keys(v1.tablas))
  assert.deepEqual(r.tablas, v1.tablas)
  assert.deepEqual(r.otras.sort(), Object.keys(v1.tablas).sort())
  assert.deepEqual(r.version, [[v1.version, await win.evaluate(() => APP_VERSION)]])
  assert.deepEqual(r.filas, [d.secciones.length, d.unidades.length, d.muestras.length, d.relaciones.length])
  assert.equal(r.sueltas, 0)
  assert.ok(r.pos.some(p => p[0] === 'alinear' && p[1] === d.unidades[0].id))
  const doc = fs.readFileSync(path.join(import.meta.dirname, '..', 'docs', 'GEOPACKAGE.md'), 'utf8')
  for (const [t, cols] of Object.entries(v1.tablas)) {
    const fila = doc.split('\n').find(l => l.startsWith(`| \`${t}\``))
    for (const [c] of cols) assert.ok(c === 'fid' || fila.includes(`\`${c}\``), `${t}.${c} no está en docs/GEOPACKAGE.md`)
  }
})
test('GeoPackage: lleva dentro un proyecto de QGIS con el nombre elegido al guardar', async () => {
  const d = json('data/ejemplo-monte-tlaloc.harris.json'), f = path.join(tmp, 'Sitio & ñ.gpkg')
  d.proyecto.nombre = 'Tláloc <1> & "2" {{type}}'
  await poner(d)
  assert.equal(await win.evaluate(() => fileName('.gpkg')), 'tlaloc_1_2_type.gpkg')
  const sacar = async () => {
    await responder(null, f)
    await win.evaluate(() => exportGPKG())
    return win.evaluate(async bytes => {
      const db = new (await getSQL()).Database(new Uint8Array(bytes)), [n, , hex] = db.exec('SELECT * FROM qgis_projects')[0].values[0]
      const cols = Object.fromEntries(db.exec('SELECT table_name FROM gpkg_contents')[0].values.flat().map(t => [t, db.exec(`PRAGMA table_info(${t})`)[0].values.map(c => c[1])]))
      db.close()
      return { n, cols, zip: hex.match(/../g).map(x => parseInt(x, 16)) }
    }, [...fs.readFileSync(f)])
  }
  const { n, zip, cols } = await sacar()
  assert.equal(n, 'Matriz de Harris')
  // el zip: un archivo, con su CRC y su tamaño correctos
  const z = Buffer.from(zip), fin = z.length - 22, largo = z.readUInt16LE(26)
  assert.equal(z.readUInt32LE(fin), 0x06054b50)
  assert.equal(z.readUInt32LE(z.readUInt32LE(fin + 16)), 0x02014b50)
  const crudo = inflateRawSync(z.subarray(30 + largo, 30 + largo + z.readUInt32LE(18)))
  assert.equal(crudo.length, z.readUInt32LE(22))
  assert.equal(await win.evaluate(b => crc32(new Uint8Array(b)), [...crudo]), z.readUInt32LE(14))
  assert.equal(await win.evaluate(() => crc32(new TextEncoder().encode('123456789'))), 0xCBF43926)
  const r = await win.evaluate(xml => {
    const x = new DOMParser().parseFromString(xml, 'text/xml'), at = (s, a) => [...x.querySelectorAll(s)].map(e => e.getAttribute(a))
    return {
      mal: !!x.querySelector('parsererror'), titulo: x.querySelector('title').textContent, ids: [...x.querySelectorAll('maplayer > id')].map(e => e.textContent),
      fuentes: [...x.querySelectorAll('maplayer > datasource')].map(e => e.textContent), usuario: at('qgis', 'saveUserFull').join(''),
      campos: [...x.querySelectorAll('maplayer')].map(m => [m.querySelector('id').textContent, [...m.querySelectorAll('aliases > alias')].map(a => a.getAttribute('field'))]),
      rel: [...x.querySelectorAll('qgis > relations > relation')].flatMap(e => [e.getAttribute('referencingLayer'), e.getAttribute('referencedLayer')]),
      caja: ['xmin', 'ymin', 'xmax', 'ymax'].map(k => +x.querySelector('mapcanvas ' + k).textContent),
    }
  }, crudo.toString('utf8'))
  assert.equal(r.mal, false)
  assert.equal(r.titulo, d.proyecto.nombre)
  assert.equal(r.usuario, '')
  assert.ok(r.fuentes.length === 6 && r.fuentes.every(s => s.startsWith('./Sitio & ñ.gpkg|layername=')))
  assert.ok(r.ids.every(i => i.length >= 10), 'QGIS cambia los identificadores de menos de 10 letras')
  assert.ok(r.rel.length === 14 && r.rel.every(i => r.ids.includes(i)))
  // el modelo conoce las columnas que exporta la app
  for (const [id, campos] of r.campos) assert.deepEqual(campos, cols[id.replace('echm_tabla_', '')].filter(c => c !== 'geom'))
  for (const s of d.secciones.filter(s => s.lat)) assert.ok(r.caja[0] < +s.lon && +s.lon < r.caja[2] && r.caja[1] < +s.lat && +s.lat < r.caja[3])
  assert.doesNotMatch(crudo.toString('utf8').replaceAll('{{type}}', ''), /\{\{|undefined|NaN/)
  // todas las marcas tienen texto en los dos idiomas
  const marcas = [...fs.readFileSync(path.join(RAIZ, 'renderer/qgis/matriz.qgs'), 'utf8').matchAll(/\{\{([^@:}]+)\}\}/g)].map(m => m[1])
  for (const l of ['es', 'en']) { const s = json(`lang/${l}.json`).strings; assert.deepEqual(marcas.filter(k => !s[k]), []) }
  // sin elegir archivo no se escribe nada
  await responder(null, null)
  assert.equal(await win.evaluate(() => window.electronAPI.writeBinary(new Uint8Array(4))), false)
})
test('redibujar 300 unidades: menos de 1,5 s', async t => {
  const ms = await win.evaluate(() => { activeSecId = DB.secciones[2].id; switchTab('relmat'); const v = []; for (let i = 0; i < 7; i++) { const a = performance.now(); render(); document.body.offsetHeight; v.push(performance.now() - a) } return v.sort((a, b) => a - b)[3] })
  t.diagnostic(`${ms.toFixed(0)} ms`)
  assert.ok(ms < 1500, `${ms} ms`)
})

test('la app recuerda la última carpeta al abrir, guardar y exportar', async () => {
  const [a, b, c] = ['a', 'b', 'c'].map(n => { const d = path.join(tmp, n); fs.mkdirSync(d); return d })
  await poner(proyecto(['A sobre B']))
  await responder(null, path.join(a, 'uno.harris.json'))
  await win.evaluate(() => exportProject())
  await responder(null, path.join(b, 'uno.gpkg'))
  await win.evaluate(() => exportGPKG())
  assert.equal(await pedido(), path.join(a, 'prueba.gpkg'))
  // El SVG se guarda como descarga. La respuesta al diálogo la pone la prueba
  await app.evaluate(({ session }, f) => session.defaultSession.once('will-download', (_, item) => {
    globalThis.__dlg.push(item.getSaveDialogOptions()); item.setSavePath(f)
    item.once('done', () => { globalThis.__listo = true })
  }), path.join(c, 'm.svg'))
  await win.evaluate(() => exportSVG())
  for (let i = 0; i < 50 && !await app.evaluate(() => globalThis.__listo); i++) await win.waitForTimeout(100)
  assert.equal(await pedido(), path.join(b, 'matriz_harris.svg'))
  assert.match(fs.readFileSync(path.join(c, 'm.svg'), 'utf8'), /^<svg /)
  const abrir = async () => { await responder(null, null); await win.evaluate(() => importProject()); return pedido() }
  assert.equal(await abrir(), c)
  await app.close(); await abrirApp() // también después de cerrar
  assert.equal(await abrir(), c)
  fs.rmSync(c, { recursive: true }) // la carpeta ya no existe
  assert.equal(await abrir(), await app.evaluate(({ app }) => app.getPath('documents')))
})
test('al volver a abrir la app, el proyecto sigue ahí', async () => {
  await poner(proyecto(['A sobre B', 'A sobre C']))
  await win.evaluate(() => { render() })
  await win.waitForTimeout(500)
  await app.close()
  await abrirApp()
  assert.deepEqual(await cuenta(), [1, 3, 2])
})

test('la app solo se conecta al fondo del mapa: nada de Google ni de nadie más', async () => {
  assert.equal(await win.evaluate(() => fetch('https://example.com').then(() => 'pasó', () => 'bloqueado')), 'bloqueado')
  await win.evaluate(() => { const x = document.createElement('textarea'); x.id = 'prueba'; document.body.appendChild(x); x.focus() })
  await win.keyboard.type('palabra mal escirta ') // el corrector pedía su diccionario a Google
  await win.waitForTimeout(3000)
  await app.close()
  const sitios = new Set()
  for (let i = 0; i < veces; i++) for (const [, h] of fs.readFileSync(`${netlog}.${i}`, 'utf8').matchAll(/"(?:https?|wss?):\/\/([^/":]+)/g)) sitios.add(h)
  sitios.delete('example.com') // el intento bloqueado de esta prueba
  assert.deepEqual([...sitios].filter(h => !/^[abc]\.tile\.openstreetmap\.org$/.test(h)), [])
})
