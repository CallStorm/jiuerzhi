import { it, expect, vi } from "vitest";
import { run } from "../src/runtime/claude-code/adapter";
import { locate } from "../src/runtime/claude-code/detector";
const job = {
  text: "你好",
  path: "/test/claude",
  cwd: "/tmp/test",
  resume: "previous",
};
const result = {
  type: "result",
  subtype: "success",
  result: "你好",
  session_id: "next",
};
function fake(events: unknown[]) {
  const close = vi.fn();
  const query = vi.fn((_opts: unknown) => ({
    close,
    async *[Symbol.asyncIterator]() {
      yield* events;
    },
  }));
  return { close, fn: query as unknown as Parameters<typeof run>[3], query };
}
it("uses user settings and only emits streamed text once", async () => {
  const { fn, query, close } = fake([
    ...["你", "好"].map((text) => ({
      type: "stream_event",
      event: {
        type: "content_block_delta",
        delta: { type: "text_delta", text },
      },
    })),
    result,
  ]);
  const out: string[] = [];
  expect(await run(job, new AbortController(), (t) => out.push(t), fn)).toBe(
    "next",
  );
  expect(out).toEqual(["你", "好"]);
  const options = (
    query.mock.calls[0][0] as { options: Record<string, unknown> }
  ).options;
  expect(options.model).toBeUndefined();
  expect(options.settingSources).toEqual(["user"]);
  expect(options.tools).toEqual([]);
  expect(options.resume).toBe("previous");
  expect(options.pathToClaudeCodeExecutable).toBe(job.path);
  expect(close).toHaveBeenCalledOnce();
});
it("accepts a final response without deltas", async () => {
  const emit = vi.fn();
  await run(job, new AbortController(), emit, fake([result]).fn);
  expect(emit).toHaveBeenCalledWith("你好");
});
it("rejects errors and dropped streams without exposing the error body", async () => {
  for (const events of [
    [],
    [{ ...result, is_error: true, result: "sensitive" }],
  ]) {
    const emit = vi.fn();
    await expect(
      run(job, new AbortController(), emit, fake(events).fn),
    ).rejects.toThrow(/failed|interrupted/);
    expect(emit).not.toHaveBeenCalled();
  }
});
it("drops output after abort", async () => {
  const c = new AbortController();
  c.abort();
  const emit = vi.fn();
  await expect(run(job, c, emit, fake([result]).fn)).rejects.toThrow("aborted");
  expect(emit).not.toHaveBeenCalled();
});
it("does not fall back from an invalid override", () => {
  expect(locate({ JIUERZHI_CLAUDE_PATH: "missing" })).toBeUndefined();
});
it("reports initialization and redacted retry status without exposing provider errors", async () => {
  const progress = vi.fn();
  const events = [
    { type: "system", subtype: "init" },
    { type: "system", subtype: "api_retry", error_status: 429 },
    { ...result, is_error: true, result: "401 private-token" },
  ];
  await expect(
    run(job, new AbortController(), vi.fn(), fake(events).fn, progress),
  ).rejects.toThrow("failed");
  const log = JSON.stringify(progress.mock.calls);
  expect(log).toContain("初始化");
  expect(log).toContain("限流");
  expect(log).toContain("鉴权");
  expect(log).not.toContain("private-token");
});
