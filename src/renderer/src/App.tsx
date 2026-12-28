import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import type { Bridge, Scope, Snapshot } from "../../shared/chat";
import "./style.css";
declare global {
  interface Window {
    desktop: Bridge;
  }
}
const api = window.desktop;
const titles = { home: "主会话", study: "学习笔记" };
type Id = keyof typeof titles;
const ids = Object.keys(titles) as Id[];
const scope = (sessionId: Id): Scope => ({
  sessionId,
  generation: 1,
  botId: "default",
});
function App() {
  const [id, select] = useState<Id>("home");
  const [data, set] = useState<Partial<Record<Id, Snapshot>>>({});
  const [draft, edit] = useState({ home: "", study: "" });
  const [version, show] = useState("");
  const [runtime, setRuntime] = useState("");
  const [error, warn] = useState("");
  const pending = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function apply(s: Snapshot) {
      set((d) =>
        (d[s.sessionId]?.seq ?? -1) >= s.seq ? d : { ...d, [s.sessionId]: s },
      );
    }
    const off = api.subscribe(apply);
    Promise.all([
      api.version().then(show),
      api.runtime().then(setRuntime),
      ...ids.map((i) => api.snapshot(scope(i)).then(apply)),
    ]).catch(() => warn("无法读取桌面状态，请重新启动。"));
    return off;
  }, []);
  const s = data[id];
  const busy = ids.find((i) => data[i]?.runs.at(-1)?.state === "running");
  useEffect(() => end.current?.scrollIntoView(), [id, s?.seq]);
  async function submit() {
    if (pending.current || !s) return;
    pending.current = true;
    warn("");
    try {
      if (busy === id)
        await api.stop({ ...scope(id), runId: s.runs.at(-1)!.runId });
      else if (!busy && draft[id].trim()) {
        await api.send({
          ...scope(id),
          text: draft[id],
          clientRequestId: crypto.randomUUID(),
        });
        edit((d) => (d[id] === draft[id] ? { ...d, [id]: "" } : d));
      }
    } catch {
      warn("操作未完成，请检查当前会话状态。");
    } finally {
      pending.current = false;
    }
  }
  return (
    <>
      <aside>
        <h2>
          <b>久</b> 久而知
        </h2>
        <small>我的助手</small>
        {ids.map((i) => (
          <button
            key={i}
            className={i === id ? "active" : ""}
            onClick={() => select(i)}
          >
            {titles[i]}
            {busy === i ? " ···" : ""}
          </button>
        ))}
        <footer>
          {runtime || "检测中…"}
          <br />
          久而知 v{version}
        </footer>
      </aside>
      <main>
        <header>
          {titles[id]}
          <small>应用历史仅本次有效</small>
        </header>
        <section>
          {!s?.messages.length && (
            <article>
              <b>久</b>
              <h2>今天想聊点什么？</h2>
              {runtime === "未检测到 Claude Code"
                ? "请确认终端能运行 claude --version，然后重启久而知。"
                : runtime.startsWith("Claude Code")
                  ? "消息将发送到本机 Claude Code 配置的服务。"
                  : "发送一条消息，试试切换会话或停止回复。"}
            </article>
          )}
          {s?.messages.map((m) => (
            <p key={m.id} className={m.role}>
              {m.parts.map((p) => p.text).join("")}
            </p>
          ))}
          {s?.runs.at(-1)?.state === "cancelled" && (
            <small>已停止生成，下一条消息将新开上下文</small>
          )}
          {s?.runs.at(-1)?.state === "running" && (
            <small role="status">{s.runs.at(-1)?.detail || "正在生成…"}</small>
          )}
          {s?.runs.at(-1)?.state === "failed" && (
            <small role="alert">
              {s.runs.at(-1)?.detail || "Claude Code 启动失败"}
              。下一条消息将新开上下文。
            </small>
          )}
          <div ref={end} />
        </section>
        {error && <small role="alert">{error}</small>}
        <div className="box">
          <textarea
            aria-label="消息"
            value={draft[id]}
            maxLength={8000}
            placeholder="输入消息…"
            onChange={(e) => edit({ ...draft, [id]: e.target.value })}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                if (!busy) void submit();
              }
            }}
          />
          <div>
            <small>
              {busy && busy !== id
                ? titles[busy] + " 正在回复"
                : "Shift + Enter 换行"}
            </small>
            <button
              disabled={
                !runtime ||
                runtime === "未检测到 Claude Code" ||
                !s ||
                (busy ? busy !== id : !draft[id].trim())
              }
              onClick={submit}
            >
              {busy === id ? "停止" : "发送 ↑"}
            </button>
          </div>
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
