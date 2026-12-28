# 久而知 0.0.1 · 桌面工程起点

将本包内容放在仓库根目录。使用 Node.js 24 和 pnpm 11.25.0，在该目录执行以下命令。首次安装和启动需要联网下载依赖与 Electron。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

主会话发一条消息，回复期间切换到学习笔记。第二个会话可以编辑草稿，返回主会话可以停止并再次发送。关闭整个应用后久而知内存历史清空，Claude Code 自己的记录仍可能保留。尚未接入 SQLite。

## 验证

- pnpm test 运行核心与 jsdom 模拟窗口测试。
- pnpm build 执行严格类型检查，构建主进程、工作进程、预加载和渲染入口。
- pnpm run pack 生成本平台未签名的应用目录。请在目标机验证应用版本、消息发送、停止和切换。

当前固定一个 Bot、两个会话、第一代和一个执行位。主进程只在内存保留消息，短回复以全量快照刷新。接入持久化前需改为批量增量事件及快照补偿。未包含签名、安装程序和自动更新。

## 启动时提示 Electron uninstall

开发脚本会先运行项目锁定版本提供的 install-electron，确认本机可执行文件和 path.txt 就绪，再启动 electron-vite。首次下载需要联网。若失败，在仓库根目录单独执行以下命令查看下载错误。

```sh
pnpm exec install-electron
pnpm exec electron --version
```

确认输出版本后重新运行 pnpm dev。只看到 localhost 地址代表渲染服务已启动，桌面窗口仍需 Electron 加载。

## 本机 Claude Code

默认通过 PATH、用户本地安装目录及常见 npm 目录查找 Claude Code。启动后左下角显示检测到的版本。未安装或无法运行时禁用发送。Windows CMD 可用以下命令检查。

```cmd
where claude
claude --version
```

如果自动识别失败，可在当前 CMD 用 set JIUERZHI_CLAUDE_PATH=完整路径 指定可信的 claude.exe 或 npm 包内 cli.js，再执行 pnpm dev。请勿填写 .cmd 包装脚本。仅需模拟时用 set JIUERZHI_RUNTIME=mock，清除时用 set JIUERZHI_RUNTIME=。

- 默认读取受信任的 Claude Code 用户设置，继承启动终端环境，不指定模型。MiniMax 等兼容服务的地址、模型映射与凭据由用户在本机配置。仅项目目录下的设置或 shell 别名不会自动生效。请先在同一终端确认 Claude Code 实际使用的服务，配置变化后重启应用。
- 消息会发送给所配置的服务，可能计费。版本检测不代表鉴权成功。仅使用虚构数据联调。SDK 配置关闭内置工具、用户钩子及外部 MCP，禁用原生自动记忆环境变量只作用于调用侧。与真实本机版本的隔离效果仍待验证。
- 两条会话仅在本次运行内分别续接成功返回的原生 ID。停止、失败或三分钟超时后丢弃该绑定，不自动重试。此阶段尚无跨重启续聊或账号变更检测。
- 手动验证时在主会话要求记住虚构代号，再到学习笔记询问代号，最后返回主会话核对。测试停止后再发一条，观察是否有旧回复追加。
