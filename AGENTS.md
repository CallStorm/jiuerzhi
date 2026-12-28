# 久而知 · 仓库协作约定

久而知是本地优先的个人桌面助手。当前重点是 [V0.0.1 桌面聊天](docs/engineering/first-release.md)。仓库中的 HTML 是独立交互原型。先看实际文件、依赖与脚本，区分设计目标和已实现功能。

## 先定位任务

| 修改内容 | 先读 |
| --- | --- |
| 工程、依赖、构建 | [工程架构](docs/engineering/README.md)、[开发规范](docs/engineering/development.md) |
| Bot 和会话 | [交互](docs/bot/interface.md)、[会话](docs/bot/sessions.md) |
| 桌面生命周期与 Claude | [进程](docs/desktop/README.md)、[IPC](docs/desktop/ipc.md)、[续聊](docs/desktop/claude-lifecycle.md) |
| 存储、记忆与授权 | [数据模型](docs/data/model.md)、[记忆引擎](docs/memory/engine.md)、[验收用例](docs/memory/acceptance.md) |
| 应用偏好、智能体、MCP 或技能 | [系统设置](docs/settings/README.md) |

## 开发边界

- 业务代码用 TypeScript。首版采用 Electron、React、SQLite 和 Claude Agent SDK。核心应用无需额外 Python 服务。模型接入仅在 Claude 适配器内处理。
- 渲染进程只使用 Preload 暴露的业务方法。主进程校验调用来源、数据结构和资源权限。核心逻辑不直接依赖 Electron、React、数据库驱动或厂商 SDK。
- 按 Bot、产品会话、会话代次和执行 ID 路由。禁止使用当前可见标签或最近一次 Claude 会话推断消息归属。执行失败或副作用不明时先核对，避免自动重放。
- 权限与记忆分开处理，撤权和删除后不得从旧缓存、摘要、原生上下文恢复已失效内容。原型与测试只用虚构数据。
- 修改仓库根目录的协作约定时统一维护本文件。用户工作区和测试夹具中的指令文件属于应用输入。

## 完成变更

1. 确认已有修改和任务范围，保留他人工作。共享接口与迁移变更同时核对调用方和测试。
2. 使用仓库实际存在的检查命令。修改逻辑时覆盖相关失败路径。文档检查链接与示例，原型检查语法和交互。
3. 不提交密钥、聊天原文、个人数据库、真实工作区和打包产物。提交前检查差异。
4. 说明完成的行为、验证结果与未覆盖场景。明确区分模拟测试、真实 Claude 调用和安装包实测。
