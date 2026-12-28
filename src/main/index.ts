import { app, BrowserWindow, ipcMain } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { scope, send, stop, type Scope } from "../shared/chat";
import { Chat } from "../core/chat";

const chat = new Chat();
let win: BrowserWindow | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const url =
  (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) ||
  pathToFileURL(join(__dirname, "../renderer/index.html")).href;
function publish(s: Scope) {
  win?.webContents.send("snapshot-change", chat.snapshot(s));
}
function handle(name: string, fn: (value: unknown) => unknown) {
  ipcMain.handle(name, (event, value: unknown) => {
    const frame = event.senderFrame;
    if (
      !win ||
      !frame ||
      frame !== win.webContents.mainFrame ||
      frame.url !== new URL(url).href
    )
      throw Error("DENIED");
    return fn(value);
  });
}
handle("version", () => app.getVersion());
handle("snapshot", (v) => chat.snapshot(scope.parse(v)));
handle("send", (v) => {
  const req = send.parse(v);
  const { runId, fresh } = chat.start(req);
  if (!fresh) return runId;
  publish(req);
  const pieces = Array.from(
    "收到「" +
      Array.from(req.text).slice(0, 45).join("") +
      "」。这是本地模拟回复。你可以切换会话，或随时停止生成。",
  );
  const task = setInterval(() => {
    const append = pieces.shift();
    const accepted = chat.update(
      req,
      runId,
      append ? { append } : { end: "completed" },
    );
    if (!accepted || !append) clearInterval(task);
    if (accepted) publish(req);
  }, 65);
  timer = task;
  return runId;
});
handle("stop", (v) => {
  const req = stop.parse(v);
  if (!chat.update(req, req.runId, { end: "cancelled" })) return false;
  clearInterval(timer);
  publish(req);
  return true;
});
function open() {
  win = new BrowserWindow({
    width: 980,
    height: 670,
    minWidth: 660,
    minHeight: 460,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.on("closed", () => {
    win = null;
  });
  void win.loadURL(url);
}
app.whenReady().then(() => {
  open();
  app.on("activate", () => {
    if (!win) open();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("before-quit", () => clearInterval(timer));
