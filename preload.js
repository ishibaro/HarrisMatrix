const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // File dialogs
  openFile: (kind)         => ipcRenderer.invoke('dialog:open', kind),
  readLayer: (path)        => ipcRenderer.invoke('layer:read', path),
  saveFile: (data, name)   => ipcRenderer.invoke('dialog:save', data, name),
  chooseBinary: (name)     => ipcRenderer.invoke('dialog:chooseBinary', name),
  writeBinary: (bytes)     => ipcRenderer.invoke('file:writeBinary', bytes),
  saveDates: (files, name) => ipcRenderer.invoke('dialog:saveDates', files, name),
  // Menu sync
  setLang:  (lang)         => ipcRenderer.send('menu:setlang', lang),
  // Receive menu actions (new, open, save, undo, redo)
  onMenuAction: (cb) => ipcRenderer.on('menu:action', (_, action) => cb(action)),
  // Force OS-level focus back to the window (fixes keyboard-input-lost bug
  // that can happen after native confirm()/alert() dialogs on Windows)
  refocus: () => ipcRenderer.send('win:refocus'),
})
