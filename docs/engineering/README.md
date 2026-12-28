# 工程架构与开发入口

[项目首页](../../README.md) · [技术方案](../architecture.md) · [开发规范](development.md) · [V0.0.1 实施清单](first-release.md) · [版本路线](../roadmap.md)

**当前阶段**　仓库提供设计文档和可离线打开的 HTML 交互原型。本文定义正式客户端的目标结构。创建应用工程、安装依赖、验证 Claude 和桌面打包仍在计划中。

## 工程组织

先采用一个仓库、一个 pnpm 应用包和多个构建入口。应用内各模块通过类型明确的接口协作。暂不拆分独立服务、插件框架或多包工作区。共享代码只保留真实调用方已经需要的部分。

| 已有位置 | 用途 |
| --- | --- |
| [AGENTS.md](../../AGENTS.md) 和 [CLAUDE.md](../../CLAUDE.md) | 仓库级协作约定及 Claude 入口 |
| [Bot 原型](../bot/prototype.html) 和 [系统设置原型](../settings/system-settings.html) | 还原交互和验证使用流程，采用模拟数据 |
| [桌面进程](../desktop/README.md)、[通信接口](../desktop/ipc.md)、[运行时](../desktop/claude-lifecycle.md) | 进程生命周期和错误处理 |
| [数据模型](../data/model.md)、[记忆引擎](../memory/engine.md) | 数据归属、写入、召回及撤权 |

### 第一次建立工程时

下表是拟创建的路径。按功能逐步增加文件，避免提前创建没有行为的模块。只在新增真实入口时补充对应的构建和测试配置。

| 计划路径 | 职责与首个文件示例 |
| --- | --- |
| `package.json`、`pnpm-lock.yaml` | 定义应用、工具版本、脚本和锁定依赖。确认首发平台后记录可复现组合 |
| `electron.vite.config.ts`、`electron-builder.yml` | 构建窗口、预加载、主进程和工作进程入口。配置安装包资源、运行文件位置和目标架构 |
| `tsconfig*.json` | 区分 DOM 与 Node 类型环境，开启严格检查 |
| `src/main/index.ts` | 获取单实例锁，创建窗口和托盘，装配核心服务与进程，协调退出 |
| `src/main/ipc/`、`src/main/processes/` | 校验窗口调用，管理运行时和存储工作线程的连接、重启与退出 |
| `src/preload/index.ts` | 发布有限的 `window.jiuerzhi.chat` 方法与事件订阅，返回取消订阅函数 |
| `src/renderer/src/` | React 窗口与功能页面。首批实现聊天、标签、输入及停止按钮。Zustand 管理当前视图 |
| `src/core/` | 业务规则和用例。首批涉及 `bot/`、`session/`、`run/`、`permissions/`，后续按需增加 `memory/`、`files/`、`mcp/`、`skills/` |
| `src/core/ports/` | 核心用例需要的运行时、会话存储和授权接口。实现由主进程装配 |
| `src/runtime/claude-code/` | `worker.ts` 作为 Utility Process 入口，`adapter.ts` 调用 Claude Agent SDK 并转换事件 |
| `src/storage/` | 主进程侧存储客户端、`worker.ts`、SQLite 连接、事务、`migrations/` 和文件映射 |
| `src/shared/` | 可序列化的消息契约、Zod 结构和错误码。按窗口、运行时、存储通道分文件 |
| `resources/`、`tests/` | 应用资源、测试替身、临时数据构造器、集成和桌面测试。用户工作区在工程外 |

## 运行时适配器的最小边界

主进程负责选择运行文件、验证版本与账号、安排执行和审批。共享层定义启动、取消、审批答复以及初始化、文本增量、失败和完成事件。Claude 适配器只负责转换 SDK 调用与事件。首版用同一份契约测试模拟适配器和 Claude 适配器，覆盖取消后迟到、异常退出和原生 ID 回填。等第二个运行时出现再评估注册机制。

## 谁可以依赖谁

表中描述源代码 import 的方向。跨进程传递的是消息，不能直接传数据库连接、SDK 对象或窗口对象。

| 模块 | 可依赖的内部模块 | 具体限制 |
| --- | --- | --- |
| renderer | shared 中的窗口契约 | 通过预加载接口调用业务，禁止导入 Node、Electron、存储和 SDK |
| preload | shared 中的窗口契约 | 只桥接白名单方法，不接收任意通道名、文件路径或启动参数 |
| main | core、shared、存储客户端、进程管理代码 | 装配依赖、核验来源与路由事件。通过构建后的入口启动工作进程，不在主线程初始化 SDK 或执行同步 SQL |
| core | shared 中的通用类型、内部业务接口 | 保持可在普通 TypeScript 测试环境中运行。禁止直接依赖 Electron、React、数据库驱动和 Claude SDK |
| runtime/claude-code | shared 中的运行时契约、必要的核心接口类型 | 隔离 SDK 类型，按执行 ID 传递增量、审批与终态。不得直接写应用数据库 |
| storage | shared 中的存储契约、必要的核心接口类型 | 约束事务和数据完整性。禁止启动执行、决定用户授权或操作窗口 |
| shared | 不依赖其他业务模块 | 只保存跨边界的稳定契约。不放凭据、全局可变状态或平台实现 |

建议在建立工程时用独立 TypeScript 配置和导入限制检查这些边界。至少准备两个反例，确认渲染层导入数据库、核心层导入 SDK 时检查会失败。

## 用一次发送检验边界

```mermaid
sequenceDiagram
    participant UI as 聊天窗口
    participant Main as 主进程与核心用例
    participant DB as 存储线程
    participant Agent as Claude 运行时
    UI->>Main: 经 Preload 发送消息与请求 ID
    Main->>Main: 校验来源、结构、会话代次和授权
    Main->>DB: 去重并原子写入消息和执行记录
    DB-->>Main: 返回执行 ID 与是否新建
    Main-->>UI: 确认已受理
    opt 新执行获得运行位置
        Main->>Agent: 启动本轮并按需恢复原生会话
        loop 收到文本或状态变化
            Agent-->>Main: 执行 ID、进程代次与来源序号
            Main->>DB: 核对身份后提交增量和会话序号
            DB-->>Main: 提交成功
            Main-->>UI: 按原会话发布变更
        end
    end
```

- **重复点击发送**。同一会话代次、请求 ID 和内容返回原执行。相同 ID 但不同内容拒绝。存储失败时不得启动 Claude。
- **切换会话**。执行归属保持不变。UI 只更新原会话的状态和未读。刷新时按[快照与序号约定](../desktop/ipc.md)补齐内容。
- **停止与重试**。主进程控制状态转换。无法确认副作用时标为中断，显示待核对结果。只有用户主动重试才创建新执行。
- **恢复与撤权**。按产品会话和版本核对原生绑定。授权变化或旧记忆失效时，重建允许使用的上下文。详见[续聊规则](../desktop/claude-lifecycle.md)。

## 构建和运行时路径

开发态和安装包使用同一套路径解析接口。分别解析渲染资源、预加载文件、运行时入口、存储线程、迁移脚本和 Claude 可执行文件。启动时验证路径存在、架构匹配及执行权限。不能依赖当前终端工作目录或开发机全局安装。

应用配置、数据库、Bot 工作空间、临时测试数据分开定位。真实用户目录不能作为自动化测试夹具。打包时验证随附文件在安装包中的位置，可执行文件能在应用归档外启动。目标系统、签名、SDK 分发与兼容性以打包实测为准。

## 后续设计顺序

先按 [V0.0.1 实施清单](first-release.md)确定最小接口和存储需求，再把数据表、事务和目录迁移细化到 [数据设计](../data/README.md)。详细排期以[八周计划](../roadmap.md)为准。
