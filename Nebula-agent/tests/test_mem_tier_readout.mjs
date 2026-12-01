import fs from "node:fs";
import { JSDOM } from "jsdom";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/sk/.workbuddy/binaries/node/workspace/package.json");
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");          // Nebula-agent
const REPO = path.resolve(__dirname, "..", "..");    // repo root (holds .Nebula-memory)
const RW = (...p) => path.join(ROOT, "serve", "web", ...p);
const D  = (...p) => path.join(ROOT, "data", ...p);
let FAILURES = 0;
function check(name, ok, info) { console.log(`  ${ok ? "OK " : "FAIL"} ${name}${info ? " " + info : ""}`); if (!ok) FAILURES++; }

const i18n = fs.readFileSync(RW("i18n.js"), "utf8");
const au   = fs.readFileSync(RW("app_utils.js"), "utf8").replace(/"use strict";?/, "");
const app  = fs.readFileSync(RW("app.js"), "utf8");
const rawIdx = fs.readFileSync(RW("index.html"), "utf8");
const KN = fs.readFileSync(path.join(REPO, ".Nebula-memory", "knowledge.md"), "utf8").replace(/\r\n/g, "\n");
const USAGE = JSON.parse(fs.readFileSync(D("mem_usage.json"), "utf8"));

// ASCII-only, language-neutral assertion helpers: the tier readout in BOTH zh & en contains
// the literal token "tokens" + a "~<number>" savings + a bare hot count. Lock only those.
const hasTokens = (s) => /tokens/.test(s);
const savingsOf = (s) => { const m = /~(\d+)\s*tokens/.exec(s); return m ? parseInt(m[1]) : 0; };

function makeDom(withTier) {
  const dom = new JSDOM(rawIdx, { url: "http://127.0.0.1:8099/web/index.html", runScripts: "dangerously" });
  const w = dom.window;
  w.fetch = async (url, init) => {
    if (String(url).includes("/mcp/call")) {
      let b={}; try{b=JSON.parse(init.body);}catch(e){}
      if (b.tool === "sources") return { ok:true, json: async()=>({ok:true, text:"kb_demo.json: 3 chunks"}) };
      if (b.tool === "list") return { ok:true, json: async()=>({ok:true, tools:[{name:"recall"}]}) };
      return { ok:true, json: async()=>({ok:true, text:""}) };
    }
    if (String(url).includes("/api/mem-usage")) return { ok:true, json: async()=>({ok:true, usage:{}}) };
    return { ok:true, json: async()=>({ok:true, sessions:[], current:null, usage:{}, model:{}, sampling:{}, entries:[]}) };
  };
  w.scrollTo = () => {}; w.confirm = () => false; w.alert = () => {};
  w.EventSource = w.EventSource || function(){ return { close(){}, onmessage:null }; };
  w.matchMedia = w.matchMedia || (() => ({ matches:false, addListener(){}, removeListener(){} }));
  const put = (src) => { const s = w.document.createElement("script"); s.textContent = src; w.document.head.appendChild(s); };
  put(i18n);
  put(au);
  put(withTier ? app : app.replace(
        'const _kbt = (workspaceKnowledge && workspaceKnowledge.trim()) ? workspaceKnowledge',
        'const _kbt = ""; if (0) (workspaceKnowledge && workspaceKnowledge.trim()) ? workspaceKnowledge'));
  return w;
}

const w = makeDom(true);
check("A0 _memTierStats on window after script boot", typeof w._memTierStats === "function");
check("A1 renderKbCard is function on window after script boot", typeof w.renderKbCard === "function");
w.eval(`var __api={ setKn:function(k,g){workspaceKnowledge=k;globalKnowledge=g;}, setMem:function(u){memUsage=u;}, setTools:function(){try{mcpInfo.tools=1;}catch(e){}}, stats:function(){return _memTierStats;} };`);
const api = w.__api;
const sum = w.document.getElementById("mem-kb-sum");

check("B0 mem-kb-sum node exists in index.html", !!sum);
check("B1 memTierStats returns hot=11 with real data (calibration lock)",
  (() => { const s = api.stats()("knowledge", KN, USAGE, 3000); return s.hot === 11 && s.underBudget === false; })());

api.setKn(KN, ""); api.setMem(USAGE); api.setTools();
await w.renderKbCard();
const txt = sum ? sum.textContent : "";
check("B2 summary carries the tier readout (language-neutral: contains 'tokens')", hasTokens(txt), "| got: " + JSON.stringify(txt));
check("B3 savings number > 0 and sane (language-neutral ~<N> tokens)", savingsOf(txt) > 0 && savingsOf(txt) < 1_000_000, "| savings: " + savingsOf(txt));
check("B4 readout reflects the 11 hot lines (literal 11 appears)", /(^|[^0-9])11([^0-9]|$)/.test(txt), "| got: " + JSON.stringify(txt));

// empty knowledge -> no tier line (no 'tokens')
api.setKn("", "");
await w.renderKbCard();
check("C1 empty knowledge -> no tier readout", !hasTokens(sum.textContent), "| got: " + JSON.stringify(sum.textContent));

// under-budget knowledge -> no tier line
api.setKn("short one", "");
await w.renderKbCard();
check("D1 under-budget knowledge -> no tier readout", !hasTokens(sum.textContent), "| got: " + JSON.stringify(sum.textContent));

// decoy: strip tier wiring -> readout must NOT appear
const w2 = makeDom(false);
w2.eval(`var __api={ setKn:function(k,g){workspaceKnowledge=k;globalKnowledge=g;}, setMem:function(u){memUsage=u;}, setTools:function(){try{mcpInfo.tools=1;}catch(e){}} };`);
w2.__api.setKn(KN, ""); w2.__api.setMem(USAGE); w2.__api.setTools();
await w2.renderKbCard();
const s2 = w2.document.getElementById("mem-kb-sum");
check("E1 DECOY (tier wiring stripped): no 'tokens' readout", !s2 || !hasTokens(s2.textContent),
  "| got: " + JSON.stringify(s2 && s2.textContent));

console.log(FAILURES === 0 ? "MEM-TIER-READOUT: ALL GREEN" : "MEM-TIER-READOUT: " + FAILURES + " FAIL");
process.exit(FAILURES === 0 ? 0 : 1);
