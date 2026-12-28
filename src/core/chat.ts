import type { Request, Scope, Snapshot, Message } from "../shared/chat";

export class Chat {
  private histories = new Map<string, Snapshot>();
  private requests = new Map<string, { text: string; runId: string }>();
  private active?: { runId: string; sessionId: string };
  private history(s: Scope) {
    let h = this.histories.get(s.sessionId);
    if (!h) {
      h = {
        botId: s.botId,
        sessionId: s.sessionId,
        generation: s.generation,
        seq: 0,
        messages: [],
        runs: [],
      };
      this.histories.set(s.sessionId, h);
    }
    return h;
  }
  snapshot(s: Scope) {
    return structuredClone(this.history(s));
  }
  start(r: Request) {
    const key = r.sessionId + "/" + r.clientRequestId;
    const old = this.requests.get(key);
    if (old) {
      if (old.text !== r.text) throw Error("REQUEST_CONFLICT");
      return { runId: old.runId, fresh: false };
    }
    if (this.active) throw Error("BUSY");
    const runId = crypto.randomUUID();
    const h = this.history(r);
    this.requests.set(key, { runId, text: r.text });
    this.active = { runId, sessionId: r.sessionId };
    h.runs.push({ runId, state: "running" });
    h.messages.push(this.message(runId, "user", r.text));
    h.seq++;
    return { runId, fresh: true };
  }
  private message(runId: string, role: Message["role"], text: string): Message {
    return {
      id: crypto.randomUUID(),
      runId,
      role,
      parts: [
        { partId: crypto.randomUUID(), partIndex: 0, type: "text", text },
      ],
    };
  }
  update(
    s: Scope,
    id: string,
    event:
      | { append: string }
      | { progress: string }
      | { detail?: string; end: "cancelled" | "completed" | "failed" },
  ) {
    if (this.active?.runId !== id || this.active.sessionId !== s.sessionId)
      return false;
    const h = this.history(s);
    const run = h.runs.at(-1)!;
    if ("progress" in event) run.detail = event.progress;
    else if ("end" in event) {
      run.detail = event.detail;
      h.runs.at(-1)!.state = event.end;
      this.active = undefined;
    } else {
      run.detail = undefined;
      const last = h.messages.at(-1)!;
      if (last.role === "user")
        h.messages.push(this.message(id, "assistant", event.append));
      else last.parts[0].text += event.append;
    }
    h.seq++;
    return true;
  }
}
