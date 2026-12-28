import { contextBridge, ipcRenderer } from "electron";
import type { Bridge, Snapshot } from "../shared/chat";
const bridge: Bridge = {
  version: () => ipcRenderer.invoke("version"),
  runtime: () => ipcRenderer.invoke("runtime"),
  snapshot: (s) => ipcRenderer.invoke("snapshot", s),
  send: (r) => ipcRenderer.invoke("send", r),
  stop: (r) => ipcRenderer.invoke("stop", r),
  subscribe: (fn) => {
    const listener = (_: unknown, s: Snapshot) => fn(s);
    ipcRenderer.on("snapshot-change", listener);
    return () => {
      ipcRenderer.off("snapshot-change", listener);
    };
  },
};
contextBridge.exposeInMainWorld("desktop", bridge);
