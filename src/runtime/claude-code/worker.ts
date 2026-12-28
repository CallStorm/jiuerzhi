import { run } from "./adapter";
const port = process.parentPort;
const controller = new AbortController();
port.once("message", async ({ data }) => {
  port.on("message", () => controller.abort());
  try {
    const { query } = await import("@anthropic-ai/claude-agent-sdk");
    const id = await run(
      data,
      controller,
      (text) => port.postMessage({ text }),
      query,
    );
    port.postMessage({ id });
  } catch {
    port.postMessage({ failed: true });
  }
});
