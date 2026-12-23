# LAN Mobile Bridge

Antigravity Desktop 内网手机控制台插件（Plugin + Sidecar，1:1 仿桌面端 UI）。

## 特性

- **1:1 仿 Antigravity Desktop 界面**：支持浅色/深色主题、会话列表筛选、GFM 表格、代码块复制、Callout 提示块、上传截图预览、折叠步骤摘要与右侧 Artifact 预览。
- **往已有会话续发消息**：作为 Desktop Sidecar 运行时，支持通过 `agentapi send-message --as-user` 往已有桌面会话继续发消息，或创建新会话。
- **三种认证方式**（新安装默认 `code` 6 位验证码，可在 UI 或桌面辅助栏热切换）：
  1. `none`：无认证（局域网直接打开）
  2. `code`：6 位数字验证码（含防暴力尝试限流）
  3. `token`：随机高强度令牌

## 安装（本地或 Git 仓库）

```bash
agy plugin install <path-or-git-repo-url>
```

安装后在 Antigravity Desktop 的 **Plugins > Installed** 中启用 **LAN Mobile Bridge**，默认监听 `0.0.0.0:18440`。

## 认证配置

运行期状态保存在 `sidecars/web-bridge/auth.json`（已被 `.gitignore` 忽略），也可通过启动参数 `--auth none|code|token`、网页左下角锁图标或桌面辅助栏 **LAN Mobile** 面板实时切换。
