export function renderAuthHtml({ mode = "code", error = "" } = {}) {
  const isCode = mode === "code";
  const title = isCode ? "输入 6 位验证码" : "输入访问令牌";
  const subtitle = isCode
    ? "请在电脑端 Antigravity「LAN Mobile」面板或终端查看 6 位数字验证码。"
    : "请输入电脑端生成的访问令牌（Token）以进入控制台。";
  const inputAttrs = isCode
    ? 'name="secret" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000" style="text-align:center;letter-spacing:0.35em;font-size:22px;font-weight:600;font-family:ui-monospace,monospace;"'
    : 'name="secret" type="password" placeholder="粘贴访问令牌 (Token)"';
  const escErr = String(error || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover" />
<title>Antigravity · 访问验证</title>
<style>
  :root {
    --bg: #f7f8fa; --card: #ffffff; --line: #e6e8ec; --fg: #181a1f; --muted: #6b7280; --input: #f9fafb;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #141518; --card: #1b1c20; --line: #2b2e36; --fg: #eceef2; --muted: #9ca3af; --input: #141518; }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center;
    padding: 16px; background: var(--bg); color: var(--fg);
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
  }
  .card {
    width: 100%; max-width: 380px; background: var(--card); border: 1px solid var(--line);
    border-radius: 18px; padding: 24px 22px; box-shadow: 0 8px 30px rgba(0,0,0,0.06);
  }
  .brand { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 8px; }
  h1 { font-size: 18px; font-weight: 650; margin: 0 0 6px; }
  p { font-size: 13px; color: var(--muted); line-height: 1.5; margin: 0 0 16px; }
  input {
    width: 100%; padding: 11px 13px; border-radius: 12px; border: 1px solid var(--line);
    background: var(--input); color: var(--fg); font-size: 14px; outline: none; margin-bottom: 12px;
  }
  input:focus { border-color: #2563eb; }
  button {
    width: 100%; padding: 11px; border-radius: 12px; border: 0;
    background: var(--fg); color: var(--card); font-size: 14px; font-weight: 600; cursor: pointer;
  }
  .err {
    margin-bottom: 12px; padding: 8px 10px; border-radius: 10px;
    background: rgba(239,68,68,0.12); color: #ef4444; font-size: 12.5px;
  }
</style>
</head>
<body>
  <form class="card" method="POST" action="/auth/login">
    <div class="brand">Antigravity Desktop · LAN</div>
    <h1>${title}</h1>
    <p>${subtitle}</p>
    ${escErr ? `<div class="err">${escErr}</div>` : ""}
    <input ${inputAttrs} autofocus required />
    <button type="submit">验证并进入</button>
  </form>
</body>
</html>`;
}

export function renderMobileHtml() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover" />
<title>Antigravity</title>
<style>
  :root {
    --shell-bg: #f7f8fa;
    --canvas-bg: #ffffff;
    --surface-sub: #f3f4f6;
    --pill-active: #ffffff;
    --user-bubble: #f1f3f5;
    --line: #e6e8ec;
    --line-strong: #d5d9e0;
    --fg: #181a1f;
    --fg-2: #374151;
    --muted: #6b7280;
    --code-bg: #f2f4f7;
    --pre-bg: #f8f9fb;
    --th-bg: #f5f6f8;
    --accent: #1a73e8;
    --ok: #10b981;
    --warn: #f59e0b;
    --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
    --shadow-composer: 0 2px 12px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.04);
  }
  html.dark {
    --shell-bg: #141518;
    --canvas-bg: #1b1c20;
    --surface-sub: #23252b;
    --pill-active: #272930;
    --user-bubble: #282b33;
    --line: #2b2e36;
    --line-strong: #383c47;
    --fg: #eceef2;
    --fg-2: #d1d5db;
    --muted: #9ca3af;
    --code-bg: #262932;
    --pre-bg: #15161a;
    --th-bg: #22242a;
    --accent: #60a5fa;
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.28);
    --shadow-composer: 0 4px 20px rgba(0, 0, 0, 0.35);
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0; height: 100%; overflow: hidden;
    background: var(--shell-bg); color: var(--fg);
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
  .shell { display: flex; height: 100dvh; width: 100vw; overflow: hidden; background: var(--shell-bg); }
  .sidebar {
    width: 264px; min-width: 264px; height: 100%;
    display: flex; flex-direction: column;
    background: var(--shell-bg); padding: 8px 10px 10px;
    transition: margin-left .2s ease, transform .2s ease; z-index: 40;
  }
  .sidebar.collapsed { margin-left: -264px; }
  .sb-header { height: 36px; display: flex; align-items: center; gap: 6px; padding: 0 4px 6px; }
  .brand { font-size: 14px; font-weight: 650; letter-spacing: -0.01em; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .icon-btn {
    width: 28px; height: 28px; border-radius: 7px;
    display: inline-flex; align-items: center; justify-content: center;
    color: var(--muted); transition: background .15s, color .15s;
  }
  .icon-btn:hover { background: var(--surface-sub); color: var(--fg); }
  .nav-item {
    display: flex; align-items: center; gap: 9px; width: 100%; text-align: left;
    padding: 8px 10px; border-radius: 10px; font-size: 13px; font-weight: 500; color: var(--fg-2); margin-bottom: 2px;
  }
  .nav-item:hover { background: var(--surface-sub); }
  .nav-item.active { background: var(--pill-active); color: var(--fg); box-shadow: var(--shadow-sm); border: 1px solid var(--line); }
  .sb-search { margin: 4px 2px 8px; display: none; }
  .sb-search.open { display: block; }
  .sb-search input {
    width: 100%; padding: 6px 10px; border-radius: 8px;
    border: 1px solid var(--line); background: var(--canvas-bg); color: var(--fg); font-size: 12px; outline: none;
  }
  .sb-section {
    display: flex; align-items: center; justify-content: space-between;
    padding: 12px 10px 6px; font-size: 12px; font-weight: 500; color: var(--muted);
  }
  .conv-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding-right: 2px; }
  .conv-row {
    display: flex; align-items: center; gap: 8px; width: 100%; text-align: left;
    padding: 7px 10px; border-radius: 9px; font-size: 13px; color: var(--fg-2); border: 1px solid transparent;
  }
  .conv-row:hover { background: var(--surface-sub); }
  .conv-row.active {
    background: var(--pill-active); color: var(--fg); font-weight: 550;
    border-color: var(--line); box-shadow: var(--shadow-sm);
  }
  .conv-row-text { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dot { width: 7px; height: 7px; border-radius: 999px; flex-shrink: 0; background: transparent; }
  .dot.running { background: var(--warn); box-shadow: 0 0 0 3px rgba(245,158,11,.2); }
  .sb-footer {
    padding-top: 8px; border-top: 1px solid var(--line);
    display: flex; align-items: center; justify-content: space-between; gap: 4px;
  }
  .sb-meta {
    font-size: 11px; color: var(--muted); padding: 4px 6px; border-radius: 6px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; flex: 1;
  }
  .sb-meta:hover { background: var(--surface-sub); color: var(--fg); }

  .main-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 6px 8px 8px 0; }
  .main-top { height: 38px; display: flex; align-items: center; gap: 8px; padding: 0 8px 6px; }
  .top-title { flex: 1; min-width: 0; font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .status-pill {
    font-size: 11px; padding: 2px 8px; border-radius: 999px;
    background: var(--surface-sub); color: var(--muted); border: 1px solid var(--line);
  }
  .status-pill.running { color: var(--warn); border-color: rgba(245,158,11,.35); }
  .canvas-row { flex: 1; min-height: 0; display: flex; gap: 8px; }
  .canvas-card {
    flex: 1; min-width: 0; min-height: 0; background: var(--canvas-bg);
    border: 1px solid var(--line); border-radius: 14px; display: flex; flex-direction: column; overflow: hidden;
  }
  .chat-scroll { flex: 1; overflow-y: auto; padding: 20px 18px 24px; }
  .chat-col { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  .welcome { max-width: 560px; margin: 8vh auto 0; text-align: center; padding: 0 12px; }
  .welcome h2 { font-size: 20px; font-weight: 600; margin: 0 0 8px; letter-spacing: -0.02em; }
  .welcome p { font-size: 13px; color: var(--muted); margin: 0 0 18px; }
  .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
  .chip {
    padding: 7px 12px; border-radius: 999px; font-size: 12px;
    border: 1px solid var(--line); background: var(--shell-bg); color: var(--fg-2);
  }
  .chip:hover { border-color: var(--line-strong); background: var(--surface-sub); }
  .turn-user { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
  .user-pill {
    max-width: 85%; background: var(--user-bubble); color: var(--fg);
    padding: 10px 14px; border-radius: 16px; font-size: 14px; line-height: 1.55;
    white-space: pre-wrap; word-break: break-word;
  }
  .user-imgs { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; max-width: 85%; }
  .user-img { max-width: 240px; max-height: 180px; border-radius: 10px; border: 1px solid var(--line); cursor: zoom-in; object-fit: cover; }

  .turn-assistant { display: flex; flex-direction: column; gap: 8px; font-size: 14px; line-height: 1.65; color: var(--fg); }
  .step-group { border: 1px solid var(--line); border-radius: 10px; background: var(--shell-bg); overflow: hidden; }
  .step-summary {
    width: 100%; display: flex; align-items: center; gap: 8px;
    padding: 7px 11px; font-size: 12px; color: var(--muted); text-align: left;
  }
  .step-summary:hover { background: var(--surface-sub); color: var(--fg-2); }
  .step-caret { transition: transform .15s; display: inline-block; }
  .step-group.open .step-caret { transform: rotate(90deg); }
  .step-list {
    display: none; padding: 7px 11px 9px; border-top: 1px solid var(--line);
    font-size: 12px; color: var(--muted); flex-direction: column; gap: 5px;
  }
  .step-group.open .step-list { display: flex; }
  .step-item { display: flex; align-items: baseline; gap: 8px; font-size: 12px; line-height: 1.4; }
  .step-idx { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: var(--muted); min-width: 26px; }

  /* Question & Review Selection Cards */
  .q-card {
    border: 1px solid var(--line-strong); border-radius: 12px; background: var(--shell-bg);
    padding: 12px 14px; display: flex; flex-direction: column; gap: 10px;
  }
  .q-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--muted); }
  .q-badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: var(--surface-sub); border: 1px solid var(--line); }
  .q-badge.pending { color: var(--warn); border-color: rgba(245,158,11,.4); }
  .q-badge.done { color: var(--ok); border-color: rgba(16,185,129,.35); }
  .q-title { font-size: 13.5px; font-weight: 600; color: var(--fg); line-height: 1.45; }
  .q-opts { display: flex; flex-direction: column; gap: 6px; }
  .q-opt {
    display: flex; align-items: center; gap: 8px; width: 100%; text-align: left;
    padding: 8px 11px; border-radius: 9px; border: 1px solid var(--line);
    background: var(--canvas-bg); font-size: 13px; color: var(--fg-2);
  }
  .q-opt:hover { border-color: var(--line-strong); }
  .q-opt.selected { border-color: var(--accent); background: rgba(37,99,235,0.08); color: var(--fg); font-weight: 550; }
  .q-dot { width: 14px; height: 14px; border-radius: 999px; border: 1.5px solid var(--line-strong); display: inline-flex; align-items: center; justify-content: center; font-size: 10px; flex-shrink: 0; }
  .q-opt.selected .q-dot { background: var(--accent); border-color: var(--accent); color: #fff; }
  .pending-card {
    border: 1px solid rgba(245,158,11,.4); border-radius: 11px; background: rgba(245,158,11,.06);
    padding: 10px 12px; display: flex; flex-direction: column; gap: 5px; font-size: 12.5px;
  }
  .pending-card pre { margin: 4px 0 0; padding: 6px 8px; border-radius: 7px; background: var(--pre-bg); border: 1px solid var(--line); overflow-x: auto; font-size: 11.5px; }

  /* Antigravity Markdown Typography & Tables */
  .md { word-break: break-word; }
  .md > *:first-child { margin-top: 0; }
  .md > *:last-child { margin-bottom: 0; }
  .md h1, .md h2, .md h3, .md h4 { margin: 16px 0 8px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; }
  .md h1 { font-size: 18px; } .md h2 { font-size: 16px; } .md h3 { font-size: 14.5px; } .md h4 { font-size: 14px; }
  .md p { margin: 0 0 10px; }
  .md ul, .md ol { margin: 6px 0 10px; padding-left: 22px; }
  .md ul ul, .md ol ol, .md ul ol, .md ol ul { margin: 3px 0; }
  .md li { margin: 3px 0; }
  .md li.task-item { list-style: none; margin-left: -16px; display: flex; align-items: flex-start; gap: 7px; }
  .md .chk { display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 15px; margin-top: 4px; border-radius: 4px; border: 1.5px solid var(--line-strong); font-size: 10px; flex-shrink: 0; }
  .md .chk.done { background: var(--accent); border-color: var(--accent); color: #fff; }
  .md blockquote { margin: 10px 0; padding: 6px 12px; border-left: 3px solid var(--line-strong); color: var(--muted); background: var(--shell-bg); border-radius: 0 8px 8px 0; }
  .md blockquote p:last-child { margin-bottom: 0; }

  .callout { margin: 10px 0; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line); border-left-width: 3px; font-size: 13.5px; }
  .callout-title { font-weight: 600; font-size: 12px; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.03em; }
  .callout.note { border-left-color: #3b82f6; background: rgba(59,130,246,0.06); }
  .callout.note .callout-title { color: #3b82f6; }
  .callout.tip { border-left-color: #10b981; background: rgba(16,185,129,0.06); }
  .callout.tip .callout-title { color: #10b981; }
  .callout.important { border-left-color: #8b5cf6; background: rgba(139,92,246,0.06); }
  .callout.important .callout-title { color: #8b5cf6; }
  .callout.warning { border-left-color: #f59e0b; background: rgba(245,158,11,0.07); }
  .callout.warning .callout-title { color: #d97706; }
  .callout.caution { border-left-color: #ef4444; background: rgba(239,68,68,0.07); }
  .callout.caution .callout-title { color: #ef4444; }

  .md code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; background: var(--code-bg); padding: 1.5px 5px; border-radius: 5px; }
  .file-chip {
    display: inline-flex; align-items: center; gap: 3px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px;
    background: var(--surface-sub); color: var(--accent); border: 1px solid var(--line);
    padding: 0 6px; border-radius: 6px; text-decoration: none; cursor: pointer;
  }
  .file-chip:hover { border-color: var(--accent); }
  .code-wrap { margin: 8px 0 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--pre-bg); overflow: hidden; }
  .code-head { display: flex; justify-content: space-between; align-items: center; padding: 5px 10px; border-bottom: 1px solid var(--line); font-size: 11px; color: var(--muted); font-family: ui-monospace, monospace; }
  .code-copy { font-size: 11px; color: var(--muted); padding: 2px 6px; border-radius: 5px; }
  .code-copy:hover { background: var(--surface-sub); color: var(--fg); }
  .code-wrap pre { margin: 0; padding: 10px 12px; overflow-x: auto; font-size: 12.5px; line-height: 1.5; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .code-wrap pre code { background: none; padding: 0; }

  .table-wrap { margin: 10px 0 12px; border: 1px solid var(--line); border-radius: 10px; overflow-x: auto; background: var(--canvas-bg); }
  .md table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 0; }
  .md th, .md td { border-bottom: 1px solid var(--line); border-right: 1px solid var(--line); padding: 7px 11px; vertical-align: top; }
  .md th:last-child, .md td:last-child { border-right: 0; }
  .md tbody tr:last-child td { border-bottom: 0; }
  .md th { background: var(--th-bg); font-weight: 600; white-space: nowrap; }
  .md tbody tr:hover td { background: var(--shell-bg); }

  .md a { color: var(--accent); text-decoration: none; }
  .md a:hover { text-decoration: underline; }
  .md hr { border: 0; border-top: 1px solid var(--line); margin: 14px 0; }
  .math-block { margin: 10px 0; padding: 10px 14px; border-radius: 10px; background: var(--shell-bg); border: 1px solid var(--line); font-family: ui-serif, Georgia, serif; font-style: italic; overflow-x: auto; text-align: center; }

  .composer-dock { padding: 8px 16px calc(12px + env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--canvas-bg) 82%, transparent); }
  .composer { max-width: 760px; margin: 0 auto; background: var(--canvas-bg); border: 1px solid var(--line-strong); border-radius: 18px; box-shadow: var(--shadow-composer); overflow: hidden; }
  .composer-ctx { display: flex; align-items: center; gap: 10px; padding: 7px 14px; background: var(--shell-bg); border-bottom: 1px solid var(--line); font-size: 12px; color: var(--muted); overflow-x: auto; white-space: nowrap; }
  .composer-ctx span { display: inline-flex; align-items: center; gap: 5px; }
  .composer textarea { width: 100%; border: 0; outline: none; resize: none; background: transparent; color: var(--fg); font: inherit; font-size: 14px; line-height: 1.5; padding: 11px 14px 4px; min-height: 44px; max-height: 140px; }
  .composer-bar { display: flex; align-items: center; justify-content: space-between; padding: 4px 10px 9px; gap: 8px; }
  .composer-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .composer-right { display: flex; align-items: center; gap: 8px; }
  .pill-select { border: 0; background: transparent; color: var(--muted); font-size: 12px; padding: 4px 6px; border-radius: 7px; outline: none; cursor: pointer; max-width: 150px; }
  .pill-select:hover { background: var(--surface-sub); color: var(--fg); }
  .mode-tag { font-size: 11.5px; color: var(--muted); display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 7px; }
  .send-circle { width: 30px; height: 30px; border-radius: 999px; background: var(--fg); color: var(--canvas-bg); display: inline-flex; align-items: center; justify-content: center; }
  .send-circle:disabled { opacity: .28; cursor: not-allowed; }

  .aux-pane { width: 300px; min-width: 300px; background: var(--canvas-bg); border: 1px solid var(--line); border-radius: 14px; display: flex; flex-direction: column; overflow: hidden; }
  .aux-pane.hidden { display: none; }
  .aux-head { padding: 10px 12px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; font-weight: 600; }
  .aux-body { flex: 1; overflow-y: auto; padding: 10px 12px; font-size: 12.5px; }
  .artifact-btn { width: 100%; text-align: left; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); margin-bottom: 6px; display: flex; justify-content: space-between; gap: 8px; }
  .artifact-btn:hover { background: var(--shell-bg); }
  .artifact-preview { margin-top: 8px; padding: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--shell-bg); font-size: 12px; overflow-x: auto; }
  .artifact-preview img { max-width: 100%; border-radius: 8px; }

  .modal-bg { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.42); z-index: 55; align-items: center; justify-content: center; padding: 16px; }
  .modal-bg.open { display: flex; }
  .modal { width: 100%; max-width: 380px; background: var(--canvas-bg); border: 1px solid var(--line); border-radius: 16px; padding: 16px; box-shadow: 0 12px 36px rgba(0,0,0,.22); }
  .modal h3 { margin: 0 0 10px; font-size: 15px; }
  .mode-btn { width: 100%; text-align: left; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line); margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
  .mode-btn.active { border-color: var(--accent); background: rgba(37,99,235,0.08); }
  .secret-box { padding: 8px 10px; border-radius: 8px; background: var(--shell-bg); border: 1px solid var(--line); font-family: ui-monospace, monospace; font-size: 12.5px; word-break: break-all; margin: 8px 0; white-space: pre-wrap; }
  .action-row { display: flex; gap: 8px; margin-top: 10px; }
  .btn-sm { flex: 1; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--line); font-size: 12px; background: var(--shell-bg); }

  .backdrop { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 35; }
  @media (max-width: 820px) {
    .main-wrap { padding: 4px 6px 6px; }
    .sidebar { position: fixed; left: 0; top: 0; bottom: 0; box-shadow: 4px 0 24px rgba(0,0,0,.18); transform: translateX(0); margin-left: 0 !important; }
    .sidebar.collapsed { transform: translateX(-105%); }
    .sidebar:not(.collapsed) ~ .backdrop { display: block; }
    .aux-pane { position: fixed; right: 6px; top: 48px; bottom: 8px; width: min(90vw, 340px); z-index: 45; box-shadow: -4px 0 24px rgba(0,0,0,.22); }
    .chat-scroll { padding: 14px 12px 18px; }
    .composer-dock { padding: 6px 10px calc(10px + env(safe-area-inset-bottom)); }
  }
  .toast { position: fixed; top: 52px; left: 50%; transform: translateX(-50%); background: var(--fg); color: var(--canvas-bg); padding: 7px 14px; border-radius: 999px; font-size: 12.5px; display: none; z-index: 60; }
</style>
</head>
<body>
<div class="shell">
  <aside class="sidebar" id="sidebar">
    <div class="sb-header">
      <span class="brand">Antigravity</span>
      <button class="icon-btn" title="切换侧边栏" onclick="toggleSidebar()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>
      </button>
      <button class="icon-btn" title="搜索会话" onclick="toggleSearch()">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      </button>
    </div>
    <button class="nav-item" id="newConvNav" onclick="startNewView()">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>
      <span>New Conversation</span>
    </button>
    <button class="nav-item" id="auxNav" onclick="toggleAux()">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      <span>Artifacts &amp; Files</span>
    </button>
    <div class="sb-search" id="searchBox">
      <input id="searchInput" placeholder="Filter conversations..." oninput="renderConvList()" />
    </div>
    <div class="sb-section">
      <span>Conversations</span>
      <button class="icon-btn" style="width:22px;height:22px" title="刷新" onclick="refreshAll()">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>
      </button>
    </div>
    <div class="conv-list" id="convList"></div>
    <div class="sb-footer">
      <button class="sb-meta" id="sbMeta" onclick="openSettings()" title="点击切换认证模式">LAN Bridge</button>
      <button class="icon-btn" title="认证设置" onclick="openSettings()">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </button>
      <button class="icon-btn" title="切换浅色/深色主题" onclick="toggleTheme()">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>
      </button>
    </div>
  </aside>
  <div class="backdrop" onclick="toggleSidebar(true)"></div>

  <div class="main-wrap">
    <div class="main-top">
      <button class="icon-btn" id="mobileMenuBtn" title="菜单" onclick="toggleSidebar()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>
      </button>
      <div class="top-title" id="topTitle">New Conversation</div>
      <span class="status-pill" id="topState">Idle</span>
      <button class="icon-btn" title="右侧产物面板" onclick="toggleAux()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>
      </button>
    </div>

    <div class="canvas-row">
      <section class="canvas-card">
        <div class="chat-scroll" id="chatScroll">
          <div class="chat-col" id="chatCol"></div>
        </div>
        <div class="composer-dock">
          <div class="composer">
            <div class="composer-ctx">
              <span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>
                This Computer
              </span>
              <span id="ctxProject">No Project</span>
            </div>
            <textarea id="promptInput" rows="1" placeholder="Ask anything, @ to mention, / for actions" oninput="autoResize(this)" onkeydown="onComposerKey(event)"></textarea>
            <div class="composer-bar">
              <div class="composer-left">
                <button class="icon-btn" title="刷新当前会话" onclick="refreshAll()">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>
                </button>
                <select class="pill-select" id="modelSelect">
                  <option value="">Default Model</option>
                  <option value="flash">flash</option>
                  <option value="pro">pro</option>
                  <option value="flash_lite">flash_lite</option>
                </select>
              </div>
              <div class="composer-right">
                <span class="mode-tag" id="modeTag">New Session</span>
                <button class="send-circle" id="sendBtn" onclick="submitMessage()" title="发送">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <aside class="aux-pane hidden" id="auxPane">
        <div class="aux-head">
          <span>Artifacts &amp; Files</span>
          <button class="icon-btn" onclick="toggleAux(false)">✕</button>
        </div>
        <div class="aux-body" id="auxBody">
          <div style="color:var(--muted)">选择一个会话后可查看其生成的文档与图片产物。</div>
        </div>
      </aside>
    </div>
  </div>
</div>

<div class="modal-bg" id="settingsModal" onclick="if(event.target===this)closeSettings()">
  <div class="modal">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h3 style="margin:0">内网访问认证设置</h3>
      <button class="icon-btn" onclick="closeSettings()">✕</button>
    </div>
    <button class="mode-btn" id="mNone" onclick="setAuthMode('none')"><span>1. 无认证（局域网直接访问）</span><span>none</span></button>
    <button class="mode-btn" id="mCode" onclick="setAuthMode('code')"><span>2. 6 位数字验证码</span><span>code</span></button>
    <button class="mode-btn" id="mToken" onclick="setAuthMode('token')"><span>3. 随机令牌（Token）</span><span>token</span></button>
    <div class="secret-box" id="authSecretBox">加载中...</div>
    <div class="action-row">
      <button class="btn-sm" onclick="rotateAuth('code')">刷新 6 位码</button>
      <button class="btn-sm" onclick="rotateAuth('token')">重置 Token</button>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
let conversations = [];
let activeId = null;
let serverInfo = {};
let artifacts = [];
let openStepGroups = new Set();
let lastRenderSig = "";

function applyInitialTheme() {
  const saved = localStorage.getItem("agy_lan_theme");
  const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
}
function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("agy_lan_theme", isDark ? "dark" : "light");
}
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.display = "none"; }, 2500);
}
function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function autoResize(el) {
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight, 140) + "px";
}
function toggleSidebar(forceClose) {
  const sb = document.getElementById("sidebar");
  if (forceClose === true) sb.classList.add("collapsed");
  else sb.classList.toggle("collapsed");
}
function toggleSearch() {
  const box = document.getElementById("searchBox");
  box.classList.toggle("open");
  if (box.classList.contains("open")) document.getElementById("searchInput").focus();
}
function toggleAux(forceState) {
  const pane = document.getElementById("auxPane");
  if (forceState === false) pane.classList.add("hidden");
  else pane.classList.toggle("hidden");
}

function splitTableCells(line) {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  const cells = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\\\" && s[i + 1] === "|") { cur += "|"; i++; continue; }
    if (ch === "\`") inCode = !inCode;
    if (ch === "|" && !inCode) { cells.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function parseTableAlign(line) {
  const raw = splitTableCells(line);
  if (!raw.length) return null;
  const aligns = [];
  for (const cell of raw) {
    if (!/^:?-{2,}:?$/.test(cell.replace(/\\s+/g, ""))) return null;
    const c = cell.replace(/\\s+/g, "");
    if (c.startsWith(":") && c.endsWith(":")) aligns.push("center");
    else if (c.endsWith(":")) aligns.push("right");
    else aligns.push("left");
  }
  return aligns;
}

/* Full GFM Markdown renderer aligned with Antigravity Desktop */
function renderMarkdown(md) {
  const codeBlocks = [];
  let src = String(md || "").replace(/\\r\\n/g, "\\n");
  src = src.replace(/\`\`\`([a-zA-Z0-9_-]*)\\n([\\s\\S]*?)\`\`\`/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(
      '<div class="code-wrap"><div class="code-head"><span>' + escapeHtml(lang || "text") +
      '</span><button class="code-copy" onclick="copyCode(this)">Copy</button></div><pre><code>' +
      escapeHtml(code.replace(/\\n$/, "")) + '</code></pre></div>'
    );
    return "\\n\\x00CODE" + idx + "\\x00\\n";
  });

  const inline = (t) => {
    const spans = [];
    let s = String(t || "").replace(/\`([^\`]+)\`/g, (_, c) => {
      const idx = spans.length;
      spans.push("<code>" + escapeHtml(c) + "</code>");
      return "\\x00INL" + idx + "\\x00";
    });
    s = escapeHtml(s);
    s = s.replace(/\\[([^\\]]+)\\]\\((https?:\\/\\/[^)]+)\\)/g, (_, lbl, href) => {
      const idx = spans.length;
      spans.push('<a href="' + escapeHtml(href) + '" target="_blank" rel="noreferrer">' + lbl + "</a>");
      return "\\x00INL" + idx + "\\x00";
    });
    s = s.replace(/\\[([^\\]]+)\\]\\(file:\\/\\/[^)]+\\)/g, (_, lbl) => {
      const idx = spans.length;
      spans.push('<span class="file-chip" onclick="openFileHint(\\'' + escapeHtml(lbl) + '\\')">' + lbl + "</span>");
      return "\\x00INL" + idx + "\\x00";
    });
    s = s.replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>");
    s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    s = s.replace(/(^|[^\\w])\\*([^\\s*][^*]*?)\\*(?!\\w)/g, "$1<em>$2</em>");
    s = s.replace(/(https?:\\/\\/[^\\s<]+)/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');
    return s.replace(/\\x00INL(\\d+)\\x00/g, (_, idx) => spans[Number(idx)] || "");
  };

  const lines = src.split("\\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const cm = /^\\x00CODE(\\d+)\\x00$/.exec(line.trim());
    if (cm) { out.push(codeBlocks[Number(cm[1])]); i++; continue; }

    if (/^\\s*(?:[-*_]){3,}\\s*$/.test(line)) { out.push("<hr/>"); i++; continue; }

    // Math block $$ ... $$
    if (/^\\s*\\$\\$/.test(line)) {
      let buf = [line.replace(/^\\s*\\$\\$/, "")];
      if (!/\\$\\$\\s*$/.test(line) || line.trim() === "$$") {
        i++;
        while (i < lines.length && !/\\$\\$\\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
        if (i < lines.length) buf.push(lines[i].replace(/\\$\\$\\s*$/, ""));
      } else {
        buf[0] = buf[0].replace(/\\$\\$\\s*$/, "");
      }
      out.push('<div class="math-block">' + escapeHtml(buf.join("\\n").trim()) + "</div>");
      i++;
      continue;
    }

    // Headings
    const hm = /^(#{1,4})\\s+(.+)$/.exec(line);
    if (hm) {
      const lvl = hm[1].length;
      out.push("<h" + lvl + ">" + inline(hm[2]) + "</h" + lvl + ">");
      i++;
      continue;
    }

    // GFM Tables
    if (line.includes("|") && i + 1 < lines.length) {
      const aligns = parseTableAlign(lines[i + 1]);
      if (aligns) {
        const headers = splitTableCells(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
          rows.push(splitTableCells(lines[i]));
          i++;
        }
        const ths = headers.map((h, idx) => '<th style="text-align:' + (aligns[idx] || "left") + '">' + inline(h) + "</th>").join("");
        const trs = rows.map((r) => {
          const tds = headers.map((_, idx) => '<td style="text-align:' + (aligns[idx] || "left") + '">' + inline(r[idx] || "") + "</td>").join("");
          return "<tr>" + tds + "</tr>";
        }).join("");
        out.push('<div class="table-wrap"><table><thead><tr>' + ths + "</tr></thead><tbody>" + trs + "</tbody></table></div>");
        continue;
      }
    }

    // Multi-line Blockquote & GitHub Alerts [!NOTE|TIP|IMPORTANT|WARNING|CAUTION]
    if (/^\\s*>/.test(line)) {
      const bq = [];
      while (i < lines.length && /^\\s*>/.test(lines[i])) {
        bq.push(lines[i].replace(/^\\s*>\\s?/, ""));
        i++;
      }
      const alertMatch = /^\\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\\]\\s*(.*)$/i.exec(bq[0] || "");
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase();
        const rest = [alertMatch[2], ...bq.slice(1)].filter(Boolean).join("\\n");
        out.push('<div class="callout ' + kind + '"><div class="callout-title">' + escapeHtml(alertMatch[1]) + '</div><div>' + renderMarkdown(rest) + "</div></div>");
      } else {
        out.push("<blockquote>" + renderMarkdown(bq.join("\\n")) + "</blockquote>");
      }
      continue;
    }

    // Lists (ul / ol / task checklists)
    const listMatch = /^(\\s*)([-*]|\\d+\\.)\\s+(.*)$/.exec(line);
    if (listMatch) {
      const isOl = /\\d+\\./.test(listMatch[2]);
      const startAttr = isOl ? ' start="' + listMatch[2].replace(".", "") + '"' : "";
      const tag = isOl ? "ol" : "ul";
      const items = [];
      while (i < lines.length) {
        const lm = /^(\\s*)([-*]|\\d+\\.)\\s+(.*)$/.exec(lines[i]);
        if (!lm) break;
        const itemIsOl = /\\d+\\./.test(lm[2]);
        if (itemIsOl !== isOl) break;
        let text = lm[3];
        i++;
        while (i < lines.length && lines[i].trim() && !/^(\\s*)([-*]|\\d+\\.)\\s+/.test(lines[i]) && !/^(#{1,4}|>|\\x00CODE)/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && parseTableAlign(lines[i + 1]))) {
          text += " " + lines[i].trim();
          i++;
        }
        const task = /^\\[( |x|X)\\]\\s+(.*)$/.exec(text);
        if (task) {
          const done = task[1].toLowerCase() === "x";
          items.push('<li class="task-item"><span class="chk' + (done ? " done" : "") + '">' + (done ? "✓" : "") + "</span><span>" + inline(task[2]) + "</span></li>");
        } else {
          items.push("<li>" + inline(text) + "</li>");
        }
      }
      out.push("<" + tag + startAttr + ">" + items.join("") + "</" + tag + ">");
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\\s|\\s*>|\\s*[-*]\\s|\\s*\\d+\\.\\s|\\x00CODE|\\s*(?:[-*_]){3,}\\s*$|\\s*\\$\\$)/.test(lines[i])) {
      if (lines[i].includes("|") && i + 1 < lines.length && parseTableAlign(lines[i + 1])) break;
      para.push(lines[i]);
      i++;
    }
    out.push("<p>" + inline(para.join("\\n")).replace(/\\n/g, "<br/>") + "</p>");
  }

  return out.join("").replace(/\\x00CODE(\\d+)\\x00/g, (_, idx) => codeBlocks[Number(idx)] || "");
}

function openFileHint(label) {
  const hit = artifacts.find((a) => a.name === label || label.endsWith(a.name));
  if (hit) {
    toggleAux(true);
    previewArtifact(hit.name);
  } else {
    toast("文件：" + label);
  }
}

function copyCode(btn) {
  const code = btn.closest(".code-wrap")?.querySelector("code")?.textContent || "";
  navigator.clipboard?.writeText(code);
  btn.textContent = "Copied";
  setTimeout(() => { btn.textContent = "Copy"; }, 1400);
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  if (res.status === 401) {
    location.reload();
    throw new Error("需要重新验证");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
  return data;
}

function renderSettingsModal() {
  const mode = serverInfo.authMode || "none";
  document.getElementById("mNone").classList.toggle("active", mode === "none");
  document.getElementById("mCode").classList.toggle("active", mode === "code");
  document.getElementById("mToken").classList.toggle("active", mode === "token");
  const ip = serverInfo.lanIps?.[0]?.address || "127.0.0.1";
  const base = "http://" + ip + ":" + (serverInfo.port || 18440);
  const box = document.getElementById("authSecretBox");
  if (mode === "none") {
    box.textContent = "当前模式：无认证\\n直接打开：" + base + "/";
  } else if (mode === "code") {
    box.textContent = "6 位验证码：" + (serverInfo.authCode || "******") + "\\n或链接：" + base + "/?code=" + (serverInfo.authCode || "");
  } else {
    box.textContent = "Token：" + (serverInfo.authToken || "") + "\\n链接：" + base + "/?token=" + (serverInfo.authToken || "");
  }
}

async function openSettings() {
  try {
    const st = await api("/api/status");
    serverInfo = st;
    renderSettingsModal();
    document.getElementById("settingsModal").classList.add("open");
  } catch (e) { toast(e.message); }
}
function closeSettings() {
  document.getElementById("settingsModal").classList.remove("open");
}
async function setAuthMode(mode) {
  try {
    const res = await api("/api/auth/config", { method: "POST", body: JSON.stringify({ mode }) });
    serverInfo = { ...serverInfo, ...res };
    renderSettingsModal();
    await refreshAll();
    toast("已切换为：" + mode);
  } catch (e) { toast(e.message); }
}
async function rotateAuth(target) {
  try {
    const res = await api("/api/auth/config", { method: "POST", body: JSON.stringify({ rotate: target }) });
    serverInfo = { ...serverInfo, ...res };
    renderSettingsModal();
    toast("已刷新 " + target);
  } catch (e) { toast(e.message); }
}

function renderConvList() {
  const q = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const listEl = document.getElementById("convList");
  const filtered = conversations.filter((c) => {
    if (!q) return true;
    return (c.title + " " + c.summary + " " + c.id).toLowerCase().includes(q);
  });
  document.getElementById("newConvNav").classList.toggle("active", !activeId);
  listEl.innerHTML = filtered.map((c) => {
    const active = c.id === activeId ? " active" : "";
    const running = c.runState === "RUN_STATE_RUNNING" ? " running" : "";
    const label = escapeHtml(c.title || c.summary || c.id);
    return '<button class="conv-row' + active + '" onclick="selectConv(\\'' + c.id + '\\')">' +
      '<span class="dot' + running + '"></span>' +
      '<span class="conv-row-text">' + label + '</span>' +
      '</button>';
  }).join("");
}

function startNewView() {
  activeId = null;
  lastRenderSig = "new";
  artifacts = [];
  document.getElementById("topTitle").textContent = "New Conversation";
  document.getElementById("topState").textContent = "Ready";
  document.getElementById("topState").className = "status-pill";
  document.getElementById("ctxProject").textContent = "No Project";
  document.getElementById("modeTag").textContent = "New Session";
  renderConvList();
  renderAux();
  document.getElementById("chatCol").innerHTML =
    '<div class="welcome">' +
    '<h2>Antigravity Desktop</h2>' +
    '<p>通过内网实时查看桌面端对话、产物，或直接发起新任务。</p>' +
    '<div class="chips">' +
    '<button class="chip" onclick="fillPrompt(\\'总结当前工作区的项目结构\\')">总结项目结构</button>' +
    '<button class="chip" onclick="fillPrompt(\\'检查最近的 git 改动并排查潜在问题\\')">检查 Git 改动</button>' +
    '<button class="chip" onclick="fillPrompt(\\'列出当前可运行的测试并执行一遍\\')">运行测试</button>' +
    '</div></div>';
  if (window.innerWidth <= 820) toggleSidebar(true);
}

function fillPrompt(t) {
  const el = document.getElementById("promptInput");
  el.value = t;
  autoResize(el);
  el.focus();
}

function renderTurns(messages) {
  const chatCol = document.getElementById("chatCol");
  if (!messages.length) {
    chatCol.innerHTML = '<div class="welcome"><h2>暂无消息</h2><p>在下方输入框发消息即可开始。</p></div>';
    return;
  }
  const blocks = [];
  let pendingTools = [];
  const flushTools = () => {
    if (!pendingTools.length) return;
    const key = "g_" + pendingTools[0].stepIndex + "_" + pendingTools.length;
    const isOpen = openStepGroups.has(key) ? " open" : "";
    const allDetails = pendingTools.flatMap((x) => {
      if (Array.isArray(x.toolDetails) && x.toolDetails.length) {
        return x.toolDetails.map((d) => ({ step: x.stepIndex, label: d.label || d.name }));
      }
      return (x.tools || []).map((n) => ({ step: x.stepIndex, label: n }));
    });
    const visibleSummary = allDetails.filter((d) => !d.label.startsWith("Focus:") && d.label !== "Updated progress checklist");
    const preview = (visibleSummary.length ? visibleSummary : allDetails).slice(0, 2).map((d) => d.label).join(" · ");
    const listHtml = allDetails.map((d) =>
      '<div class="step-item"><span class="step-idx">#' + d.step + '</span><span>' + escapeHtml(d.label) + '</span></div>'
    ).join("");
    blocks.push(
      '<div class="step-group' + isOpen + '" data-gkey="' + key + '">' +
      '<button class="step-summary" onclick="toggleGroup(this)">' +
      '<span class="step-caret">▸</span><span>Executed ' + allDetails.length + ' steps' + (preview ? " · " + escapeHtml(preview) : "") + '</span>' +
      '</button><div class="step-list">' + listHtml + '</div></div>'
    );
    pendingTools = [];
  };

  for (const m of messages) {
    if (m.role === "user") {
      flushTools();
      const imgsHtml = (m.images && m.images.length)
        ? '<div class="user-imgs">' + m.images.map((img) => {
            const src = "/api/conversations/" + encodeURIComponent(activeId) + "/uploads/" + encodeURIComponent(img);
            return '<img class="user-img" src="' + src + '" alt="' + escapeHtml(img) + '" onclick="window.open(this.src)" />';
          }).join("") + "</div>"
        : "";
      const txtHtml = m.text ? '<div class="user-pill">' + escapeHtml(m.text) + '</div>' : "";
      blocks.push('<div class="turn-user">' + imgsHtml + txtHtml + '</div>');
      continue;
    }
    if (m.role === "question") {
      flushTools();
      const badge = m.pending
        ? '<span class="q-badge pending">待选择</span>'
        : '<span class="q-badge done">已确认</span>';
      const qsHtml = (m.questions || []).map((q, qi) => {
        const chosen = String((m.answers || {})[qi] || "");
        const optsHtml = (q.options || []).map((opt) => {
          const isSel = chosen && (chosen === opt || chosen.includes(opt));
          return '<button class="q-opt' + (isSel ? " selected" : "") + '" onclick="pickQuestionOption(\\'' + escapeHtml(opt).replace(/\'/g, "&#39;") + '\\')">' +
            '<span class="q-dot">' + (isSel ? "✓" : "") + '</span>' +
            '<span>' + escapeHtml(opt) + '</span>' +
            '</button>';
        }).join("");
        const otherAns = chosen && !(q.options || []).some((opt) => chosen === opt || chosen.includes(opt))
          ? '<div class="q-opt selected"><span class="q-dot">✓</span><span>' + escapeHtml(chosen) + '</span></div>'
          : "";
        return '<div><div class="q-title">' + escapeHtml(q.question || "") + '</div></div><div class="q-opts">' + optsHtml + otherAns + '</div>';
      }).join("");
      blocks.push(
        '<div class="q-card">' +
        '<div class="q-head"><span>审核 / 交互选择</span>' + badge + '</div>' +
        qsHtml +
        '</div>'
      );
      continue;
    }
    if (m.pendingTools && m.pendingTools.length) {
      flushTools();
      const itemsHtml = m.pendingTools.map((pt) =>
        '<div><strong>⏳ ' + escapeHtml(pt.label || pt.name) + '</strong>' +
        (pt.detail ? '<pre>' + escapeHtml(pt.detail) + '</pre>' : '') +
        '</div>'
      ).join("");
      blocks.push('<div class="pending-card">' + itemsHtml + '</div>');
    }
    if (!m.text && m.tools?.length) {
      pendingTools.push(m);
      continue;
    }
    flushTools();
    if (m.text) {
      blocks.push('<div class="turn-assistant"><div class="md">' + renderMarkdown(m.text) + '</div></div>');
    }
  }
  flushTools();
  chatCol.innerHTML = blocks.join("");
}

function pickQuestionOption(opt) {
  fillPrompt(opt);
  toast("已填入选择，按发送即可回复");
}

function toggleGroup(btn) {
  const grp = btn.closest(".step-group");
  if (!grp) return;
  const key = grp.getAttribute("data-gkey");
  const open = grp.classList.toggle("open");
  if (open) openStepGroups.add(key); else openStepGroups.delete(key);
}

function renderAux() {
  const el = document.getElementById("auxBody");
  if (!activeId) {
    el.innerHTML = '<div style="color:var(--muted)">选择一个会话后可查看其生成的文档与图片产物。</div>';
    return;
  }
  if (!artifacts.length) {
    el.innerHTML = '<div style="color:var(--muted)">该会话暂无 Artifact 文件。</div>';
    return;
  }
  el.innerHTML = artifacts.map((a) =>
    '<button class="artifact-btn" onclick="previewArtifact(\\'' + escapeHtml(a.name) + '\\')">' +
    '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escapeHtml(a.name) + '</span>' +
    '<span style="color:var(--muted)">' + Math.max(1, Math.round(a.size / 1024)) + ' KB</span>' +
    '</button>'
  ).join("") + '<div id="artifactViewer"></div>';
}

async function previewArtifact(name) {
  const viewer = document.getElementById("artifactViewer");
  if (!viewer || !activeId) return;
  const url = "/api/conversations/" + encodeURIComponent(activeId) + "/artifacts/" + encodeURIComponent(name);
  if (/\\.(png|jpe?g|webp|svg)$/i.test(name)) {
    viewer.innerHTML = '<div class="artifact-preview"><img src="' + url + '" alt="' + escapeHtml(name) + '"/></div>';
    return;
  }
  const res = await fetch(url);
  const text = await res.text();
  viewer.innerHTML = '<div class="artifact-preview md">' + (/\\.md$/i.test(name) ? renderMarkdown(text) : "<pre>" + escapeHtml(text) + "</pre>") + '</div>';
}

async function loadConversation(id, scrollBottom) {
  const data = await api("/api/conversations/" + encodeURIComponent(id));
  const conv = data.conversation || {};
  const msgs = data.messages || [];
  artifacts = data.artifacts || [];
  document.getElementById("topTitle").textContent = conv.title || conv.summary || id;
  const stEl = document.getElementById("topState");
  if (conv.runState === "RUN_STATE_RUNNING") {
    stEl.textContent = "Running";
    stEl.className = "status-pill running";
  } else {
    stEl.textContent = "Idle";
    stEl.className = "status-pill";
  }
  document.getElementById("ctxProject").textContent = conv.projectId && conv.projectId !== "outside-of-project"
    ? ("Project " + conv.projectId.slice(0, 8))
    : "No Project";
  document.getElementById("modeTag").textContent = serverInfo.agentApiAvailable ? "Sidecar --as-user" : "Read-only / New";

  const last = msgs[msgs.length - 1];
  const sig = id + ":" + msgs.length + ":" + (last?.stepIndex || 0) + ":" + (last?.text?.length || 0) + ":" + (last?.pending ? 1 : 0) + ":" + Object.keys(last?.answers || {}).length + ":" + (last?.pendingTools?.length || 0);
  if (sig !== lastRenderSig) {
    lastRenderSig = sig;
    renderTurns(msgs);
    renderAux();
    if (scrollBottom) {
      const sc = document.getElementById("chatScroll");
      sc.scrollTop = sc.scrollHeight;
    }
  }
}

async function selectConv(id) {
  activeId = id;
  lastRenderSig = "";
  renderConvList();
  if (window.innerWidth <= 820) toggleSidebar(true);
  try { await loadConversation(id, true); } catch (e) { toast(e.message); }
}

function onComposerKey(e) {
  if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 820) {
    e.preventDefault();
    submitMessage();
  }
}

async function submitMessage() {
  const input = document.getElementById("promptInput");
  const btn = document.getElementById("sendBtn");
  const text = input.value.trim();
  const model = document.getElementById("modelSelect").value;
  if (!text) return;
  btn.disabled = true;
  try {
    if (activeId) {
      await api("/api/conversations/" + encodeURIComponent(activeId) + "/send", {
        method: "POST",
        body: JSON.stringify({ content: text, model }),
      });
      input.value = "";
      autoResize(input);
      toast("已发送到当前会话");
      await loadConversation(activeId, true);
    } else {
      const res = await api("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ prompt: text, model }),
      });
      input.value = "";
      autoResize(input);
      toast("已创建新会话");
      await refreshAll();
      if (res.conversationId) await selectConv(res.conversationId);
    }
  } catch (e) {
    toast("发送失败：" + e.message);
  } finally {
    btn.disabled = false;
  }
}

async function refreshAll() {
  try {
    const [st, listData] = await Promise.all([
      api("/api/status").catch(() => ({})),
      api("/api/conversations"),
    ]);
    if (st.ok) {
      serverInfo = st;
      const ip = st.lanIps?.[0]?.address || "localhost";
      const label = st.authMode === "code" ? "Code" : st.authMode === "token" ? "Token" : "NoAuth";
      document.getElementById("sbMeta").textContent = ip + ":" + st.port + " · " + label;
    }
    conversations = listData.conversations || [];
    renderConvList();
    if (activeId) await loadConversation(activeId, false);
  } catch (e) {
    toast(e.message);
  }
}

applyInitialTheme();
if (window.innerWidth <= 820) toggleSidebar(true);
(async () => {
  await refreshAll();
  if (conversations.length && !activeId) {
    await selectConv(conversations[0].id);
  } else if (!conversations.length) {
    startNewView();
  }
  setInterval(refreshAll, 4000);
})();
</script>
</body>
</html>`;
}

export function renderAuxPaneHtml({ state, lanUrls = [], port = 18440, isSidecar = false } = {}) {
  const ipBase = lanUrls[0] || `http://127.0.0.1:${port}`;
  const mode = state?.mode || "none";
  const accessUrl =
    mode === "none" ? `${ipBase}/` :
    mode === "code" ? `${ipBase}/?code=${state.code}` :
    `${ipBase}/?token=${state.token}`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>LAN Mobile Bridge</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; margin: 0; padding: 14px; font-size: 13px; color: #1f2937; background: #f9fafb; }
  @media (prefers-color-scheme: dark) { body { color: #e5e7eb; background: #111827; } .card { background: #1f2937 !important; border-color: #374151 !important; } code { background: #111827 !important; } .m-btn { background: #111827 !important; border-color: #374151 !important; color: #e5e7eb !important; } }
  .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px; margin-bottom: 10px; }
  h2 { font-size: 14px; margin: 0 0 8px; }
  code { display: block; padding: 8px; border-radius: 6px; background: #f3f4f6; word-break: break-all; font-size: 12px; margin: 6px 0; }
  .m-btn { display: block; width: 100%; text-align: left; padding: 7px 10px; margin-bottom: 6px; border-radius: 7px; border: 1px solid #e5e7eb; background: #fff; cursor: pointer; }
  .m-btn.active { border-color: #2563eb; font-weight: 600; }
  .row { display: flex; gap: 6px; margin-top: 8px; }
  .pri { flex: 1; padding: 7px 10px; border-radius: 6px; border: 0; background: #2563eb; color: #fff; cursor: pointer; }
  .sec { padding: 7px 10px; border-radius: 6px; border: 1px solid #d1d5db; background: transparent; color: inherit; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <h2>内网访问地址（${isSidecar ? "Desktop Sidecar" : "预览模式"}）</h2>
    <code>${accessUrl}</code>
    ${mode === "code" ? `<div>6 位验证码：<strong>${state.code}</strong></div>` : ""}
    <div class="row">
      <button class="pri" onclick="navigator.clipboard?.writeText('${accessUrl}')">复制访问链接</button>
    </div>
  </div>
  <div class="card">
    <h2>切换认证方式</h2>
    <button class="m-btn ${mode === "none" ? "active" : ""}" onclick="setMode('none')">1. 无认证（局域网默认）</button>
    <button class="m-btn ${mode === "code" ? "active" : ""}" onclick="setMode('code')">2. 6 位 Code 码</button>
    <button class="m-btn ${mode === "token" ? "active" : ""}" onclick="setMode('token')">3. Token 令牌</button>
    <div class="row">
      <button class="sec" onclick="rotate('code')">刷新 6 位码</button>
      <button class="sec" onclick="rotate('token')">重置 Token</button>
    </div>
  </div>
<script>
async function setMode(mode) {
  await fetch('/aux/auth', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ mode }) });
  location.reload();
}
async function rotate(rotate) {
  await fetch('/aux/auth', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ rotate }) });
  location.reload();
}
</script>
</body>
</html>`;
}
