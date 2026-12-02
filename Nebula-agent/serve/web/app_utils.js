// serve/web/app_utils.js - shared pure formatting helpers for app.js.

// ====================================================================
// FAMILY INDEX  app_utils.js groups (42 exported symbols in 14 families).
// Classic script; app_utils.js loads BEFORE app.js, so every name below is a
// bare global that app.js call sites reference by original name. Truth source
// for the export set: tests/test_app_utils_contract.mjs EXPORTS.
//  F1  timeStr, fmtBytesSel
//  F2  parsePlanItems
//  F3  extractNextSteps, extractProposalsFromText, detectLang
//  F4  firstPath, splitPath, nextScopeUp, nextScopeDown, clone
//  F5  classifyTool
//  F6  bugBoxSigKey, bugBoxStats, bugBoxGroups
//  F7  thinkPeek, dedupeThink
//  F8  configValue, safeCut, taskOrder, pickSeed
//  F9  snapSent, toolSeq, noteStreamPhase
//  F10 assembleStreamBubbles, computeWaterfall
//  F11 nebTaskFromTool, inflightToolName
//  F12 mdKindOf, mdImageTag, proposalMarkdown  (markdown render; MD_EXT_* Sets)
//  F13 designFileName, safeGroup, endpointKey, normalizeTags, toolResultText
//      (string/identifier normalization)
//  F14 _memEstTokens, _memEntryCount
//      (memory text metrics)
//  then buildCtxArr, renderMsgForCompact (compaction) and sparkIsExecuted,
//  sparkTimeCompare (spark) close the file; they are exported but not fenced
//  by their own index family banner above.
// ====================================================================
// Loaded BEFORE app.js (see index.html). Classic script: top-level function
// declarations land on the global scope, so app.js's call sites stay unchanged.
// Each function here touches only standard globals (Date/Number/String/RegExp)
// and no app.js state -- they are extracted as pure, dependency-free leaves.
"use strict";

// epoch ms / numeric time -> "HH:MM" (24h, zero-padded) for chat message meta lines.
function timeStr(t) { return new Date(t).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}); }

// bytes -> "x.y KB" / "x.y MB" (binary units, 1 decimal).
function fmtBytesSel(n) { return n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB"; }

// markdown plan text -> [{done, label}] (a "- [x] do"/"* [ ] todo" checklist parser).
function parsePlanItems(raw) {
  return String(raw || "").split("\n").map((s) => s.trim()).filter(Boolean).map((s) => {
    const done = /^[-*]\s*\[[xX]\]/i.test(s);
    const label = s.replace(/^[-*]\s*\[[ xX]\]\s*/, "").trim();
    return {done, label};
  }).filter((it) => it.label);
}


// ---- next-steps / proposal fence extractors + language detect (pure text tools) ----

function extractNextSteps(text) {
  const m = (text || "").match(/```next-steps\s*\n([\s\S]*?)```/i);
  if (!m) return {text: text || "", steps: []};
  const steps = [];
  for (const raw of m[1].split("\n")) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let recommended = false, avoid = false, hold = false;
    let body = trimmed.replace(/^\?\s*/, () => { hold = true; return ""; }).trim();   // "?" = 列给您看但 AI 等您答，不自动跑
    body = body.replace(/^[\*\u2022]+\s*/, () => { recommended = true; return ""; }).trim();
    body = body.replace(/^[!✗×x]+\s*/i, () => { avoid = true; return ""; }).trim();   // "!" = AI does NOT advise (risky / net-negative)
    body = body.replace(/^[\+\-–]+/, "").trim();     // remaining bullet chars (not the recommend marker)
    if (!body) continue;
    const i = body.indexOf("："), j = body.indexOf(":");
    const sep = i > 0 && (j < 0 || i < j) ? i : (j > 0 ? j : -1);
    steps.push(sep > 0
      ? {label: body.slice(0, sep).trim(), detail: body.slice(sep + 1).trim(), recommended, avoid, hold}
      : {label: body, detail: "", recommended, avoid, hold});
  }
  return {text: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim(), steps};
}

function extractProposalsFromText(m) {
  if (!m || !m.text) return;
  // Only complete fences (with a closing ```) match; a fence still streaming in is left in m.text until done.
  const RE = /```proposal\s*\n([\s\S]*?)\n```/g;
  let mt, hits = [];
  while ((mt = RE.exec(m.text)) !== null) hits.push(mt[1]);
  if (!hits.length) return;
  if (!m.proposals) m.proposals = [];
  let changed = false;
  for (const body of hits) {
    let obj = null;
    try { obj = JSON.parse(body); } catch (e) { obj = null; }
    if (!obj || !obj.title) continue;              // malformed: keep the raw fence as text (safe fallback)
    const id = obj.id || ("prop_" + String(body).length.toString(36) + "_" + (m.proposals.length));
    if (m.proposals.some((p) => p.id === id)) continue;
    obj.id = id;
    if (obj.verified == null) obj.verified = false;
    obj.dismissed = false;
    m.proposals.push(obj);
    changed = true;
  }
  if (changed) {
    // Remove every proposal fence (plus one trailing newline) and collapse runs of blank lines.
    m.text = m.text.replace(/```proposal\s*\n[\s\S]*?\n```\s*\n?/g, "").replace(/\n{3,}/g, "\n\n").trim();
  }
}

function detectLang(text) {
  const s = text || "";
  if (!s.trim()) return "en";
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  return cjk > s.replace(/\s/g, "").length * 0.15 ? "zh" : "en";
}


// ---- path / scope / deep-clone pure helpers (extracted from app.js) ----

function firstPath(args) {
  if (!args || typeof args !== "object") return "";
  for (const k of ["path", "file_path", "target", "destination", "file", "source"])
    if (typeof args[k] === "string" && args[k]) return args[k];
  for (const v of Object.values(args)) if (typeof v === "string" && /[\\/]/.test(v)) return v;
  return "";
}

// Split an absolute path into breadcrumb segments, each carrying its own absolute prefix (Windows-flavoured).
// Pure: references only its argument + String/Array/RegExp builtins.
function splitPath(p) {
  // Build [root, ..., folder] with each element carrying its own absolute prefix.
  const norm = String(p || "").replace(/\//g, "\\");
  const out = [];
  let acc = "";
  for (const part of norm.split("\\")) {
    if (!part) {
      if (acc === "") acc = "\\";   // leading "\" => drive-relative root marker
      continue;
    }
    acc = acc ? (acc === "\\" ? "\\" + part : acc + "\\" + part) : part;
    out.push({ name: part, path: acc });
  }
  // Windows drive letter: "C:" -> "C:\"
  if (out.length && /^[A-Za-z]:$/.test(out[0].name)) out[0].path = out[0].name + "\\";
  return out;
}

// The 3-tier promotion chain: workspace -> group (if a group is set) -> global. Demotion reverses it.
function nextScopeUp(scope, group) {
  if (scope === "workspace") return group ? "group" : "global";
  if (scope === "group") return "global";
  return "global";
}
function nextScopeDown(scope, group) {
  if (scope === "global") return group ? "group" : "workspace";
  if (scope === "group") return "workspace";
  return "workspace";
}

function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return Array.isArray(o) ? o.slice() : o; } }

// ---- tool-result classifier (extracted from app.js): pure, depends only on firstPath above ----
const TEST_RE = /\b(pytest|unittest|nose|jest|mocha|tox|go test|npm test|node --test|cargo test|mvn test|gradle test|test_[a-z0-9_]+\.|\.test\.|__tests?__)\b/i;
const FILE_TOOL_BASE = new Set(["write", "write_file", "create", "create_file", "write_text_file", "move",
  "rename", "edit", "edit_file", "append", "append_file", "save", "put_file", "create_directory", "mkdir"]);
function classifyTool(t) {
  if (!t) return null;
  const srv = String(t.server || "").toLowerCase(), tool = String(t.tool || t.name || "").toLowerCase();
  const base = tool.split("__").pop();
  if (srv.includes("file") && FILE_TOOL_BASE.has(base)) {
    const p = firstPath(t.arguments);
    return p ? {kind: "file", path: p, ok: t.ok !== false} : null;
  }
  if (srv.includes("shell") || base.includes("shell") || srv.includes("terminal")) {
    const cmd = typeof t.arguments === "string" ? t.arguments : JSON.stringify(t.arguments || "");
    if (TEST_RE.test(cmd)) {
      const res = String(t.result || "");
      const fp = res.match(/(\d+)\s*passed/i);
      const fr = res.match(/(\d+)\s*failed/i) || res.match(/failures=(\d+)/i) || res.match(/errors=(\d+)/i);
      const tot = res.match(/Ran\s+(\d+)\s*tests?/i);
      const passed = fp ? +fp[1] : (tot ? +tot[1] : null);
      const failed = fr ? +fr[1] : 0;
      const ok = t.ok !== false && failed === 0 && !/FAILED|Traceback|Error:/i.test(res.slice(0, 500));
      return {kind: "test", cmd: cmd.replace(/\s+/g, " ").slice(0, 48), passed, failed, ok};
    }
  }
  return null;
}


// ---- bug-box pure aggregation trio (extracted from app.js): signature key, status counts, fold-by-signature groups. Pure over the passed array, no app.js state. ----
function bugBoxSigKey(e) {          // signature = same key the capture uses for merge
  return (e && e.sig != null) ? e.sig : (e && e.msg != null ? e.msg : '');
}
function bugBoxStats(all) {         // counts over the FULL box (status field already on every record)
  const s = { total: all.length, open: 0, fixing: 0, verified: 0 };
  for (const e of all) {
    const st = (!e.status || e.status === 'open') ? 'open' : e.status;   // pre-status legacy rows count as open
    if (st in s) s[st] += 1;
  }
  return s;
}
function bugBoxGroups(entriesDesc) { // fold same-signature rows into one representative + count
  const order = []; const bySig = new Map();
  for (const e of entriesDesc) {
    const sig = bugBoxSigKey(e);
    let g = bySig.get(sig);
    if (!g) { g = { rep: e, count: 1, tsList: [e.ts] }; bySig.set(sig, g); order.push(g); }
    else {
      g.count += 1; g.tsList.push(e.ts);
      if (e.ts > g.rep.ts) g.rep = e;            // representative = newest occurrence
    }
  }
  return order;
}


// ---- think-text pure transforms (extracted from app.js): thinkPeek = collapsed one-liner summary (skips fenced code); dedupeThink = fold >=3 identical consecutive lines to one. Pure string -> string, no DOM / no app.js state. ----
function thinkPeek(src) {                                // collapsed one-liner: the first sentence, at most ~90 chars
  // Skip fenced code when picking the one-liner: a thought that opens with a ```js dump would otherwise
  // summarise itself as "const opt = (oi != null …", which tells the reader nothing.
  let inFence = false, first = "";
  for (const line of String(src || "").split("\n")) {
    if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (line.trim()) { first = line; break; }
  }
  const s = (first || String(src || "")).replace(/\s+/g, " ").trim();
  const head = s.slice(0, 90);
  const m = head.match(/^[\s\S]*?[。！？!?；;\n]/);
  return ((m ? m[0] : head).trim() || head).trim();
}
function dedupeThink(src) {
  const MIN_RUN = 3;
  const lines = String(src || "").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const t = lines[i];
    if (t.trim() === "") { out.push(t); i++; continue; }          // blank lines pass through untouched
    let j = i;
    while (j < lines.length && lines[j] === t) j++;                // exact-identical run only
    if (j - i >= MIN_RUN) out.push(t);                             // fold the whole run to one line
    else { for (let k = i; k < j; k++) out.push(lines[k]); }        // <3 identical: keep verbatim
    i = j;
  }
  return out.join("\n");
}


// ---- stateless micro-utils (extracted from app.js): configValue = coerce a config <input> value by kind; safeCut = back up a streaming cut point to a line/blank-line/unclosed-fence edge; taskOrder = pinned-first then updatedAt-desc comparator; pickSeed = crypto-backed 1..2^31 seed. All pure/leaf: args-only or stdlib (crypto/Math), no app.js module globals, no DOM side effects. ----
function taskOrder(a, b) {
  if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;   // pinned tasks float to the top of their group
  return (b.updatedAt || 0) - (a.updatedAt || 0);
}
function configValue(k, el) {
  const s = el.value.trim();
  if (s === "") return null;
  if (k.kind === "bool") return s === "true";
  if (k.kind === "number") return Number(s);
  return s;                                         // enum, or names (the server splits them at commas)
}
function safeCut(text, minStart) {
  let cut = minStart;
  while (cut > 0 && text[cut - 1] !== "\n") cut--;                 // back to a line start
  if (cut > 0) {                                                  // back to a blank-line edge if mid-block
    const prev = text.lastIndexOf("\n\n", cut - 1);
    if (prev >= 0) cut = prev + 2; else cut = 0;
  }
  const pref = text.slice(0, cut);
  if ((pref.match(/```/g) || []).length % 2 === 1) {              // odd -> an open fence; cut before its opener
    const open = pref.lastIndexOf("```");
    cut = open >= 0 ? open : 0;
  }
  return Math.max(0, cut);
}
function pickSeed() {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return 1 + (a[0] % 2147483646);
  } catch (e) {
    return 1 + Math.floor(Math.random() * 2147483646);
  }
}


// ---- stream/think-path helpers (extracted from app.js): snapSent = snap a streaming cut index forward to the next newline/CJK-terminator; toolSeq = fold consecutive identical (tool,server) calls into an {i,n} sequence badge or null; noteStreamPhase = tag the passed message object with the current streaming phase (+ alive tool name). All operate on their arguments only -- no app.js module globals, no DOM (noteStreamPhase mutates its `m` argument by design). ----
function snapSent(src, to, limit) {
  for (let i = to; i <= limit; i++) {
    const c = src[i - 1];
    if (c === "\n" || "。！？!?；;".includes(c)) return i;
  }
  return to;
}
function toolSeq(tools, k) {
  const a = tools[k], same = (b) => !!b && b.tool === a.tool && b.server === a.server;
  let i = 1, n = 1;
  for (let j = k - 1; j >= 0 && same(tools[j]); j--) { i++; n++; }
  for (let j = k + 1; j < tools.length && same(tools[j]); j++) n++;
  return n > 1 ? {i, n} : null;
}
function noteStreamPhase(m, phase, tool) {
  if (!m) return;
  m._phase = phase;
  m._phaseTool = phase === "tool" ? (tool || m._phaseTool || null) : null;
}


// ---- stream/session-record pure transforms (extracted from app.js): assembleStreamBubbles = group schedule stream entries by session and fold multi-chunk runs into one bubble (sort by seq, join text, carry last ok/done); computeWaterfall = turn a chunk_timeline into {total, segs[]} phase segments (queue/think/gen/tool/tail) for the debug waterfall bar. Both are pure data-in/data-out: only Array/Map/sort on their arguments, no DOM, no app.js module globals. ----
function computeWaterfall(rec) {
  const tl = (rec && rec.chunk_timeline || []).slice().sort((a, b) => a.t - b.t);
  if (tl.length === 0) return null;
  const total = (typeof rec.duration_s === "number" && rec.duration_s > 0) ? rec.duration_s : tl[tl.length - 1].t;
  if (total <= 0) return null;
  const segs = [{ kind: "queue", start: 0, dur: tl[0].t }];
  for (let i = 0; i < tl.length; i++) {
    const t = tl[i].t;
    const dur = ((i + 1 < tl.length ? tl[i + 1].t : total) - t);
    if (dur <= 0) continue;
    const type = tl[i].type;
    let kind = "tail";
    if (type === "thinking") kind = "think";
    else if (type === "content") kind = "gen";
    else if (type === "tool_call" || type === "tool_result" || type === "tool_progress" || type === "mcp") kind = "tool";
    segs.push({ kind, start: t, dur });
  }
  // de-duplicate zero-width (shouldn't happen) and return total for bar scaling
  return { total, segs: segs.filter((s) => s.dur > 0.0001) };
}
function assembleStreamBubbles(entries) {
  if (!Array.isArray(entries) || !entries.length) return [];
  const bySession = new Map();
  for (const e of entries) {
    const key = e.session_name || e.entry || "schedule";
    if (!bySession.has(key)) bySession.set(key, []);
    bySession.get(key).push(e);
  }
  const out = [];
  for (const [key, arr] of bySession) {
    if (arr.length === 1) { out.push({ session_name: key, ...arr[0] }); continue; }
    arr.sort((a, b) => (a.seq == null ? 0 : a.seq) - (b.seq == null ? 0 : b.seq));
    const last = arr[arr.length - 1];
    out.push({
      session_name: key,
      workspace: (last && last.workspace) || (arr.find((x) => x && x.workspace) || {}).workspace || "",
      text: arr.map((x) => (x && x.text) ? x.text : "").join("\n"),
      ok: !!last.ok,
      done: !!last.done,
      chunks: arr.length,
    });
  }
  return out;
}


// ---- tool/task-name pure resolvers (extracted from app.js): nebTaskFromTool = map a tool name to a coarse task bucket (search/code/shell/image/read) by keyword regex or null; inflightToolName = scan a message's tools newest-first and return the name of the one still running/writing or never settled, else empty string. Both pure: only read their argument (String/regex/array scan), no DOM, no app.js module globals, no mutation. ----
function nebTaskFromTool(tool) {
  const n = String(tool || "").toLowerCase();
  if (/search|web|fetch|http|browser|nav|wiki|google|duck|bing|url/.test(n)) return "search";
  if (/code|edit|write|patch|sed|diff|format|create|fs_write|fs_edit|file_write|refactor/.test(n)) return "code";
  if (/shell|exec|run|terminal|bash|cmd|powershell|python|node|command/.test(n)) return "shell";
  if (/image|img|draw|paint|generate|diffus|sdxl|dalle|art|photo/.test(n)) return "image";
  if (/read|open|cat|get|load|view|fetch_file/.test(n)) return "read";
  return null;
}
function inflightToolName(m) {
  const ts = (m && m.tools) || [];
  for (let i = ts.length - 1; i >= 0; i--) {
    const t0 = ts[i];
    if (t0.state === "running" || t0.state === "writing") return t0.name || t0.tool;
    if ((t0.state === "skipped" || t0.state == null) && t0.ok === undefined && !t0.result) {
      return t0.name || t0.tool;
    }
  }
  return "";
}


// ---- markdown media type/tag pure helpers (extracted from app.js): mdKindOf = classify a url/data:-URI into img/video/audio/doc/link by stripped extension or MIME half; mdImageTag = emit the lazy <img> tag. Both pure: String/RegExp only over their argument, read the co-moved MD_EXT_* keyword Sets (plain literals), no DOM, no app.js module globals, no mutation. ----
const MD_EXT_IMG = new Set(["png", "jpg", "jpeg", "gif", "webp", "apng", "avif", "bmp", "svg"]);
const MD_EXT_VIDEO = new Set(["mp4", "webm", "mov", "m4v", "ogv"]);
const MD_EXT_AUDIO = new Set(["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac"]);
const MD_EXT_DOC = new Set(["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md",
  "markdown", "rst", "json", "jsonl", "csv", "tsv", "xml", "yaml", "yml", "toml", "ini", "log",
  "zip", "rar", "7z", "gz", "tar", "epub"]);   // TEXT_EXT + pdf, per design
// data: URIs carry their type in the MIME half, NOT in an extension (and remote URLs carry it in a
// ?query that the extension probe must strip first, e.g. x.png?x-bce-process=...).
function mdKindOf(url) {
  const d = /^data:([a-z0-9.+-]+)\/([a-z0-9.+-]+)/i.exec(url);
  if (d) return d[1] === "image" ? "img" : (d[1] === "video" ? "video" : (d[1] === "audio" ? "audio" : "doc"));
  const m = url.split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i);
  const ext = m ? m[1].toLowerCase() : "";
  if (MD_EXT_IMG.has(ext)) return "img";
  if (MD_EXT_VIDEO.has(ext)) return "video";
  if (MD_EXT_AUDIO.has(ext)) return "audio";
  if (MD_EXT_DOC.has(ext)) return "doc";
  return "link";
}
// animated GIF/WebP/APNG ride the native <img> animation for free - no extra code path.
// No inline onerror here: the project ships with ZERO inline handlers (and no CSP), so the
// broken-image fallback stays pure CSS (.md-broken) to keep that invariant.
function mdImageTag(alt, url) {
  return `<img class="md-img" src="${url}" alt="${alt}" loading="lazy">`;
}


// ---- markdown decision-card render (extracted from app.js): proposalMarkdown turns a
// proposal object into a human-readable markdown document (title + verified-state + options
// comparison table + evidence + next). Pure: Array/String/template builtins only over its
// argument; reads no DOM and no app.js module globals, and does not mutate the argument. ----
function proposalMarkdown(p) {
  const lines = [`# 建议决策卡：${p.title}`, "", `**验证状态**：${p.verified ? "已验证" : "待验证"}`, ""];
  if (p.summary) lines.push(`**结论**：${p.summary}`, "");
  if (p.options && p.options.length) {
    lines.push("## 选项对照", "", "| 选项 | 结论 | 好处 | 坏处 |", "| --- | --- | --- | --- |");
    for (const o of p.options) {
      const pros = (o.pros || []).join("；") || "-";
      const cons = (o.cons || []).join("；") || "-";
      lines.push(`| ${o.label || ""} | ${o.verdict || ""} | ${pros} | ${cons} |`);
    }
    lines.push("");
  }
  if (p.evidence) lines.push("## 验证方式", "", p.evidence, "");
  if (p.next) lines.push("## 下一步", "", p.next, "");
  return lines.join("\n");
}


// ---- string/identifier normalization (extracted from app.js): pure helpers that sanitize
// or canonicalize string inputs into safe identifiers, filenames, URL match-keys, tag arrays,
// or coerced text. All zero-dependency: argument fields + Array/String/JSON builtins only,
// no DOM, no app.js module globals, no mutation. ----
function toolResultText(v) {
  if (v == null) return "";
  if (typeof v === "string") return v;
  try { return JSON.stringify(v); } catch (e) { return String(v); }
}

function normalizeTags(v) {
  if (Array.isArray(v)) return [...new Set(v.map((t) => String(t).trim()).filter(Boolean))];
  if (typeof v !== "string") return [];
  return [...new Set(v.split(",").map((t) => t.trim()).filter(Boolean))];
}

function designFileName(title) {
  const safe = (title || "未命名设计").replace(/[\/\\:*?"<>|\n\r]+/g, " ").trim().slice(0, 60);
  return `${safe}.md`;
}

function safeGroup(name) { return String(name || "").replace(/[<>:"/\\|?*]/g, "").trim(); }

function endpointKey(u) {
  return String(u || "").trim().toLowerCase()
    .replace(/^https?:\/\//, "").replace(/\/+$/, "").replace(/\/v1$/, "");
}

// ---- memory text metrics (extracted from app.js): pure measures over a memory-store text
// body (a .md blob). Both are zero-dependency: argument string + String/Array/Math builtins
// only, no DOM, no app.js module globals, no mutation. ----
function _memEstTokens(s) {
  var c = (s.match(/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/g) || []).length;
  return c + Math.floor((s.length - c) / 4);
}

function _memEntryCount(s) {
  if (!s || !s.trim()) return 0;
  return s.trim().split(/\n/).filter(function(l){ return l.trim() && !/^#/.test(l.trim()); }).length;
}

// ---- C hot/cold knowledge tiering (pure; same store contract as _memEntryCount) ----
// memory__recall writes a hit ledger (data/mem_usage.json) recording, per recalled
// entry, a text preview ("t") + hit count + last_ts. _memInject used to fold a WHOLE
// store the instant it crossed the budget, hiding even the lines a user keeps actively
// recalling. These pure fns score each line and keep HOT lines in full, folding only
// the cold remainder. With no ledger yet accumulated nothing matches -> identical to
// the old whole-store fold (zero regression until real use-data accrues).
var MEM_HOT_HALF_LIFE_DAYS = 14;  // time decay: a hit's freshness halves every 14 days
var MEM_HOT_SCORE = 1.0;          // >= this keeps a line in full (time-decay * log1p(hits))

function _memNormText(s) {
  // lowercase; keep letters+digits (incl. CJK via \p{L}) and drop all punctuation/space
  // so line-vs-preview comparison ignores markdown bullets, spacing and code-fence noise.
  try {
    return (s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  } catch (e) {
    // old engines without unicode property escapes -> conservative ASCII-ish keep set
    return (s || "").toLowerCase().replace(/[^\w]+/g, "");
  }
}

// Does `lineN` (normalized) share text with `pvN` (a normalized preview)? Fixed-window
// shingles + a head-equality shortcut so a PARTIAL overlap (the common case between a
// refined rule line and its longer source chunk) still matches. Load-bearing: remove
// this and no line ever matches, so every store folds == the old behavior.
function _memShingleHit(lineN, pvN, win) {
  if (!lineN || !pvN || lineN.length < 12) return false;
  if (lineN.length >= 24 && lineN.slice(0, 24) === pvN.slice(0, 24)) return true;
  // W = the fixed shingle window. Default 12 is calibrated 2026-12 (18 matched only 2/202 knowledge
  // lines; 12 -> 11) and stays the safe factory value. `win` is owner-tunable via the drawer setting
  // memTierWindow: LARGER = needs a longer exact substring to count as a hit => FEWER lines score hot
  // => MORE conservative (folds more); SMALLER = a short fragment matches => more lines hot => more
  // aggressive. The <12 short-line guard and the 24 head-equality shortcut below are the algorithm's
  // structural constants (a too-short preview is unreliable) and are intentionally NOT tunable.
  var W = (typeof win === "number" && win >= 6 && win <= 24) ? win : 12;
  for (var i = 0; i + W <= lineN.length; i += W) {
    if (pvN.indexOf(lineN.substr(i, W)) !== -1) return true;
  }
  if (lineN.length > W && pvN.indexOf(lineN.slice(-W)) !== -1) return true;
  return false;
}

// The ledger records a line matched, as [{hits,last_ts}...]. Returns [] when nothing
// covers the line (cold -> no time signal -> score 0).
function _memMatchedRecs(lineN, recs, win) {
  var out = [];
  for (var i = 0; i < recs.length; i++) {
    if (_memShingleHit(lineN, recs[i].n, win)) out.push(recs[i]);
  }
  return out;
}

// Flatten the usage ledger into [{n: normalizedPreview, hits, last_ts}]. Skips records
// with no text (cannot be matched to a line).
function _memLedgerRecs(usage) {
  var out = [];
  if (!usage || typeof usage !== "object") return out;
  var ks = Object.keys(usage);
  for (var i = 0; i < ks.length; i++) {
    var rec = usage[ks[i]];
    if (rec && rec.t) {
      var n = _memNormText(rec.t);
      if (n) out.push({ n: n, hits: Number(rec.hits) || 0, last_ts: Number(rec.last_ts) || 0 });
    }
  }
  return out;
}

// Score one already-matched record: time decay (PRIMARY) * log1p(hits) (booster).
function _memRecScore(rec, nowMs) {
  var ageDays = Math.max(0, (nowMs - (rec.last_ts * 1000)) / 86400000);
  var decay = Math.pow(0.5, ageDays / MEM_HOT_HALF_LIFE_DAYS);
  return decay * (1 + Math.log(1 + rec.hits));
}

// Compose the injected block for one store. Under budget -> full (unchanged). Over
// budget -> per-line score; hot lines kept verbatim, cold lines folded into a counted
// hint. No/empty ledger -> no line scores -> the EXACT old summary-only fold.
function _memTier(label, content, usage, threshold, win, forceSummary) {
  if (!content || !content.trim()) return "";
  var trimmed = content.trim();
  var budget = (typeof threshold === "number" && threshold > 0) ? threshold : 3000;
  if (!forceSummary && trimmed.length <= budget) return "\n\n\u3010" + label + "\u3011\n" + trimmed;
  // sensitive/private stores pass forceSummary=true: NEVER inject full text even when
  // under budget, so on-disk private entries are kept as a one-line summary only and
  // surface solely via explicit memory__recall hits (Plan A, 2026-12).

  var recs = _memLedgerRecs(usage);
  var nowMs = Date.now();
  var lines = trimmed.split("\n");
  var kept = [], cold = 0;
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    if (!l.trim() || /^#/.test(l.trim())) { kept.push(l); continue; }  // structural lines verbatim
    var hot = false;
    if (recs.length) {
      var matched = _memMatchedRecs(_memNormText(l), recs, win);
      for (var m = 0; m < matched.length; m++) {
        if (_memRecScore(matched[m], nowMs) >= MEM_HOT_SCORE) { hot = true; break; }
      }
    }
    if (hot) kept.push(l); else cold++;
  }

  var anyKept = kept.some(function(x){ return x.trim() && !/^#/.test(x.trim()); });
  if (!anyKept) {
    // nothing hot (cold start / no time-fresh match): replicate the old fold exactly
    return "\n\n\u3010" + label + "\u3011(" + _memEntryCount(trimmed) +
           " \u6761\uff0c\u5185\u5bb9\u8f83\u5927\u5df2\u7701\u7565\u5168\u6587\uff0c\u8bf7\u7528 memory__recall \u5de5\u5177\u6309\u9700\u68c0\u7d22)";
  }
  var note = cold > 0
    ? ("\n\u2026" + cold + " \u6761\u4f4e\u9891/\u9648\u65e7\u672a\u5c55\u5f00\uff0c\u53ef\u7528 memory__recall \u68c0\u7d22")
    : "";
  return "\n\n\u3010" + label + "\u3011(\u70ed\u70b9\u5168\u6587)\n" + kept.join("\n") + note;
}

// Rough token estimate (CJK ~1 token/char, latin ~4 chars/token); pure std, used only
// for the panel's "how much did tiering save" readout.
function estimateTokens(s) {
  if (!s) return 0;
  var cjk = (s.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f]/g) || []).length;
  var other = s.length - cjk;
  return cjk + Math.ceil(other / 4);
}

// Mirror of _memTier's keep/fold decision WITHOUT building the string, so the panel can
// show the SAME hot/cold counts + the exact chars the injector spares. Decision logic must
// stay byte-identical to _memTier: same helpers, same thresholds, same summary fold branch.
function _memTierStats(label, content, usage, threshold, win, forceSummary) {
  var empty = { underBudget: true, hot: 0, cold: 0, lines: 0, savedChars: 0, savedTokens: 0, tokens: 0 };
  if (!content || !content.trim()) return empty;
  var trimmed = content.trim();
  var budget = (typeof threshold === "number" && threshold > 0) ? threshold : 3000;
  if (!forceSummary && trimmed.length <= budget) { empty.tokens = estimateTokens(trimmed); return empty; }

  var recs = _memLedgerRecs(usage);
  var nowMs = Date.now();
  var lines = trimmed.split("\n");
  var kept = [], cold = 0, hot = 0, nonHeader = 0;
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    if (!l.trim() || /^#/.test(l.trim())) { kept.push(l); continue; }
    nonHeader++;
    var isHot = false;
    if (recs.length) {
      var matched = _memMatchedRecs(_memNormText(l), recs, win);
      for (var m = 0; m < matched.length; m++) {
        if (_memRecScore(matched[m], nowMs) >= MEM_HOT_SCORE) { isHot = true; break; }
      }
    }
    if (isHot) { hot++; kept.push(l); } else cold++;
  }
  var anyKept = kept.some(function (x) { return x.trim() && !/^#/.test(x.trim()); });
  var fullLen = ("\n\n\u3010" + label + "\u3011\n" + trimmed).length;
  var tiered;
  if (!anyKept) {
    tiered = ("\n\n\u3010" + label + "\u3011(" + _memEntryCount(trimmed) +
              " \u6761\uff0c\u5185\u5bb9\u8f83\u5927\u5df2\u7701\u7565\u5168\u6587\uff0c\u8bf7\u7528 memory__recall \u5de5\u5177\u6309\u9700\u68c0\u7d22)").length;
  } else {
    var note = cold > 0 ? ("\n\u2026" + cold + " \u6761\u4f4e\u9891/\u9648\u65e7\u672a\u5c55\u5f00\uff0c\u53ef\u7528 memory__recall \u68c0\u7d22") : "";
    tiered = ("\n\n\u3010" + label + "\u3011(\u70ed\u70b9\u5168\u6587)\n" + kept.join("\n") + note).length;
  }
  var saved = Math.max(0, fullLen - tiered);
  return { underBudget: false, hot: hot, cold: cold, lines: nonHeader,
           savedChars: saved, savedTokens: Math.round(saved / 4),
           tokens: estimateTokens(trimmed) };
}

// ---- compaction pure transforms (extracted from app.js): buildCtxArr = per-turn context occupancy percent series from message stats (the single source shared by the sparkline + freeze so chart and freeze can never drift); renderMsgForCompact = render one message into a compact-summary string (role tag + text + tool_calls + image/file counts, cap-truncated). Both pure: Array/String/JSON/Math only over their arguments, no DOM, no app.js module globals, no mutation. ----
// The per-turn occupancy series, derived from message stats. Shared by renderInspector and the
// compaction freeze below so "what the chart shows" and "what gets frozen" can never drift apart.
function buildCtxArr(msgs) {
  const out = [];
  for (const mm of msgs) if (mm.role === "assistant" && mm.stats && mm.stats.ctxMax)
    out.push(Math.round(100 * (mm.stats.ctxUsed || 0) / mm.stats.ctxMax));
  return out;
}

function renderMsgForCompact(m, cap) {
  const tag = m.role === "user" ? "[用户]" : m.role === "assistant" ? "[助手]" : "[" + (m.role || "system") + "]";
  let s = m.text || (typeof m.content === "string" ? m.content : "");
  const tcs = m.tool_calls || m.tools || [];
  if (tcs.length) s += "\n" + tcs.map((tc) => {
    const fn = (tc.function || tc) || {};
    return "[工具调用] " + (fn.name || "") + " " + (typeof fn.arguments === "string" ? fn.arguments : JSON.stringify(fn.arguments || ""));
  }).join("\n");
  if (m.images && m.images.length) s += ` [图片×${m.images.length}]`;
  if (m.files && m.files.length) s += ` [文件×${m.files.length}]`;
  s = (tag + " " + s).trim();
  if (s.length > cap) s = s.slice(0, cap) + "…[过长已截断]";
  return s;
}


// ---- spark execution-state / sort pure helpers (extracted from app.js): sparkIsExecuted = true when a note has run (executedAt set or status done); sparkTimeCompare = the time-mode sort comparator (unexecuted first, newest-created on top; executed below, most-recently-executed on top). Both pure: read only their argument's fields, no DOM, no app.js module globals, no mutation. ----
// [排序方式 2026-11-24] time-mode comparator (NOT persisted; render-only).
// Group 1 on top: notes never executed (no executedAt). Group 2 below: executed notes,
// newest-executed first so the OLDEST executed sinks to the very bottom (owner wording).
// Inside group 1: newest created first. Inside group 2: executedAt desc. All ties stable.
function sparkIsExecuted(s) { return s.executedAt != null || s.status === "done"; }
function sparkTimeCompare(a, b) {
  const ea = sparkIsExecuted(a), eb = sparkIsExecuted(b);
  if (ea !== eb) return ea ? 1 : -1;                       // unexecuted first
  if (!ea) return (b.createdAt || 0) - (a.createdAt || 0); // unexecuted: newest created on top
  return (b.executedAt || 0) - (a.executedAt || 0);        // executed: most recent on top, oldest bottom
}
