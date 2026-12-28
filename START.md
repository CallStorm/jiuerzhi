# 久而知 0.0.1 · 桌面工程起点

将本包内容放在仓库根目录。使用 Node.js 24 和 pnpm 11.25.0，在该目录执行以下命令。首次安装和启动需要联网下载依赖与 Electron。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

主会话发一条消息，回复期间切换到学习笔记。第二个会话可以编辑草稿，返回主会话可以停止并再次发送。关闭整个应用后记录清空。界面用模拟回复，未接入 Claude 和 SQLite。

## 验证

- pnpm test 运行核心与 jsdom 模拟窗口测试。
- pnpm build 执行严格类型检查，构建三个入口。
- pnpm run pack 生成本平台未签名的应用目录。请在目标机验证应用版本、消息发送、停止和切换。

当前固定一个 Bot、两个会话、第一代和一个执行位。主进程只在内存保留消息，短回复以全量快照刷新。接入持久化前需改为批量增量事件及快照补偿。未包含签名、安装程序和自动更新。

## 启动时提示 Electron uninstall

开发脚本会先运行项目锁定版本提供的 install-electron，确认本机可执行文件和 path.txt 就绪，再启动 electron-vite。首次下载需要联网。若失败，在仓库根目录单独执行以下命令查看下载错误。

```sh
pnpm exec install-electron
pnpm exec electron --version
```

确认输出版本后重新运行 pnpm dev。只看到 localhost 地址代表渲染服务已启动，桌面窗口仍需 Electron 加载。
