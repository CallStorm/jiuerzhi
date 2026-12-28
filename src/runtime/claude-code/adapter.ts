import type { query as Query } from "@anthropic-ai/claude-agent-sdk";
export type Job = {
  path: string;
  node?: string;
  cwd: string;
  text: string;
  resume?: string;
};
export async function run(
  job: Job,
  controller: AbortController,
  emit: (text: string) => void,
  query: typeof Query,
) {
  const env = { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" };
  const stream = query({
    prompt: job.text,
    options: {
      pathToClaudeCodeExecutable: job.path,
      cwd: job.cwd,
      abortController: controller,
      settingSources: ["user"],
      env,
      tools: [],
      strictMcpConfig: true,
      mcpServers: {},
      settings: {
        disableAllHooks: true,
        disableClaudeAiConnectors: true,
        disableBundledSkills: true,
      },
      permissionMode: "dontAsk",
      includePartialMessages: true,
      resume: job.resume,
      ...(job.node ? { executable: job.node as "node" } : {}),
    },
  });
  let sent = false;
  try {
    for await (const m of stream) {
      if (controller.signal.aborted) throw Error("aborted");
      if (
        m.type === "stream_event" &&
        m.event.type === "content_block_delta" &&
        m.event.delta.type === "text_delta" &&
        m.event.delta.text
      ) {
        sent = true;
        emit(m.event.delta.text);
      }
      if (m.type === "result") {
        if (m.subtype !== "success" || m.is_error || (!sent && !m.result))
          throw Error("failed");
        if (!sent) emit(m.result);
        return m.session_id;
      }
    }
    throw Error("interrupted");
  } finally {
    stream.close();
  }
}
