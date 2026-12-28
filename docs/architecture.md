# 技术方案

[项目首页](../README.md) · [产品设计](product.md) · [Bot 设计](bot/README.md) · [八周原型计划](roadmap.md)

## V0.1 技术决策

首版交付单机、单用户的 Electron 桌面应用。业务代码统一用 TypeScript。第 1 周就验证桌面打包、真实聊天与重启续聊。HTML 原型继续用于快速确认交互，正式开发直接在 Electron 中联调。

| 层次 | 技术 | 负责什么 |
| --- | --- | --- |
| 桌面端 | Electron、Node.js、TypeScript | 窗口、托盘、生命周期、本地文件和系统能力 |
| 界面 | React、Tailwind CSS、shadcn/ui、lucide-react | 聊天、Bot 侧栏和系统设置。用 react-markdown 展示消息，禁用不可信 HTML |
| 界面状态 | Zustand | 当前标签、草稿视图、流式显示。持久化数据有独立存储 |
| 进程通信 | Electron IPC、contextBridge、Zod | 按业务动作暴露接口，校验消息结构、调用者和数据归属 |
| 智能体 | Claude Code、`@anthropic-ai/claude-agent-sdk`（TypeScript） | 通过 SDK 启动聊天、流式输出、工具交互、停止和显式续聊 |
| 本地存储 | SQLite、FTS5、Markdown、原始文件 | 应用数据库保存会话、执行、授权、记忆来源与索引。文件与产物按工作空间保存 |
| 文件和计划 | Node.js fs、chokidar、node-cron | 先支持显式导入与手动刷新。按需增加授权目录监听和定时检查 |
| 开发与发布 | pnpm、electron-vite、electron-builder、electron-log | 统一构建、打包、脱敏诊断。按目标系统验证安装和签名 |
| 测试 | Vitest、Playwright | 状态与授权单测，桌面流程回归，另做真实 SDK 和打包冒烟测试 |

基础应用不引入 Python、FastAPI、Tauri 或独立 HTTP / WebSocket 服务。用户不用另起后端。外部 HTTP MCP 是按需连接的工具服务。将来确有依赖 Python 的扩展，仅由该扩展声明运行条件。

进程边界、关窗和退出策略见[桌面端设计](desktop/README.md)。发送、取消、审批和重载恢复见[IPC 接口](desktop/ipc.md)。

## 数据怎样在换设备后延续

首版建议每台设备使用一个应用级 SQLite 数据库，每个 Bot 独立管理工作空间。存储层先支持稳定身份、按记录管理版本、删除标记以及同事务的变更记录。Markdown 为结构化记忆提供可编辑视图。数据库与工作空间分开管理，凭据和设备权限保留在本机。

后续按用户选择同步业务记录和文件。首个跨端目标是 Windows 上选定的记忆能在 Mac 和手机查看。具体范围见[多端同步](data/README.md)与[本地数据模型](data/model.md)。首版不建设云服务。

[存储目录设计](data/storage.md)区分应用内部数据、Bot 工作区与外部目录引用。[SQLite 分阶段规划](data/sqlite.md)列出 26 张候选业务表，V0.0.1 先验证其中 9 张。Drizzle ORM 和 Drizzle Kit 为候选方案，驱动、ORM 与迁移工具在桌面打包验证后分别确定。

## 代码如何分工

以下为建议目录，尚未生成应用代码。先在同一个工程中按模块隔离。入口文件、依赖方向、构建资源和发送流程见[工程架构](engineering/README.md)。

| 建议目录 | 依赖边界 |
| --- | --- |
| `src/renderer` | React 组件与视图状态，只调用预加载层公开的业务接口 |
| `src/preload` | 向界面暴露少量类型明确的方法，封装事件订阅与释放 |
| `src/main` | 应用启动、系统集成、IPC 入口、进程管理和服务装配 |
| `src/core` | Bot、会话、执行、授权、记忆与文件规则。可脱离 Electron 测试 |
| `src/runtime/claude-code` | 唯一接触 SDK 类型的适配器，把原生事件转换为应用事件 |
| `src/storage` | 数据库迁移、事务、文件引用、索引重建与数据导出 |
| `src/shared` | 跨进程数据结构、Zod 契约、错误码，不包含凭据 |

久而知维护用户可读的消息、授权记录、文件与进度。Claude Code 在独立进程中执行一轮请求，负责模型与工具循环。保存原生会话 ID 用于恢复，不能用它替代产品会话 ID。首版只有聊天界面。DeepSeek Harness、多运行时调度、云端常驻服务延后。

## 实现前需要验证

- **可安装性**。优先在一台目标机器验证 SDK 随附二进制、系统凭据存储、代理网络和打包后的文件位置。通过后记录目标 OS、架构、Electron 内置 Node 版本、SDK 和二进制版本并锁定依赖。首发平台尚未确定。
- **存储**。优先验证内置 `node:sqlite`，在打包产物中实建 FTS5 表，验证中文一至两字查询。短词用受限范围内的原文匹配兜底。同步数据库工作放到独立工作线程。若不兼容，单独验证 SQLite 驱动与打包成本。
- **可控性**。验证显式恢复指定会话、拒绝越界访问、撤回授权和取消。默认按需提供 API 凭据，远程推理依赖网络。应用与个人数据保存在本机，发送给模型的内容仍须遵守授权范围。
- **计划与恢复**。定时器只能在应用运行期间触发。执行和到期时间写入数据库，唤醒或重启时核对漏掉的任务。涉及外部副作用的操作不可盲目补做。

## 桌面应用与 Bot 的分工

桌面应用负责启动、窗口、配置和消息展示。用户选择 Bot 和会话后，应用把请求交给本地运行时。运行时根据会话和授权范围准备上下文，调用模型与工具，把结果发回请求来源。切换窗口不改变执行中的任务归属。

| 设计问题 | 详细说明 |
| --- | --- |
| Bot 的身份和长期资源由谁维护？ | [Bot 设计总览](bot/README.md) |
| 主会话和专题如何共享信息？ | [会话与消息归属](bot/sessions.md) |
| 原始文件、附件和生成结果如何管理？ | [工作空间与文件](bot/workspace.md) |
| 如何保存、检索、纠正和删除记忆？ | [记忆与检索](bot/memory.md) |
| 如何执行任务、压缩上下文和恢复进度？ | [Agent Runtime](bot/runtime.md) |
| 如何管理本机智能体、MCP 和技能，避免重复配置？ | [系统设置](settings/README.md) |

## 如何持续改进

依次比较直接关键词、全文索引、全文索引加查询扩展。在真实失败案例中重复出现语义遗漏时，再将向量召回作为对照。用同一资料和问题比较正确来源命中、最终答案、误提醒、延迟、模型调用成本，保留可复现的失败样本。

重点追踪用户纠正之后行为是否改善。未打开的提醒没有明确反馈，不能据此自动修改长期偏好。


## 设计参考与取舍

参考 Cherry Studio v2.2.12 的设计，以下链接固定到该版本，方便实现时复核。久而知的首版范围以[实施清单](engineering/first-release.md)为准。

| 参考 | 久而知的决定 |
| --- | --- |
| [Claude 适配器](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/packages/agent-runtime-claude-code/README.md) | [运行时边界](engineering/README.md)沿用共享契约，先用 Claude Code 和测试替身验证，不拆独立发布包 |
| [会话架构](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/docs/dev/references/ai/agent-session-architecture.md) | [原生上下文交接](desktop/claude-lifecycle.md)保留产品历史，一次只使用一个有效绑定 |
| [消息存储](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/src/main/data/db/schemas/agentSessionMessage.ts)与[消息树](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/docs/dev/references/chat/message-tree.md) | [消息按块保存](data/sqlite.md)，首版按时间线展示。独立专题已有单独会话，暂缓消息分叉和版本树 |
| [记忆](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/docs/dev/references/memory/overview.md) | [个人记忆中心](memory/engine.md)保留可更正的授权记录，先验证文本召回效果 |
| [文件服务](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/docs/dev/references/file/architecture.md) | [目录树](bot/workspace.md)按需展开，浏览、观察和写入分别校验 |
| [数据库](https://github.com/CherryHQ/cherry-studio/blob/v2.2.12/docs/dev/references/data/database-construction.md) | 用同一组迁移与恢复用例比较直接 SQL 和 Drizzle，再决定是否增加依赖 |
