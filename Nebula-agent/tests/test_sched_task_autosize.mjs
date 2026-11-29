/* [sched-task contenteditable 2026-12] the schedule modal "task" field was a <textarea>
grown up from an input[type=text] (2026-11-30) so it could hold multi-line commands. The
user now wants a pasted web-page URL to show as a COLORED CLICKABLE link right inside the
box, exactly like the bottom composer -- which is physically impossible in a <textarea> (a
textarea renders no HTML), so #sched-task is now a contenteditable div that reuses the very
same paste machinery (pasteLinkOnlyIfNeeded -> <a class="st-url"> chip) and the .ce-input
class. It still GROWS up to a 40vh ceiling then scrolls internally. Anti-drift, pure static:

  S1 index.html: #sched-task is a contenteditable div (NOT a textarea, NOT input[type=text]),
                 reuses class "st-input ce-input" and keeps the placeholder i18n key.
  S2 app.css:    #sched-task keeps an internal scroll window (min-height + max-height:40vh +
                 overflow-y:auto + overflow-x pin) -- these apply to the div just as they did
                 to the textarea; .ce-input also caps at 40vh/overflow as a second belt.
  S3 app.js:     #sched-task autosize bound on "input" AND "compositionend" (CJK IME gap),
                 AND a "paste" handler that calls pasteLinkOnlyIfNeeded(e, _stSched) so a
                 pasted single link becomes a colored clickable URL chip -- the whole point.
  S4 app.js:     the three field reads/writes go through the contenteditable contract: clear
                 uses innerHTML = "", openSchedModal fills textContent = e.task then autosize,
                 and save reads ceText($("sched-task")) -- a raw .value would be undefined on
                 a div and silently send an empty task.

  LOAD-BEARING decoys (strip -> matching lock flips red):
  D1 strip the compositionend binding -> S3 IME lock flips red (CJK text would not autosize).
  D2 revert the div back to a <textarea> -> S1 contenteditable lock flips red (link can not render).
  D3 strip overflow-y:auto from #sched-task -> S2 scroll lock flips red.
  D4 strip the paste handler -> S3 paste lock flips red (pasted link stays plain single-color text).
  D5 revert the div reads/writes back to .value -> S4 contract locks flip red.

Run standalone: node tests/test_sched_task_autosize.mjs
*/
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..", "serve", "web");
const FAILURES = [];
const check = (label, cond, extra) => {
  console.log("  " + (cond ? "OK   " : "FAIL ") + label + (extra ? "  " + extra : ""));
  if (!cond) FAILURES.push(label);
};

// Normalize each file to LF so needles ending in \n never false-red on a CRLF file.
const readLF = (n) => fs.readFileSync(path.join(WEB, n), "utf8").replace(/\r\n/g, "\n");
const html = readLF("index.html");
const css  = readLF("app.css");
const app  = readLF("app.js");

// ---- S1 index.html: #sched-task is a contenteditable div (was a textarea) ----
const isCE = /<div[^>]*id="sched-task"[^>]*contenteditable="true"/.test(html);
const notTextarea = !/<textarea[^>]*id="sched-task"/.test(html);
const notTextInput = !/<input[^>]*id="sched-task"/.test(html);
check("S1 #sched-task is a contenteditable div", isCE);
check("S1 #sched-task is NOT a <textarea> (a textarea cannot render a colored link)", notTextarea);
check("S1 #sched-task is NOT an input[type=text]", notTextInput);
check("S1 #sched-task reuses the composer class set: st-input ce-input",
  /<div class="st-input ce-input" id="sched-task"/.test(html));
check("S1 #sched-task has a data-placeholder attr (CSS :empty::before shows it)",
  /id="sched-task"[\s\S]*?data-placeholder="/.test(html));
check("S1 #sched-task keeps data-i18n-attr data-placeholder:sched.task.ph (i18n parity)",
  /data-i18n-attr="data-placeholder:sched\.task\.ph"/.test(html));

// ---- S2 app.css: #sched-task keeps an internal scroll window (applies to the div) ----
const cssBlock = css.match(/#sched-task \{[^}]*\}/);
check("S2 #sched-task css rule exists", !!cssBlock);
if (cssBlock) {
  check("S2 rule: min-height floor", /min-height:\s*72px/.test(cssBlock[0]));
  check("S2 rule: max-height 40vh ceiling (mirrors composer autosize cap)", /max-height:\s*40vh/.test(cssBlock[0]));
  check("S2 rule: overflow-y:auto scrolls internally", /overflow-y:\s*auto/.test(cssBlock[0]));
  check("S2 rule: overflow-x pinned (no stray horizontal bar)", /overflow-x:\s*hidden/.test(cssBlock[0]));
}

// ---- S3 app.js: autosize on input + compositionend, and paste -> colored clickable link ----
check('S3 #sched-task autosize on "input"', app.includes('_stSched.addEventListener("input", () => autosize(_stSched));'));
check('S3 #sched-task autosize on "compositionend" (CJK IME)', app.includes('_stSched.addEventListener("compositionend", () => autosize(_stSched));'));
check("S3 #sched-task paste handler injects a colored link (pasteLinkOnlyIfNeeded)",
  app.includes("pasteLinkOnlyIfNeeded(e, _stSched)"));

// ---- S4 app.js: the three field accesses follow the contenteditable contract ----
check("S4 clear uses innerHTML = \"\" (a div has no .value)", /\$\("sched-task"\)\.innerHTML = "";/.test(app));
check("S4 openSchedModal fills textContent = e.task then autosize",
  /\$\("sched-task"\)\.textContent = e\.task \|\| "";\n\s*autosize\(\$\("sched-task"\)\);/.test(app));
check("S4 save reads ceText($(\"sched-task\")) (a div .value would be undefined)",
  /ceText\(\$\("sched-task"\)\)\.trim\(\)/.test(app));

// ---- LOAD-BEARING decoys (strip -> matching lock must flip red) ----
// D1: remove the compositionend binding; S3 IME lock should now fail.
const appNoIME = app.replace(/_stSched\.addEventListener\("compositionend", \(\) => autosize\(_stSched\)\);\n/, "");
check("D1-decoy: strip compositionend -> IME lock would flip red (load-bearing)",
  appNoIME !== app && !appNoIME.includes('_stSched.addEventListener("compositionend", () => autosize(_stSched));'));

// D2: revert the contenteditable div back to a <textarea>; S1 contenteditable lock should flip red.
const htmlAsTextarea = html.replace(/<div[^>]*id="sched-task"[^>]*contenteditable="true"[^>]*>\s*<\/div>/,
  '<textarea id="sched-task"></textarea>');
check("D2-decoy: revert to <textarea> -> contenteditable lock would flip red (load-bearing)",
  htmlAsTextarea !== html && !/<div[^>]*id="sched-task"[^>]*contenteditable="true"/.test(htmlAsTextarea));

// D3: strip overflow-y:auto; S2 scroll lock should flip red.
const cssNoScroll = css.replace(/(#sched-task \{[^}]*?)overflow-y:\s*auto;[^}]*\}/, "$1}");
const cssNoScrollBlock = cssNoScroll.match(/#sched-task \{[^}]*\}/);
check("D3-decoy: strip overflow-y:auto -> scroll lock would flip red (load-bearing)",
  cssNoScroll !== css && cssNoScrollBlock && !/overflow-y:\s*auto/.test(cssNoScrollBlock[0]));

// D4: strip the paste handler; S3 paste lock should flip red.
const appNoPaste = app.replace(/_stSched\.addEventListener\("paste", \(e\) => pasteLinkOnlyIfNeeded\(e, _stSched\)\);\n/, "");
check("D4-decoy: strip paste handler -> colored-link lock would flip red (load-bearing)",
  appNoPaste !== app && !appNoPaste.includes("pasteLinkOnlyIfNeeded(e, _stSched)"));

// D5: rewrite the three contenteditable reads/writes back to .value; S4 contract locks flip red.
const appAsValue = app
  .replace(/\$\("sched-task"\)\.innerHTML = "";/, '$("sched-task").value = "";')
  .replace(/\$\("sched-task"\)\.textContent = e\.task \|\| "";/, '$("sched-task").value = e.task || "";')
  .replace(/ceText\(\$\("sched-task"\)\)\.trim\(\)/, '$("sched-task").value.trim()');
check("D5-decoy: revert div I/O to .value -> contenteditable-contract locks would flip red (load-bearing)",
  appAsValue !== app && !/\$\("sched-task"\)\.innerHTML = "";/.test(appAsValue) && !/ceText\(\$\("sched-task"\)\)/.test(appAsValue));

console.log(FAILURES.length ? "\n" + FAILURES.length + " FAILURE(S)" : "\nSCHED-TASK-CONTENTEDITABLE GATE: ALL GREEN");
process.exit(FAILURES.length ? 1 : 0);
