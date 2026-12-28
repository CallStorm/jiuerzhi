// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { Chat } from "../src/core/chat";
import type { Snapshot } from "../src/shared/chat";

it("renders two sessions and stops the original reply", async () => {
  document.body.innerHTML = '<div id="root"></div>';
  HTMLElement.prototype.scrollIntoView = vi.fn();
  const c = new Chat();
  let notify: (s: Snapshot) => void = () => {};
  window.desktop = {
    version: async () => "0.0.1",
    runtime: async () => "本地模拟",
    subscribe: (fn) => {
      notify = fn;
      return () => {
        notify = () => {};
      };
    },
    snapshot: async (s) => c.snapshot(s),
    send: async (r) => {
      const { runId } = c.start(r);
      c.update(r, runId, { append: "模拟回答" });
      notify(c.snapshot(r));
      return runId;
    },
    stop: async (r) => {
      const ok = c.update(r, r.runId, { end: "cancelled" });
      notify(c.snapshot(r));
      return ok;
    },
  };
  await import("../src/renderer/src/App");
  const find = (name: string) =>
    Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.startsWith(name),
    )!;
  const visible = (t: string) =>
    vi.waitFor(() => expect(document.body.textContent).toContain(t));
  await visible("0.0.1");
  const box = document.querySelector("textarea")!;
  Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )!.set!.call(box, "测试");
  box.dispatchEvent(new Event("input", { bubbles: true }));
  await vi.waitFor(() => expect(find("发送").disabled).toBe(false));
  find("发送").click();
  await visible("模拟回答");
  find("学习笔记").click();
  await visible("主会话 正在回复");
  expect(document.body.textContent).not.toContain("模拟回答");
  find("主会话").click();
  await visible("模拟回答");
  find("停止").click();
  await visible("已停止生成");
});
