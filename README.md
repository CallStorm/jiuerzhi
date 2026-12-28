# 久而知 · JiuErZhi

**Your Personal AI OS**

因时间而懂你，因陪伴而成长。

An open-source, local-first personal AI agent that understands you better over time, remembers what matters, and grows with you.

> **项目阶段** · 已提供 [Bot 交互原型](docs/bot/prototype.html) 和 [系统设置原型](docs/settings/system-settings.html)。下载 HTML 后用浏览器打开即可体验，无需安装或配置密钥。回复和工具调用为演示，刷新页面会重置数据。桌面客户端仍在设计中。

[查看界面说明与试用步骤](docs/bot/interface.md)

## 久而知能帮你做什么

久而知是一款面向个人的通用 AI 智能体。它的名字取意于「久而久之」。你可以把目标交给它，允许它查阅指定的资料、调用工具，并随时纠正它的理解。

- **记住经历**。保留你的偏好、重要决策和当时的理由。你可以查看来源、修改或删除。
- **主动找回线索**。当你开始一项任务，它能想起你曾经收藏的文章、视频或开源项目，指出此刻值得重看的地方。
- **接着做未完成的事**。跨会话保留进度和下一步，按约定持续跟进，交付可以检查的结果。
- **从反馈中学习**。记住哪些建议有用，哪些提醒太频繁。重复奏效的做法，经过你确认后可保存为技能。

## 一条主会话，多个专题

首次打开 Bot 直接进入主会话。点击顶部「＋」可重新开始主会话，也可新建独立的 Claude Code 会话。需要长期跟进一件事时，可以为它新建专题。比如「第一支短片」和「英语练习」可以共用你希望回答简洁的偏好，各自保留聊天记录、附件和进度。

## 一次理想的使用体验

你告诉久而知，「这个月我想学会剪辑，周末完成第一支三分钟的短片。」

几天后，你开始列镜头清单。久而知从以前收藏的教程字幕中找到了讲分镜的片段，附上时间点，建议补两个过渡镜头。你采纳了一条，并告诉它只在周末提醒进度。

下个周末，即使换了模型，久而知也能接着上次的清单，帮你安排下一次拍摄。它知道哪些镜头已经拍完，哪些还只是建议。

## 本地优先，保留自己的数据

个人记忆、知识和任务记录优先保存在本地，支持查看、编辑与导出。使用远程模型前，由你决定哪些资料可以发送。即使更换模型，仍能沿用自己的数据和工作进度。

后续计划支持按需同步。你可以只将 Windows 上选定的记忆同步到 Mac 和手机，聊天和文件仍留在原设备。V0.1 先做好本地数据管理，不要求注册久而知账号。

## V0.1 技术路线

桌面端采用 **Electron + TypeScript**。React 负责界面，Node.js 承载本地业务，进程之间通过 Electron IPC 通信。首版只接入 **Claude Code**，使用 Claude Agent SDK 的 TypeScript 版本。久而知维护自己的会话、消息、授权与文件记录，通过 SQLite、Markdown 和本地文件保存个人数据。

基础客户端无需另装 Python 或启动本地 Web 服务。Claude 推理仍需可用的服务和凭据。以上为设计目标，仓库中的 HTML 原型仅演示交互。

## 设计与开发计划

| 文档 | 内容 |
| --- | --- |
| [产品设计](docs/product.md) | 通用 Agent 的交互方式、主动行为与首版范围 |
| [Bot 设计总览](docs/bot/README.md) | [会话](docs/bot/sessions.md) · [工作空间](docs/bot/workspace.md) · [记忆与检索](docs/bot/memory.md) · [Agent Runtime](docs/bot/runtime.md) |
| [系统设置](docs/settings/README.md) | [通用](docs/settings/general.md) · [智能体](docs/settings/agents.md) · [MCP](docs/settings/mcp.md) · [技能](docs/settings/skills.md) · [设置界面原型](docs/settings/system-settings.html) |
| [工程架构与开发入口](docs/engineering/README.md) | [开发规范](docs/engineering/development.md) · [V0.0.1 实施清单](docs/engineering/first-release.md) · [AI 协作约定](AGENTS.md) |
| [技术方案](docs/architecture.md) | 桌面架构、技术选型与评测方法 |
| [桌面端设计](docs/desktop/README.md) | [进程与窗口](docs/desktop/README.md) · [Claude Code 执行与续聊](docs/desktop/claude-lifecycle.md) · [IPC 接口与验收](docs/desktop/ipc.md) |
| [个人记忆中心](docs/memory/README.md) | 从 [Bot 原型](docs/bot/prototype.html) 左侧进入，管理个人记忆、待确认建议和各 Bot 的读取权限 |
| [记忆引擎](docs/memory/engine.md) | 提取、写入、召回、纠正、维护及[验收用例](docs/memory/acceptance.md) |
| [本地存储](docs/data/storage.md) | [工作区与关联文件夹](docs/bot/workspace.md) · [SQLite 分阶段规划](docs/data/sqlite.md) |
| [个人数据与多端同步](docs/data/README.md) | [本地数据模型](docs/data/model.md)、三级记忆、跨设备查看和接续计划 |
| [八周原型计划](docs/roadmap.md) | 版本目标、开发顺序、每周交付与验收场景 |

> 模型会更迭，记忆会沉淀，理解会加深。
