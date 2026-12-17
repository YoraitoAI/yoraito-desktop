"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("yoraito", {
  tools: () => ipcRenderer.invoke("tools:list"),
  install: (id) => ipcRenderer.invoke("tools:install", id),
  onInstallProgress: (callback) => {
    ipcRenderer.on("install:progress", (_event, data) => callback(data));
  },
  open: (id) => ipcRenderer.invoke("tools:open", id),
  refresh: () => ipcRenderer.invoke("tools:list"),
  openExternal: (url) => ipcRenderer.invoke("app:external", url),
  version: () => ipcRenderer.invoke("app:version"),
});
