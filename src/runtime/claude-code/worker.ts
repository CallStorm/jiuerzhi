import { run } from "./adapter";
const port = process.parentPort;
const controller = new AbortController();
port.once("message", async ({ data }) => {
  port.on("message", () => controller.abort());
  try {
    port.postMessage({ progress: "正在加载 Claude SDK…" });
    const { query } = await import("@anthropic-ai/claude-agent-sdk");
    port.postMessage({ progress: "正在启动本机 Claude Code…" });
    const id = await run(
      data,
      controller,
      (text) => port.postMessage({ text }),
      query,
      (progress) => port.postMessage({ progress }),
    );
    port.postMessage({ id });
  } catch {
    port.postMessage({ failed: true });
  }
});

port.postMessage({ ready: true });
