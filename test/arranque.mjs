// Prueba de arranque: abre la aplicación ya compilada, carga los dos ejemplos y
// guarda capturas en test/capturas/. La usa GitHub Actions en Windows y Mac.
//   node test/arranque.mjs "ruta/al/ejecutable" [argumentos]
import { _electron } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const [exe, ...args] = process.argv.slice(2)
const dir = path.join('test', 'capturas')
fs.mkdirSync(dir, { recursive: true })
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const errors = []
const check = (ok, what) => { console.log((ok ? 'bien  ' : 'FALLA ') + what); if (!ok) errors.push(what) }

const app = await _electron.launch({ executablePath: exe, args: [...args, `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'echm-'))}`], timeout: 60000 }) // carpeta nueva: sin proyecto anterior
try {
  const win = await app.firstWindow({ timeout: 60000 })
  win.on('pageerror', e => errors.push('error de JavaScript: ' + e.message))
  await win.waitForFunction(() => document.querySelector('.he-menu button, .home-card'), null, { timeout: 30000 })
  await win.waitForTimeout(800)
  const shot = n => win.screenshot({ path: path.join(dir, `${process.platform}-${n}.png`) })

  check(await win.evaluate(() => APP_VERSION) === version, `versión ${version}`)
  check(await win.evaluate(() => !!window.electronAPI), 'puente con el sistema (preload)')
  check(await win.evaluate(async () => (await document.fonts.load('16px tabler-icons')).length > 0), 'iconos incluidos en la app')
  await shot('1-inicio')

  for (const [i, key, units] of [[0, 'harris', 15], [1, 'tlaloc', 334]]) {
    await win.evaluate(() => openExamples())
    await win.locator('.ex-item').nth(i).click()
    if (i) await win.locator('#cc-ok').click()
    await win.waitForFunction(n => DB.unidades.length === n && document.querySelectorAll('#mat-g path').length > 3, units, { timeout: 15000 })
    check(true, `ejemplo ${key}: ${units} unidades y su matriz`)
    if (i) await win.evaluate(() => { activeSecId = DB.secciones[2].id; render() })
    await win.waitForTimeout(500)
    await shot(`${i + 2}-${key}`)
  }
  const gpkg = await win.evaluate(async () => (await buildGPKG(DB)).length)
  check(gpkg > 50000, `GeoPackage de ${Math.round(gpkg / 1024)} KB`)
  await win.evaluate(() => { const f = document.createElement('input'); f.id = 'k'; document.body.appendChild(f); f.focus() })
  await win.keyboard.type('Estrato 5')
  check(await win.evaluate(() => document.getElementById('k').value) === 'Estrato 5', 'teclado')
} catch (e) { errors.push(e.message) }
await app.close().catch(() => {})
if (errors.length) { console.error('\nFallos:\n- ' + errors.join('\n- ')); process.exit(1) }
console.log('\nLa aplicación arranca y funciona.')
