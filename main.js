const { app, BrowserWindow, shell, Menu, ipcMain, dialog, session } = require('electron')
const path = require('path')
const fs   = require('fs')

// Chromium refuses to run as root on Linux / Docker with its sandbox on.
// Everywhere else the sandbox stays on: it isolates the window from the computer.
if (process.platform === 'linux' && process.getuid && process.getuid() === 0) app.commandLine.appendSwitch('no-sandbox')

let mainWindow = null
let currentLang = 'es'   // kept in sync with renderer via IPC

// ── Menu labels (ES / EN) ─────────────────────────────────
const L = {
  es: {
    file:'Archivo', new:'Nuevo proyecto', save:'Guardar proyecto',
    open:'Abrir proyecto…', quit:'Salir',
    view:'Ver', reload:'Recargar', devtools:'Herramientas de desarrollo',
    zoomNormal:'Zoom normal', zoomIn:'Acercar', zoomOut:'Alejar',
    fullscreen:'Pantalla completa',
    edit:'Editar', undo:'Deshacer', redo:'Rehacer',
    cut:'Cortar', copy:'Copiar', paste:'Pegar', selectAll:'Seleccionar todo',
    settings:'Configuración…', help:'Ayuda', helpOpen:'Ver la ayuda', examples:'Abrir ejemplos…',
  },
  en: {
    file:'File', new:'New project', save:'Save project',
    open:'Open project…', quit:'Quit',
    view:'View', reload:'Reload', devtools:'Developer tools',
    zoomNormal:'Actual size', zoomIn:'Zoom in', zoomOut:'Zoom out',
    fullscreen:'Toggle fullscreen',
    edit:'Edit', undo:'Undo', redo:'Redo',
    cut:'Cut', copy:'Copy', paste:'Paste', selectAll:'Select all',
    settings:'Settings…', help:'Help', helpOpen:'View help', examples:'Open examples…',
  }
}

function buildMenu() {
  const lbl  = L[currentLang] || L.es
  const isMac = process.platform === 'darwin'
  const send  = (action) => {
    if (!mainWindow) return
    mainWindow.focus()
    mainWindow.webContents.focus()
    mainWindow.webContents.send('menu:action', action)
  }

  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role:'about' }, { type:'separator' }, { role:'services' },
        { type:'separator' }, { role:'hide' }, { role:'hideOthers' },
        { role:'unhide' }, { type:'separator' }, { role:'quit' },
      ]
    }] : []),
    {
      label: lbl.file,
      submenu: [
        { label: lbl.new,  accelerator: 'CmdOrCtrl+N', click: () => send('new')  },
        { label: lbl.save, accelerator: 'CmdOrCtrl+S', click: () => send('save') },
        { label: lbl.open, accelerator: 'CmdOrCtrl+O', click: () => send('open') },
        { type: 'separator' },
        isMac ? { role:'close' } : { label: lbl.quit, role:'quit' },
      ]
    },
    {
      label: lbl.view,
      submenu: [
        { label: lbl.reload,      role: 'reload'           },
        { label: lbl.devtools,    role: 'toggleDevTools'   },
        { type: 'separator' },
        { label: lbl.zoomNormal,  role: 'resetZoom'        },
        { label: lbl.zoomIn,      role: 'zoomIn'           },
        { label: lbl.zoomOut,     role: 'zoomOut'          },
        { type: 'separator' },
        { label: lbl.fullscreen,  role: 'togglefullscreen' },
      ]
    },
    {
      label: lbl.edit,
      submenu: [
        { label: lbl.undo,      accelerator: 'CmdOrCtrl+Z',       click: () => send('undo') },
        { label: lbl.redo,      accelerator: 'CmdOrCtrl+Shift+Z', click: () => send('redo') },
        { type: 'separator' },
        { label: lbl.cut,       role: 'cut'       },
        { label: lbl.copy,      role: 'copy'      },
        { label: lbl.paste,     role: 'paste'     },
        { label: lbl.selectAll, role: 'selectAll' },
        { type: 'separator' },
        { label: lbl.settings,  accelerator: 'CmdOrCtrl+,', click: () => send('settings') },
      ]
    },
    {
      label: lbl.help,
      role: 'help',
      submenu: [
        { label: lbl.helpOpen,  accelerator: 'F1', click: () => send('help') },
        { label: lbl.examples,  click: () => send('examples') },
      ]
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

// ── Window ────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 820, minWidth: 640, minHeight: 500,
    title: 'Matriz de Harris',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration:  false,
      spellcheck:       false,   // it downloads its dictionaries from Google
      preload: path.join(__dirname, 'preload.js'),
    },
  })
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'))
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  // Links open in the browser, never in place of the app
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (url === mainWindow.webContents.getURL()) return   // reload
    e.preventDefault()
    if (/^https?:/.test(url)) shell.openExternal(url)
  })
  mainWindow.on('closed', () => { mainWindow = null })
  if (process.env.NODE_ENV === 'development') mainWindow.webContents.openDevTools()
}

// ── Last folder used ──────────────────────────────────────
// Since version 43, Electron opens every file dialog in Downloads instead of the
// last folder used, so the app remembers it, also after closing.
let lastDir
const dirFile = () => path.join(app.getPath('userData'), 'last-folder.json')
function startDir() {
  if (lastDir === undefined) {
    try { lastDir = JSON.parse(fs.readFileSync(dirFile(), 'utf8')).dir } catch { lastDir = null }
  }
  // a folder that was deleted, or on a drive that is not connected, does not count
  return typeof lastDir === 'string' && fs.existsSync(lastDir) ? lastDir : app.getPath('documents')
}
function keepDir(file) {
  const dir = path.dirname(file)
  if (dir === lastDir) return
  lastDir = dir
  try { fs.writeFileSync(dirFile(), JSON.stringify({ dir })) } catch (e) { console.error('Last folder', e) }
}

// ── Files of the map layers ───────────────────────────────
// A project keeps the path of each layer. A project may come from anyone, so a path
// written in it is read only if the user chose that same file before on this computer.
const layerFile = () => path.join(app.getPath('userData'), 'layer-files.json')
function layerPaths() {
  try { const l = JSON.parse(fs.readFileSync(layerFile(), 'utf8')); return Array.isArray(l) ? l : [] } catch { return [] }
}
function keepLayer(file) {
  const l = [file, ...layerPaths().filter(f => f !== file)].slice(0, 500)
  try { fs.writeFileSync(layerFile(), JSON.stringify(l)) } catch (e) { console.error('Layer files', e) }
}
const LAYER_MAX = 300 * 1024 * 1024
// → {data, side}, or {big: true}. "side" has the files that go with a .shp
// While QGIS has a GeoPackage open, its last changes are in another file, next to it
function hasWal(file) {
  try { return /\.gpkg$/i.test(file) && fs.statSync(file + '-wal').size > 0 } catch { return false }
}
function readLayerFile(file) {
  if (fs.statSync(file).size > LAYER_MAX) return { big: true }
  const out = { data: new Uint8Array(fs.readFileSync(file)), side: {} }
  if (/\.shp$/i.test(file)) for (const e of ['dbf', 'prj', 'cpg']) {
    const f = [e, e.toUpperCase()].map(x => file.slice(0, -3) + x).find(x => fs.existsSync(x))
    if (!f) continue
    if (fs.statSync(f).size > LAYER_MAX) return { big: true }
    out.side[e] = new Uint8Array(fs.readFileSync(f))
  }
  return out
}
ipcMain.handle('layer:read', (_, file) => {
  if (typeof file !== 'string' || !layerPaths().includes(file)) return null
  try { return readLayerFile(file) } catch { return null }   // moved, or on a drive that is not connected
})

// ── IPC handlers ──────────────────────────────────────────
ipcMain.handle('dialog:open', async (_, kind) => {
  const layer = kind === 'layer'
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    defaultPath: startDir(),
    properties: layer ? ['openFile'] : ['openFile', 'multiSelections'],
    filters: [
      layer ? { name: 'CSV, GeoJSON, KML, GeoPackage, Shapefile', extensions: ['csv', 'txt', 'tsv', 'geojson', 'json', 'kml', 'kmz', 'gpkg', 'shp'] } :
      { name: 'Harris Matrix, ArchEd, GeoPackage', extensions: ['harris', 'json', 'hm', 'lst', 'txt', 'gpkg'] },
      { name: 'All Files',     extensions: ['*'] },
    ]
  })
  if (result.canceled || !result.filePaths.length) return null
  keepDir(result.filePaths[0])
  if (layer) {
    const f = result.filePaths[0]
    keepLayer(f)
    return [{ name: path.basename(f), path: f, ...readLayerFile(f) }]
  }
  return result.filePaths.map(f => fs.statSync(f).size > LAYER_MAX ? { name: path.basename(f), big: true } : ({ name: path.basename(f), data: new Uint8Array(fs.readFileSync(f)), wal: hasWal(f) }))
})

ipcMain.handle('dialog:save', async (_, data, defaultName) => {
  if (!mainWindow) return false
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(startDir(), defaultName),
    filters: [
      { name: 'Harris Matrix', extensions: ['harris', 'json'] },
      { name: 'All Files',     extensions: ['*'] },
    ]
  })
  if (result.canceled || !result.filePath) return false
  fs.writeFileSync(result.filePath, data, 'utf8')
  keepDir(result.filePath)
  return true
})

// In two steps, because the QGIS project inside the GeoPackage contains the file name.
// The page only gets the name: the path the user chose stays here and is used once.
let binaryPath = null
ipcMain.handle('dialog:chooseBinary', async (_, defaultName) => {
  binaryPath = null
  if (!mainWindow) return null
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(startDir(), defaultName),
    filters: [
      { name: 'GeoPackage', extensions: ['gpkg'] },
      { name: 'All Files',  extensions: ['*'] },
    ]
  })
  if (result.canceled || !result.filePath) return null
  binaryPath = result.filePath
  return path.basename(binaryPath)
})
ipcMain.handle('file:writeBinary', (_, bytes) => {
  const f = binaryPath
  binaryPath = null
  if (!f) return false
  if (hasWal(f)) throw new Error('IN_USE') // writing now could damage it
  fs.writeFileSync(f, Buffer.from(bytes))
  keepDir(f)
  return true
})

// The files with the dates go together in a new folder, inside the one the user chooses.
// Nothing is replaced: the user may have changed the R script of an earlier export.
const DATE_FILES = ['fechas.csv', 'orden.csv', 'analisis.R']
ipcMain.handle('dialog:saveDates', async (_, files, name) => {
  if (!mainWindow || !Array.isArray(files) || !files.every(f => DATE_FILES.includes(f.name) && typeof f.text === 'string')) return null
  const result = await dialog.showOpenDialog(mainWindow, { defaultPath: startDir(), properties: ['openDirectory', 'createDirectory'] })
  if (result.canceled || !result.filePaths.length) return null
  const base = path.join(result.filePaths[0], String(name).replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 100) || 'fechas')
  let dir = base
  for (let n = 2; fs.existsSync(dir); n++) dir = `${base}_${n}`
  fs.mkdirSync(dir)
  for (const f of files) fs.writeFileSync(path.join(dir, f.name), f.text, 'utf8')
  keepDir(dir)
  return dir
})

ipcMain.on('menu:setlang', (_, lang) => {
  currentLang = Object.hasOwn(L, lang) ? lang : 'es'
  buildMenu()
})

// Forces a real OS-level blur+focus cycle. Needed because after a native
// dialog (confirm/alert) closes, Chromium sometimes stops routing keyboard
// input to the page even though the window looks focused.
ipcMain.on('win:refocus', () => {
  if (!mainWindow) return
  mainWindow.blur()
  mainWindow.focus()
  mainWindow.webContents.focus()
})

// ── Lifecycle ─────────────────────────────────────────────
app.whenReady().then(() => {
  buildMenu()
  // The background of the map is the only thing the app may ask the internet for
  // Turning the spelling checker off is not enough: it would still ask Google for the
  // dictionary at start. Without languages and without an address, it does not.
  session.defaultSession.setSpellCheckerEnabled(false)
  session.defaultSession.setSpellCheckerLanguages([])
  session.defaultSession.setSpellCheckerDictionaryDownloadURL('file:///none/')
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => {
    cb({ cancel: !/^https:\/\/[abc]\.tile\.openstreetmap\.org\//.test(d.url) })
  })
  // Camera, microphone, location, notifications…: the app uses none of them
  session.defaultSession.setPermissionRequestHandler((_, what, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  // SVG, PNG and GeoJSON are saved as downloads: same folder as the rest
  session.defaultSession.on('will-download', (_, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(startDir(), item.getFilename()) })
    item.once('done', (_, state) => { if (state === 'completed') keepDir(item.getSavePath()) })
  })
  createWindow()
  app.on('activate', () => { if (!mainWindow) createWindow() })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
