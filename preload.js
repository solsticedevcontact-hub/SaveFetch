const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  search: (q, cat) => ipcRenderer.invoke('search', q, cat),
  download: (item) => ipcRenderer.invoke('download', item),
  show: (p) => ipcRenderer.send('show', p),
  onProgress: (cb) => ipcRenderer.on('dl-progress', (_e, d) => cb(d)),
  onDone: (cb) => ipcRenderer.on('dl-done', (_e, d) => cb(d))
});
