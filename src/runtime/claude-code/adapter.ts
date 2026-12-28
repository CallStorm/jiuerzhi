import type { query as Query } from "@anthropic-ai/claude-agent-sdk";
export type Job = {
  path: string;
  node?: string;
  cwd: string;
  text: string;
  resume?: string;
};
export function classify(value: string) {
  if (/git.bash/i.test(value)) return "请检查 Windows 的 Git Bash 安装与路径";
  if (/401|403|authentication_failed|invalid api key|unauthorized/i.test(value))
    return "服务鉴权失败，请核对本机 Claude Code 的账号或令牌";
  if (/429|rate_limit/i.test(value)) return "服务限流，请稍后再试";
  if (/404|model_not_found/i.test(value)) return "请检查服务地址和模型名称";
  if (/ECONN|ENOTFOUND|timed? ?out|ETIMEDOUT|fetch failed/i.test(value))
    return "连接失败，请检查服务网络或代理";
  if (/unknown option|unrecognized option/i.test(value))
    return "本机 Claude Code 不支持启动参数，请检查版本";
  return "";
}
export async function run(
  job: Job,
  controller: AbortController,
  emit: (text: string) => void,
  query: typeof Query,
  progress: (message: string) => void = () => {},
) {
  const env = { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" };
  let hint = "";
  const stream = query({
    prompt: job.text,
    options: {
      pathToClaudeCodeExecutable: job.path,
      cwd: job.cwd,
      abortController: controller,
      settingSources: ["user"],
      env,
      stderr: (line) => {
        hint = classify(line) || hint;
      },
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
      if (m.type === "system" && m.subtype === "init")
        progress("Claude Code 已初始化，等待模型回复…");
      if (m.type === "system" && m.subtype === "api_retry") {
        hint = classify(String(m.error_status)) || hint;
        progress((hint || "服务暂未响应") + " · Claude Code 正在重试");
      }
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
        if (m.subtype !== "success" || m.is_error || (!sent && !m.result)) {
          hint =
            classify(m.subtype === "success" ? m.result : m.errors.join(" ")) ||
            hint;
          throw Error("failed");
        }
        if (!sent) emit(m.result);
        return m.session_id;
      }
    }
    throw Error("interrupted");
  } catch (e) {
    const reason = hint || classify(String(e));
    if (reason) progress(reason);
    throw e;
  } finally {
    stream.close();
  }
}
