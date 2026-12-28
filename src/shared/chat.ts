import { z } from "zod";
export const scope = z.strictObject({
  botId: z.literal("default"),
  sessionId: z.enum(["home", "study"]),
  generation: z.literal(1),
});
export const send = scope.extend({
  clientRequestId: z.uuid(),
  text: z.string().trim().min(1).max(8000),
});
export const stop = scope.extend({ runId: z.uuid() });
export type Scope = z.infer<typeof scope>;
export type Request = z.infer<typeof send>;
export type Message = {
  id: string;
  runId: string;
  role: "user" | "assistant";
  parts: { partId: string; partIndex: number; type: "text"; text: string }[];
};
export type Snapshot = Scope & {
  seq: number;
  messages: Message[];
  runs: {
    runId: string;
    detail?: string;
    state: "running" | "completed" | "cancelled" | "failed";
  }[];
};
export interface Bridge {
  version(): Promise<string>;
  runtime(): Promise<string>;
  snapshot(s: Scope): Promise<Snapshot>;
  send(r: Request): Promise<string>;
  stop(r: z.infer<typeof stop>): Promise<boolean>;
  subscribe(fn: (s: Snapshot) => void): () => void;
}
