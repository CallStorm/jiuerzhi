import { expect, it } from "vitest";
import { Chat } from "../src/core/chat";
import { send, type Request } from "../src/shared/chat";
const r: Request = {
  botId: "default",
  generation: 1,
  sessionId: "home",
  clientRequestId: crypto.randomUUID(),
  text: "测试",
};
const other = { ...r, sessionId: "study" as const };
it("strict input", () => {
  for (const bad of [
    { extra: true },
    { generation: 2 },
    { text: "  " },
    { botId: "other" },
  ])
    expect(send.safeParse({ ...r, ...bad }).success).toBe(false);
});
it("deduplicates scoped requests and rejects conflicting reuse", () => {
  const c = new Chat();
  const { runId } = c.start(r);
  expect(c.start(r)).toEqual({ runId, fresh: false });
  expect(() => c.start({ ...r, text: "不同" })).toThrow("REQUEST_CONFLICT");
  expect(c.snapshot(r).messages).toHaveLength(1);
});
it("isolates sessions and ignores late writes after cancellation", () => {
  const c = new Chat();
  const { runId } = c.start(r);
  expect(() => c.start(other)).toThrow("BUSY");
  expect(c.update(other, runId, { end: "cancelled" })).toBe(false);
  c.update(r, runId, { append: "一" });
  c.update(r, runId, { append: "二" });
  c.update(r, runId, { end: "cancelled" });
  const next = c.start(other);
  expect(c.update(r, runId, { append: "迟到" })).toBe(false);
  expect(c.snapshot(r).messages[1].parts[0].text).toBe("一二");
  expect(c.snapshot(other).messages).toHaveLength(1);
  expect(c.update(other, next.runId, { end: "completed" })).toBe(true);
  expect(c.snapshot(other).runs[0].state).toBe("completed");
});
