# 聊天窗口与主进程的接口

[桌面端设计](README.md) · [Claude Code 执行与续聊](claude-lifecycle.md) · [会话交互](../bot/interface.md)

这里定义首条聊天链路的接口草案，供界面、主进程和测试共用。设置、导入和导出另设业务接口。界面只能表达用户意图，运行参数、授权和目标路径由主进程核对。

## Preload 暴露的最小接口

```ts
type Scope = { botId: string; sessionId: string; generation: number }
type Send = Scope & {
  clientRequestId: string
  text: string
  attachmentIds: string[]
}
type RunState = 'queued' | 'running' | 'waiting' | 'cancelling'
  | 'completed' | 'failed' | 'cancelled' | 'interrupted'
type Change = Scope & { runId: string; seq: number } & (
  | { kind: 'text'; messageId: string; partId: string; partIndex: number; append: string }
  | { kind: 'state'; state: RunState }
  | { kind: 'approval'; requestId: string; summary: string; expiresAt: number }
  | { kind: 'artifact'; artifactId: string; name: string }
)
type Snapshot = Scope & {
  seq: number
  messages: Array<{ id: string; runId: string; role: 'user' | 'assistant'; parts: Array<{
    partId: string; partIndex: number; type: 'text'; text: string
  }> }>
  runs: Array<{ runId: string; state: RunState }>
  approvals: Array<{ runId: string; requestId: string; summary: string; expiresAt: number }>
  artifacts: Array<{ runId: string; artifactId: string; name: string }>
}
interface ChatBridge {
  snapshot(target: Pick<Scope, 'botId' | 'sessionId'>): Promise<Snapshot>
  send(input: Send): Promise<{ runId: string }>
  stop(input: Scope & { runId: string }): Promise<RunState>
  decide(input: Scope & {
    runId: string; requestId: string; action: 'allow-once' | 'deny'
  }): Promise<void>
  resetHome(input: Scope): Promise<Scope | null>
  subscribe(listener: (change: Change) => void): () => void
}
```

`resetHome` 由主进程先核对目标是否为该 Bot 唯一主会话，再用原生对话框展示清理范围。用户取消时返回 `null`，不改动数据。确认后再检查当前代次，成功时返回新范围。

## 事件怎么避免串线和重复

1. 适配器发给主进程的事件带 `workerEpoch`、`runId`、会话范围和本轮递增的 `sourceSeq`。主进程按已保存的执行归属和当前进程代次核验，拒绝不匹配、过期和重复的事件。来源序列缺口先对账，不能把缺失操作当作成功。
2. 主进程将短时文本增量合并后，按会话代次分配连续的 `seq`。在同一事务里更新消息投影、执行状态和最新序号。提交后按顺序推送，审批与终态前先提交剩余文本。数据库写入失败时停止派发新的副作用，界面明确提示未保存。
3. 窗口先订阅并暂存增量，再请求同一事务视图下的快照。渲染快照后，丢弃该代次所有不大于快照序号的事件，连续应用剩余事件。发现缺口或代次不一致时重新读取快照。切换视图后丢弃旧请求的迟到响应。
4. 不在当前会话的事件只更新对应摘要、未读和待办。重新打开页面、切回会话或恢复焦点时重新核对快照。主会话重置成功后清空旧视图并取新代次快照。组件卸载时解除监听。

文本事件按 `messageId + partId` 追加，首次出现时按 `partIndex` 建块。`seq` 用于会话事件去重。块位置冲突时重新获取快照。执行状态从 `runs` 读取，审批和产物仍走独立接口。

## 边界与错误

- 窗口启用 `contextIsolation` 和 `sandbox`，关闭 `nodeIntegration`。仅允许受信应用页面的主框架调用。主进程校验发送窗口、来源和参数，阻止非授权导航及子框架调用。Preload 不传递原始事件对象。
- 每个命令由独立 Zod schema 严格校验，限制文本长度、附件数和字段集合。只接收资源 ID，不能传可执行路径、原生会话 ID、任意文件路径、任意 IPC 频道或 SDK 选项。
- 以会话代次和 `clientRequestId` 建唯一约束，同一键重复发送相同内容返回原执行，内容不同则拒绝。命令成功响应代表已落库，最终结果通过事件和快照读取。
- SDK 错误在主进程映射为可展示的错误码和脱敏信息。网络失败不自动重发任务，审批超时拒绝，凭据不进入渲染层的聊天记录。

| 错误码 | 用户看到什么 | 可用操作 |
| --- | --- | --- |
| `STALE_SESSION` | 会话已重新开始 | 重新加载该会话，不自动补发 |
| `AGENT_UNAVAILABLE` | Claude Code 未就绪，历史仍可读 | 前往智能体设置检查安装或认证 |
| `ACCESS_REVOKED` | 该资料或工具的访问权限已改变 | 查看权限或移除引用 |
| `APPROVAL_EXPIRED` | 本次批准已失效 | 返回原操作重新核对 |
| `RESULT_UNKNOWN` | 上次执行中断，文件或外部操作可能已完成 | 核对产物后决定是否继续 |
| `STORAGE_UNAVAILABLE` | 记录无法保存，已暂停新操作 | 检查磁盘空间、目录与权限 |

## 自动化验收清单

| 用例 | 预期结果 | 验证层 |
| --- | --- | --- |
| 同一发送请求到达两次 | 一条用户消息、一个 Run、一次 SDK 调用 | Vitest + 临时数据库 |
| 订阅与读取快照之间插入事件，再注入一个重复序号 | 文本连续且只显示一次 | Vitest |
| 专题 A 生成中切到 B 并重载窗口 | A 的正文、审批和产物只在 A 展示 | Playwright + 模拟适配器 |
| 重置主会话后发送旧事件，旧审批再次点同意 | 新主会话仍为空，旧操作无法执行，专题草稿不变 | Vitest + Playwright |
| 运行时写出文件后、返回结果前崩溃 | 标记结果未知，不再次生成同一文件 | 桌面故障注入 |
| 使用额外字段、跨 Bot 附件或非受信框架请求 | 操作被拒绝，既无执行也无文件读取 | IPC 集成测试 |

参考 [Electron 安全建议](https://www.electronjs.org/docs/latest/tutorial/security) 和 [Electron IPC](https://www.electronjs.org/docs/latest/tutorial/ipc)。清单为验收计划，当前仓库未实现这些接口。
