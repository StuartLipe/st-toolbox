const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stur', {
  getConfig: () => ipcRenderer.invoke('get-config'),
  getInfo: () => ipcRenderer.invoke('get-info'),
  openUrl: (url) => ipcRenderer.invoke('open-url', url),
  openDownloads: () => ipcRenderer.invoke('open-downloads'),
  runItem: (item, downloadOnly) => ipcRenderer.invoke('run-item', item, downloadOnly),
  onLog: (fn) => ipcRenderer.on('log', (_e, msg) => fn(msg)),
  onProgress: (fn) => ipcRenderer.on('progress', (_e, data) => fn(data)),
  onStatus: (fn) => ipcRenderer.on('status', (_e, data) => fn(data)),
  detectHardware: () => ipcRenderer.invoke('detect-hardware'),
  cancelCurrent: () => ipcRenderer.invoke('cancel-current'),
});
