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
  :root { --bg:#f7f8fa; --card:#ffffff; --line:#e6e8ec; --fg:#181a1f; --muted:#6b7280; --input:#f9fafb; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#141518; --card:#1b1c20; --line:#2b2e36; --fg:#eceef2; --muted:#9ca3af; --input:#141518; }
  }
  * { box-sizing:border-box; }
  body { margin:0; min-height:100dvh; display:flex; align-items:center; justify-content:center; padding:16px; background:var(--bg); color:var(--fg); font-family:"Inter",-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif; }
  .card { width:100%; max-width:380px; background:var(--card); border:1px solid var(--line); border-radius:18px; padding:24px 22px; box-shadow:0 8px 30px rgba(0,0,0,0.06); }
  .brand { font-size:13px; font-weight:600; color:var(--muted); margin-bottom:8px; }
  h1 { font-size:18px; font-weight:650; margin:0 0 6px; }
  p { font-size:13px; color:var(--muted); line-height:1.5; margin:0 0 16px; }
  input { width:100%; padding:11px 13px; border-radius:12px; border:1px solid var(--line); background:var(--input); color:var(--fg); font-size:14px; outline:none; margin-bottom:12px; }
  input:focus { border-color:#2563eb; }
  button { width:100%; padding:11px; border-radius:12px; border:0; background:var(--fg); color:var(--card); font-size:14px; font-weight:600; cursor:pointer; }
  .err { margin-bottom:12px; padding:8px 10px; border-radius:10px; background:rgba(239,68,68,0.12); color:#ef4444; font-size:12.5px; }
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
<link rel="stylesheet" href="/public/vendor/katex.min.css" />
<link rel="stylesheet" href="/public/styles.css" />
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
    <button class="nav-item" id="auxNav" onclick="openAuxTab('changes')">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6"/></svg>
      <span>Files &amp; Changes</span>
    </button>
    <div class="sb-search" id="searchBox">
      <input id="searchInput" placeholder="Filter conversations..." oninput="renderConvList()" />
    </div>
    <div class="sb-section">
      <span>Conversations</span>
      <div class="sb-sec-actions">
        <button class="icon-btn xs" id="groupBtn" title="按项目分组" onclick="toggleGroupByProject()">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
        </button>
        <button class="icon-btn xs" id="archBtn" title="显示已归档" onclick="toggleArchivedFilter()">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/></svg>
        </button>
        <button class="icon-btn xs" title="刷新" onclick="refreshAll()">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </div>
    <div class="conv-list" id="convList"></div>
    <div class="sb-footer">
      <button class="sb-meta" id="sbMeta" onclick="openSettings()" title="查看二维码、mDNS 与认证设置">LAN Bridge</button>
      <button class="icon-btn" title="二维码与认证设置" onclick="openSettings()">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zm4 4h3v3h-3zm0-4h3m-4 4v3"/></svg>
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
      <button class="icon-btn" id="liveDotBtn" title="实时推送状态" onclick="refreshAll()">
        <span class="sse-dot" id="sseDot"></span>
      </button>
      <button class="icon-btn" title="右侧辅助面板" onclick="toggleAux()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>
      </button>
    </div>

    <div class="canvas-row">
      <section class="canvas-card" style="position:relative">
        <div class="chat-scroll" id="chatScroll" onscroll="onChatScroll()">
          <div class="chat-col" id="chatCol"></div>
        </div>
        <button class="scroll-bottom-btn" id="scrollBottomBtn" onclick="scrollToBottom(true)" title="回到底部">↓ 回到底部</button>
        <div class="composer-dock">
          <div class="composer" style="position:relative">
            <div class="typeahead" id="typeahead"></div>
            <div class="composer-ctx">
              <span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/></svg>
                This Computer
              </span>
              <select class="ctx-select" id="rootSelect" onchange="onRootChanged()" title="切换工作区根目录"></select>
            </div>
            <div class="attach-strip" id="attachStrip"></div>
            <textarea id="promptInput" rows="1" placeholder="Ask anything, @ to mention files/chats, / for actions" oninput="onPromptInput(this)" onkeydown="onComposerKey(event)" onpaste="onComposerPaste(event)"></textarea>
            <div class="composer-bar">
              <div class="composer-left">
                <input type="file" id="imgPicker" accept="image/png,image/jpeg,image/webp,image/gif" multiple style="display:none" onchange="onPickImages(this.files)" />
                <button class="icon-btn" title="上传图片或截图" onclick="triggerUpload()">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>
                </button>
                <select class="pill-select" id="modelSelect"></select>
              </div>
              <div class="composer-right">
                <span class="mode-tag" id="modeTag">Sidecar</span>
                <button class="icon-btn" id="voiceBtn" title="语音输入" onclick="toggleVoiceInput()" style="display:none">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg>
                </button>
                <button class="send-circle" id="sendBtn" onclick="submitMessage()" title="发送">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <aside class="aux-pane hidden" id="auxPane">
        <div class="aux-tabs">
          <button class="aux-tab active" data-tab="artifacts" onclick="setAuxTab('artifacts')">Artifacts</button>
          <button class="aux-tab" data-tab="changes" onclick="setAuxTab('changes')">Changes</button>
          <button class="aux-tab" data-tab="subagents" onclick="setAuxTab('subagents')">Agents</button>
          <button class="aux-tab" data-tab="file" onclick="setAuxTab('file')">File</button>
          <button class="aux-tab" data-tab="details" onclick="setAuxTab('details')">Details</button>
          <button class="icon-btn xs" onclick="toggleAux(false)" style="margin-left:auto">✕</button>
        </div>
        <div class="aux-body" id="auxBody"></div>
      </aside>
    </div>
  </div>
</div>

<div class="modal-bg" id="settingsModal" onclick="if(event.target===this)closeSettings()">
  <div class="modal">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h3 style="margin:0">扫码访问 &amp; 认证设置</h3>
      <button class="icon-btn" onclick="closeSettings()">✕</button>
    </div>
    <div class="qr-wrap" id="authQrBox"></div>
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

<div class="modal-bg" id="convActionModal" onclick="if(event.target===this)closeConvMenu()">
  <div class="modal">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h3 style="margin:0" id="convActionTitle">会话管理</h3>
      <button class="icon-btn" onclick="closeConvMenu()">✕</button>
    </div>
    <input class="modal-input" id="renameInput" placeholder="输入新的会话标题..." />
    <div class="action-row" style="margin-bottom:8px">
      <button class="btn-sm" onclick="saveConvRename()">保存重命名</button>
      <button class="btn-sm" id="pinToggleBtn" onclick="toggleConvFlag('pinned')">置顶</button>
      <button class="btn-sm" id="starToggleBtn" onclick="toggleConvFlag('starred')">星标</button>
    </div>
    <div class="action-row">
      <button class="btn-sm" id="archToggleBtn" onclick="toggleConvFlag('archived')">归档</button>
      <button class="btn-sm danger" onclick="deleteActiveConv()">删除会话</button>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>
<script src="/public/vendor/katex.min.js"></script>
<script src="/public/vendor/mermaid.min.js"></script>
<script src="/public/vendor/qrcode.js"></script>
<script src="/public/app.js"></script>
</body>
</html>`;
}

export function renderAuxPaneHtml({ state, lanUrls = [], mdnsHost = "", port = 18440, isSidecar = false } = {}) {
  const ipBase = lanUrls[0] || `http://127.0.0.1:${port}`;
  const mode = state?.mode || "none";
  const suffix = mode === "none" ? "/" : mode === "code" ? `/?code=${state.code}` : `/?token=${state.token}`;
  const accessUrl = `${ipBase}${suffix}`;
  const mdnsUrl = mdnsHost ? `http://${mdnsHost}:${port}${suffix}` : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>LAN Mobile Bridge</title>
<style>
  body { font-family:-apple-system,BlinkMacSystemFont,sans-serif; margin:0; padding:14px; font-size:13px; color:#1f2937; background:#f9fafb; }
  @media (prefers-color-scheme: dark) { body { color:#e5e7eb; background:#111827; } .card { background:#1f2937 !important; border-color:#374151 !important; } code { background:#111827 !important; } .m-btn { background:#111827 !important; border-color:#374151 !important; color:#e5e7eb !important; } }
  .card { background:#fff; border:1px solid #e5e7eb; border-radius:10px; padding:12px; margin-bottom:10px; }
  h2 { font-size:14px; margin:0 0 8px; }
  code { display:block; padding:8px; border-radius:6px; background:#f3f4f6; word-break:break-all; font-size:12px; margin:6px 0; }
  .m-btn { display:block; width:100%; text-align:left; padding:7px 10px; margin-bottom:6px; border-radius:7px; border:1px solid #e5e7eb; background:#fff; cursor:pointer; }
  .m-btn.active { border-color:#2563eb; font-weight:600; }
  .row { display:flex; gap:6px; margin-top:8px; }
  .pri { flex:1; padding:7px 10px; border-radius:6px; border:0; background:#2563eb; color:#fff; cursor:pointer; }
  .sec { padding:7px 10px; border-radius:6px; border:1px solid #d1d5db; background:transparent; color:inherit; cursor:pointer; }
</style>
</head>
<body>
  <div class="card">
    <h2>内网访问地址（${isSidecar ? "Desktop Sidecar" : "预览模式"}）</h2>
    <code>${accessUrl}</code>
    ${mdnsUrl ? `<div style="font-size:11.5px;color:#6b7280">mDNS 域名：${mdnsUrl}</div>` : ""}
    ${mode === "code" ? `<div style="margin-top:4px">6 位验证码：<strong>${state.code}</strong></div>` : ""}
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
async function setMode(mode) { await fetch('/aux/auth', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ mode }) }); location.reload(); }
async function rotate(rotate) { await fetch('/aux/auth', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ rotate }) }); location.reload(); }
</script>
</body>
</html>`;
}
