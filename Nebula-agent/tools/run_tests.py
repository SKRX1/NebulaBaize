"""Single entry point for the full regression suite (the CI contract).



Runs every suite as a subprocess, aggregates, and exits 0 only when all suites are

green (or skipped). A suite that returns 0 — including its own skip path — counts as

green; any non-zero exit fails the contract. Pure stdlib.



Run from the Nebula-agent folder:

    python tools/run_tests.py            # FAST tier (~30s, pure-logic) = the DAILY default
    python tools/run_tests.py --full     # FULL tier: everything incl slow suites + post-green rollback (run before release)
    python tools/run_tests.py --quick    # (also valid) force the fast tier explicitly -- this is the default

"""

from __future__ import annotations



import os

import shutil

import subprocess

import sys

from concurrent.futures import ThreadPoolExecutor, as_completed



ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

sys.path.insert(0, os.path.join(ROOT, "runtime"))   # shared plan-A tiered probe (one source for every consumer)

from parallel_probe import compute as _probe_compute

PY = sys.executable

# The 91 jsdom .mjs/.js tests resolve jsdom through createRequire, which walks the
# parent chain off their hardcoded C-workspace base. On a machine with no package
# manager the only durable source is the workspace-root node_modules now tracked in
# git; NODE_PATH points every node child at it, so a fresh clone resolves jsdom with
# no home-dir copy and no injected-view coincidence (proven by the hidden-home probe).
WSROOT = os.path.dirname(ROOT)
NODE_PATH_DIR = os.path.join(WSROOT, "node_modules")



# Node for the .mjs suites. PATH first (the managed runtime exports it), then the

# known managed location as a fallback. The .mjs tests resolve jsdom via an absolute

# createRequire whose base may not exist as a real directory; NODE_PATH (set above)

# is what makes them resolve against the tracked workspace-root node_modules.

NODE = shutil.which("node") or r"E:\Program Files\nodejs\node.exe"
# PowerShell for the .ps1 suites (the smoke_gateway artifact filter). PATH first, then
# the absolute System32 host as fallback (pwsh is not installed on this box).
POWERSHELL = shutil.which("powershell") or r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.EXE"



# Suites in stable order. e2e / daemon are the live/optional ones; they self-skip

# (return 0) when their gate isn't met, which keeps CI deterministic.

# test_tools_tab_live.mjs is deliberately NOT here: it needs a running host.

SUITES = [

    "tests/test_smoke.py",

    "tests/test_undefined_names.py",

    "tests/test_code_hygiene.py",     # 2026-10-22: stub/swallow/todo must stay within _hygiene_baseline.json (anti-drift)

    "tests/test_skillhub.py",

    "tests/test_registry_server.py",

    "tests/test_memory_server_tools.py",
    "tests/test_mem_usage_ledger.py",   # 2026-12 C hot/cold step-1: recall hit ledger (fresh-process recall on real semantic.db) locks L1 hits recorded, L2 hits accumulate across queries (the hot/cold rank signal), L3 text preview "t" bridges a recall hit back to a knowledge.md line, L4 atomic write leaves no .tmp residue; self-contained stdlib, throwaway ledger path
    "tests/test_mem_usage_endpoint.py",   # 2026-12 C hot/cold step-2 backend: GET /api/mem-usage reads data/mem_usage.json (fake-self direct _api_mem_usage); locks GET ledger round-trip, no-file/corrupt-json/non-dict -> {}, POST->405 (browser read-only), env-isolated via STRATA_MEM_USAGE
    "tests/test_mem_tier.mjs",   # 2026-12 C hot/cold step-2 frontend: boots app_utils.js in node vm; locks _memTier T1 empty-ledger==old fold (zero regression), T2 fresh-hit line kept verbatim, T3 unmatched line folded, T4 time-decay folds a stale huge-hit line (PRIMARY factor); REVERSE-DIFF decay->const 1 flips T4 hot (load-bearing)
    "tests/test_mem_shingle_window.mjs",   # 2026-12 memtierWindow drawer setting: booted app_utils.js via sloppy-eval; locks W monotonicity (hot(6)>hot(12)>hot(24)) so the window is load-bearing (data-driven fixture runA25/B19/C7), default(no-win)==explicit12, out-of-range clamps to 12
    "tests/test_private_memory_gate.mjs",   # 2026-12 Plan A private store: forceSummary on _memTier/_memTierStats MUST fold a short sensitive store to one-line summary (S1 default-full vs S2/S3 forced-fold single-variable differential proves it load-bearing)

    "tests/test_paint_busy_guard.mjs",   # 2026-12-01 paint() null-busy guard: grab-closure rebuilds real paint body + flips busy null-vs-live (DECOY drops guard -> red). locks the fix for the auto-bug "reading sessionId of null"

    "tests/test_policy.py",

    "tests/test_maintain_semantic_db.py",   # 2026-11-21: lock the semantic.db VACUUM gate (threshold + min-pages proven load-bearing) so the size-guard predicate cannot drift

    "tests/test_maintain_audit_rotate.py",   # 2026-11-21: lock the audit-log 1MB rotation (>=boundary, disabled-sentinel, real .1 move, append-then-rotate) so the size cap cannot drift

    "tests/test_review_semantic_log.py",   # 2026-11-21: lock the weekly-review summarizer (vacuum/skip counts, cumulative reclaimed, most-recent ts) so the review numbers stay truthful

    "tests/test_backup_precheck.py",   # 2026-11-22: lock the backup daily-task pre-check decide() -- only a real divergence (local AND remote each ahead) blocks the bundle; one-side/0-0 pass (load-bearing both-operand proof)

    "tests/test_backup_precheck_e2e.py",   # 2026-11-22: end-to-end differential -- a REAL throwaway repo with a true divergence makes main() exit 2 and the daily task's && bundle skip (no marker); an in-sync repo exits 0 and runs it; the only flipped variable is divergence (load-bearing)
    "tests/test_rotate_log.py",   # 2026-11-22: lock tools/rotate_log.rotate (backup.log size-cap rotator): no-op on missing/under-cap/cap<=0; on over-cap shift to .1..N + TRUNCATE the active path in place (not delete); keep-N trim with .1=newest via descending shift -- load-bearing for history preservation
    "tests/test_rotate_jsonl.py",   # 2026-11-30: lock tools/rotate_jsonl + rotate_logs handle-safe LIVE-log rotation: copy->timestamped-history then TRUNCATE in place (NOT os.replace -- R6 inode-identity differential proves copy-truncate is load-bearing so a gateway append handle cannot split-brain); under-cap/missing no-op still prunes stray history; keep-N newest-first; rotate_dir only *.jsonl + main exit 0

    "tests/test_backup_bundle_paths.py",   # 2026-11-29 lock backup-bundle.py real exit paths: rehearse_from_bundle mismatch + bundle-create/verify failure -> rc 1 + --no-mirror skips the mirror (every branch differential-proven load-bearing)
    "tests/test_dual_backup_forward.py",   # 2026-11-29 lock tools/_dual_backup.py thin-forwarder contract: argv verbatim + child exit-code verbatim + missing target returns 2; a decoy forwarder that hard-codes rc=0 flips the rc-propagation assert red (load-bearing)

    "tests/test_i18n.mjs",
    "tests/test_ilog_i18n_cells.mjs",   # 2026-12 interrupt-log cell i18n lock: grab-closure ilogKindLabel/ilogToolLabel + fake t() mirror -> kind semantics (stopped/truncated/error/limit) + notice codes (context_overflow/max_tokens/turn_budget -> 提示:X) + tool id (shell__exec -> shell 执行) all localized; REVERSE-DIFF unknown code/tool/kind fall back to RAW (proves not hardcoded passthrough); + GPU/CPU/RAM tags via t(); + zh/en parity counts (ilog.reading x2, cfg.mtp x1 server-sourced exempt)

    "tests/test_spark.mjs",
    "tests/test_spark_edit_nodrag.mjs",   # 2026-11-24 ROOT-CAUSE: 便签编辑弹窗里划选文字到卡片空白处会变成拖整卡 -- .spark-item 模板常驻 draggable="true"(重排序用)，进编辑态没关掉，光标一滑出文字原生 dragstart 就接管。修复=editSpark 进编辑态对这张卡 setAttribute(draggable,false)，退出走 renderSpark() 重建自动恢复。本门禁驱动真实 handler：非编辑=draggable true、编辑态=draggable false、取消后恢复 true；与 test_spark.mjs M3-C(非编辑态重排序仍可用) 互补。
    "tests/test_spark_edit_imgdrag.mjs",   # 2026-11-24 ROOT-CAUSE: 便签编辑框里拖图片(粘贴/已有)仍会触发整卡拖动 -- <img> 默认可拖，整卡置 draggable=false 不关后代 img 的拖拽(draggable 不继承)，拖 img 的 dragstart 冒泡命中 list 重排委托(reorderSpark)把整卡重排。修复=editSpark (a)把编辑框内已有 img 设 draggable=false，(b)给编辑框绑一次性 dragstart 守卫 preventDefault+stopPropagation(覆盖粘贴后的新图)，退出经 renderSpark 销毁编辑框自动失效。门禁驱动真实 handler：已有 img=draggable false、编辑框内 dragstart 被 prevent、sparkDragId 仍 null(委托未触发)。
    "tests/test_spark_sort.mjs",   # 2026-11-24 便签两模式排序：sparkSortMode 独立 key spark.sortMode(默认 time)。time=纯显示排序不落盘(未执行组置顶按 createdAt 新在上、已执行组按 executedAt 降序即最旧沉底)，拖拽禁用；custom=沿用存储数组顺序，切入时把当前 time 视图 seed 回数组做基准，拖拽启用。门禁驱动真实 handler：默认 time+四卡序断言、comparator 单测、切 custom seed 序+draggable=true、custom 沿用存储序、切回 time 重排+draggable=false。
    "tests/test_spark_group_kbd.mjs",   # 2026-11-24 便签列表三项修复门禁：(A)误入模板字符串的排序注释不再当文字渲染(卡片正文不含该废文本)+sparkCardHtml 独立渲染器存在；(B)time模式未执行/已执行可折叠分组头(aria-expanded/点击切 hidden/持久化 spark.groups 独立key)、custom模式无分组保持平铺；(C)切换器 radiogroup+role=radio+漫游tabindex，ArrowRight/Left 选择模式并在重渲染后焦点跟随。真实 app.js jsdom-boot。
    "tests/test_md_media.mjs",   # 2026-11-11: body-typed inline media (image/video/audio/doc-card) - branch ORDER (image before link), extension probe must strip ?query/#hash, data: sniffed by MIME, animated gif/webp/apng stay on native <img>, plain link stays byte-for-byte, zero inline handlers

    "tests/test_uploads_inline.mjs",   # 2026-11-12: search-download images render inline — app.js inline() accepts a /data/uploads/ local path on BOTH replace lines + http_server routes that prefix to the real drop-point (OUTSIDE web root) + security check allows the uploads prefix; static locks + LOAD-BEARING differential (WITH branch -> <img>, CONTROL regex leaves escaped text)

    "tests/test_admin_render.mjs",

    "tests/test_image_default_tier_static.mjs",   # 2026-11-14 image_e2e_sentinel family STATIC lock: the FIRST res chip data-imgres=0(512) is the active default, W/H boot 512, app.js tier 0->512 boots tier 0; pure source scan so it runs in QUICK (the 512 default stays locked even when Quick skips the live POST sentinel); LOAD-BEARING decoy flips the tier-0 regex
    "tests/test_image_chip_fill.mjs",   # 2026-11-14 image_e2e_sentinel family jsdom BEHAVIOUR: click 768 chip -> #img-width fills 768, click back 512 -> restores 512 (single variable = WHICH chip is clicked; boot-512 is the control, the 768 scene is the load-bearing proof the wiring is live)
    "tests/test_img_gallery_jsdom.mjs",   # 2026-11-15 image gallery gate: jsdom boot — authoritative-file restore, click-select, dblclick reuses openImageView, save POSTs api/saved-image, i2i stub leg, delete confirm-cancel differential + empty-is-real-intent (the .length trap)
    "tests/test_gallery_preview_flicker_jsdom.mjs",   # 2026-11-27 ROOT-CAUSE flicker/broken-image gate: the async poll calls renderGallery every ~2s and ran `host.innerHTML=""` (a FULL rebuild), so EVERY finished grid <img> was destroyed+recreated and re-fetched/re-decoded -> the blank/alt pre-decode frame WAS the user-reported flicker + broken image (a high-frequency read sampler proved the preview png is intact, so the vae is NOT at fault). Fix: galleryStructSig() fingerprints the finished grid + live-cell structure and EXCLUDES the per-tick preview cache-buster (lv.bust) + progress text, so a tick that changes nothing structural calls galleryLiveRefresh (stage panel + live-cell src only) and RETURNS without tearing down the finished <img> nodes. jsdom node-identity differential: CONTROL keeps the same <img> refs; DECOY (the if(sig===_gallerySig) return guard stripped) RE-CREATES them every tick.
    "tests/test_stage_preview_flicker_jsdom.mjs",   # 2026-11-27 STAGE live-preview flicker gate (the sibling of the finished-grid sig_guard above): that fix stopped the grid <img> re-decode but the big STAGE preview still flickered. Measured via browser sim: galleryLiveRefresh used to remove the whole .img-gallery__live panel then galleryLivePass built a BRAND-NEW <img> with a fresh ?t= each ~2s poll tick -> re-fetch + re-decode gap = the reported "stage preview blanks then snaps back / a thumbnail jumps into the big-image slot". Fix: galleryLiveRefresh now refreshes the stage panel IN PLACE (reuses the same <img>, setAttribute src; patches eta text in place); only an absent panel falls back to rebuild. jsdom node-identity differential: CONTROL (shipped) keeps the SAME stage <img> across ticks with the src advancing; DECOY (in-place branch reverted to teardown+rebuild) RE-CREATES the stage <img> every tick (same=false, the historical flicker).

    "tests/test_batch_delete_jsdom.mjs",   # 2026-11-15 删除增强行为锁: B1 Ctrl/Cmd toggle + Shift range from the gallerySel anchor, the summary box DEFAULT-checked (files -> the Recycle Bin via /api/recycle), the un-checked DECOY proves it load-bearing (index-only, no fetch); the batch bar only exists while the set is non-empty
    "tests/test_batch_fav_jsdom.mjs",   # 2026-11-16 批量收藏行为锁: multisel 多选 -> batch bar grows the fav button (data-testid=batch-fav); a click POSTs api/saved-image per pick (reuses the single-save endpoint, backend copyfile is idempotent); success -> saved=true + saved_ref=backend ref; the NOT-ok DECOY (gen_f4) proves the fail branch is load-bearing (never flips a failed pick); the set is KEPT after fav (non-destructive/repeatable — opposite of batch-delete drain)
    "tests/test_gallery_import_jsdom.mjs",   # 2026-11-15 添加图片行为锁: 任意文件夹图片 -> 原生选择器 -> FileReader 读成 data URL -> POST api/gallery-import(复制到 data/saved_images/) -> galleryAdd(prompt=文件名/saved/source=import); DECOY bad_* 名 -> 后端 NOT-ok 证明 fail 分支 load-bearing(不入库); 同 ref 经 galleryAdd 二次导入被 url-dedup(不重复); 空选择/多选自洽

    "tests/test_ask_confirm_jsdom.mjs",   # 2026-11-26 确认框升级 askConfirm() 行为锁: jsdom 弹出居中确认框(复用 .st-modal__card 基类 margin:auto) — 确定->true / 取消|Esc|遮罩->false + role=dialog/aria-modal 无障碍 + 确定键 focus; DECOY 并发两框 A取消B确认各自 resolve 证 resolve 绑定 per-call 非 global; A5 锁 deleteMessage 已 async 且走 await askConfirm(原生 confirm 已移除)
    "tests/test_dedupe_tool_results.mjs",   # 2026-12-01 CREMATOR-style layer-1 dedupe: apiMessages folds byte-identical repeated tool RESULTS (same tool+same args+same bytes -> later copy folded, first kept) so the prompt-cache prefix stays intact; load-bearing + decoy jsdom gates (different bytes / different args / small body NOT folded) + tool-message-pairing + wiring lock.
    "tests/test_seal_fruitless.mjs",   # 2026-12-01 CREMATOR-style layer-2 seal: apiMessages folds the INTERIOR of a run of consecutive zero-hit search/recall/grep results into a one-line "0 hits" receipt (first+last kept), governed by the same dedupeOn switch; load-bearing + decoy jsdom gates (single miss / run broken by a hit / non-search tool NOT sealed) + pairing + wiring lock.
    "tests/test_stale_tool_results.mjs",   # 2026-12-08 CREMATOR layer-4 消陈: 已消费旧工具结果(owner 后续有新 assistant 发言)+超阈(默认1024B)的大结果折叠成 ledger 指针;锁 S1-S7 含 master-switch/bar/reversible 反向差分(补齐只压字节相同重复的缺口,本次43K全是不同参数工具调用)
    "tests/test_fold_ledger_jsdom.mjs",   # 2026-12-01 CREMATOR layer-3 producer leg: dedupe/seal sink collects the ORIGINAL folded body + stable ledgerKey id (back-compat no-sink still folds), parkFoldLedger POSTs api/ledger once per UNIQUE id fire-and-forget (no-op when switch off / empty), receipt embeds ledger#id; jsdom runtime gate + determinism.
    "tests/test_ledger_mgr_jsdom.mjs",   # 2026-12-01 CREMATOR layer-3 CONSUMER panel: renderLedgerManager lists ledger newest-first + view(GET ?id= tail-wins, reveals ORIGINAL) + copy(pre-fold body to clipboard, the reversibility affordance); empty-state; loadDrawer-hook decoy + index.html no-inline-onclick lock; jsdom.
    "tests/test_ledger_e2e_restore_jsdom.mjs",   # 2026-12-01 CREMATOR layer-3 E2E: stitches the BACKEND fold-ledger contract (append-only JSONL + tail-wins lookup, mirroring _api_ledger/_ledger_find) to the CONSUMER panel via a real on-disk JSONL where ONE id is appended twice (re-fold shape); the fetch stub replays tail-wins so "view original" must reveal the NEWEST body while the older same-id line stays on disk; E5 head-wins decoy flips the lookup to prove tail-wins is load-bearing FOR THE PANEL (not just the API), closing the seam between the per-leg gates. jsdom.
    "tests/test_cremator_badge_jsdom.mjs",   # 2026-12-02 方案A 上下文面板常驻「🔥 惜字炉已省 X（≈Y tokens）」徽标行为锁：jsdom 真 boot 全 app.js — T1 index.html 出厂 hidden；T2 账本空时诚实显示 0(tone=muted、文案含 saved 0 B / 0 tokens，绝不隐藏)；T3 有省量时 tone=success + 可读大小(10.0 KB)；T4 load-bearing 差分(neuter const cr=$("ins-cremator") -> null 后徽标永不显，证 renderInspector 填充块承重)；T5 轮询用 api/ledger?n=1 且 refreshCrematorBadge 自身只读不 POST。
    "tests/test_ins_cremator_dual_jsdom.mjs",   # 2026-12-09 双口径徽标契约: 主读数=本会话已省(新对话自然0), 历史累计降为 span.cremator-hist 次要小字含「非当前占用」; R1-R5 grab-closure 锁生产渲染段原文
    "tests/test_mcp_reload_jsdom.mjs",   # 2026-11 reload MCP subprocesses = child-level endpoint api/servers/reload (NOT a whole-gateway restart); jsdom real-boot: T1 static endpoint lock + decoy restart flip, T2 confirm->POST child endpoint + refresh MCP list + NO navigation, T3 fail no navigation/no restart fallback, T4 cancel sends no reload
    "tests/test_preview_ui_lock.mjs",   # 2026-11-14 preview A+B lock: ASCII detour for CJK ROOT, poll preview_ready gate, placeholder card css, n-alias str-only, in-place fig upgrade (single mount); pure static scan so it runs in QUICK
    "tests/test_preview_png_complete.py",   # 2026-11-27 preview half-write gate: sd-cli --preview rewrites the SAME png every step non-atomically; isfile alone served a HALF-written frame the browser decoded as a torn/blank image = the reported "preview flickers/overlaps while generating". Fix: backend _png_is_complete() gates preview_ready on the trailing IEND chunk; differential lock no-IEND=False / with-IEND=True proves the IEND check is load-bearing, and the 8B PNG-signature remnant observed in data/generated/images is rejected as not-complete.
    "tests/test_gen_png_complete.py",   # 2026-11-27 gen-persist gate: _gen_local copyfile(pngp,dest) must now verify dest is a fully-written PNG (IEND trailer) BEFORE registering it into the gallery -- an occasional 8B PNG-signature remnant (\x89PNG magic, zero chunks), if persisted, becomes a permanent broken-image entry. monkeypatch differential: a COMPLETE png lands 1 file / no raise; an 8B remnant RAISES and leaves 0 gen_ files (the bad dest is removed). C3 locks _png_is_complete judging the 8B remnant False as the single load-bearing pivot that makes the corrupt case bite.
    "tests/test_i2i_sigmas.py",   # 2026-11-27 img2img denoise gate (Plan A+B): Qwen-Image-2.1-Turbo FLOW mode leaves the truncated sigma table ending at a NON-zero sigma -> residual high-freq grain. i2i_sigmas/i2i_hires_sigmas build a strength-scaled sigma table that ENDS AT 0; cmd assembly injects --sigmas (img2img main pass) + --hires-sigmas (hires pass) for img2img/edit only. Differential locks: img2img/edit carry --sigmas&--hires-sigmas ending in 0; txt2img carries neither; pure fns strictly decreasing tail-0 + strength<=0/steps<2 -> None.
    "tests/test_form_modal_close.mjs",   # 2026-11-22 FORM-MODAL-CLOSE convention lock: the model manage/add/edit modals all reuse #model-modal, whose .st-modal is a fixed inset:0 backdrop, so the old `if (e.target === $("model-modal")) closeModelModal()` backdrop-close dropped an in-progress form on any stray click outside the card. Removed; close = explicit (close-button/done) + Esc, matching edit-modal/img-modal/sched-modal keyboard parity. Pure static scan so it runs in QUICK; load-bearing decoys (re-adding the backdrop close flips lock #1 red, mutating the Escape key flips lock #2 red) + a viewer-parity check keeps img-modal backdrop-close (the rule targets FORM modals, not all backdrops).
    "tests/test_sched_task_autosize.mjs",   # 2026-11-30 sched-task autosize static lock: #sched-task must be a growing <textarea> (index.html), carry an internal 40vh scroll window (app.css min/max-height + overflow-y:auto + overflow-x pin), be bound to autosize() on input+compositionend (CJK IME) and pre-grow on open (app.js); 3 load-bearing decoys (strip textarea/IME/overflow -> flip the matching lock red).


    "tests/test_stream_intel.mjs",

    "tests/test_paste_contract.mjs",   # 2026-10-24: paste/mixed-image helpers must be DEFINED and RUN (locks the "only a call site, no definition" ReferenceError bug)
    "tests/test_schedule_contract.mjs",   # 2026-11: schedule management window (plan B) -- locks the loadSchedule startup-race fix + the single-entry render path + the edit/update helpers (must be DEFINED and RUN)
    "tests/test_schedule_autorefresh.mjs",   # 2026-11: agent-tool schedule edit -> auto-refresh panel (A+B): POLL_MS/focus/visibilitychange loadSchedule + SSE schedule-changed; static + jsdom behaviour locks
    "tests/test_sched_show_label_jsdom.mjs",   # 2026-12-01 schedule list trigger/next display localization: schedShowLabel() renders backend English tokens (daily_at/weekly_at/today/tmr/...) into Chinese only when i18n.lang==zh; en UI returns raw token (load-bearing zh guard); unknown/malformed token falls back to raw; weekly weekday mapped 0=Sun..6=Sat. jsdom + static wiring locks.
    "tests/test_session_stream.mjs",   # 2026-11-11: session_stream 方案A 拼接纯函数 assembleStreamBubbles — multiple seq chunks -> ONE bubble in seq order, done from LAST, multi-session stays separate; static lock DEFINES+CALLS + jsdom behaviour.
    "tests/test_session_stream_b1.py",  # B1 offline diff: broadcaster fan-out+full-skip+unsubscribe, llm_client on_delta callback (content-only, differential no-cb), planner passthrough

    "tests/test_inline_flow.mjs",   # 2026-10-31: mixed text+image bubble keeps the typed layout (inlineFlow: single line in -> one line out)

        "tests/test_hr_regex_semantics.mjs",   # 2026-11: hr regex semantics baseline -- legal three-char hrs match; NOT ReDoS (sub-ms, no blow-up); "-----" FALSE is by-design ([\s\1] octal, not backref). Locks against a future false-ReDoS edit.

    "tests/test_memory_card_title.mjs",   # 2026-10-24: memory-card rows via .kb-source__name must carry title= so the single-line-ellipsis hover reveals the full text (esc is the necessity - differential double-probe)
    "tests/test_a1_handline_move_jsdom.mjs",   # 2026-12 A1: hand-typed memory entries render line-by-line with a cross-scope [data-a1-move] button wired to moveMemoryEntry; jsdom asserts one button per row (workspace->global, global->workspace), empty file->0, and a no-workspace decoy proves the dest-scope gate is load-bearing
    "tests/test_move_entry_robust_jsdom.mjs",   # 2026-12 robust two-phase move: moveMemoryEntry writes destination FIRST then removes source, rolls back the destination if source-removal fails (never strands or duplicates a line); audit mirror is best-effort and cannot undo a successful store move; jsdom asserts the happy path, the rollback decoy, idempotency, and audit-failure tolerance
    "tests/test_dedup_guards_jsdom.mjs",   # 2026-12 dedup guards: lock the two de-dup defenses (mergeMemoryInto filter !lines.includes @5536 + moveMemoryEntry pre-write !dstLines.includes @5993) so a refactor cannot silently drop a dedup check; jsdom asserts an already-present line never re-appended / never grows its count, an absent line still appends once, and promoting an already-present line into the destination does not duplicate it

    "tests/test_group_card_jsdom.mjs",   # 2026-11-22: group spec card real-boot differential (no group -> card hidden; with group -> visible + Save posts the groupDir RULES.md path + read-back equals it)

    "tests/test_group_name_display_lock.mjs",   # 2026-11-23: static lock - built-in group names must render through groupDisplayName (value stays the real id); ws-group is a real <select> not a datalist; decoy-diff proves each assertion load-bearing

    "tests/test_sidebar_tree.mjs",

    "tests/test_sidebar_menu_scroll.mjs",   # 2026-11-23: sidebar right-click/"..." menu must survive a streaming CHAT auto-scroll (was: document-wide capture scroll listener closed it mid-answer); only the sidebar list scroll / outside-click / Esc close it

    "tests/test_switch_busy.mjs",

    "tests/test_switch_busy_e2e.mjs",

    "tests/test_hidden_paint.mjs",   # 2026-11-03 gate A: hidden-page compensating paint, single-variable differential (only document.hidden differs)

    "tests/test_switchback_paint.mjs",   # 2026-11-03 gate B: switch-back immediate paint (viewed-away negative vs on-screen positive)

    "tests/test_think_dedupe.mjs",   # 2026-11-04 gate B: paintThink routes through dedupeThink (>=3 identical lines fold, <3 verbatim, differential)

    "tests/test_edit_resend.mjs",
    "tests/test_edit_resend_stale.mjs",   # 2026-11-13 ROOT-CAUSE: editResend read messages[i].text off undefined -> unhandledrejection. confirmEdit is async and awaits the modal paste gate AFTER snapshotting the edit index; a branch switch / undo shortens messages during that await, so by the time editResend runs messages[i] is gone. Guard bails with a toast instead of reading .text off undefined. jsdom differential: occupy the paste gate, shorten messages past the snapshot, release -> NO rejection + resend CANCELLED; remove the guard and the crash returns (test turns red).
    "tests/test_edit_open_no_abort.mjs",   # 2026-12 PLAN-A edit-modal-abort lock: openEditModal used to call `if (busy) abortStream()` on OPEN, so clicking edit then close/cancel/Esc killed an in-flight generation with no way back. Removed the premature abort (editResend already aborts at its own line before truncating + re-streaming, which is also how "editing the currently-generating round" drops the half-baked tokens and regenerates from scratch). jsdom differential: OPEN/CLOSE leave signal.aborted=false + busy intact, only editResend sets aborted=true and its completion payload ends on the EDITED prompt with the old reply dropped; S1/S2 strip comments and lock openEditModal has NO abortStream() call / editResend still has one.
    "tests/test_debug_getter_call.mjs",   # 2026-11-13 ROOT-CAUSE: `d.current is not a function` (window.onerror via live-timer sync renderDebug). __strataDebug.current is a GETTER returning the capture OBJECT, but renderDebug + buildDebugEvidence invoked it as d.current() -> a truthy non-function object invoked as a call. Fix reads it as a property (d.current). jsdom differential: arm a live capture, run renderDebug, assert it renders the live line WITHOUT throwing; revert the call sites to d.current() and the exact TypeError returns (test turns red).

    "tests/test_edit_modal_images.mjs",     # 2026-10-24: edit-modal scope parametrization (dim2 image -> multimodal part) + hard-delete now undoable (dim3 differential)

"tests/test_edit_modal_e2e.mjs",   # 2026-10-29: edit-modal E2E - paste image+type, delete-last-image, request side all agree after hard-delete+regenerate (locks editResend empty-list = real-delete-intent)

    "tests/test_steps_fold.mjs",        # 2026-10-20: 执行过程折叠（工具回合收纳中间段，结束自动折叠）
    "tests/test_debug_section_collapse.mjs",   # 2026-11-22: 调试页卡片折叠持久化（默认折叠+记忆页展开差分+点击写strata.memCollapse+重启存活，端到端真实点击）
    "tests/test_card_fold_settings.mjs",   # 2026-11-24: 调试/记忆页卡片默认折叠双开关(settings.debugFold默认true/settings.memFold默认false)可控性——四象限+单变量差分(load-bearing)+跨隔离(各开关只动自己的卡)+用户手动toggle优先于开关；补 section_collapse 留下的开关可控性缺口

    "tests/test_think_segments.mjs",

    "tests/test_think_latest_open.mjs",

    "tests/test_stop_notice.mjs",

    "tests/test_turn_stats.mjs",
    "tests/test_footer_progressive_seed.mjs",   # 2026-11 plan-A: the streaming footer progressively lights send-time-known data (above all the SEED, written in send(), not a usage chunk). Static locks skeleton stat--seed span + own _seedSig anti-flicker + honest hidden-until-seed guard; jsdom differential flips ONE variable (does m.seed exist?): present -> lit with the number, absent -> stays hidden. Round-chip single-variable flip proves it still works.

    "tests/test_auto_resume.mjs",

        "tests/test_autoresume_lanes.mjs",   # 2026-11-XX: auto-resume lane gate -- A main stop reads settings.autoresumeMax (not hardcoded), B empty_round gets its own separate budget, C i18n keys both lang; extract-source differential proves load-bearing.
        "tests/test_contention_lane.mjs",   # 2026-11-30 Plan A: contention notice auto-resumes via COMPACT (NOT the immediate send chain); L3 decoy proves the gate-pass !isContention is load-bearing
        "tests/test_autocompact_retry.mjs",   # 2026-12 Plan A: auto-compact trigger uses max(per-session, engine-real) occupancy; engine-real-full fires even at 15% per-session, wild >2x window reading neutered

        "tests/test_early_done_lane.mjs",   # 2026-11: early-done lane gate (A+B) -- a closing line while the model's OWN checklist still has UNCHECKED boxes is premature, not done; new fourth lane with its own counter+budget, never borrows the main chain. Load-bearing single-variable differential (box-count flips output) + B self-check hard-constraint in BOTH langs + resume.stopped.early key both langs; extract-source anti-drift.
        "tests/test_early_done_narration.mjs",   # 2026-11-27 early-done NARRATION sub-lane gate: a turn that ENDS by only PROMISING the next step ("...现在开始写 X" then EOS, no tool call, NO plan fence) was caught by NO lane (plan lane needs openPlan>0; the others need truncated/notice), so the human had to click 继续. The front replica looksLikeNarration (token-aligned with the backend looks_like_narration in toolcall_parse.py) lets the early lane carry it even at openPlan===0, reusing the SAME tiny EARLY_DONE_CAP budget. new Function runs the REAL helper (T1-T6 shape classify) + T7 single-source token-drift lock against the backend _NARRATE_RE/_DONE_RE + T8 three load-bearing decoys (你 guard / 400 cap / verb test) + T9 static wiring; the D2 runtime differential added to test_early_done_lane proves the sub-lane (not main/empty/plan) is what carries a no-plan dangling close.
        "tests/test_browse_file_pick_jsdom.mjs",   # 2026-11-27 A1+B1 browse-a-.gguf gate: splices the REAL browseInto/closeBrowser (ext stored/reset) + locks the 4 model browse buttons pass ".gguf", the file-row data-file fill, and the B1 else-if(!isGguf) correction branch
        "tests/test_scan_autofill.mjs",   # 2026-11-27 plan-A scan-folder AUTO-FILL gate: EXTRACT the REAL window.scanImageModels from app.js (anti-drift) + stub document/fetch/headers/t/toast, drive role-correct fill. T1 all-empty -> each role field filled with cand[0], exe untouched (no cross-role fallback); T2 LOAD-BEARING a hand-set field is NEVER clobbered (only-fill-blank guard) + T2-decoy proves a blind fill WOULD clobber; T3 role-exact (no candidate mis-assigned across fields); T4 zero files -> scan-empty early return, no field touched.
        "tests/test_scan_role_header.py",   # 2026-11-27 plan-A scan role-guess reads the model HEADER (not the filename): the LLM trunk is named 编码器/...Abliterated (no "llm" token) so filename-guessing mislabelled it diffusion and the LLM field never filled a concrete .gguf. The gate replicates _scan_model_role and drives it over SYNTHETIC GGUF/safetensors byte fixtures (the shapes recon found on disk): A1 LLM trunk arch=qwen3vl->llm, mmproj arch=clip/type=mmproj->llm_vision, GGUF n_kv=0 bare weights->diffusion_model, safetensors modelspec=...vae->vae; A2 five load-bearing decoys (arch/n_kv/spec flips each change the role); A3 anti-drift grep of the shipped http_server.py for the header markers + that the old filename-only role block is gone.
        "tests/test_model_dot_norm.mjs",   # 2026-11-27 modelDot name-normalisation gate (A): EXTRACT the REAL modelCompareKey/modelOnline/modelDot from app.js (anti-drift) + inject modelsDoc/endpointKey, drive a differential. T1 LOAD-BEARING a ".strata" decoration suffix no longer reads a FALSE amber mismatch when the entry names the engine's own loaded weights + T1-decoy proves a verbatim compare WOULD mismatch (so modelCompareKey is load-bearing); T2 an actually-different weight still reads honest AMBER; T3 no greedy after-dot strip (qwen3.8 stays intact, qwen3 != qwen3.8-flash); T4 the explicit base_url same-port branch is normalised too; T5 a different endpoint is on regardless of name.
        "tests/test_autoresume_floor.mjs",   # 2026-11 plan-A: main-chain auto-resume must not fuse-and-hand-back after only a couple of resumes due to a stray TOO-SMALL drawer value (the root cause of the reported "ran 2 then handed back"). Added AUTO_RESUME_FLOOR=12; runtime cap and SAVE source both honour it -- below-floor falls back to the default, a manual raise at/above the floor still wins. Load-bearing single-variable differential: dirty 2 -> cap 24, right-at-floor 12 honoured, above-floor 30 honoured.

    "tests/test_auto_memory.mjs",
    "tests/test_autorules_dynamic.mjs",   # DYNAMIC gate: default-ON rules direct-write no-draft + switch-off->draft + decoupled from master
    "tests/test_autorules_i18n_jsdom.mjs",   # 2026-11-11: jsdom behaviour gate — i18n zh-CN renders s-autorules label/hint/DOM + propose end-to-end (default-ON direct-write vs switch-off draft)
    "tests/test_setdefault_button_jsdom.mjs",   # 2026-11-11: jsdom behaviour gate for the new s-setdefault button (confirm -> loadDrawer(DEFAULTS) -> auto-apply writes localStorage; cancel does not write)
    "tests/test_persona_height.mjs",   # 2026-11-30 owner request: s-persona textarea height. rows=5 factory default; personaHeight persists a manual drag into strata.sampling and loadDrawer restores it (0=fall back to rows). jsdom P5-vs-P6 differential proves the saved height only tracks a real drag.
    "tests/test_sampling_default_layer_jsdom.mjs",   # 2026-11-24 方案A双层默认值: s-setdefault 写 sampling+sampling.default、s-reset 回落 sampling.default(缺失回落出厂DEFAULTS)、只刷界面不落盘；L3-vs-L4 差分证「有无 default」load-bearing
    "tests/test_contention_backoff_jsdom.mjs",   # 2026-11-29 shared-KV-pool contention backoff (Plan B): llmSummarize now does exponential 2s/4s/8s (RESIGHT_BACKOFF, MAX_ATTEMPTS=4) instead of one 900ms resend; continueTask backs off 2s before re-issuing on a contention notice (manual path). jsdom differential: backoff ladder 2000/4000/8000 PRESENT for a contention notice, ABSENT for truncated (single variable = notice.code).
    "tests/test_convcache_warn_jsdom.mjs",   # 2026-11-29 shared-KV-pool POOL-FULL soft warning (item 3): renderConvCache shows #cc-warn when parked>=slots (live conversations reach the engine ceiling) and hides it otherwise; jsdom differential on the single variable parked-vs-slots: full->visible(text has the n slots number), under-cap->hidden, enabled=false->hidden, slots=0->hidden (no divide-by-zero / unknown ceiling never warns).
    "tests/test_ctxref_inject_jsdom.mjs",   # 2026-11-29 Plan A cross-task context READ-ONLY injection (same-workspace selected session): #ctx-ref-select lists ONLY the other sessions in the same workspace; picking one stores its id on activeSession().ctxRefId and apiMessages() then injects ONE extra role:"system" digest of that session (truncated to CTX_REF_BUDGET_CHARS, tool rows skipped) WITHOUT mutating the referenced session. jsdom differential on the single variable ctxRefId: armed->exactly one more system block than control, empty->no inject; cross-workspace/self/stale id->"" (gated); change handler writes+persists+label.
    "tests/test_sidebar_visibility_jsdom.mjs",   # 2026-11: per-tab sidebar visibility gear modal + switches (jsdom boot) - DEFAULT hides images/tools, switch takes effect immediately + persists, RESET snaps back to DEFAULTS. Locks the shallow-copy shared-array bug (setSidebarTabVisible now slices a copy so it never mutates DEFAULTS).
    "tests/test_sidevis_sapply_clobber_jsdom.mjs",   # 2026-11: ROOT-CAUSE lock for the spark-push 'sidebar silently all-hidden' bug. s-apply rebuilds the WHOLE settings literal (drops sidebarTabs) -> in-memory settings.sidebarTabs went undefined -> sidebarVisApply read [] -> body.no-sidebar on EVERY tab (reload was the only fix). Fix: sidebarVisApply/renderSidebarSettings read the AUTHORITATIVE strata.sidebar.tabs key via sidebarShowList(). Load-bearing: C-1 proves that with BOTH key+field absent the list is empty (hidden), so the helper is what rescues B-1.

    "tests/test_ws_dragorder_jsdom.mjs",   # 2026-11-21 workspace drag-reorder plan-C: jsdom boot - pinned floats top (wall) + loose bucket bottom (wall) + middle reorderWorkspace splice reorder; static locks (draggable-only-on-non-wall, reorder persists, drop clears indicator before null-check) + behaviour locks with decoys (before-flag load-bearing, self-drop/vanished-target no-ops).

    "tests/test_mem_expand_all.mjs",   # 2026-10-26: A+C landing - memExpandAll real-fn differential (expand reveals loaded body / fold hides all)

    "tests/test_expand_persist.mjs",   # 2026-10-30: expand/collapse persistence (bug-box + memory item-level, static+runtime+differential)

    "tests/test_expand_persist_e2e.mjs",   # 2026-10-30: REAL boot click->localStorage->refresh->restore round trip (the gap the static gate left open)

    "tests/test_nav_tabs_level.mjs",   # 2026-10-30: 8 top-bar tabs + 8 view panels stay same-level siblings with the aria pairing + showTab-whitelist bijection intact (guards future tab additions)

    "tests/test_proposal_card.mjs",

    "tests/test_tool_progress_label.mjs",   # 2026-10-27: tool-card title must be three-state (running/progress = neutral, ok===false = red, ok===true = result) -- locks the live-progress-shown-as-error bug from the screenshot

    "tests/test_zombie_running_finalize.mjs",   # 2026-10-27: a card left running after the turn ends must drop out of the tick scan (finalize drives 1->0); locks the zombie-card permanent-tick/accumulating-seconds bug

    "tests/test_cut_path_finalize.mjs",   # 2026-10-27: an external stream cut routed through catch must REACH finalize (no body early-return) so the zombie is finalized and the tick stops; static-locks entry->finalize has only the tick-callback return

    "tests/test_autosteps.mjs",

    "tests/test_autofix_loop.mjs",   # 2026-10-27: self-evolving fix loop — capture stamps open, push marks fixing, idle driver takes OLDEST open (anti self-feed), verified leaves the box (audit stays JSONL); differential double-probe proven
    "tests/test_autoverify_fix.mjs",   # 2026-11-13 auto-verify: push records pendingFixTs; a GREEN regression test on THIS very turn ejects via markBugVerified (load-bearing). CONTROLS (no-test/red/switch-off) must stay in fixing.
    "tests/test_autoverify_fix_realpage.py",   # 2026-11-13 REAL-browser E2E of the auto-verify-fix loop: real DOM push-button click -> pendingFixTs -> consume -> green-test ejection, via headless Chromium --dump-dom over a temp http doc-root (same doc-root lesson as test_visual_http_render.py). Differential: switch-OFF + no-push-turn controls STAY fixing. Skips if no renderable browser.


    "tests/test_bugbox_merge_stats.mjs",   # 2026-10-28: bug-box signature-merge display + 4-number stats bar + one-shot physical merge (differential double-probe, jsdom runs real renderBugBox)

    "tests/test_recycle_paging.mjs",   # 2026-10-29: recycle bin+audit default 30 rows / load-more +30 with ZERO refetch (data cached in module vars); differential pure-logic, pure-ASCII probes

    "tests/test_recycle_job_model.py",   # 2026-10-30: recycle batch-trash job model (parallel pool, sync<=3 stays sync, cancel only cancels not-yet-started, ledger lock, 404 unknown job); pure-stdlib, deterministic
    "tests/test_pure_modules.py",   # 2026-11-17: unit tests for the nine pure modules split from server.py (wire_codec stream reassembly, net_gate host/origin/key gate, req_args sampling-param validation, req_stats token/timing accounting, ram_guard RAM-budget warnings, gpu_score per-card capability scores, boot_diagnose start-up failure diagnostics, path_locate config/input-to-path resolution, gpu_config the config-GPU list / layer-split decision); pure-stdlib, each behaviour a direct call + a load-bearing differential branch
    "tests/test_config_parse.py",   # 2026-11-18: direct unit tests for the two config-parsers (runtime/config_loader builtin-YAML/JSON scalar+flow+nested-map+seq, and serve/runconfig per-key check()/value_of across three storage shapes/atomic apply/view/save-.bak round-trip); pure-stdlib, each a direct call + load-bearing boundary. Locks silent config-typo boundaries an e2e would not catch.
    "tests/test_project_root_release_form.py",   # 2026-11-21 ROOT-CAUSE windows step11 (run 44740904755): project_root must judge the RUNNING exe-dir BEFORE the source src. A Nuitka artifact's __file__ is frozen to a marker-bearing CI checkout carrying the dev config (absolute venv paths); if src were judged first the artifact loads that wrong config -> every MCP server command points at a nonexistent python.exe -> WinError 2 -> "no MCP server tools". Locks: artifact form returns the dist (NOT the checkout), source form byte-for-byte unchanged, only-web marker recognized via exe, no-marker deterministic fallback, and the src-first OLD order as the load-bearing differential. Pure-stdlib, direct project_root calls.
    "tests/test_install_portable_paths.py",   # 2026-11 fresh-clone install-portability: rewrite_mcp_install_paths() re-roots command/args/cwd + install env (FS_ROOT/FS_ALLOW_FILE) onto THIS install so a repo checked out to any path starts all 8 servers; T1 synthetic + T2 the REAL git-HEAD config re-rooted onto a fake root (zero stale Nebula-agent refs) + T3 static locks that the double-click launcher derives WATCHDOG from %~dp0 (not a drive path) and PREVIEWS_ASCII / _restart_8099*.ps1 use USERPROFILE not the dev-box user dir; each a load-bearing differential. Pure stdlib, direct calls + git show HEAD blob.
    "tests/test_setup_backup_lock.py",   # 2026-11-23 setup_env backup/allowlist lock: backup_once is one-shot (re-run never clobbers the original .bak, load-bearing dropping the exists-guard); the step-3 rewrite flow keeps a .bak of the shipped stale config then re-roots the live file (FS_ALLOW untouched); reset_fs_allowed_roots collapses a stale allowlist to this machine's live roots + install root, honours --keep (no rewrite), and is idempotent on a 2nd pass. Pure stdlib, direct calls on synthetic temp files.
    "tests/test_migrate_paths.py",   # 2026-12 one-click migration lock: setup_env.rewrite_app_memory_text re-points app.js GLOBAL_ROOT+PROJECT_MEMORY off the stale export-box root onto the new install root (inferred from the GLOBAL_ROOT literal, never hardcoded) touching ONLY those two const lines, byte-preserving CRLF, idempotent; migrate_export.collect() carries the gitignored-irreplaceable state (.Nebula-memory/experience.md, config/models.json, the un-rebuildable data/semantic.db) into one top-level folder while dropping node_modules/.venv/logs/dist + every *.bak/tools/_*/*_report.txt (load-bearing: dropping a guard flips the IN/NOT-IN assertion). Pure stdlib, synthetic + REAL-repo collect().
    "tests/test_migrate_progress.py",   # 2026-12 migration UX lock: _fmt_mb renders MB; _draw_bar is BYTES-driven (a 1-byte/60MB near-final file count still reads 0% = the load-bearing byte-basis differential, the 60MB semantic.db is the bulk), repaints via \r when interactive and writes NOTHING to stdout when piped (piped-safe); _interactive gates the popup on a real tty + NEBULA_MIGRATE_NO_GUI opt-out (a non-tty stdin/agent shell/CI never blocks on a modal nobody clicks); _osascript joins a multi-line body with ` & linefeed & ` (an in-string raw newline would crash every macOS popup). Pure stdlib, synthetic + monkeypatched ttys.
    "tests/test_setup_bat_download.py",   # 2026-11-24 download-state anti-crash gate: extract setup.bat from git show HEAD blob (= verbatim bytes a ZIP/clone lands, *.bat -text => no EOL transform), assert pure CRLF + run it under cmd with NO "unexpected at this time" + reaches "[done] setup complete" + RC=0; T4 decoy re-inserts the bare paren in the inner echo (the real cmd if-block-terminator bug) and MUST reproduce the crash -> load-bearing differential. Setup_env.py absent from the temp dir so it short-circuits fast (<1s); crash is at cmd PARSE time, before setup_env is even invoked.
    "tests/test_setup_sh_download.py",   # 2026-11-24 symmetric sibling of test_setup_bat_download: download-state lock for the POSIX launcher -- reads `git show HEAD:setup.sh` (= LF-forcing blob, what a ZIP/clone lands), asserts pure LF + shebang == "#!/usr/bin/env bash" (a CRLF shebang -> bash bad interpreter; the repo pins *.sh text eol=lf for this); STATIC not end-to-end because the gate host has no bash; T3 decoy injects a CRLF shebang and MUST be rejected -> load-bearing. Pure stdlib, <1s.
    "tests/test_sh_exec_bits.py",   # 2026-11-26 download-state exec-bit lock, SCOPE-EVOLVED to ALL first-party .sh: git ls-files -s *.sh lists every tracked .sh mode (= what a clone/ZIP preserves); filter out vendored node_modules/ (upstream owns their exec bits), assert every REMAINING first-party .sh carries 100755 so a downloaded repo double-clicks / runs on Linux (catches a new .sh that forgets chmod +x -- e.g. build_modules.sh was 100644 until this change). Presence guard keeps the launcher chain (星云白泽.sh/setup.sh/...) so an empty scan cannot false-green; two decoys (100644 exec-bit rejection + node_modules-excluded) prove it load-bearing. Static (reads index/HEAD), pure stdlib, <1s.
    "tests/test_self_command_release_form.py",   # 2026-11-21 ROOT-CAUSE 4a WinError 2 (run 44780930155): the executor's own "resolve diag" showed @SELF expanding to <dist>\python.exe with exe_exists=False -- a Nuitka-EMULATED name, because in a standalone build sys.executable is emulated and no such file exists, while the program really on disk is gateway.exe. All nine .pyd were present and the shipped config verified GREEN in @SELF/@ROOT form, so this is the THIRD distinct root cause of the same "no MCP server tools" symptom (after the frozen-ROOT one and the abi-tag one) -- do not conflate them. self_command() now resolves @SELF to a program that EXISTS (falls back to the entry next to the emulated name, same-stem first, then gateway(.exe)), and the bare "python" alias uses it too. Locks: compiled form -> gateway.exe, source form byte-for-byte unchanged, renamed entry via same stem, honest verbatim return when nothing exists, the OLD "@SELF=sys.executable" rule as the load-bearing DIFFERENTIAL, and both call sites wired. Pure stdlib: the compiled shape is produced by passing the parameters a build would compute.
    "tests/test_resolve_servers_enabled.py",   # 2026-12-08 the resolve_servers "enabled":false opt-out filter (the owner-approved on-demand loading of management/config servers via the /servers reload path): locks enabled:false drops an entry, an absent field is kept (opt-in only, backward compatible, default never silently hides a tool), enabled:true is kept, a non-dict value is never treated as disabled and never raises, and the E1-vs-E2 single-field DIFFERENTIAL proves the predicate is load-bearing. Pure stdlib, fully offline (resolve_servers only assembles the mapping).
    "tests/test_per_skill_toggle.py",   # 2026-12 the per-server / per-skill ENABLE switch (feature layer above the resolve-servers filter): locks registry._describe normalising a real boolean enabled (absent/True=>on, explicit false=>off), registry_server._server_summary forwarding it (a field-reassembly whitelist that otherwise DROPS it -> the classic persisted-field-never-reaches-the-render break), the atomic single-field write preserving every other entry field incl. the _skill tag, re-enable=CLEARING the field, idempotence, and an honest not_found for a typo/uninstalled skill; with single-field DIFFERENTIALS proving each branch load-bearing. Binds the REAL methods on throwaway stubs, so it exercises production code. Pure stdlib, offline.
    "tests/test_per_skill_toggle_jsdom.mjs",   # 2026-12 the Tools-tab front-end wiring of that switch: boots the real admin.js (outside-only, mocked mcp/call + REST toggle), drives loadAdmin -> render -> select a DISABLED server -> assert the enable action + data-on=0 is shown (the backend flag is what distinguishes off from on), clicks it and asserts exactly one POST api/servers/toggle with {name, enabled:true}, the switch flipping to disable after the re-pull, and a success notice; DECOY: with the backend flag suppressed, the off- and on-entries render an identical data-on -> the flag is the only signal. jsdom, quick.
    "tests/test_stdio_utf8_pin.py",   # 2026-11-21 ROOT-CAUSE the 4a smoke's NEXT layer (run 44829615496, windows): after @SELF was fixed the gateway really started, then died inside run_server with UnicodeEncodeError 'charmap' codec can't encode \u2192 -- its OWN stdout/stderr were the one stream nobody pinned (executor.py pins the MCP wire, which is why nine Chinese-speaking servers never tripped it), and a redirected CI log pipe has no console so CPython picked cp1252. pin_stdio_utf8() re-pins both streams to utf-8 with errors="replace" as the FIRST thing in main(), before argparse. Locks: a narrow-codec pipe reproduces the raise (control), the pin makes U+2192 land as real UTF-8 bytes, errors="replace" absorbs a lone surrogate that a strict writer rejects, an explicit PYTHONIOENCODING is honoured (with the clearing-the-knob differential proving that branch is real), an unconfigurable stream is reported not swallowed, and the main() wiring precedes argparse. Pure stdlib: the CI pipe is a file-backed TextIOWrapper.
    "tests/test_css_no_line_comments.py",   # 2026-11-21 ROOT-CAUSE (measured on the running 8099 build before the fix): app.css:575 ended in `// perf: off-screen rows skip layout/paint`. CSS has NO line-comment syntax, so the stray `//` token was parsed into the NEXT rule's prelude and swallowed the following selector -- getComputedStyle of .debug-bug__verdict read bg=rgba(0,0,0,0) pad=0px (probe title VERDICT-UNSTYLED); rewriting it as /* */ gave pad=6px with the amber background applied. One character in a trailing comment cost an element its entire style. Locks: no `//` comment in serve/web/*.css nor in any inline <style> block; the built-in DIFFERENTIAL reports the exact shipped defect text and passes the rewritten /* */ shape; and the exemptions are justified by shapes that exist in the corpus -- url(https://) schemes, protocol-relative url(//cdn/), and a literal "//" quoted inside a comment body (app.css:576 does exactly that, so scanning comment bodies would be red against the fix); comment bodies are BLANKED not deleted, so reported line numbers stay exact. Pure stdlib, reads shipped files only.
    "tests/test_css_scroll_x_lock.py",   # 2026-11 CSS-CROSS-AXIS lock: a vertical scroller that sets overflow-y:auto/scroll must also pin overflow-x -- CSS computes the other axis from visible to auto, so the message area's `.chat-scroll` (overflow-y:auto, no overflow-x) sprouted a stray horizontal scrollbar above the composer on any transient wide content (image/SVG/code mid-paint); the fix pins overflow-x:hidden and the real horizontal scrollers (.st-code pre, .table-wrap) own their own axis so nothing that legitimately scrolls sideways is truncated. Extended the same pass to every latent sibling (.view--scroll, .st-sidebar__list, .st-inspector, .st-modal__card, admin/seed/schedule/arc lists). jsdom/sim cannot observe a scrollbar (no CSS layout), so this is a pure static lock over shipped serve/web/*.css: G1 no vertical scroller leaves overflow-x undeclared, G3 all 14 pinned containers exist AND still declare it (a rename/refactor drops it -> red), G4 DIFFERENTIAL strips .chat-scroll's overflow-x and both G1+G3 must flip, G5 the one-axis strips/tables (.st-header .st-tabs, .img-gallery__grid--strip, .table-wrap[.all]) are documented EXEMPTIONS (intentional single-axis, not flagged) while a NEW unpinned vertical scroller IS caught. Pure stdlib, reads shipped files only.
    "tests/test_ce_input_overflow_lock.py",   # 2026-11-28 EDIT-MODAL SCROLL static lock: the shared contenteditable body .ce-input must carry an unscoped overflow window (overflow-y:auto + an overflow-x pin) so #edit-area (class="st-textarea ce-input", NOT wrapped in .st-composer, height clamped by autosize to innerHeight*0.4) can actually SCROLL its overflowing edited text instead of painting it below the card edge as default `visible` overflow ("cannot view full content after editing"). The composer keeps the higher-specificity `.st-composer .ce-input` rule unchanged (no behaviour change). C1 an exact-.ce-input block scrolls, C2 the composer rule is still pinned, C3 DIFFERENTIAL strips the overflow-x pin from the unscoped block -> C1 flips red (load-bearing) with C3 control on the un-mutated file. jsdom/sim cannot compute CSS so this is a pure static lock over shipped app.css; it checks "SOME exact .ce-input block scrolls" on purpose (the sibling test_css_scroll_x_lock.py REQUIRED/find_block binds to the FIRST exact match = the plain base block, so reusing it would false-red).
    "tests/test_recycle_url_mapping.py",   # 2026-11-15b ROOT-CAUSE: the gallery trash spliced workspace+url and the Nebula-agent/ segment was missing -> f.exists() false -> silent skip ("勾选项不起作用"). Fix: url shapes (/data/generated/images/, /data/saved_images/) resolve against the INSTALL ROOT via _recycle_resolve; workspace stays the ledger home. Pure-stdlib deterministic lock
    "tests/test_recycle_xplat_dispatch.py",   # 2026-11-20 xplat v2: POSIX recycle dispatch (no send2trash -> physical MOVE into .Nebula-recycle; present -> send2trash; win32 -> COM unchanged). Locks the cross-platform branch in _recycle_send_to_bin + byte-identical helpers in server.py/http_server.py (anti-drift). Pure-stdlib deterministic
    "tests/test_watchdog_xplat_dispatch.py",   # 2026-11-21 xplat: gw_watchdog POSIX branch differential lock (pure stdlib, monkeypatch sys.platform/subprocess.run/fcntl). W1 platform dispatch -> pgrep not powershell (load-bearing) / W2 pgrep tri-state rc0->int list,rc1->[],rc>=2->None / W3 single-instance guard / W4 flock. Registered so the xplat dispatch is in the regression net.
    "tests/test_secret_scan.py",   # 2026-11-22 security: locks the secret_scan gate criteria (gitleaks-style, pure stdlib, no external binary) so "did a real token leak into the public repo" stays a load-bearing differential, not a hand-audit. S1 real GH classic/fine-grained PAT + S5 AWS/OpenAI/HF forms MUST be caught; S2 placeholders (<TOKEN>/ghp_xxxx/star-redacted) + S3 varnames (GITHUB_TOKEN/x-access-token/Bearer/--token-file/tokens-new link) MUST be ignored; S4 gitignored .Nebula-secrets/.env paths skipped; S6 scan roots at git top-level and self-boot over the real repo is 0-findings. Same source of truth as .github/workflows/secret-scan.yml (the push/CI gate).
    "tests/test_fingerprint_scan.py",   # 2026-12-08 (this change): promote fingerprint_scan to a regression gate (user ratified, above its default tool-only stance). run_checks() is the pure predicate reused as single source of truth. S1 paired / S2 single-variable drop-from-fingerprint-set=>orphan / S3 LICENSE-exempt / S4 reverse fingerprint-without-SPDX / S5 real-repo self-boot / S6 test-file-self-pair (item3 dogfood). Test file carries SPDX+NB-APPLAYER..FS01 so stays paired once tracked (pre-commit S5/S6 SKIP). Pure stdlib, <1s.
    "tests/test_cla_gate.py",   # 2026-12-08 legal: locks the cla_gate predicate (un-signed author -> RED, rostered/owner -> GREEN); mirrors secret_scan 3-file structure
    "tests/test_disclaimer_parity.py",  # 2026-12-02 legal: locks the disclaimer gate criteria (zh/en number-section symmetry + top-bar cross-links + README entry pointers), pure stdlib; each criterion proven load-bearing by single-variable differential (drop a section / break a link / blank one file -> RED), self-boot over the real repo green.

    "tests/test_ledger_tag_parity.py",  # 2026-11-26 ledger-gate differential: locks ledger_tag_parity criteria (registered-day letter continuity + tag-deref match + zh/en set parity) as a load-bearing differential, not a hand-audit. S1 missing-letter gap (-e class) MUST red, S2 filled MUST green; S3 deref mismatch MUST red (zh+en each report once); S4 deleted/superseded tag (ledger row but absent from git) MUST NOT false-red; S5 zh/en set mismatch MUST red, S6 parity MUST green; S7 a date the ledger never registers is skipped (no false-red over the ~71 historical tags); S8 self-boot over the real repo is 0 findings (ALL GREEN). Same source of truth as .github/workflows/ledger-tag.yml (the push/CI gate).
    "tests/test_ledger_speedview_pointer.py",  # 2026-12-02 speedview-pointer gate (pairs with ledger_tag_parity as the 2nd prong of the dual-prong drift lock): asserts the zh and en "current latest rollback point" overview pointer lines agree AND point to the newest letter on the live chain. S1 agree+newest MUST green; S2 zh/en disagree MUST red (P1); S3 agree-but-lagging-behind-newest MUST red (P2); S4 both speedview lines missing MUST red (guard); S5 self-boot over the real repo is 0 findings (ALL GREEN).
    "tests/test_recycle_sel_size.mjs",   # 2026-10-30: select-size line (data-size carry, KB/MB adaptive, " . " separator, three-state selall, selall-click refreshes count+size); differential pure-logic, pure-ASCII probes
    "tests/test_recycle_fetch_guard.mjs",   # 2026-11-13 ROOT-CAUSE: renderRecycle/Bin/Audit had NO try/catch around `await fetch("api/recycle")`; a network blip rejects -> floating rejected promise -> global unhandledrejection. Fix adds per-function try/catch (placeholder / keep-last-data no-op). Load-bearing single-variable differential: FIX realm -> 0 escape, CONTROL realm (guard stripped) -> >=1 escape. Capture at the node process layer (jsdom does not dispatch unhandledrejection for a plain floating promise). Real app.js jsdom-boot.

    "tests/test_card_guard_no_autodrive.mjs",   # 2026-10-23: decision card this turn -> never auto-driven (waiting for the human pick); red/blue never run
    "tests/test_arc_scrolltop_autoexpand.mjs",   # 2026-11-11: scroll-top auto-expand static lock (root=#chat-scroll load-bearing+hit calls autoExpandCard+reverse differential proves the lock is not decorative)
    "tests/test_scroll_catchup_jsdom.mjs",   # 2026-11-27 ROOT-CAUSE: long-history profile parked mid-list (normal window won't scroll to bottom; private/cleared fine). renderChat's sync scrollDown(true) runs BEFORE lazy images (loading=lazy) + IO auto-expanded archive cards grow the transcript from under it. Fix: a ResizeObserver in setupAutoScroll re-sticks to bottom ONLY while streamingFollow AND #chat grew >4px. Deterministic body-extract gate (jsdom ships no ResizeObserver, app guards with typeof): T1 following+grow->restick; T2 guard LOAD-BEARING (scrolled-up reader NOT yanked); T3 4px noise band; T4 no-grow; D1/D2 decoy strips each guard -> its case flips red. node+new Function, no jsdom.
    "tests/test_slider_output_binding_lock.py",   # 2026-11-24 ROOT-CAUSE: dragging the 柱状图显示上限 slider (s-sparkmax) left its displayed value frozen -- outputs() DOES set $(o-sparkmax).textContent but it only runs on oninput, and the `for (const id of [...]) $(id).oninput = outputs;` whitelist listed 10 sliders while index.html ships 11 range inputs; s-sparkmax was the one left out. Pure-stdlib cross-file lock: G1 every index.html range-slider id is in the whitelist (the bug), G2 whitelist binds no id without a real slider, G3 every bound slider is referenced inside outputs() (binding is never a no-op), G4 DECOY strips s-sparkmax from the whitelist copy and G1 must re-expose the gap. Reads shipped files only.
    "tests/test_default_persona_lock.py",   # 2026-11-24 owner request: DEFAULTS.persona (默认人设 出厂默认) set to the 星云白泽/主人时空 line. Static lock reads the shipped app.js DEFAULTS.persona literal: G1 non-empty, G2 every identity token present (星云白泽/星云/时空象容/时空/主人/资深/前端/后端/可运行代码) -- each substring match is load-bearing (deleting a term turns its check red). Reads shipped files only.
    "tests/test_ws_persona_count.mjs",   # 2026-11-27 owner-chosen feature: ws-persona (workspace persona) reuses renderPersonaCount's counting via the shared paintPersonaCount + personaWarnThreshold to warn when a workspace persona is long enough to dilute context (NO restore/presets added). jsdom runtime gate: T1 empty->blank+not-over, T2 under-high-threshold->count line not-over, T3 SAME text threshold-flipped-to-min->is-over (single-variable load-bearing proof the slider drives the red), T4 input-event binding updates the line, T5 renderWsPersonaCount delegates to paintPersonaCount (does NOT inline _memEstTokens -> the two persona boxes share one threshold/wording, decoy: inlining flips it), T6 feature boundary (ws adds no restore/preset, s-persona keeps its own untouched).
    "tests/test_defaults_version_migrate.mjs",   # 2026-11-24 ROOT-CAUSE: normal window kept showing the OLD default persona while private showed the new one -- the plain {...DEFAULTS, ...stored sampling} merge keeps a stale stored field at the PREVIOUS factory default. Fix: a defaultsVersion migration (migrateDefaults) promotes a field ONLY when it still sits on the old default (custom values survive) and stamps sampling.dv on its OWN key (应用 rewrites the whole sampling object) so it runs once. Deterministic body-extract gate: S1 old-default->promote, S2 custom->NOT clobbered, S3 already-migrated->early-return, DECOY strips the equality guard -> custom would be clobbered. node+new Function, no jsdom.
    "tests/test_arc_card_single_mount.mjs",   # 2026-11-11: single-card mount static lock (gate keeps ONLY st-msg--system compaction-summary; reverse differential proves it is not decorative -> triple-card fix)
    "tests/test_arc_content_system_mount.mjs",   # 2026-11-11 C-fix lock: content-only system block renders VISIBLE text (answerSpec m.text||m.content) + pointer gate drops workspace hard-cond; each POSITIVE paired with a reverse differential proving it is load-bearing

    "tests/test_compose_steps.mjs",   # 2026-10-24: click a suggestion = a decision, not a question (exec prefix + hold confirm branch)

    "tests/test_thinking.mjs",

    "tests/test_interrupted_resume.mjs",

    "tests/test_interrupt_log.mjs",

    "tests/test_sampling_snapshot_wiring.mjs",   # 2026-11-24 sampling-snapshot wiring (static lock): frontend reportSampling def + boot call + s-apply call co-exist, backend /api/sampling-snapshot route + _api_sampling_snapshot + SAMPLING_SNAPSHOT path all present, endpoint strings match front/back; 2 decoy diffs prove the boot-call and method locks are load-bearing
    "tests/test_sampling_default_wiring.mjs",   # 2026-11-30 img sampling-default feature (static lock): img-set-sampling-default button wired (HTML + app.js onclick), GET/POST /api/sampling-defaults route+_api method+DEFAULTS path present front/back match, opt-*-default dynamic-text paintSamplingDefaultLabel def+boot call; decoy diffs prove each lock load-bearing
    "tests/test_sampling_defaults_endpoint.py",   # 2026-11-30 /api/sampling-defaults GET/POST: roundtrip persist to STRATA_SAMPLING_DEFAULTS, non-dict body rejected, missing->defaults, load_sampling_defaults None-on-missing, fake-self direct-call, env-isolated
        "tests/test_csb_apply_roundtrip.mjs",   # 2026-12-05 ROOT-CAUSE 压缩摘要预算(s-csbudget)/上下文引用预算(s-ctxrefbudget)两属性曾被超长属性行里夹的 // 行注释整个吞掉→从不写盘→重开回落 DEF 8192 且设置永不生效；锁：对象字面量里这两属性不得被行注释吞(DECOY 反向差分) + 填2048点应用→落盘2048→重开仍2048、越界仍回落DEF
    "tests/test_gateway_port.py",   # 2026-12-03 server-port feature backend+contract gate: gateway_port clamp + env>file>default priority ladder (load-bearing), save/read round-trip in an isolated STRATA_GATEWAY_PORT_FILE, /api/gateway-port GET(range)+POST(persist,applied:False)+400+405, /api/port-check (current port always free, listening port NOT free, invalid 400), /api/gateway-restart returns restarting:True (Popen neutralized), run_server resolves listen port via gateway_port, and front-end wiring (s-port-save/saveGatewayPort/api/port-check?port=/api/gateway-restart/loadGatewayPort) present. Pure stdlib.
    "tests/test_store_endpoint.py",   # 2026-11-29 /api/store KV GET-empty/POST-merge/null-delete/non-dict-400/bad-method-405/atomic-write-no-tmp, fake-self direct-call, STRATA_UI_STATE env-isolated
    "tests/test_ledger_endpoint.py",   # 2026-12-01 CREMATOR layer-3 /api/ledger fold-ledger: POST persists by recall-id, GET ?id= tail-wins, APPEND-ONLY (older same-id line stays on disk), unknown-id found:false, ?n= tail order, no-id/non-dict->400, bad-method->405, non-string body JSON-stringified, empty-file GET normal, fake-self direct-call, STRATA_LEDGER env-isolated
    "tests/test_cremator_dual_basis.py",   # 2026-12-09 后端双口径: POST 记录带 sid + GET ?sid= 返回 stats.session(只数该会话, id去重tail-wins), 全局不变向后兼容; P1-P5 用真实 _cremator_saved 动态期望
    "tests/test_version_git_discovery.py",   # 2026-12-04 /api/version git-discovery lock: grab the real "shutil.which -> registry InstallPath fallback" block from http_server.py, run it with which()=None (simulating a detached worker whose PATH omits Git) and assert it still resolves to a real git.exe (git here is on E:, ProgramFiles points at C: -> only the registry works); DECOY strips the fallback -> git stays None (load-bearing). Pure pytest+stdlib, self-skips if no git install.
    "tests/test_store_wiring.mjs",   # 2026-11-29 方案A UI-state dual-write wiring: _truncateSessionsForStore real-run (51->recent50+oldest-summary, <=50 untouched), store.set->enqueue, uiStateBoot def+boot call, beforeunload keepalive, front/back api/store match, write-lock+null-delete+atomic-replace locks; 3 decoy diffs prove load-bearing
    "tests/test_uistate_migrate_jsdom.mjs",   # 2026-11-30 first-run full migration: uiStateBoot sees empty backend + browser has data -> one api/store POST moving localStorage sessions/workspaces (M1), true first run moves NO user data (M2), server-wins never reverse-migrates (M3 DECOY), migration POST truncates >KEEP sessions like _uiFlush (M4), static wiring lock (M5); jsdom real-boot gate
    "tests/test_store_move_endpoint.py",   # 2026-11-30 storage-path MOVE endpoint: fake-self direct _api_store_move, A-semantics copy old->new keeps old file (rollback), location file records new path, hot-swaps UI_STATE global (load-bearing: POST after move hits NEW path, OLD untouched), non-existent folder 400, same-location moved:false, missing-dir 400, GET path reflects moved location
    "tests/test_store_path_settings.mjs",   # 2026-11-30 sidebar settings storage-path row (jsdom real-run): renderStorePath fills #store-path-val from GET /api/store path; moveStorePath asks OS-native folder dialog (/api/pick kind=folder) + confirm -> POST /api/store/move {dir}; cancelled/unavailable/confirm-declined all move nothing; static wiring locks + DECOY strip browse wiring

    "tests/test_stream_done.mjs",

    "tests/test_conn_cut_resume.mjs",   # 2026-10-20: transport cut == truncated, NOT fatal

    "tests/test_length_cap_resume.mjs",   # 2026-10: finish_reason=length single-round cap -> feeds the resume rail (differential)

    "tests/test_dynamic_output_cap.py", # 2026-10-20: dynamic per-round cap + fs append mode

    "tests/test_output_ceiling.py",   # 2026-10: the write-hardened 32768 ceiling is raisable from the frontend

    "tests/test_bottom_anchor.mjs",

    "tests/test_tool_timer.mjs",

    "tests/test_stats_flicker.mjs",
    "tests/test_code_copy_flicker.mjs",   # 2026-11-14 ROOT-CAUSE: a fenced code block's top-right copy button flickered WHILE generating (same family as test_stats_flicker). paintMd rewrote node.innerHTML each streaming paint, rebuilding the .st-code card + its copy button each frame (sprite <use> re-resolve + hover transition restart). Fix routes both rewrite paths through setMdHtml, which preserves each code-card HEAD by DOM identity (position + unchanged language label). jsdom DOM-identity differential: same-label repaint -> SAME button node; label-change -> fresh head allowed; multi-card keeps each head by position.

    "tests/test_seedbook_single_delete.mjs",   # 2026-11-15: seed-book PER-ROW single delete (X deletes only that row, order kept; last-delete lands on the honest empty state) + count field is a number INPUT default 1; static order-lock (data-del before refill) + jsdom behaviour
    "tests/test_seed_display.mjs",       # 2026-10-20: random seed actually used is shown + replayable

    "tests/test_nebula.mjs",

    "tests/test_compact_resume.js",



    "tests/test_compact_resume_owner.js",  # 2026-11-08: failed compaction keeps resume snapshot (C1) + finalize honors pendingCompactOwner (C2 differential)
    "tests/test_owner_binding_jsdom.js",   # 2026-11: SEND-LEG owner binding -> cross-session auto-resume lands back on its OWN task (sibling of C2)
    "tests/test_owner_binding_e2e.js",   # 2026-11: SEND-LEG owner-binding E2E jsdom-behaviour: 3 chains (auto-resume/auto-drive/compaction-resume) x FIX/CONTROL single-variable flip = load-bearing proof (composer text -> send -> chain reacts); ~8s measured wall -> SLOW tier
    "tests/test_owner_binding_crosssession.js",   # 2026-11: CROSS-SESSION finalize leg -> the resume that finalize arms after the user switched away must land back on the originating task (screenshot bug); jsdom real-realm, ~8s
    "tests/test_compact_resume_guard.mjs",   # 2026-11: settings.compactResume gates the post-compact auto-resume (differential G1/G2)

    "tests/test_compact_request_flag.js",   # 2026-10-20: compaction turn tagged strata_compact (guard bypass)

    "tests/test_compact_reset.py",         # 2026-10-20: reset_prompt_tokens zeroes occupancy (fixes wedged compact)

    "tests/test_chunked_compact.mjs",      # 2026-10-20: oversized history folds in bounded chunks before the single-shot compact

    "tests/test_compact_overflow_quiet.mjs",   # 2026-11-02: compact-overflow error -> ONE quiet notice, generic red toast stays quiet (differential TARGET quiet / CONTROL reports)

    "tests/test_precondense_guard.mjs",    # 2026-10-23: chain-active guard defers chunking for auto mid-task; manual/idle unchanged
    "tests/test_precondense_loopcap.mjs",  # 2026-11 loopfix: 100%-window compact re-entry capped at PRECONDENSE_MAX=2 (no 20x loop) + measured-injection budget floor (differential Q1-Q4)
    "tests/test_chunkretry.mjs",   # 2026-11 chunkretry: compact-chunk transient-contention retry (exceeded-shape ONLY, budget EXACTLY one; SSE error chunk + direct-upstream 400 both shapes; non-exceeded fails fast, no retry)
    "tests/test_safety_pad_gate.mjs",   # 2026-11 safety-pad: chunk budget must carry a SAFETY factor 0<s<1 (CJK chunks ~1 char/token vs the 1.8 estimate -> overflow -> compact 400 -> empty summary); static lock + WITH/NO-PAD differential proves the pad strictly shrinks the budget at inj=0 and inj=20k, pad magnitude 3-20%
    "tests/test_mem_chunk_compact.mjs",   # 2026-11 memchunk: realLlmCompact splits an oversized store into token-budgeted chunks and merges EACH with its own LLM call (experience ~250% of window overflowed a single call); single chunk keeps one-call behaviour; a failing chunk is kept verbatim (lossless degrade)
    "tests/test_memory_compact.mjs",   # 2026-11 idle-gate: a busy session DEFERS the LLM semantic merge (lossless dedup still lands)
"tests/test_mem_tier_readout.mjs",   # 2026-12 memtier: renderKbCard surfaces knowledge.md hot/cold tier savings (mem.kb.tier); decoy strips wiring proves load-bearing
    "tests/test_mem_store_maxlines_jsdom.mjs",   # 2026-12 mem-wall: storeMaxLines reads the LIVE settings value (memRulesMaxLines/memKbMaxLines/memExpMaxLines), falls back to the MEMORY_STORES table on missing/NaN/below-floor; factory 150/500/500 three-way parity DEFAULTS==SPEC.def==table; SOFT_BUDGET stays < the raised hard wall; a settings-blind decoy proves the live read is load-bearing
    "tests/test_mem_reserve_wiring.mjs",   # 2026-11 memreserve: the reply-reserve RATIO feeds the AUTO chunk budget -- bites on a small window (16384: above the 4096 reserve floor, 30%>40% strictly shrinks budget) and is inert on a 131072 window (the 12000 clamp saturates, all ratios==12000); a pinned chunk overrides the ratio; out-of-range ratios clamp to [5,50]. Boot real app.js, single-variable ratio flips.
    "tests/test_mem_field_specs_parity.mjs",   # 2026-11-25 mem-field-const: MEM_FIELD_SPECS (app.js single source) must match index.html min/max/value; pins factory defaults idle=12 / grace=6
    "tests/test_default_hint_parity.mjs",   # 2026-12-01 three-way factory-default/hint parity lock: the hard-coded number in DEFAULTS == i18n zh hint 默认N == i18n en hint default N == index.html no-JS fallback == input value=, for guarded drawer fields (dedupeBar/sparkFreezeN/sparkMaxBars/precondenseMax/personaTokenWarn). Locks the real incident (dedupeBar 512->384 + spark 10/24->30 left stale hint/fallback numbers). Static read, no jsdom; DECOY tamper proves load-bearing.
    "tests/test_ctx_split_note_color.mjs",   # 2026-12-04 palette-A lock: the ctx composition line wraps ONLY the parenthetical reminder "(压缩仅作用于历史)" in <span class="ctx-note"> (tinted --st-warn-text); numbers stay muted/outside. jsdom grab-closure eval of the REAL app.js assignment with injected esc/t; C4 DECOY strips the tags -> structural locks flip red (load-bearing). Also asserts css uses the token not a hardcoded hex, and the i18n split/split.note keys exist as a zh/en pair.
    "tests/test_inject_guard_parity_jsdom.mjs",   # 2026-12-05 inject-guard parity lock: the inspector split-line OUTER guard tests ctx=maxCtx||currentModel-declared window, but measuredInjectTokens()'s inner guard historically bailed on !(maxCtx>0) -- so in the state maxCtx=0 + model DOES declare context_window + lastPromptTokens>0 the panel called it expecting a number and it returned 0, making 固定开销 show 0k while 对话历史 = used-0 showed the WHOLE fill. Fix unifies the inner guard onto the SAME effective window. jsdom grabs the REAL function source and runs it: M2 the bug scenario returns 30000 (not 0); M3 maxCtx-set path unchanged; M4/M5 honest 0 when no usable window/no usage; M6 DECOY rebuilds the old maxCtx-only guard and proves it returns 0 in the bug scenario (load-bearing). SRC normalized to LF so the CRLF grab/decoy regex is deterministic.
    "tests/test_inject_positive_jsdom.mjs",   # 2026-12-10 positive-preamble lock (supersedes the backward-diff fold-caliber) (DISTINCT from the 12-05 guard-parity fix on the line above): 固定开销 = lastPromptTokens - estMsgChars(messages)/1.8 summed the FULL unfolded local text, but lastPromptTokens is the engine's REAL prompt whose history is ALREADY CREMATOR-folded on the wire (省墨 collapses byte-identical tool results to a [dedup] pointer) -> 折叠后历史 < 全量估算 -> max(0,负) clamped 固定开销 to 0 and 对话历史 = used-0 ate the whole 占用. FIX: measuredInjectTokens now estimates the SAME folded history apiMessages() produces (runs sealFruitless+dedupe+foldStale in place) via a new estWireChars twin, calling apiMessages(null,{nopark:true}) so this render-frequent panel call does not spam the fold ledger over fetch; apiMessages gained opts={} gating parkFoldLedger on !(opts.nopark). jsdom boots the real app.js: F0 a byte-identical duplicate tool result collapses (foldTok<fullTok, wire carries [dedup]); F1 usage placed between the two calibers -> NEW fixed>0 while the OLD caliber WOULD clamp to 0 (single-caliber differential); F2 对话历史+固定开销==占用 AND 对话历史==folded value not the whole 占用; F3 nopark->zero ledger POSTs vs default->POSTs (load-bearing); F4 nopark wire byte-identical to default (read-only w.r.t. wire); F5 no usage->0. Quick.
    "tests/test_brand_badge_tag.mjs",   # 2026-12 brand-badge tooltip baseline-tag: run brandVersion IIFE (real source) w/ fake fetch -> title carries "tag <describe value>" after version before built; DECOY strips push-line -> flips red (load-bearing); degrades cleanly when tag field absent
    "tests/test_reserve_linkage.mjs",   # 2026-11 memreserve-linkage: DRAGGING the #s-memreserve slider moves the AUTO chunk budget AND the <output> text in lockstep (the oninput=outputs wiring is live), and pinning #s-memchunk>0 DISABLES+greys #s-memreserve with the budget==the pinned chunk (the ratio is bypassed); back to auto RE-ENABLES it. Real app.js jsdom-boot, real-DOM element assertions.

    "tests/test_continue_bends_send.mjs",   # 2026-11 gate A+B: a Continue-asked compaction must REACH send past the chain-active guard (single-shot flag), other autos still deferred + now-visible toast (single-variable differential drives real compactConversation)
    "tests/test_continue_btn_always.mjs",   # 2026-12-09 Plan A: relaxed Continue button -- LAST non-streaming assistant turn lights it (C2 load-bearing); guards kept: streaming(C6)+open decision card/hold step(C3/C4) stay hidden; dismissed card lights(C5); old resumable signal still works(C1/C7)
    "tests/test_compact_target.mjs",       # 2026-10: the compression-target slider actually moves the post-compact tail budget
    "tests/test_compact_summary_budget_jsdom.mjs",   # 2026-11 Plan A: settings.compactSummaryBudget moves the per-chunk summarise max_tokens (big-window 16384>8192>1024) AND the safety cap is load-bearing (small window clamps to 800 floor regardless of field); out-of-range/empty/non-numeric falls back to 8192
    "tests/test_compact_fallback_jsdom.mjs",   # 2026-12-09 压缩兜底契约:摘要生成失败(超窗被拒/空返回)+分块已达 cap 时本地 lossy 裁剪保证「压缩按钮绝不按了没删」(L1-L2 41→9真实裁剪) + debug 抽屉显式区分失败/陈旧不污染(L4-L5)
    "tests/test_models_ctx_window.mjs",   # 2026-11 static anchor: the 3 custom 47831 models must declare context_window=131072 (NOT the monitor default 32768); P1 value, P2 no-drift, P3 count===3

    "tests/test_stale_tab.mjs",            # 2026-10-20: stale tab detects newer server build and reloads itself once

    "tests/test_model_registry.py",

    # 2026-11-18: the gateway route decision for a LOCAL entry that names a base_url must run OUR
    # tools when its tools box is ticked (the "local + address + tools checked -> tools vanished" bug).
    # A pure predicate, so it runs in quick; the live integration sibling already lives in test_gateway_http.
    "tests/test_local_sibling_loop.py",

    "tests/test_gateway_http.py",

    # 2026-11-29: upstream 10061/ConnectionRefusedError -> human-readable notice (engine not listening, not a crash); pure-carve helper, runs in quick.
    "tests/test_upstream_conn_refused_text.py",

    # 2026-11-26: static lock -- the 8080 engine /web/ branch must answer 200 with ETag + Last-Modified
    # and honour If-None-Match / If-Modified-Since with 304, mirroring the 8099 gateway _serve_static
    # (commit 3699074) so a frontend edit needs no hard-refresh on either instance.
    "tests/test_web_branch_cache.py",

    # 2026-11-18: the live repro of "local instance + typed address + tools checked -> tools
    # vanished". Starts a real gateway; the sibling local entry must run OUR tools via the loop.
    "tests/test_local_sibling_e2e.py",

    "tests/test_session_compact.py",

    "tests/test_runtime_cap.py",

    "tests/test_tool_multimodal.py",   # 2026-10-20: streaming multimodal tool-result -> parts list

    "tests/test_system_view.py",

    "tests/test_model_forward.py",

    "tests/test_model_switcher.mjs",
    "tests/test_private_gate_jsdom.mjs",   # 2026-12 Plan A owner-gate runtime lock: closed->zero leak, open->forced-summary-NEVER-plaintext, wrong-pass fails closed, re-lock re-closes, reverse differential proves forceSummary load-bearing
    "tests/test_private_recovery.py",   # 2026-12 dialog-recovery backend gate: sha round-trip, answer/code match differential, clear-confirm guard, NO-PLAINTEXT-ON-DISK invariant + agent tool-path HARD GATE (single-source unlocked flag in private_recovery.json: locked hides private-flagged entries from recall/read_source, unlock is load-bearing)
    "tests/test_private_recovery_bridge.mjs",  # 2026-12 frontend-backend recovery-code bridge jsdom
    "tests/test_private_card_render_jsdom.mjs",   # 2026-12 private-card DOM render gate: locked hides plaintext + hides edit-btn, unlock reveals body, re-lock re-hides, clear-gate reveals, privateGateSave/Load round-trip (load-bearing: moving privateGateLoad out of render proves it is not decorative)
    "tests/test_app_utils_jsdom.mjs",   # 2026-11-28 pure-leaf extraction gate: timeStr/fmtBytesSel/parsePlanItems moved from app.js into serve/web/app_utils.js (classic script loaded before app.js). Runtime jsdom boot proves each is a callable function producing correct output for minimal inputs; static locks prove app.js no longer DEFINES them but still CALLS them, and index.html loads app_utils before app.js exactly once; full boot chain (i18n+app_utils+app) keeps them callable; decoy strips fmtBytesSel -> its check flips red (load-bearing).

    "tests/test_app_utils_contract.mjs",   # 2026-11-28 extraction-chain static lock: index.html MUST load web/app_utils.js BEFORE web/app.js (boot ReferenceError guard), app_utils.js MUST define the full shared-helper export set (timeStr/fmtBytesSel/parsePlanItems/extractNextSteps/extractProposalsFromText/detectLang/firstPath/nextScopeUp/nextScopeDown/clone) AND app.js MUST NOT re-define any (single source of truth). Pure static read, decoy strips the app_utils tag / re-adds clone() in app.js to prove both locks are load-bearing.
    "tests/test_app_calc_contract.mjs",   # 2026-12 A-tier pure-leaf extraction static lock (phase 1 of app-module-split-plan): index.html MUST load web/app_calc.js AFTER app_utils.js and BEFORE app.js; app_calc.js MUST define estMsgChars/modelCompareKey/modelSameWeights AND app.js MUST NOT re-define any (single source of truth); modelCompareKey+modelSameWeights stay co-located; app_calc is a classic script (shares global realm); decoys strip the tag / re-add a def / orphan the pair to prove every lock load-bearing.
    "tests/test_app_data_contract.mjs",   # 2026-12 B-tier phase-2 safe-start static lock: index.html MUST load web/app_data.js AFTER app_calc.js and BEFORE app.js; app_data.js MUST define the 3 runtime-only leaves galleryCategory/seedbookLoad/seedbookSave AND app.js MUST NOT re-define them; app.js MUST STILL define expandSetLoad/Save (kept: boot top-level call) AND const SEEDBOOK_KEY (seedbook* resolve at call time via global realm); app_data is a classic script; decoys strip the tag / re-add a moved fn / drop an expand fn to prove every lock load-bearing.

    "tests/test_realpage_apputils_copylist.mjs",   # 2026-11-25 classifyTool-extraction chain static lock: the real-page E2E harness (test_autoverify_fix_realpage.py) copies a hand-written web/ asset whitelist into its temp doc-root; since classifyTool moved out of app.js into app_utils.js, that whitelist MUST include app_utils.js (and list it before app.js) or the harness 404s it and the E2E goes falsely red. Pure static read of the .py copy-list line; decoy strips app_utils.js to prove the lock is load-bearing.
    "tests/test_visual_apputils_copylist.mjs",   # 2026-11-28 visual_http extraction-chain static lock: the visual HTTP E2E harness (test_visual_http_render.py) copies a hand-written web/ asset whitelist (tuple-style "for _a in (...)") into its temp doc-root; since the app_utils.js chain moved out of app.js, that whitelist MUST include app_utils.js (before app.js) or the harness 404s it and the E2E goes falsely red. Pure static read of the .py copy-list line; decoy strips app_utils.js to prove the lock is load-bearing.

    "tests/test_tool_result_content.mjs",   # 2026-11-23 #toolcontent ROOT-CAUSE: a NON-STRING tool result persisted in history (an object-valued MCP result, or a null) was sent to the upstream VERBATIM through apiMessages -> assistantMessages (`{role:"tool", content: t.result}`). The renderer already String()s every tool result precisely because such rows exist, so this was the ONE path that sent the raw object -> a compact/continue request 400ed with "messages[N].content must be a string or an array of content parts", and compaction rolled the history back unchanged every time (chunked-compact-failed + lost context, permanently wedged on the bad row). Fix: a toolResultText(v) helper coaxes every shape to a string the same lossless way the UI does (JSON for objects, "" for null). jsdom harness reusing the real app.js boot: T1 the helper always returns a string for null/undefined/string/object/array/number/bool, T2 LOAD-BEARING an object-valued result yields a STRING content (not the raw object) and survives losslessly as JSON with the assistant tool_calls turn still first, T3 the string-result path is byte-identical (no JSON double-wrap) and a null result is filtered at the entry so it never reaches content.

    "tests/test_model_probe.mjs",

    "tests/test_runtime_config_frontend.mjs",

    "tests/test_workspace_picker.mjs",

    "tests/test_workspace_fs.py",

    "tests/test_fs_server.py",

    "tests/test_image_persist_logic.py",   # 2026-10-28: server-side image persistence (Plan A) byte round-trip data/uploads + reject non-base64/bad-mime (logic gate; live server.py not importable here)

    "tests/test_image_persist_serialize.mjs",   # 2026-10-28: real saveChat keeps base64 url when ref is empty (root cause of image loss on reload); differential A1(->ref)/B1(->url) + mixedSegments ref||url

    "tests/test_viewer_card_fit_content.mjs",   # 2026-11-03: image-viewer CARD must HUG content (width:fit-content), NOT a fixed near-full-width box -- root cause of the "extra useless empty margin around a small original" visual bug; UPPER BOUND max-width retained to cap LARGE images, object-fit:contain kept so the picture never deforms, no !important override
    "tests/test_spark_image_sanitize.mjs",   # 2026-10-28: real sanitizeHtml lets pasted spark IMAGES survive (IMG+scheme allow-list) + XSS net intact (javascript:/blob:/onerror stripped) + contenteditable paste bound; differential pair

    "tests/test_spark_image_dblclick_persist.mjs",   # 2026-10-28: post-reload ref-only image survives in the edit modal (filter+src+dblclick url||a.ref) + spark add-box/list dblclick->openImageView; static locks + real-function differential incl. text-only no-op negative
    "tests/test_bugbox_thumb_dblclick_no_fold.mjs",   # 2026-11: double-click a bugbox in-row inline thumbnail OPENS the viewer, NOT folds the row (aligns composer span self-dblclick+stopPropagation pattern). Static locks (widened dblclick guard 2nd branch + click-dispatch .ce-thumb guard ordered BEFORE the [data-bugtoggle] toggle) + jsdom load-bearing differential flips ONE variable (is the click ON the thumbnail?): control non-thumbnail row-click TOGGLES fold, target thumbnail-click does NOT. Real-function dblclick->viewer positive.

    "tests/test_ce_text_extract.mjs",   # 2026-10-29: composer/edit-area contenteditable migration helpers (ceText/ceSetText/isCE/insertPlaceholder/removePlaceholder) boot as real functions + jsdom fallbacks produce correct results; differential positive(contenteditable)/negative(real textarea keeps .value)

    "tests/test_backspace_delete_chip.mjs",   # 2026-10-29: Backspace on a focused/adjacent/selection-covered inline chip removes it AND splices the array (source-of-truth differential, core invariant locked)

    "tests/test_chip_text_rescue.mjs",   # 2026-10-30: caret-dropped text inside a chip survives removeThumb; delete keeps text, delete button pins to fixed image via box wrapper

    "tests/test_wire_image_url.mjs",   # 2026-10-31: OUTBOUND image wire format must stay a data URL on BOTH routes (anchor mixedSegments + fallback imgs.map) via one shared helper wireImageUrl; locks the ref-drop bug (engine got relative uploads/ path and dropped the image); differential positive(url+ref->data)/negative(ref-only->ref)

    "tests/test_question_key_contenteditable.mjs",   # 2026-11-02: Shift+/ (the ? key) must TYPE inside every contenteditable input (edit-area/spark-add-input/spark-edit-ta); the global ? shortcut guard exemption now ALSO calls isCE(); static lock on the broadened exemption + runtime differential isCE true on the 3 shapes / false on a plain div (shortcut preserved)

    "tests/test_pill_closeout_align.mjs",   # 2026-11-02: close-out window pill TEXT aligns with its icon NOW via setPill when a turn finished cleanly
    "tests/test_engine_waterline.mjs",   # 2026-11-02: Plan B - inspector engine-waterline sub-row toggles with the gateway-proxied /api/monitor (available shows Engine pool pct; null and available:false hide it; reversible). Locks the two-denominators fix (per-session bar vs shared KV pool).

    "tests/test_spark_datapid_anchor.mjs",   # 2026-11-01: ROOT-CAUSE A gate (real app.js jsdom-boot, not a hand-stub): a spark whose image node is a BARE img (valid src, NO data-pid) -> sparkToPush images=[] -> bubble text-only while the LIST innerHTML still shows it; data-pid present -> images=1. Locks the "list shows, bubble drops" phenomenon and guards against a sparkToPush that stops requiring the data-pid anchor.

    "tests/test_spark_datapid_migrate.mjs",   # 2026-11-01: ROOT-CAUSE A migration gate (direction 1) — migrateSparkDataPid() adds the missing data-pid anchor to a bare-img historical note; differential PRE(bare->images=[] bug)/POST(after migrate->images=1) + IDEMPOTENT (re-migrate changes 0, anchor count stays 1). Real app.js jsdom-boot.

    "tests/test_spark_thumb_delete.mjs",   # 2026-11-01: ROOT-CAUSE spark thumbnail delete — bindInlineThumbDelete() wires click delegation only onto composer #input + chat-modal #edit-area, NOT onto the three spark containers (spark-add-input/spark-edit-ta/spark-list), so a spark note inline delete button never reaches removeThumb (array stays spliced-only on composer path). Differential COMPOSER(click->array spliced, delegation fires)/SPARK(delegation NOT wired = the bug) + static source locks. Real app.js jsdom-boot.

    "tests/test_spark_thumb_src.mjs",   # 2026-11-02: ROOT-CAUSE spark thumbnail BROKEN IMAGE pin -- REAL sanitizeHtml (gate jsdom-boot) feeds 3 src shapes: data URL SURVIVES, absolute /data/uploads/ SURVIVES, OLD relative uploads/ (no leading slash) STRIPPED = the only broken-image path (historical data only); data URL survives so a still-broken note is a legacy relative-src note.

    "tests/test_spark_thumb_icon.mjs",   # 2026-11-02: POST-FIX behavior gate -- delete-button icon href web/sprite.svg#i-trash now SURVIVES sanitizeHtml (REAL icon()+sanitizeHtml jsdom-boot); control bare # survives; XSS off-site href STILL stripped.

    "tests/test_spark_image_only_save.mjs",   # 2026-11-03: a spark note with ONLY images (no text) now SAVES -- root cause: save handler derives text via sparkHtmlToText(html), which returns "" for a pure-image body, so addSpark's old guard "if(!text) return false" rejected it; fix hoists sanitizeHtml above the guard and widens accept to text-non-empty OR sanitized-HTML-carries-an-img-with-a-surviving-src; dangerous javascript:/blob: pure-image stays REJECTED (XSS net intact); differential proves a TRULY empty text is saved by the helper branch
    "tests/test_paste_pending_gate.mjs",   # 2026-11: a send/confirmEdit fired the INSTANT you paste must not read the body as empty and bail -- paste lands DOM+array via pendingPastes gate, send/confirmEdit await it BEFORE the empty-guard (differential: paste-no-text+instant-send lands an image WITH the await, sends NOTHING without it = load-bearing)
    "tests/test_paste_multipaste_race.mjs",   # 2026-11-11: paste 2+ images lands ALL not just the first — FileReader onloads fire CONCURRENTLY, shared caret collides, the 2nd chip lands OUTSIDE composer and reconcileArray drops it. Fix serializes when files.length>1 (single stays non-blocking). Load-bearing single-variable differential (serialize flips kept 1->2) + static locks.

    # These three guard "which directory do relative paths resolve against". They existed

    # but were never registered, so the 2026-10-20 wrong-base bug shipped green.

    "tests/test_fs_workspace_base.py",

    "tests/test_shell_workspace_cwd.py",

    "tests/test_workspace_base.py",

    "tests/test_browser.py",

    "tests/test_browser_fallback.py",   # 2026-10-20: VTB hang -> --timeout capture policy

    "tests/test_page_sim.py",           # 2026-10-20: deterministic page sandbox (browser__sim)

    "tests/test_thinking_budget.mjs",   # 2026-10-20: 低/中/高 carry reasoning_budget_tokens; 跟随模型 omits both

    "tests/test_nextsteps_group.mjs",   # 2026-10-20: 推荐建议置顶 + 「推荐」徽标 + 绿/灰双色分组

    "tests/test_proposal_tier.mjs",     # 2026-10-20: 决策卡推荐选项绿档 + 推荐徽标 + 主/幽灵按钮分档

    "tests/test_suggestion_tiers.mjs",  # 2026-10-20: 建议三档（推荐/可选/不推荐）解析+渲染+proposal+i18n

    "tests/test_format_fence_differential.mjs",  # 2026-10-23: FORMAT-ROOT-CAUSE differential gate (inline-mention->0 chips vs standalone fence->4 chips, four tier groups)

    "tests/test_closeout_backstop.mjs",   # 2026-11-02: closing-out backstop (B mechanism) -- all-ticked plan OR live decision card + empty steps -> minimal reminder visible; plain empty stays hidden (keeps hidden-on-empty gates green); differential A/B/C/D + i18n pair

    "tests/test_steps_custom_label.mjs",   # 2026-11-02 gate (pasted-bubble fix): picked chips + typed text -> send label MUST carry the custom marker and the live .next-steps__custom preview shows it; empty composer stays plain count; compositionend/paste fallback + i18n pair locked (jsdom boots REAL syncStepsSendLabel)

    "tests/test_closeout_pixel.py",   # 2026-11-02: PIXEL-layer backstop for the B mechanism -- jsdom renders real DOM, REAL Edge reads a computed-style probe + PNG; A/C reminder visible, B control blank (differential, pixel truth not jsdom); writes tools/baseline/ anchor; skips if no renderable browser

    "tests/test_visual_http_render.py",   # 2026-11-12: http:// REAL-RENDER pixel gate (fixes the file:// black-screenshot blindspot) -- serves a TEMP doc-root over http (so relative CSS CAN resolve), two BYTE-IDENTICAL fixture pages differing ONLY by directory: GOOD at doc-root paints (CSS var resolves), the SAME page under web/ goes BLACK (relative tokens.css -> web/web/ 404) + a link-stripped load-bearing control also black; pure-stdlib PNG pixel differential; writes tools/baseline/ anchors; skips if no renderable browser

    "tools/_sandbox_write_guard.py",   # 2026-11-02: static guard for the filesystem__write sandbox boundary -- alerts when a gate script writes an absolute path OUTSIDE the allowed roots THROUGH the tool layer (probe/temp must be script-self-written, in-root); differential POS/NEG load-bearing + ratchet baseline for known scratch; pure-stdlib, deterministic

    "tests/test_code_style.mjs",        # 2026-10-20: 代码块语法高亮 + 思考区围栏渲染成真代码卡片

    "tests/test_shell_timeout.py",

    "tests/test_shell_utf8_trim.py",   # 2026-10-26: shell output byte-boundary UTF-8 trim (no mojibake)
    "tests/test_self_suicide_guard.py",   # 2026-11-08: shell_server self-suicide guard -- kill of OUR OWN ancestry must go detached (CIM walk proven, Toolhelp32 lists empty here); differential POS(refuse)/NEG(allow) + parse + call_tool-wiring-before-exec lock

    "tests/test_agent_loop.py",

    "tests/test_hallucinated_resume.py",   # 2026-10-25: http_server-chain plan-action resume; registers an already-green test this refactor touches (was orphaned)

    "tests/test_loop_finalize_resume.py",  # 2026-10-25: loop.py finalize-branch resume (the 8099 agent chain), driven through the real AgentLoop + shared toolcall_parse discriminators
    "tests/test_loop_none_maxrounds.py",  # 2026-11-11: loop.py run() opens range(1, max_rounds+1) and must tolerate None -- the scheduled agent-turn crash (dynamic + static + differential lock)
    "tests/test_wire_content_normalize.py",   # 2026-11-27 upstream 400 "messages[i].content must be a string or an array of content parts": both loops store tool-call-only assistant turns with content=None (OpenAI spec allows it, strict llama.cpp-style servers reject it), so EVERY later send in that conversation 400s once the round is replayed history. normalize_wire_messages() fixes it at the wire boundary (llm_client.chat + http_server._llm_stream); locks R1 None->"" + tool_calls survive / R2 clean list returns the SAME object (cache identity) / R3 string+list parts untouched / R4 tool-role None too / R5 load-bearing differential: the strict validator rejects the untouched list and accepts the normalized one. Pure stdlib, direct calls.

    "tests/test_turn_budget.py",

    "tests/test_empty_round.py",

    "tests/test_empty_round_e2e.py",   # 2026-10-31: plan-A nudge guard REAL subprocess + REAL HTTP (fake upstream feeds round1-thinking / round2-answer); closes the last mile test_empty_round could only prove at the contract layer (falsifiable: upstream hit 2x + nudge user-turn + streak=1 diag)

    "tests/test_turn_guard.py",

    "tests/test_narration_guard.py",

    "tests/test_adversarial_llm.py",

    "tests/test_toolcall_fuzz.py",

    "tests/test_stream_clean.py",

    "tests/test_scan_session.py",

    # New layering (2026-10-20): ⑥ startup self-check, ④ behavior judge, ② soak

    "tests/test_startup_selfcheck.py",

    "tests/test_behavior_judge.py",

    "tests/test_behavior_judge_llm.py",

    "tests/test_soak.py",

    "tests/test_soak_live.py",

    "tests/test_user_scenarios.py",

    "tests/test_async_judge.py",

    "tests/test_executor.py",

    "tests/test_e2e.py",

    "tests/test_daemon.py",
    "tests/test_scheduler_host.py",   # 2026-11 fusion gate A: scheduler host hot-reload + busy-queue (offline)
    "tests/test_scheduler_host_differential.py",   # 2026-11 differential lock: each of 4 mutations (host-e/f/g/h) turns its real host lock red -> proves the locks are load-bearing, not a vacuous green

    "tests/test_corpus.py",

    "tools/_seg_scroll_baseline.py",

    "tools/_semantic_summarizer_gate.py",   # live-gate: LLM semantic summarizer >= keyword on decision survival (self-skips if upstream down)

    "tools/_archive_gate.py",   # deterministic gate: archive write/read zero-loss + whitelist N=3 + default-on (locks the recoverable-archive design)
    "tools/_autorules_gate.py",  # locks default-ON per-store rules switch + routing + i18n parity (differential-proved)

    "tests/test_ctx_denominator.py",   # 2026-10: the gateway denominator == the engine's real n_ctx (no 128K-vs-256K split)
    "tests/test_ctxspark_bars.mjs",   # 2026-11 bar-chart guardrail: ctxSpark draws one <rect> PER TURN (not a polyline), every coord round-aligned to the pixel grid, width auto-shrinks with count, last bar highlighted, tier colours are the 3 existing tokens only. Real app.js jsdom-boot, differential proves the locks are load-bearing.
    "tests/test_sparkfreeze_setting.mjs",   # 2026-11-13: SPARK_FREEZE_N is now a settings-page slider (default 10). Load-bearing single-variable differential: settings.sparkFreezeN MOVES the frozen count; slice(-0) guard (0=keep none); default fallback to 10; end-to-end divider geometry. Real app.js jsdom-boot.
    "tests/test_sparkmax_setting.mjs",   # 2026-11-13: SPARK_MAX_BARS is now a settings-page slider (default 24). Load-bearing single-variable differential: settings.sparkMaxBars MOVES the drawn-bar count (8 -> 8, 12 -> 12, 24 -> 24 on the SAME 40-bar input); cap-above-length shows all; default fallback 24; below-cap boundary guard. Real app.js jsdom-boot.

    "tests/test_resident_retry.py",   # 2026-10-24: resident-contention vs true-overflow split (quiet retry, budget is one)
    "tests/test_contention_code_split.py",   # 2026-11: low-occupancy 400 is KV-pool CONTENTION not overflow; distinct notice code so the frontend does not force a no-op compaction and auto-resume flows (differential source lock)
    "tests/test_rollback_restore_branch.py",   # 2026-11-24 post-green rollback verify: restore to the branch we actually STARTED on (git symbolic-ref + orig-sha fallback when detached), NOT a hardcoded 'master'. ROOT-CAUSE: on a 'main'-default box the old `git checkout master` in the finally-style restore printed "pathspec master did not match" and left HEAD detached on the temp rollback tag -> next commit orphaned with main unmoved. Static decoy re-adds the master restore and MUST flip the predicate red (load-bearing). Pure stdlib, reads the shipped script only.

    "tests/test_vision_degrade.py",  # 2026-10-31: [VISION-DEGRADE] pure-helper grab: image->text placeholder + narrow vision-failure predicate (pos/neg differential)

    "tests/test_websearch_download_naming.py",   # 2026-11: download naming priority name>query(keeps language)>url-basename + ext whitelist/sanitize; calls the REAL _call_download with fetch/GC stubbed (no network)
    "tests/test_websearch_brand_trap.py",   # 2026-11 brand-trap: a pinyin/romanized query that collides with a REGISTERED brand (Baize->BIAZE) gets an ASCII guide appended telling the operator to use the native script/qualifier; deterministic (no network), calls the REAL call_tool->_call_images with _images_pass stubbed
    "tests/test_websearch_proxy_retry.py",   # 2026-11 download proxy-unreachable -> operator log + direct retry; R1-R4 stub _fetch_bytes_via/_proxy_parts (no network)

    "tests/test_forwarder_no_false_green.py",   # 2026-11-15: workspace-root run_all_tests.py forwarder must never false-green: locate-fail RED + exit-code propagated + args passthrough (sandbox stub exits 7 -> forwarder echoes 7, load-bearing differential)
    "tools/_single_source_gate.py",   # 2026-10-25: after parasite(8080) retirement serve/web is the ONLY frontend source; locks source clean of the 4 parasite scripts + archive reversible (replaces the now-dead mirror-parity gate)
    "tools/_mirror_rehearse_gate.py",   # 2026-11-09 mirror-rehearse: the cross-drive mirror runs the SAME clone rehearsal against the F-side bundle; this gate drives rehearse_from_bundle() through a LOAD-BEARING differential (POS good bundle -> red 0; NEG wrong head/count/tags -> red>0; NEG missing bundle -> clone-fail branch) WITHOUT touching the real F: drive (rehearses a temp bundle, CI-safe)

    "tests/test_parallel_probe.py",   # 2026-10-30: plan-A tiered probe lands; locks this machine reproduces tests=7/recycle=4/batch=8 + differential (factors/caps MOVE the numbers) + env override highest

    "tools/_orphan_chain_gate.py",   # 2026-11-02: post-green hook leaves HEAD detached -> a pure-doc register commit lands on it as an ORPHAN (master unmoved); live probe locks HEAD==master-tip on-branch, differential builds a REAL orphan and proves the predicate catches it (red on the drift)

    "tools/_flash_probe_upstream.py",   # flash-crash MAIN-CHANNEL gate: real subprocess gateway + fake slow-SSE upstream; node client mirrors fetch->reader->abort; falsifiable P1(forwarded)/P2(AbortError->m.stopped=true)/P3(upstream saw disconnect); all three must light green

    "tests/test_monitor_custom_api_landing.py",   # 2026-11-05: custom-API monitor landing (A1 tok-tuple / A2 duration_s read-key / A3 est-vs-real decode / A4 declared window / B5 stream_options / C6 i18n), differential gate,
    "tools/image_e2e_sentinel.py",   # 2026-11-14: image gen e2e sentinel - live-if-up; fast 512/non-empty-b64 + ratio lock (measured 1.2x, cap 3x)
    "tools/_closed_source_gate.py",   # closed-source release paths: project_root/find_web_dir resolve BOTH layouts (source == legacy two-dirnames byte-for-byte; a Nuitka build whose __file__ is one level shallower must land on the release dir, with the OLD formula as the load-bearing differential), plus text locks on the CI step ORDER, on 3b compiling every *_server.py AND the runtime deps it imports (missing one = a MISSING-MODULE red in CI), and on the artifact config being the self-locating @SELF/@ROOT one
    "tools/_gwtab_gate.py",   # 2026-11-29 launcher tab-dedup: locks that run_standalone.bat's first-launch browser guard is the disk sentinel .gw_opened.flag (NOT cmd-local GW_STARTED, which resets when gw_watchdog re-spawns the launcher cmd -> double tab); closes the bat-guard/ps1-write/launcher-del loop + 4 load-bearing mutations
    "tests/test_tool_count_lock.py",   # 2026-12-01 tool-surface regression lock: pins advertised_total=40 (39 MCP + 1 synthetic recall_tool_log) by driving tool_count_probe.py with --expect-total/--expect-mcp; a tool add/remove fails it, so bump TOTAL/MCP + the README figure together. Live: spawns real MCP servers (0.2s, QUICK).
    "tests/test_smoke_web_asset_map.mjs",   # 2026-11-20 ROOT-CAUSE gate for scripts/smoke_web.js (the closed-source CI front-end smoke): run 44711200649 went RED on all three platforms at that very step while the PARSE stage was green -- index.html refs assets as "web/app.js" ON PURPOSE (_serve_static strips that prefix, http_server.py), the smoke joined the ref under the web root instead and reported 7 real assets MISSING. The fix mirrors the server mapping, behind SMOKE_WEB_LEGACY=1. M1 the server-style layout is GREEN (the CI shape), M2/M3 DECOY the old mapping is RED with one MISSING per ref (proves M1 is load-bearing, not a weakened check), M4 both runs parse the same js set (only the mapping differs), M5/M6 ANTI-DEGRADE a truly deleted asset is still named under the NEW mapping (guards the degenerate check-disabled-always-green),
    "tests/test_license_card_jsdom.mjs",   # 2026-11-22 AGPL license-card three-links gate: License href == WSG1988/NebulaBaize/blob/main/LICENSE, Source == WSG1988/NebulaBaize, Support == #donate single-anchor, has_sponsors=false (Sponsors account not open); DECOY re-added sponsors + repointed LICENSE href must go RED
    "tests/test_make_release_entries.py",   # abi-tag fix for the closed-source build (run 44716363016 RED on linux+macos: make_release_entries died-spelled mod+pyext and reported 9 "MISSING-MODULE *_server.so" that step 9 had actually produced as fs_server.cpython-313-x86_64-linux-gnu.so; windows .pyd carries no tag so only it passed). find_module_file now resolves via the interpreter's own EXTENSION_SUFFIXES + glob so "build-time present" == "runtime importable". T1 linux tag / T3 darwin tag / T4 abi3 resolve, T5 plain --pyext still wins first, T6 absent returns None, T2 DIFFERENTIAL the old isfile(mod+pyext) is False on the SAME dir (proves the fix load-bearing).,
    "tests/test_smoke_gateway_filter.ps1",   # 2026-11-20 ROOT-CAUSE (windows-only CI run 44719608183 step 11): smoke_gateway.ps1 asserted the build landed by listing files matching the legacy -Filter *_server.pyd -- a Win32 wildcard that needs the NAME to END in _server.pyd, but Windows CPython builds carry an ABI tag (fs_server.cp313-win_amd64.pyd ends in _win_amd64.pyd), so it matched 0 and reported nine already-compiled servers as missing. The fix matches Name with *_server*. Locks THREE differing predicates on the real tagged names as load-bearing differentials: OLD legacy -Filter=0 (the bug), BAD BaseName (strips only the final .pyd, so a *-_server suffix) =0, GOOD Name wildcard=9 (8 server + example; _mcp_base/config_loader/memory excluded). run_suite grew a powershell dispatch for .ps1; runs on the real PS engine.
]





# Tiered split (2026-11-12 plan-C): the CI contract default stays FULL.
# --quick runs the pure-logic tier only (skip the measured-slow suites below),
# giving a ~10s wall instead of ~60s. The slow list is DATA-DRIVEN (measured
# per-suite wall on this machine 2026-11-12, threshold >=3.0s), not name-guessed.
SLOW_SUITES = [
    "tests/test_owner_binding_e2e.js",   # measured ~8s jsdom (3x realm boot+flips)
    "tests/test_gateway_http.py",
    "tests/test_local_sibling_e2e.py",   # real gateway subprocess + mock upstream: measured-slow
    "tests/test_auto_resume.mjs",
    "tools/_semantic_summarizer_gate.py",
    "tests/test_daemon.py",
    "tests/test_compact_overflow_quiet.mjs",
    "tests/test_soak_live.py",
    "tests/test_browser.py",
    "tests/test_self_suicide_guard.py",
    "tests/test_shell_timeout.py",
    "tests/test_closeout_pixel.py",
    "tests/test_visual_http_render.py",   # real Edge cold launch (http-served doc-root) -> slow tier
    "tests/test_chunked_compact.mjs",
    "tests/test_paste_pending_gate.mjs",
    "tests/test_model_forward.py",
    "tests/test_hidden_paint.mjs",
    "tests/test_mem_chunk_compact.mjs",
    "tests/test_startup_selfcheck.py",
    "tests/test_model_probe.mjs",
    "tests/test_stale_tab.mjs",
    "tests/test_empty_round_e2e.py",
    "tests/test_autoverify_fix_realpage.py",   # real-browser cold launch + temp http doc-root -> slow tier,
    "tools/image_e2e_sentinel.py"   # live e2e: real gateway POST x2 (~24s total)
]
_SLOWSET = set(SLOW_SUITES)
SUITES_QUICK = [s for s in SUITES if s not in _SLOWSET]

# Isolation lane (2026-11-12): timing-sensitive suites that CPU contention can flake
# under the 7-worker pool. They run ONE AT A TIME after the pool drains, so a normal
# --full run stays honest green instead of throwing a spurious red on contention.
# Membership is a MEASURED flake (test_self_suicide_guard flakes under contention,
# runs 16/16 green solo) -- not name-guessing.
SERIAL_ONLY = [
    "tests/test_self_suicide_guard.py",   # LIVE process-tree/CIM-walk probe: flakes under CPU contention
]
_SERIALSET = set(SERIAL_ONLY)


def run_suite(rel: str) -> tuple[bool, str]:

    """Return (passed, summary_line). Exit code 0 == green (skip counts as green)."""

    p = os.path.join(ROOT, rel)

    is_node = rel.endswith((".mjs", ".js"))
    is_ps = rel.endswith(".ps1")
    cmd = ([POWERSHELL, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", p]
           if is_ps else [NODE if is_node else PY, p])
    env = dict(os.environ)
    if is_node:
        env["NODE_PATH"] = NODE_PATH_DIR

    try:

        out = subprocess.run(cmd, capture_output=True, text=True,

                             timeout=300, cwd=ROOT, env=env)

    except Exception as e:

        return False, f"{rel}: could not run: {e}"

    combined = ((out.stdout or "") + ("\n[stderr]\n" + out.stderr if out.stderr else "")).strip()

    last = combined.splitlines()[-1] if combined else ""

    return out.returncode == 0, f"{rel}: {last}"






def purge_transient_reports() -> int:
    """Delete tools/*_report.txt (the same set as the .gitignore `tools/*_report.txt`
    rule). These are regression-regenerated byproducts -- the gate's verdict is ALREADY
    aggregated into stdout by run_suite, and each file is rewritten in full on every run
    (e.g. tools/_archive_gate.py writes _archive_gate_report.txt at its end). Nothing
    reads them back, so they carry zero durable value; clearing them keeps tools/ from
    accumulating stale report copies across runs. Best-effort: never raises."""
    import glob
    n = 0
    for f in glob.glob(os.path.join(ROOT, "tools", "*_report.txt")):
        try:
            os.remove(f)
            n += 1
        except OSError:
            pass   # a held/locked file must never affect the CI verdict
    return n


def main(argv=None) -> int:
    import argparse
    _ap = argparse.ArgumentParser(description="Regression suite runner (plan-C tiered)")
    _ap.add_argument("--quick", action="store_true",
                     help="fast tier: pure-logic only (the DAILY default)")
    _ap.add_argument("--full", action="store_true",
                     help="full tier: everything incl slow suites + post-green rollback (run before release)")
    _a = _ap.parse_args(argv)
    _mode = "full" if _a.full else "quick"
    _suites = SUITES_QUICK if _mode == "quick" else SUITES
    print("[tier] %s  (%d suites)" % (_mode, len(_suites)))

    # 2026-10-27: run the suites concurrently (bounded pool, results kept by index so

    # the printed order is unchanged). Default 4 workers, not the full core count --

    # a few suites are timing-sensitive and CPU contention can flake them. Override with

    # STRATA_TESTS_WORKERS; STRATA_TESTS_SERIAL=1 forces back to the old serial path.

    if os.environ.get("STRATA_TESTS_SERIAL") == "1":

        workers = 1

    else:

        workers = _probe_compute("tests")   # floor(cores*0.6) cap16; STRATA_TESTS_WORKERS env override wins (probe handles it)

    results = [None] * len(_suites)

    if workers <= 1:

        for i, s in enumerate(_suites):

            ok, line = run_suite(s)

            results[i] = (s, ok, line)

    else:

        parallel_idx = [i for i, s in enumerate(_suites) if s not in _SERIALSET]

        with ThreadPoolExecutor(max_workers=workers) as ex:

            futs = {ex.submit(run_suite, _suites[i]): i for i in parallel_idx}

            for fut in as_completed(futs):

                ok, line = fut.result()

                results[futs[fut]] = (_suites[futs[fut]], ok, line)

        # isolation lane: SERIAL_ONLY suites run one at a time AFTER the pool

        # drains; land results on their ORIGINAL index so printed order is unchanged.

        for i, s in enumerate(_suites):

            if s in _SERIALSET:

                results[i] = (s,) + run_suite(s)

    for s, ok, line in results:

        print(line)

    print("---- regression summary ----")

    all_ok = all(ok for _, ok, _ in results)

    for _, ok, line in results:

        print(("PASS " if ok else "FAIL ") + line)

    print("REGRESSION: " + ("ALL GREEN" if all_ok else "RED — contract broken"))



    # Post-green hook (2026-10-22): once the whole suite is green, auto-run the

    # rollback verify against the latest milestone tag. --no-nest so it does NOT

    # spawn another full suite (recursion guard). This is the green->tag->anchor

    # loop's live check; a failure here turns the run red.

    if all_ok and _mode == "full":
        rv = os.path.join(ROOT, "tools", "_rollback_verify.py")

        try:

            r = subprocess.run([PY, rv, "--no-nest"], capture_output=True,

                               text=True, timeout=120, cwd=ROOT)

            out = ((r.stdout or "") + ("\n[stderr]\n" + r.stderr if r.stderr else "")).strip()

            print("---- post-green rollback verify ----")

            print(out)

            all_ok = (r.returncode == 0)

        except Exception as e:

            print("---- post-green rollback verify ----")

            print("could not run rollback verify: %s" % e)

            all_ok = False

        print("REGRESSION (incl. post-green): " + ("ALL GREEN" if all_ok else "RED — contract broken"))



    # 2026-11-17: purge the regression-regenerated report files (best-effort, after the
    # verdict is already decided -- a cleanup failure must never flip the CI contract).
    purge_transient_reports()
    return 0 if all_ok else 1





if __name__ == "__main__":

    sys.exit(main())

