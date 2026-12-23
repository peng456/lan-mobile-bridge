# LAN Mobile Bridge

Antigravity Desktop 内网手机控制台插件（Plugin + Sidecar，1:1 仿桌面端 UI，纯内网离线可用）。

## 特性

- **1:1 仿 Antigravity Desktop 界面**：
  - SSE 实时推送增量更新、长会话分页加载（`↑ 加载更早消息`）与 `transcript_full.jsonl` 完整输出按需展开
  - `Thought` 思考过程折叠块、工具步骤可点击展开命令输入/输出/退出码
  - 内置离线版 **KaTeX** 数学公式、**Mermaid** 流程图、代码语法高亮、GFM 表格、多级嵌套列表、Callout 提示框、任务清单、`ask_question` 交互选择卡片、上传截图预览
  - 移动端悬浮「回到底部 ↓」按钮、边缘右滑呼出侧栏手势、`.local` mDNS 与 SVG 扫码二维码
- **工作台与管理**：
  - 右侧 4 标签辅助栏：`Artifacts`、`Changes`（自动匹配当前会话 Git 仓库 Diff）、`File`（行号高亮源码预览）、`Details`（Token 与步数统计）
  - 会话置顶、星标、重命名、归档、删除、按 Project 分组、搜索过滤
  - 完整模型选择器、`@` 文件引用、`/` Skill 命令补全、手机端上传图片附件
- **往已有会话续发消息**：作为 Desktop Sidecar 运行时，支持通过 `agentapi send-message --as-user` 往已有桌面会话继续发消息，或创建新会话。
- **三种认证方式**（新安装默认 `code` 6 位验证码，支持页面/辅助栏热切换）：
  1. `none`：无认证（局域网直接打开）
  2. `code`：6 位数字验证码（含防暴力尝试限流）
  3. `token`：随机高强度令牌

## 安装与测试

```bash
agy plugin install https://github.com/peng456/lan-mobile-bridge
```

本地开发与单元测试（零外部依赖）：

```bash
npm test
agy plugin validate --strict .
```
