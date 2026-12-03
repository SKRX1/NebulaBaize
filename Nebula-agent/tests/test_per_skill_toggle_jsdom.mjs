/* 逐技能开关（per-server toggle）前端接线锁。
   背景：Tools 页此前只有 lean 一个批量总闸；本轮给每个 server 详情表单加一个 f-toggle
   按钮，走 REST api/servers/toggle（与 lean 同一写盘通道），即时生效。这是"字段能否从
   持久层透传到渲染层"的高发断点——前端只有拿到 list_servers 回传的 enabled 才能显示真实
   开关态。本测试用可编程 mock fetch 忠实驱动整条链路：loadAdmin → 渲染 → 点按钮 →
   toggle 请求 → 重新拉取 → 状态翻转，并配 load-bearing 差分证明接线承重。
   Run: node tests/test_per_skill_toggle_jsdom.mjs
*/
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const WEB = path.join(ROOT, "serve", "web");
const FAILURES = [];
const check = (label, cond, extra = "") => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

const i18nSrc = fs.readFileSync(path.join(WEB, "i18n.js"), "utf8");
const adminCode = fs.readFileSync(path.join(WEB, "admin.js"), "utf8");

// Minimal Tools-tab fixture: only the container ids admin.js touches.
const fixture = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
  <div id="view-tools">
    <div id="adm-notice"></div>
    <div id="adm-servers"></div>
    <div id="adm-skills"></div>
    <div id="adm-detail"></div>
    <div id="proxy-card" hidden><input id="proxy-input"><button id="proxy-save"></button><span id="proxy-msg"></span></div>
  </div>
</body></html>`;

function boot({ forwardEnabled = true }) {
  const dom = new JSDOM(fixture, {
    runScripts: "outside-only",
    pretendToBeVisual: true,
    url: "http://127.0.0.1:8099/#tools",
  });
  const win = dom.window;
  win.addEventListener("error", () => {});
  // i18n so t() returns real strings (so the rendered button text is observable, not a key).
  win.eval(i18nSrc);
  win.eval('document.documentElement.lang="zh";');
  try { win.eval(i18nSrc); } catch (e) {}

  // The two server entries the UI will be shown. example-server starts DISABLED; fs starts ON.
  const state = {
    listServers: [
      { name: "example-server", command: "py", origin: "skill", skill: "example", n_args: 1,
        // forwardEnabled=false simulates the OLD _server_summary (no enabled key at all).
        ...(forwardEnabled ? { enabled: false } : {}) },
      { name: "filesystem", command: "py", origin: "builtin", skill: null, n_args: 0,
        ...(forwardEnabled ? { enabled: true } : {}) },
    ],
    skills: [],
    live: {},
    toggleBody: null,
    toggleCount: 0,
  };
  const jsonResp = (obj) => ({ ok: true, status: 200, json: async () => obj });
  const mcpText = (payload) => ({ ok: true, status: 200,
    json: async () => ({ ok: true, text: JSON.stringify(payload) }) });

  win.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("api/servers/toggle")) {
      state.toggleCount++;
      state.toggleBody = JSON.parse((opts && opts.body) || "{}");
      // The flip the UI requested is applied to our in-memory list so the post-toggle
      // re-pull reflects the new state (mirrors the real disk write + executor rebuild).
      for (const s of state.listServers) {
        if (s.name === state.toggleBody.name) s.enabled = !!state.toggleBody.enabled;
      }
      return jsonResp({ ok: true, not_found: false, name: state.toggleBody.name });
    }
    if (u === "mcp" || u.endsWith("/mcp")) return jsonResp({ servers: state.live });
    if (u.includes("mcp/call")) {
      const body = JSON.parse((opts && opts.body) || "{}");
      if (body.tool === "list_servers") return mcpText({ servers: state.listServers });
      if (body.tool === "list_skills") return mcpText({ skills: state.skills });
      if (body.tool === "get_server") {
        const nm = (body.args || {}).name;
        const ent = state.listServers.find((x) => x.name === nm) || {};
        const server = { command: "py", args: ["x"], cwd: "", env: {},
                       origin: ent.origin, skill: ent.skill };
        // forwardEnabled=false simulates the backend (get_server/_describe) NOT yet
        // surfacing the enabled flag -- the exact pre-fix state the decoy must catch.
        if (forwardEnabled && Object.prototype.hasOwnProperty.call(ent, "enabled")) {
          server.enabled = ent.enabled;
        }
        return mcpText({ server });
      }
      return mcpText({});
    }
    return jsonResp({});
  };

  return { win, state, dom };
}

async function main() {
  console.log("\n=== per-skill toggle: end-to-end wiring (real admin.js, mocked network) ===");

  const { win, state } = boot({ forwardEnabled: true });
  // Run the real admin.js IIFE (it wires itself and exposes window.loadAdmin).
  win.eval(adminCode);

  // Drive the whole load path.
  await win.loadAdmin();
  await tick();

  // 1. The list must render both servers (the data DID reach the render layer).
  const listHtml = win.document.getElementById("adm-servers").innerHTML;
  check("L1 both servers render in the list (no dropped data)",
    /example-server/.test(listHtml) && /filesystem/.test(listHtml));

  // 2. Select example-server (the disabled one) -> detail shows an ENABLE-labelled toggle
  //    because the summary forwarded enabled:false.
  const item = Array.from(win.document.querySelectorAll("#adm-servers .adm-item"))
    .find((b) => b.dataset.name === "example-server");
  check("L2 example-server list item is clickable", !!item);
  item && item.click();
  await tick();

  const detail = win.document.getElementById("adm-detail");
  const tBtn = detail.querySelector("#f-toggle");
  check("T1 a #f-toggle button renders for an existing (skill-generated) server", !!tBtn);
  check("T2 a DISABLED server shows the ENABLE action + data-on=0 (real on/off state surfaced)",
    !!tBtn && tBtn.dataset.on === "0" && /启用/.test(tBtn.textContent),
    tBtn ? `data-on=${tBtn.dataset.on} text="${tBtn.textContent.trim()}"` : "no button");
  // The locked skill warning must NOT disable the enable switch (toggle is independent of edit-lock).
  check("T3 the enable switch is NOT disabled even though the skill spec is locked",
    !!tBtn && !tBtn.disabled);

  // 3. Clicking it must POST the REST toggle channel with enabled:true (turn the disabled one ON).
  tBtn && tBtn.click();
  await tick();
  await tick();

  check("K1 clicking the switch calls POST api/servers/toggle exactly once",
    state.toggleCount === 1, `count=${state.toggleCount}`);
  check("K2 request carries {name, enabled:true} (a disabled entry -> turning ON)",
    state.toggleBody && state.toggleBody.name === "example-server" && state.toggleBody.enabled === true,
    JSON.stringify(state.toggleBody));

  // 4. After the post-toggle re-pull the entry is now enabled -> the button flips to DISABLE.
  check("T4 after toggling ON, the switch flips to the DISABLE action + data-on=1 (live state re-read)",
    detail.querySelector("#f-toggle") &&
    detail.querySelector("#f-toggle").dataset.on === "1" &&
    /禁用/.test(detail.querySelector("#f-toggle").textContent),
    detail.querySelector("#f-toggle") ?
      `data-on=${detail.querySelector("#f-toggle").dataset.on}` : "no button after toggle");

  // 5. A success notice is surfaced (the toggle is not a silent no-op).
  const noticeHtml = win.document.getElementById("adm-notice").innerHTML;
  check("N1 a success notice is rendered after a successful toggle",
    /已启用/.test(noticeHtml) || /adm\.toggle\.doneOn/.test(noticeHtml), noticeHtml.slice(0, 120));

  // ================= LOAD-BEARING DECOY =================
  // If _server_summary dropped the enabled field (forwardEnabled=false -> the old buggy path),
  // the UI would have NO way to tell a disabled server from an enabled one: a disabled entry
  // would still render the DISABLE action (assumed on). That must flip the T2 assertion red.
  console.log("\n=== decoy: without the backend flag (get_server/_describe), the enabled state cannot be shown ===");
  const d = boot({ forwardEnabled: false });
  d.win.eval(adminCode);
  await d.win.loadAdmin();
  await tick();
  const dItem = Array.from(d.win.document.querySelectorAll("#adm-servers .adm-item"))
    .find((b) => b.dataset.name === "example-server");
  dItem && dItem.click();
  await tick();
  const dDetail = d.win.document.getElementById("adm-detail");
  const dBtn = dDetail.querySelector("#f-toggle");
  const dLooksDisabled = !!dBtn && dBtn.dataset.on === "0";
  check("D1 DECOY: a disabled entry with NO forwarded flag is NOT shown as 'enable' (proves T2 is load-bearing on the flag)",
    !dLooksDisabled,
    dBtn ? `decoy data-on=${dBtn.dataset.on} (without the flag the UI wrongly assumes ON)` : "no button");
  // Then click the OTHER entry (filesystem, which is genuinely ON). With the flag forwarded
  // the two would differ (off=0 vs on=1); without it BOTH read data-on=1, so the two states
  // become indistinguishable -- proving the flag is the ONLY signal the UI can act on.
  const dItem2 = Array.from(d.win.document.querySelectorAll("#adm-servers .adm-item"))
    .find((b) => b.dataset.name === "filesystem");
  dItem2 && dItem2.click();
  await tick();
  const dBtn2 = d.win.document.getElementById("adm-detail").querySelector("#f-toggle");
  const bothSame = !!dBtn && !!dBtn2 && dBtn.dataset.on === dBtn2.dataset.on;
  check("D2 DECOY: off- and on-entries render the SAME data-on without the flag (the flag is the only signal)",
    bothSame,
    dBtn2 ? `decoy off.data-on=${dBtn.dataset.on} on.data-on=${dBtn2.dataset.on}` : "no button");

  console.log("\nPER-SKILL-TOGGLE-JSDOM: " + (FAILURES.length === 0 ? "ALL GREEN" : FAILURES.length + " FAILED -> " + FAILURES.join(" | ")));
  process.exit(FAILURES.length === 0 ? 0 : 1);
}

main();
