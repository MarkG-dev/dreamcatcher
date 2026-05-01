/**
 * preload.js — Electron IPC bridge (contextIsolation = true)
 * Exposes a safe API to the renderer process
 */

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dc', {
  // Dreams CRUD
  dreams: {
    list:   ()           => ipcRenderer.invoke('dreams:list'),
    get:    (id)         => ipcRenderer.invoke('dreams:get', id),
    update: (data)       => ipcRenderer.invoke('dreams:update', data),
    delete: (id)         => ipcRenderer.invoke('dreams:delete', id),
  },

  // Graph
  graph: {
    data: () => ipcRenderer.invoke('graph:data')
  },

  // Device
  device: {
    status: () => ipcRenderer.invoke('device:status')
  },

  // Audio
  audio: {
    getPath: (dreamId) => ipcRenderer.invoke('audio:getPath', dreamId)
  },

  // Events from main → renderer
  on: (channel, fn) => {
    const valid = ['dream:new']
    if (valid.includes(channel)) {
      ipcRenderer.on(channel, (_, ...args) => fn(...args))
    }
  },

  off: (channel) => {
    ipcRenderer.removeAllListeners(channel)
  }
})
