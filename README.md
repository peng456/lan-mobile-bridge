# LAN Mobile Bridge

Antigravity Desktop 内网手机控制台插件（Plugin + Sidecar，1:1 仿桌面端 UI）。

## 特性

- **1:1 仿 Antigravity Desktop 界面**：
  - 实时 SSE 增量刷新 + 浅色/深色主题切换
  - `Thought` 思考过程折叠块、工具步骤可点击展开命令输入/输出/退出码
  - 离线代码语法高亮、GFM 表格、Callout 提示框、任务清单、`ask_question` 交互选择卡片
  - 会话管理（置顶、星标、重命名、归档、删除、按项目分组、搜索过滤）
  - 完整模型选择器、工作区 `@` 文件引用与 `/` Skill 补全、手机端上传图片附件
  - 右侧四标签辅助栏：`Artifacts`（文档/图片预览）、`Changes`（Git Diff 绿/红行对比）、`File`（行号定位与高亮源码预览）、`Details`（Token 与运行状态统计）
- **往已有会话续发消息**：作为 Desktop Sidecar 运行时，支持通过 `agentapi send-message --as-user` 往已有桌面会话继续发消息，或创建新会话。
- **三种认证方式**（新安装默认 `code` 6 位验证码，可在 UI 或桌面辅助栏热切换）：
  1. `none`：无认证（局域网直接打开）
  2. `code`：6 位数字验证码（含防暴力尝试限流）
  3. `token`：随机高强度令牌

## 安装（本地或 Git 仓库）

```bash
agy plugin install https://github.com/peng456/lan-mobile-bridge
```

安装后在 Antigravity Desktop 的 **Plugins > Installed** 中启用 **LAN Mobile Bridge**，默认监听 `0.0.0.0:18440`。
