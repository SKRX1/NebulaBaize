// 2026-12: interrupt-log cell localization (kind semantics + notice code + tool id).
// Grabs the REAL ilogKindLabel/ilogToolLabel from app.js via the grab-closure pattern
// (they are module-scope function declarations, not window-exposed). A synthetic t()
// mirrors the real i18n behavior: a present key returns the translation, a missing key
// returns the key itself (so "loc === key" fallback in the helpers is faithful).
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, "..", "serve", "web", "app.js");
const SRC = readFileSync(APP, "utf8");

function grabFn(name, src) {
  const start = src.indexOf("function " + name);
  if (start < 0) return null;
  const brace = src.indexOf("{", start);
  let depth = 0, i = brace;
  for (; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (depth === 0) break; }
  }
  return src.slice(start, i + 1);
}

let failures = 0;
function check(name, cond) {
  console.log((cond ? "  OK   " : "  FAIL ") + name);
  if (!cond) failures++;
}

// zh dictionary fixture: mirrors the keys we added to i18n.js.
const ZH = {
  "ilog.kind.truncated": "\u5df2\u622a\u65ad",
  "ilog.kind.error": "\u62a5\u9519",
  "ilog.kind.limit": "\u8fbe\u4e0a\u9650",
  "ilog.kind.stopped": "\u5df2\u505c\u6b62",
  "ilog.kind.notice": "\u63d0\u793a",
  "ilog.notice.context_overflow": "\u4e0a\u4e0b\u6587\u6ea2\u51fa",
  "ilog.notice.context_contention": "\u663e\u5b58\u4e89\u7528",
  "ilog.notice.max_tokens": "\u8f93\u51fa\u8fbe\u4e0a\u9650",
  "ilog.notice.turn_budget": "\u5355\u8f6e\u8d85\u65f6",
  "ilog.notice.idle": "\u505c\u6ede",
  "ilog.notice.empty_round": "\u7a7a\u56de\u5408",
  "ilog.tool.shell__exec": "shell \u6267\u884c",
  "ilog.tool.fs_read": "\u8bfb\u53d6\u6587\u4ef6",
  "ilog.reading": "\u8bfb\u53d6\u4e2d",
};
function tKey(k) { return Object.prototype.hasOwnProperty.call(ZH, k) ? ZH[k] : k; }

const fnK = grabFn("ilogKindLabel", SRC);
const fnT = grabFn("ilogToolLabel", SRC);

// ── Static locks: the helpers exist in app.js, and the row actually calls them ──
check("S1 ilogKindLabel defined in app.js", fnK !== null);
check("S2 ilogToolLabel defined in app.js", fnT !== null);
check("S3 ilogRowHtml calls ilogKindLabel(e.kind)", /ilogKindLabel\(e\.kind\)/.test(SRC));
check("S4 tool cell routes through ilogToolLabel", /ilogToolLabel\(e\.tool\)/.test(SRC));
check("S5 GPU/CPU/RAM tags now go through t()", /t\("mon\.fact\.hw\.gpu"\)/.test(SRC) && /t\("mon\.fact\.hw\.cpu"\)/.test(SRC) && /t\("mon\.fact\.hw\.ram"\)/.test(SRC));

// ── Runtime: evaluate the real helpers with the fixture t() ──
if (fnK && fnT) {
  const scope = new Function("t", fnK + "\n" + fnT + "\nreturn { ilogKindLabel, ilogToolLabel };");
  const api = scope(tKey);

  check("R1 stopped -> localized", api.ilogKindLabel("stopped") === "\u5df2\u505c\u6b62");
  check("R2 truncated -> localized", api.ilogKindLabel("truncated") === "\u5df2\u622a\u65ad");
  check("R3 error -> localized", api.ilogKindLabel("error") === "\u62a5\u9519");
  check("R4 limit -> localized", api.ilogKindLabel("limit") === "\u8fbe\u4e0a\u9650");
  check("R5 notice:context_overflow -> localized both halves", api.ilogKindLabel("notice:context_overflow") === "\u63d0\u793a:\u4e0a\u4e0b\u6587\u6ea2\u51fa");
  check("R6 notice:max_tokens -> localized", api.ilogKindLabel("notice:max_tokens") === "\u63d0\u793a:\u8f93\u51fa\u8fbe\u4e0a\u9650");
  check("R7 notice:turn_budget -> localized", api.ilogKindLabel("notice:turn_budget") === "\u63d0\u793a:\u5355\u8f6e\u8d85\u65f6");
  check("R8 shell__exec -> localized", api.ilogToolLabel("shell__exec") === "shell \u6267\u884c");
  check("R9 fs_read -> localized", api.ilogToolLabel("fs_read") === "\u8bfb\u53d6\u6587\u4ef6");
  check("R10 empty kind -> empty string", api.ilogKindLabel("") === "");

  // Reverse-differential (load-bearing): UNKNOWN tokens must fall back to the RAW value,
  // proving the localization is not a hardcoded passthrough that would corrupt new tokens.
  check("R11 unknown notice code falls back to raw", api.ilogKindLabel("notice:brand_new_code") === "\u63d0\u793a:brand_new_code");
  check("R12 unknown tool falls back to raw id", api.ilogToolLabel("mystery__tool") === "mystery__tool");
  check("R13 unknown kind falls back to raw", api.ilogKindLabel("mystery_kind") === "mystery_kind");
} else {
  check("R-block skipped (helpers not found)", false);
}

// ── Phase reading key present in the i18n.js source (ilog.reading added zh+en) ──
const I18N = readFileSync(join(HERE, "..", "serve", "web", "i18n.js"), "utf8");
const nReading = (I18N.match(/"ilog\.reading"/g) || []).length;
check("R14 ilog.reading defined twice (zh+en)", nReading === 2);
check("R15 ilog.kind.stopped defined", (I18N.match(/"ilog\.kind\.stopped"/g) || []).length === 2);
check("R16 ilog.notice.context_overflow defined", (I18N.match(/"ilog\.notice\.context_overflow"/g) || []).length === 2);
check("R17 mon.fact.hw.gpu defined (zh+en)", (I18N.match(/"mon\.fact\.hw\.gpu"/g) || []).length === 2);
check("R18 cfg.mtp defined (server-sourced zh only, count 1)", (I18N.match(/"cfg\.mtp"/g) || []).length === 1);

console.log(failures === 0 ? "\nILOG I18N CELLS: ALL PASS" : "\nILOG I18N CELLS: " + failures + " FAIL");
process.exit(failures === 0 ? 0 : 1);
