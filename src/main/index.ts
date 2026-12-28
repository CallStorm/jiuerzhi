import { mkdirSync } from "node:fs";
import { detect } from "../runtime/claude-code/detector";
import { app, utilityProcess, BrowserWindow, ipcMain } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { scope, send, stop, type Scope } from "../shared/chat";
import { Chat } from "../core/chat";

const mock = process.env.JIUERZHI_RUNTIME === "mock";
const binary = mock ? Promise.resolve(undefined) : detect();
const bindings = new Map<string, string>();
let cancel: (() => void) | undefined;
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
handle("runtime", async () => {
  const bin = await binary;
  return mock
    ? "本地模拟"
    : bin
      ? "Claude Code " + bin.version
      : "未检测到 Claude Code";
});
handle("version", () => app.getVersion());
handle("snapshot", (v) => chat.snapshot(scope.parse(v)));
handle("send", async (v) => {
  const req = send.parse(v);
  const bin = await binary;
  if (!mock && !bin) throw Error("MISSING");
  const { runId, fresh } = chat.start(req);
  if (!fresh) return runId;
  publish(req);
  if (bin) {
    const cwd = join(app.getPath("userData"), "bots", "default");
    const resume = bindings.get(req.sessionId);
    bindings.delete(req.sessionId);
    try {
      mkdirSync(cwd, { recursive: true });
      const child = utilityProcess.fork(join(__dirname, "worker.js"), [], {
        stdio: "ignore",
      });
      let closed = false;
      let ready = false;
      let stage = "正在启动工作进程…";
      function progress(value: string) {
        stage = value;
        if (chat.update(req, runId, { progress: value })) publish(req);
      }
      progress(stage);
      let timeout = setTimeout(
        () => finish(undefined, false, "工作进程启动超时"),
        15000,
      );
      function finish(
        id?: string,
        stopped = false,
        detail = "请求失败 · " + stage,
      ) {
        if (closed) return;
        closed = true;
        clearTimeout(timeout);
        cancel = undefined;
        if (
          !stopped &&
          chat.update(req, runId, {
            end: id ? "completed" : "failed",
            detail: id ? undefined : detail,
          })
        ) {
          if (id) bindings.set(req.sessionId, id);
          publish(req);
        }
        if (!id && ready && child.pid) child.postMessage("abort");
        const reap = setTimeout(() => child.kill(), id ? 100 : 3000);
        child.once("exit", () => clearTimeout(reap));
      }
      cancel = () => finish(undefined, true);
      child.once("exit", () => {
        if (!closed) finish();
      });
      child.once("error", () => finish());
      child.on("message", (m) => {
        if (closed) return;
        if (m?.ready === true && !ready) {
          ready = true;
          clearTimeout(timeout);
          timeout = setTimeout(
            () => finish(undefined, false, "请求超时 · " + stage),
            180000,
          );
          child.postMessage({
            path: bin.path,
            node: bin.node,
            text: req.text,
            cwd,
            resume,
          });
          return;
        }
        if (typeof m?.progress === "string") {
          progress(m.progress);
          return;
        }
        if (typeof m?.text === "string") {
          if (chat.update(req, runId, { append: m.text })) publish(req);
        } else finish(typeof m?.id === "string" ? m.id : undefined);
      });
    } catch {
      cancel?.();
      if (chat.update(req, runId, { end: "failed" })) publish(req);
    }
    return runId;
  }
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
  cancel?.();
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
app.on("before-quit", () => {
  clearInterval(timer);
  cancel?.();
});
