let conversations = [];
let activeId = null;
let activeConvMeta = null;
let activeStats = {};
let serverInfo = {};
let artifacts = [];
let workspaceRoots = [];
let skillsList = [];
let pendingImages = [];
let auxTab = "artifacts";
let filePreviewState = null;
let groupByProject = false;
let includeArchived = false;
let openStepGroups = new Set();
let openStepItems = new Set();
let openThoughts = new Set();
let lastRenderSig = "";
let eventSource = null;
let manageTargetId = null;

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
  else if (forceState === true) pane.classList.remove("hidden");
  else pane.classList.toggle("hidden");
  if (!pane.classList.contains("hidden")) renderAux();
}

function openAuxTab(tab) {
  auxTab = tab;
  toggleAux(true);
  renderAux();
}

function setAuxTab(tab) {
  auxTab = tab;
  document.querySelectorAll(".aux-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  renderAux();
}

/* Lightweight offline syntax highlighter (zero external CDN dependencies) */
function highlightCode(code, lang) {
  const l = String(lang || "").toLowerCase();
  if (l === "diff" || l === "patch") {
    return String(code).split("\n").map((line) => {
      const esc = escapeHtml(line);
      if (line.startsWith("+")) return `<span class="diff-add">${esc}</span>`;
      if (line.startsWith("-")) return `<span class="diff-del">${esc}</span>`;
      if (line.startsWith("@@")) return `<span class="diff-hunk">${esc}</span>`;
      return esc;
    }).join("\n");
  }
  const tokens = [];
  const hold = (cls, txt) => {
    const idx = tokens.length;
    tokens.push(`<span class="${cls}">${escapeHtml(txt)}</span>`);
    return `\x00TOK${idx}\x00`;
  };
  let src = String(code || "");
  src = src.replace(/(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)/g, (m) => hold("tok-cmt", m));
  src = src.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g, (m) => hold("tok-str", m));
  let esc = escapeHtml(src);
  esc = esc.replace(/\b(const|let|var|function|async|await|return|if|else|for|while|switch|case|break|import|from|export|default|class|extends|try|catch|throw|new|def|elif|pass|with|as|True|False|None|true|false|null|undefined)\b/g, '<span class="tok-kw">$1</span>');
  esc = esc.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
  return esc.replace(/\x00TOK(\d+)\x00/g, (_, i) => tokens[Number(i)] || "");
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
    if (ch === "\\" && s[i + 1] === "|") { cur += "|"; i++; continue; }
    if (ch === "`") inCode = !inCode;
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
    const c = cell.replace(/\s+/g, "");
    if (!/^:?-{2,}:?$/.test(c)) return null;
    if (c.startsWith(":") && c.endsWith(":")) aligns.push("center");
    else if (c.endsWith(":")) aligns.push("right");
    else aligns.push("left");
  }
  return aligns;
}

function renderMarkdown(md) {
  const codeBlocks = [];
  let src = String(md || "").replace(/\r\n/g, "\n");
  src = src.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    const clean = code.replace(/\n$/, "");
    codeBlocks.push(
      `<div class="code-wrap"><div class="code-head"><span>${escapeHtml(lang || "text")}</span>` +
      `<button class="code-copy" onclick="copyCode(this)">Copy</button></div>` +
      `<pre><code>${highlightCode(clean, lang)}</code></pre></div>`
    );
    return `\n\x00CODE${idx}\x00\n`;
  });

  const inline = (t) => {
    const spans = [];
    let s = String(t || "").replace(/`([^`]+)`/g, (_, c) => {
      const idx = spans.length;
      spans.push(`<code>${escapeHtml(c)}</code>`);
      return `\x00INL${idx}\x00`;
    });
    s = escapeHtml(s);
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_, lbl, href) => {
      const idx = spans.length;
      spans.push(`<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${lbl}</a>`);
      return `\x00INL${idx}\x00`;
    });
    s = s.replace(/\[([^\]]+)\]\((file:\/\/[^)]+)\)/g, (_, lbl, fUrl) => {
      const idx = spans.length;
      const safe = escapeHtml(fUrl).replace(/'/g, "&#39;");
      spans.push(`<span class="file-chip" onclick="openFileUrl('${safe}','${lbl.replace(/'/g, "&#39;")}')">${lbl}</span>`);
      return `\x00INL${idx}\x00`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    s = s.replace(/(^|[^\w])\*([^\s*][^*]*?)\*(?!\w)/g, "$1<em>$2</em>");
    s = s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');
    return s.replace(/\x00INL(\d+)\x00/g, (_, idx) => spans[Number(idx)] || "");
  };

  const lines = src.split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const cm = /^\x00CODE(\d+)\x00$/.exec(line.trim());
    if (cm) { out.push(codeBlocks[Number(cm[1])]); i++; continue; }

    if (/^\s*(?:[-*_]){3,}\s*$/.test(line)) { out.push("<hr/>"); i++; continue; }

    if (/^\s*\$\$/.test(line)) {
      const buf = [line.replace(/^\s*\$\$/, "")];
      if (!/\$\$\s*$/.test(line) || line.trim() === "$$") {
        i++;
        while (i < lines.length && !/\$\$\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
        if (i < lines.length) buf.push(lines[i].replace(/\$\$\s*$/, ""));
      } else {
        buf[0] = buf[0].replace(/\$\$\s*$/, "");
      }
      out.push(`<div class="math-block">${escapeHtml(buf.join("\n").trim())}</div>`);
      i++;
      continue;
    }

    const hm = /^(#{1,4})\s+(.+)$/.exec(line);
    if (hm) {
      const lvl = hm[1].length;
      out.push(`<h${lvl}>${inline(hm[2])}</h${lvl}>`);
      i++;
      continue;
    }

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
        const ths = headers.map((h, idx) => `<th style="text-align:${aligns[idx] || "left"}">${inline(h)}</th>`).join("");
        const trs = rows.map((r) => {
          const tds = headers.map((_, idx) => `<td style="text-align:${aligns[idx] || "left"}">${inline(r[idx] || "")}</td>`).join("");
          return `<tr>${tds}</tr>`;
        }).join("");
        out.push(`<div class="table-wrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`);
        continue;
      }
    }

    if (/^\s*>/.test(line)) {
      const bq = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        bq.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      const alertMatch = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i.exec(bq[0] || "");
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase();
        const rest = [alertMatch[2], ...bq.slice(1)].filter(Boolean).join("\n");
        out.push(`<div class="callout ${kind}"><div class="callout-title"><span>${escapeHtml(alertMatch[1])}</span></div><div>${renderMarkdown(rest)}</div></div>`);
      } else {
        out.push(`<blockquote>${renderMarkdown(bq.join("\n"))}</blockquote>`);
      }
      continue;
    }

    const listMatch = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (listMatch) {
      const isOl = /\d+\./.test(listMatch[2]);
      const startAttr = isOl ? ` start="${listMatch[2].replace(".", "")}"` : "";
      const tag = isOl ? "ol" : "ul";
      const items = [];
      while (i < lines.length) {
        const lm = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (!lm) break;
        const itemIsOl = /\d+\./.test(lm[2]);
        if (itemIsOl !== isOl) break;
        let text = lm[3];
        i++;
        while (i < lines.length && lines[i].trim() && !/^(\s*)([-*]|\d+\.)\s+/.test(lines[i]) && !/^(#{1,4}|>|\x00CODE)/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && parseTableAlign(lines[i + 1]))) {
          text += " " + lines[i].trim();
          i++;
        }
        const task = /^\[( |x|X)\]\s+(.*)$/.exec(text);
        if (task) {
          const done = task[1].toLowerCase() === "x";
          items.push(`<li class="task-item"><span class="chk${done ? " done" : ""}">${done ? "✓" : ""}</span><span>${inline(task[2])}</span></li>`);
        } else {
          items.push(`<li>${inline(text)}</li>`);
        }
      }
      out.push(`<${tag}${startAttr}>${items.join("")}</${tag}>`);
      continue;
    }

    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*>|\s*[-*]\s|\s*\d+\.\s|\x00CODE|\s*(?:[-*_]){3,}\s*$|\s*\$\$)/.test(lines[i])) {
      if (lines[i].includes("|") && i + 1 < lines.length && parseTableAlign(lines[i + 1])) break;
      para.push(lines[i]);
      i++;
    }
    out.push(`<p>${inline(para.join("\n")).replace(/\n/g, "<br/>")}</p>`);
  }

  return out.join("").replace(/\x00CODE(\d+)\x00/g, (_, idx) => codeBlocks[Number(idx)] || "");
}

function copyCode(btn) {
  const code = btn.closest(".code-wrap")?.querySelector("code")?.textContent || "";
  navigator.clipboard?.writeText(code);
  btn.textContent = "Copied";
  setTimeout(() => { btn.textContent = "Copy"; }, 1400);
}

async function openFileUrl(fileUrl, label) {
  const clean = String(fileUrl || "").replace(/^file:\/\//i, "");
  const [pathPart, hashPart] = clean.split("#");
  let startLine = 0;
  let endLine = 0;
  const lm = /^L(\d+)(?:-L?(\d+))?/i.exec(hashPart || "");
  if (lm) {
    startLine = Number(lm[1]);
    endLine = lm[2] ? Number(lm[2]) : startLine;
  }
  const hitArtifact = artifacts.find((a) => pathPart.endsWith("/" + a.name) || a.name === label);
  if (hitArtifact && pathPart.includes("/brain/")) {
    setAuxTab("artifacts");
    toggleAux(true);
    await previewArtifact(hitArtifact.name);
    return;
  }
  try {
    const res = await api("/api/workspace/file?path=" + encodeURIComponent(pathPart));
    filePreviewState = { ...res, startLine, endLine };
    setAuxTab("file");
    toggleAux(true);
  } catch (e) {
    toast(e.message);
  }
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

function renderConvList() {
  const q = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const listEl = document.getElementById("convList");
  const filtered = conversations
    .filter((c) => {
      if (!q) return true;
      return (c.title + " " + c.summary + " " + c.id).toLowerCase().includes(q);
    })
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  document.getElementById("newConvNav").classList.toggle("active", !activeId);
  document.getElementById("groupBtn").classList.toggle("on", groupByProject);
  document.getElementById("archBtn").classList.toggle("on", includeArchived);

  const rowHtml = (c) => {
    const active = c.id === activeId ? " active" : "";
    const running = c.runState === "RUN_STATE_RUNNING" ? " running" : "";
    const pinIcon = c.pinned ? '<span class="badge-ico" title="已置顶">📌</span>' : "";
    const starIcon = c.starred ? '<span class="badge-ico" title="已星标">★</span>' : "";
    const label = escapeHtml(c.title || c.summary || c.id);
    return `<div class="conv-wrap${active}">` +
      `<button class="conv-row" onclick="selectConv('${c.id}')">` +
      `<span class="dot${running}"></span>${pinIcon}${starIcon}` +
      `<span class="conv-row-text">${label}</span>` +
      `</button>` +
      `<button class="icon-btn xs conv-more" title="管理会话" onclick="openConvMenu('${c.id}')">⋮</button>` +
      `</div>`;
  };

  if (!groupByProject) {
    listEl.innerHTML = filtered.map(rowHtml).join("");
    return;
  }

  const groups = new Map();
  for (const c of filtered) {
    const key = c.projectId && c.projectId !== "outside-of-project" ? `Project ${c.projectId.slice(0, 8)}` : "General";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  let html = "";
  for (const [grp, items] of groups.entries()) {
    html += `<div class="proj-hdr">${escapeHtml(grp)}</div>` + items.map(rowHtml).join("");
  }
  listEl.innerHTML = html;
}

function toggleGroupByProject() {
  groupByProject = !groupByProject;
  renderConvList();
}

function toggleArchivedFilter() {
  includeArchived = !includeArchived;
  refreshAll();
}

function openConvMenu(id) {
  manageTargetId = id;
  const c = conversations.find((x) => x.id === id);
  if (!c) return;
  document.getElementById("convActionTitle").textContent = c.title || c.summary || id;
  document.getElementById("renameInput").value = c.title || "";
  document.getElementById("pinToggleBtn").textContent = c.pinned ? "取消置顶" : "置顶";
  document.getElementById("starToggleBtn").textContent = c.starred ? "取消星标" : "星标";
  document.getElementById("archToggleBtn").textContent = c.archived ? "取消归档" : "归档";
  document.getElementById("convActionModal").classList.add("open");
}

function closeConvMenu() {
  document.getElementById("convActionModal").classList.remove("open");
}

async function saveConvRename() {
  if (!manageTargetId) return;
  const title = document.getElementById("renameInput").value.trim();
  try {
    await api(`/api/conversations/${encodeURIComponent(manageTargetId)}/annotations`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    });
    closeConvMenu();
    toast("已重命名");
    await refreshAll();
  } catch (e) { toast(e.message); }
}

async function toggleConvFlag(field) {
  if (!manageTargetId) return;
  const c = conversations.find((x) => x.id === manageTargetId);
  if (!c) return;
  try {
    await api(`/api/conversations/${encodeURIComponent(manageTargetId)}/annotations`, {
      method: "PATCH",
      body: JSON.stringify({ [field]: !c[field] }),
    });
    closeConvMenu();
    toast("已更新会话状态");
    await refreshAll();
  } catch (e) { toast(e.message); }
}

async function deleteActiveConv() {
  if (!manageTargetId) return;
  if (!confirm("确定永久删除该会话吗？此操作无法撤销。")) return;
  try {
    await api(`/api/conversations/${encodeURIComponent(manageTargetId)}`, { method: "DELETE" });
    if (activeId === manageTargetId) activeId = null;
    closeConvMenu();
    toast("已删除会话");
    await refreshAll();
    if (!activeId && conversations.length) await selectConv(conversations[0].id);
    else if (!conversations.length) startNewView();
  } catch (e) { toast(e.message); }
}

function startNewView() {
  activeId = null;
  activeConvMeta = null;
  activeStats = {};
  lastRenderSig = "new";
  artifacts = [];
  closeEventStream();
  document.getElementById("topTitle").textContent = "New Conversation";
  document.getElementById("topState").textContent = "Ready";
  document.getElementById("topState").className = "status-pill";
  document.getElementById("modeTag").textContent = "New Session";
  renderConvList();
  renderAux();
  document.getElementById("chatCol").innerHTML =
    '<div class="welcome">' +
    '<h2>Antigravity Desktop</h2>' +
    '<p>通过内网实时查看桌面端对话、Git 改动与产物，或直接发起新任务。</p>' +
    '<div class="chips">' +
    '<button class="chip" onclick="fillPrompt(\'总结当前工作区的项目结构\')">总结项目结构</button>' +
    '<button class="chip" onclick="fillPrompt(\'检查最近的 git 改动并排查潜在问题\')">检查 Git 改动</button>' +
    '<button class="chip" onclick="fillPrompt(\'列出当前可运行的测试并执行一遍\')">运行测试</button>' +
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
    const key = `g_${pendingTools[0].stepIndex}_${pendingTools.length}`;
    const isOpen = openStepGroups.has(key) ? " open" : "";
    const allDetails = pendingTools.flatMap((x) =>
      (x.toolDetails || []).map((d, idx) => ({
        uid: `${x.stepIndex}_${idx}`,
        step: x.stepIndex,
        label: d.label || d.name,
        detail: d.detail || "",
        output: d.output || "",
        exitCode: d.exitCode,
      }))
    );
    const visible = allDetails.filter((d) => !d.label.startsWith("Focus:") && d.label !== "Updated progress checklist");
    const preview = (visible.length ? visible : allDetails).slice(0, 2).map((d) => d.label).join(" · ");
    const listHtml = allDetails.map((d) => {
      const hasOut = Boolean(d.output || d.detail);
      const itemOpen = openStepItems.has(d.uid) ? " open" : "";
      const outBody = [
        d.detail ? `$ ${d.detail}` : "",
        d.exitCode !== null && d.exitCode !== undefined ? `[exit ${d.exitCode}]` : "",
        d.output || "",
      ].filter(Boolean).join("\n");
      return `<div class="step-item${hasOut ? " has-out" : ""}${itemOpen}" data-uid="${d.uid}">` +
        `<button class="step-row" onclick="toggleStepItem(this)">` +
        `<span class="step-idx">#${d.step}</span>` +
        `<span>${escapeHtml(d.label)}</span>` +
        `</button>` +
        (hasOut ? `<div class="step-out">${escapeHtml(outBody)}</div>` : "") +
        `</div>`;
    }).join("");

    blocks.push(
      `<div class="step-group${isOpen}" data-gkey="${key}">` +
      `<button class="step-summary" onclick="toggleGroup(this)">` +
      `<span class="step-caret">▸</span><span>Executed ${allDetails.length} steps${preview ? " · " + escapeHtml(preview) : ""}</span>` +
      `</button><div class="step-list">${listHtml}</div></div>`
    );
    pendingTools = [];
  };

  for (const m of messages) {
    if (m.role === "user") {
      flushTools();
      const imgsHtml = (m.images && m.images.length)
        ? `<div class="user-imgs">${m.images.map((img) => {
            const src = `/api/conversations/${encodeURIComponent(activeId)}/uploads/${encodeURIComponent(img)}`;
            return `<img class="user-img" src="${src}" alt="${escapeHtml(img)}" onclick="window.open(this.src)" />`;
          }).join("")}</div>`
        : "";
      const txtHtml = m.text ? `<div class="user-pill">${escapeHtml(m.text)}</div>` : "";
      blocks.push(`<div class="turn-user">${imgsHtml}${txtHtml}</div>`);
      continue;
    }

    if (m.role === "question") {
      flushTools();
      const badge = m.pending ? '<span class="q-badge pending">待选择</span>' : '<span class="q-badge done">已确认</span>';
      const qsHtml = (m.questions || []).map((q, qi) => {
        const chosen = String((m.answers || {})[qi] || "");
        const optsHtml = (q.options || []).map((opt) => {
          const isSel = chosen && (chosen === opt || chosen.includes(opt));
          const safeOpt = escapeHtml(opt).replace(/'/g, "&#39;");
          return `<button class="q-opt${isSel ? " selected" : ""}" onclick="pickQuestionOption('${safeOpt}')">` +
            `<span class="q-dot">${isSel ? "✓" : ""}</span><span>${escapeHtml(opt)}</span></button>`;
        }).join("");
        const otherAns = chosen && !(q.options || []).some((opt) => chosen === opt || chosen.includes(opt))
          ? `<div class="q-opt selected"><span class="q-dot">✓</span><span>${escapeHtml(chosen)}</span></div>`
          : "";
        return `<div><div class="q-title">${escapeHtml(q.question || "")}</div></div><div class="q-opts">${optsHtml}${otherAns}</div>`;
      }).join("");
      blocks.push(`<div class="q-card"><div class="q-head"><span>审核 / 交互选择</span>${badge}</div>${qsHtml}</div>`);
      continue;
    }

    if (m.thinking && m.text) {
      flushTools();
      const tKey = `t_${m.stepIndex}`;
      const tOpen = openThoughts.has(tKey) ? " open" : "";
      blocks.push(
        `<div class="thought-box${tOpen}" data-tkey="${tKey}">` +
        `<button class="thought-toggle" onclick="toggleThought(this)"><span>💭 Thought</span><span>▾</span></button>` +
        `<div class="thought-body">${escapeHtml(m.thinking)}</div></div>`
      );
    }

    if (m.pendingTools && m.pendingTools.length) {
      flushTools();
      const itemsHtml = m.pendingTools.map((pt) =>
        `<div><strong>⏳ ${escapeHtml(pt.label || pt.name)}</strong>${pt.detail ? `<pre>${escapeHtml(pt.detail)}</pre>` : ""}</div>`
      ).join("");
      blocks.push(`<div class="pending-card">${itemsHtml}</div>`);
    }

    if (!m.text && m.tools?.length) {
      pendingTools.push(m);
      continue;
    }

    flushTools();
    if (m.text) {
      blocks.push(`<div class="turn-assistant"><div class="md">${renderMarkdown(m.text)}</div></div>`);
    }
  }
  flushTools();
  chatCol.innerHTML = blocks.join("");
}

function toggleThought(btn) {
  const box = btn.closest(".thought-box");
  if (!box) return;
  const k = box.getAttribute("data-tkey");
  const open = box.classList.toggle("open");
  if (open) openThoughts.add(k); else openThoughts.delete(k);
}

function toggleGroup(btn) {
  const grp = btn.closest(".step-group");
  if (!grp) return;
  const key = grp.getAttribute("data-gkey");
  const open = grp.classList.toggle("open");
  if (open) openStepGroups.add(key); else openStepGroups.delete(key);
}

function toggleStepItem(btn) {
  const item = btn.closest(".step-item");
  if (!item || !item.classList.contains("has-out")) return;
  const uid = item.getAttribute("data-uid");
  const open = item.classList.toggle("open");
  if (open) openStepItems.add(uid); else openStepItems.delete(uid);
}

function pickQuestionOption(opt) {
  fillPrompt(opt);
  toast("已填入选择，按发送即可回复");
}

async function renderAux() {
  const el = document.getElementById("auxBody");
  document.querySelectorAll(".aux-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === auxTab));

  if (auxTab === "artifacts") {
    if (!activeId) {
      el.innerHTML = '<div style="color:var(--muted)">选择一个会话后可查看其生成的 Artifact 文档与图片。</div>';
      return;
    }
    if (!artifacts.length) {
      el.innerHTML = '<div style="color:var(--muted)">该会话暂无 Artifact 文件。</div>';
      return;
    }
    el.innerHTML = artifacts.map((a) =>
      `<button class="artifact-btn" onclick="previewArtifact('${escapeHtml(a.name)}')">` +
      `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(a.name)}</span>` +
      `<span style="color:var(--muted)">${Math.max(1, Math.round(a.size / 1024))} KB</span></button>`
    ).join("") + '<div id="artifactViewer"></div>';
    return;
  }

  if (auxTab === "changes") {
    const root = document.getElementById("rootSelect").value || workspaceRoots[0]?.path || "";
    if (!root) {
      el.innerHTML = '<div style="color:var(--muted)">未检测到 Git 工作区。</div>';
      return;
    }
    el.innerHTML = '<div style="color:var(--muted)">正在读取 Git Diff...</div>';
    try {
      const res = await api("/api/workspace/diff?root=" + encodeURIComponent(root));
      const filesHtml = (res.files || []).length
        ? res.files.map((f) => `<div class="kv-row"><span class="kv-k">${escapeHtml(f.status)}</span><span class="kv-v">${escapeHtml(f.file)}</span></div>`).join("")
        : '<div style="color:var(--muted);margin-bottom:8px">工作区干净，暂无未提交改动。</div>';
      const diffLines = res.diff
        ? `<div class="code-lines" style="margin-top:8px">${res.diff.split("\n").map((line) => {
            const cls = line.startsWith("+") ? "diff-add" : line.startsWith("-") ? "diff-del" : line.startsWith("@@") ? "diff-hunk" : "";
            return `<div class="diff-line ${cls}">${escapeHtml(line)}</div>`;
          }).join("")}</div>`
        : "";
      el.innerHTML = `<div style="font-size:11.5px;color:var(--muted);margin-bottom:6px">${escapeHtml(res.root)}</div>${filesHtml}${diffLines}`;
    } catch (e) {
      el.innerHTML = `<div style="color:var(--muted)">${escapeHtml(e.message)}</div>`;
    }
    return;
  }

  if (auxTab === "file") {
    if (!filePreviewState) {
      el.innerHTML = '<div style="color:var(--muted)">点击对话中的文件链接（如 <code>server.mjs</code>）可在此查看源码和行号。</div>';
      return;
    }
    const { name, path, content, startLine, endLine } = filePreviewState;
    const rows = String(content || "").split("\n").map((line, i) => {
      const ln = i + 1;
      const hi = startLine && ln >= startLine && ln <= (endLine || startLine) ? " hi" : "";
      return `<div class="cl-row${hi}" id="fl-${ln}"><span class="cl-ln">${ln}</span><span>${escapeHtml(line)}</span></div>`;
    }).join("");
    el.innerHTML = `<div style="font-weight:600;margin-bottom:6px">${escapeHtml(name)}</div>` +
      `<div style="font-size:11px;color:var(--muted);margin-bottom:8px;word-break:break-all">${escapeHtml(path)}</div>` +
      `<div class="code-lines">${rows}</div>`;
    if (startLine) {
      setTimeout(() => document.getElementById(`fl-${startLine}`)?.scrollIntoView({ block: "center" }), 60);
    }
    return;
  }

  if (auxTab === "details") {
    const c = activeConvMeta || {};
    el.innerHTML = [
      ["Conversation ID", c.id || activeId || "-"],
      ["Run State", c.runState || "-"],
      ["Project ID", c.projectId || "-"],
      ["Last Model", activeStats.lastModel || "-"],
      ["Input Tokens", String(activeStats.inputTokens || 0)],
      ["Output Tokens", String(activeStats.outputTokens || 0)],
      ["Transcript Steps", String(activeStats.totalEntries || 0)],
    ].map(([k, v]) => `<div class="kv-row"><span class="kv-k">${escapeHtml(k)}</span><span class="kv-v">${escapeHtml(v)}</span></div>`).join("");
  }
}

async function previewArtifact(name) {
  const viewer = document.getElementById("artifactViewer");
  if (!viewer || !activeId) return;
  const url = `/api/conversations/${encodeURIComponent(activeId)}/artifacts/${encodeURIComponent(name)}`;
  if (/\.(png|jpe?g|webp|svg|gif)$/i.test(name)) {
    viewer.innerHTML = `<div class="artifact-preview"><img src="${url}" alt="${escapeHtml(name)}"/></div>`;
    return;
  }
  const res = await fetch(url);
  const text = await res.text();
  viewer.innerHTML = `<div class="artifact-preview md">${/\.md$/i.test(name) ? renderMarkdown(text) : `<pre>${escapeHtml(text)}</pre>`}</div>`;
}

function closeEventStream() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  document.getElementById("sseDot")?.classList.remove("live");
}

function openEventStream(id) {
  closeEventStream();
  if (!id || typeof EventSource === "undefined") return;
  eventSource = new EventSource(`/api/events?conversationId=${encodeURIComponent(id)}`);
  eventSource.onopen = () => document.getElementById("sseDot")?.classList.add("live");
  eventSource.addEventListener("update", () => {
    if (activeId === id) loadConversation(id, true).catch(() => {});
  });
  eventSource.onerror = () => document.getElementById("sseDot")?.classList.remove("live");
}

async function loadConversation(id, scrollBottom) {
  const data = await api(`/api/conversations/${encodeURIComponent(id)}`);
  const conv = data.conversation || {};
  const msgs = data.messages || [];
  activeConvMeta = conv;
  activeStats = data.stats || {};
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
  document.getElementById("modeTag").textContent = serverInfo.agentApiAvailable ? "Sidecar --as-user" : "Read-only / New";

  const last = msgs[msgs.length - 1];
  const sig = [
    id,
    msgs.length,
    last?.stepIndex || 0,
    last?.text?.length || 0,
    last?.thinking?.length || 0,
    last?.pending ? 1 : 0,
    Object.keys(last?.answers || {}).length,
    last?.pendingTools?.length || 0,
    artifacts.length,
  ].join(":");

  if (sig !== lastRenderSig) {
    lastRenderSig = sig;
    renderTurns(msgs);
    if (auxTab === "artifacts" || auxTab === "details") renderAux();
    if (scrollBottom) {
      const sc = document.getElementById("chatScroll");
      sc.scrollTop = sc.scrollHeight;
    }
  }
}

async function selectConv(id) {
  activeId = id;
  lastRenderSig = "";
  pendingImages = [];
  renderAttachments();
  renderConvList();
  openEventStream(id);
  if (window.innerWidth <= 820) toggleSidebar(true);
  try { await loadConversation(id, true); } catch (e) { toast(e.message); }
}

/* Composer @ File & / Skill Autocomplete + Image Upload */
let taTimer = null;
function onPromptInput(el) {
  autoResize(el);
  clearTimeout(taTimer);
  const val = el.value;
  const pos = el.selectionStart || val.length;
  const slice = val.slice(0, pos);
  const atMatch = /(?:^|\s)@([^\s@]*)$/.exec(slice);
  const slMatch = /^\/([^\s/]*)$/.exec(slice);
  const box = document.getElementById("typeahead");

  if (atMatch) {
    const q = atMatch[1];
    taTimer = setTimeout(async () => {
      const root = document.getElementById("rootSelect").value || workspaceRoots[0]?.path || "";
      if (!root) return;
      const res = await api(`/api/workspace/files?root=${encodeURIComponent(root)}&q=${encodeURIComponent(q)}`).catch(() => ({ files: [] }));
      if (!res.files.length) { box.classList.remove("open"); return; }
      box.innerHTML = res.files.slice(0, 12).map((f) =>
        `<button class="ta-item" onclick="insertToken('@','${escapeHtml(f.path)}')"><span>${escapeHtml(f.name)}</span><span class="ta-sub">${escapeHtml(f.rel)}</span></button>`
      ).join("");
      box.classList.add("open");
    }, 120);
  } else if (slMatch) {
    const q = slMatch[1].toLowerCase();
    const hits = skillsList.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 12);
    if (!hits.length) { box.classList.remove("open"); return; }
    box.innerHTML = hits.map((s) =>
      `<button class="ta-item" onclick="insertToken('/','/${escapeHtml(s.name)} ')"><span>/${escapeHtml(s.name)}</span><span class="ta-sub">${escapeHtml(s.plugin || "")}</span></button>`
    ).join("");
    box.classList.add("open");
  } else {
    box.classList.remove("open");
  }
}

function insertToken(kind, text) {
  const el = document.getElementById("promptInput");
  const pos = el.selectionStart || el.value.length;
  const before = el.value.slice(0, pos);
  const after = el.value.slice(pos);
  const nextBefore = kind === "@"
    ? before.replace(/@[^\s@]*$/, `@${text} `)
    : before.replace(/^\/[^\s/]*$/, text);
  el.value = nextBefore + after;
  document.getElementById("typeahead").classList.remove("open");
  autoResize(el);
  el.focus();
}

function triggerUpload() {
  if (!activeId) {
    toast("请先进入一个会话后再上传图片");
    return;
  }
  document.getElementById("imgPicker").click();
}

async function onPickImages(files) {
  if (!activeId || !files?.length) return;
  for (const file of Array.from(files)) {
    const dataUrl = await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.readAsDataURL(file);
    });
    try {
      const res = await api(`/api/conversations/${encodeURIComponent(activeId)}/uploads`, {
        method: "POST",
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      pendingImages.push({ name: res.name, path: res.path, dataUrl });
      renderAttachments();
    } catch (e) {
      toast("图片上传失败：" + e.message);
    }
  }
  document.getElementById("imgPicker").value = "";
}

function renderAttachments() {
  const strip = document.getElementById("attachStrip");
  if (!pendingImages.length) {
    strip.classList.remove("open");
    strip.innerHTML = "";
    return;
  }
  strip.classList.add("open");
  strip.innerHTML = pendingImages.map((img, i) =>
    `<div class="attach-chip"><img src="${img.dataUrl}" /><span>${escapeHtml(img.name)}</span>` +
    `<button onclick="removeAttachment(${i})">✕</button></div>`
  ).join("");
}

function removeAttachment(i) {
  pendingImages.splice(i, 1);
  renderAttachments();
}

function onRootChanged() {
  if (auxTab === "changes") renderAux();
}

function onComposerKey(e) {
  if (e.key === "Escape") {
    document.getElementById("typeahead").classList.remove("open");
    return;
  }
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
  if (!text && !pendingImages.length) return;
  btn.disabled = true;
  document.getElementById("typeahead").classList.remove("open");
  try {
    if (activeId) {
      const images = pendingImages.map((x) => x.path);
      await api(`/api/conversations/${encodeURIComponent(activeId)}/send`, {
        method: "POST",
        body: JSON.stringify({ content: text, model, images }),
      });
      input.value = "";
      pendingImages = [];
      renderAttachments();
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

/* Auth Settings Modal */
function renderSettingsModal() {
  const mode = serverInfo.authMode || "none";
  document.getElementById("mNone").classList.toggle("active", mode === "none");
  document.getElementById("mCode").classList.toggle("active", mode === "code");
  document.getElementById("mToken").classList.toggle("active", mode === "token");
  const ip = serverInfo.lanIps?.[0]?.address || "127.0.0.1";
  const base = `http://${ip}:${serverInfo.port || 18440}`;
  const box = document.getElementById("authSecretBox");
  if (mode === "none") box.textContent = `当前模式：无认证\n直接打开：${base}/`;
  else if (mode === "code") box.textContent = `6 位验证码：${serverInfo.authCode || "******"}\n或链接：${base}/?code=${serverInfo.authCode || ""}`;
  else box.textContent = `Token：${serverInfo.authToken || ""}\n链接：${base}/?token=${serverInfo.authToken || ""}`;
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

async function bootstrapSelectors() {
  const [modelsRes, rootsRes, skillsRes] = await Promise.all([
    api("/api/models").catch(() => ({ models: [] })),
    api("/api/workspace/roots").catch(() => ({ roots: [] })),
    api("/api/skills").catch(() => ({ skills: [] })),
  ]);
  const mSel = document.getElementById("modelSelect");
  const curModel = mSel.value;
  mSel.innerHTML = '<option value="">Default Model</option>' +
    (modelsRes.models || []).map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)}</option>`).join("");
  if (curModel) mSel.value = curModel;

  workspaceRoots = rootsRes.roots || [];
  const rSel = document.getElementById("rootSelect");
  rSel.innerHTML = workspaceRoots.length
    ? workspaceRoots.map((r) => `<option value="${escapeHtml(r.path)}">${escapeHtml(r.label)}</option>`).join("")
    : '<option value="">No Project</option>';
  skillsList = skillsRes.skills || [];
}

async function refreshAll() {
  try {
    const [st, listData] = await Promise.all([
      api("/api/status").catch(() => ({})),
      api(`/api/conversations?includeArchived=${includeArchived ? 1 : 0}`),
    ]);
    if (st.ok) {
      serverInfo = st;
      const ip = st.lanIps?.[0]?.address || "localhost";
      const label = st.authMode === "code" ? "Code" : st.authMode === "token" ? "Token" : "NoAuth";
      document.getElementById("sbMeta").textContent = `${ip}:${st.port} · ${label}`;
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
  await bootstrapSelectors();
  await refreshAll();
  if (conversations.length && !activeId) {
    await selectConv(conversations[0].id);
  } else if (!conversations.length) {
    startNewView();
  }
  setInterval(refreshAll, 5000);
})();
