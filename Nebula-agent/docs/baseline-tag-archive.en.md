# Baseline Tag Archive

> [简体中文](baseline-tag-archive.md) | **English**

This file registers the annotated `v-baseline-*` tags that have been **cleaned up after being
superseded by a later baseline**, recording the commit each pointed to, so any can be rebuilt exactly
at any time. The criterion: every commit a deleted tag pointed to is an ancestor of HEAD (master)
(confirmed one by one with `git merge-base --is-ancestor`), so deleting the tag **loses no commit** —
the master chain already contains them; a tag is only a named pointer, rebuildable with the commands
below. The old bundles (keeping the newest 14 each on the E/F drives) also contain these tags, so
cloning an old bundle can also restore them.

## Current rollback point (overview · this section is authoritative)
> Current latest rollback point = `v-baseline-2026-12-05-b` (commit `c144398cd2ffb960095a3a6fa5fab9e8623ffb87` = `c144398`; freezes this round's B-tier app_data.js safe-start: extract the single runtime-only leaf galleryCategory (the boot-reached expandSetLoad/Save + seedbookLoad/Save were measured and DELIBERATELY kept in app.js) + index.html load order i18n<app_utils<app_calc<app_data<app + new static contract gate test_app_data_contract.mjs registered in run_tests; full regression ALL GREEN (rc=0), byte-identical 204B proof, zero EOL pollution, remote 0 0)
> Current latest rollback point (previous) = `v-baseline-2026-12-05-a` (commit `0e6649e93c08ad4fef9e25fe2b5d4df1ae18234f` = `0e6649e`; freeze of the A-tier app_calc.js extraction, back-registered: that tag was cut last session under system-date 2026-12-05 but was not recorded in the ledger then, registered now alongside -b to keep the 12-05 letter chain contiguous; deref verified)
> Current latest rollback point (previous) = `v-baseline-2026-12-04-d` (commit `693923b8769e9c2b18725ebc6851af2e243b8231` = `693923b`, locking the perf fix 'perf(chat): chat-page lag during tasks -> workspaceSystem reference-identity memo': already on origin/main, this tag local-only, unpushed per convention, pending your call, E/F twin-drive bundle backstop; real-stream longtask 10+ x ~1.4s -> a single 1.3s, full regression ALL GREEN)
> Current latest rollback point (previous) = `v-baseline-2026-12-04-c` (commit `c0a83d3e16702a00ba06ea75615de269b05f5edb` = `c0a83d3`, locking this round's 'finish-the-interrupted-task chain: clean the AST module-split scan scaffolds + land the app.js modularisation zh/en plan docs + push origin main + persist the git credential helper + redo the bundle locking c0a83d3': the gh host-level github.com credential helper is now written into the current account's git config (`gh auth setup-git` succeeded, writing `credential.https://github.com.helper = !'gh.exe' auth git-credential`; a bare `git push origin main` with NO helper injection reports Everything up-to-date rc=0, versus could-not-read-Username under the same conditions before takeover, proving the helper persistence is live); added setup_env.py step 3.7 that persists the gh/git credential helper WITHOUT the user prepending PATH by hand (the three pure helpers discover_git_cmd_dir / gh_helper_already_set / build_setup_git_env plus a main assembly, backed by tests/test_setup_backup_lock.py T4 ALL PASSED incl. load-bearing decoys); cleaned the spent AST scan scaffolds under serve/web (_q_dump_leaves.js/_q_leaves_src.txt/_q_scan_leaves.js/_q_scan_top.js, zero-reference, sent to the recycle bin); landed docs/app-module-split-plan.md + .en.md (commit c0a83d3, the 13761-line / 893 top-level-declaration modularisation upgrade plan, zh/en); after a fast-forward push origin main 6d8eb71..c0a83d3 a refetch confirms ahead/behind=0 0; bundle --keep 14 across both disks (E/F), each clone-drill four checks OK + MD5 byte-identical, locking c0a83d3. Verified: test_setup_backup_lock ALL PASSED (T1-T4), numstat==--ignore-cr-at-eol zero line-ending churn, ledger S8 real-repo bootstrap rc=0; baseline tag `-c` kept local-only per convention, backed by the E/F dual-disk bundle)
> Current latest rollback point (previous) = `v-baseline-2026-12-04-b` (commit `9b77d1f2c9d543a88c16fca644bc593eb8d90731` = `9b77d1f`, locking this round's 'moveMemoryEntry robust two-phase move hardening + cross-region / local-region memory-path findings': moveMemoryEntry rewritten as write-destination-first -> then remove-source -> roll-back-the-destination if source removal fails (the core store move can never leave the line in neither place nor duplicated); the audit mirror is best-effort and its failure must not undo a successful store move (outer try/catch guards only the core contract); added tests/test_move_entry_robust_jsdom.mjs (happy path / source-removal-failure rollback decoy proving load-bearing / idempotency / audit-failure tolerance), registered in run_tests, MOVE-ROBUST ALL PASSED, the existing test_a1_handline still ALL PASSED; findings confirm the global scope path contains no base (storePath/auditPath @5302/5306) = every workspace promoted to global merges into one shared GLOBAL_ROOT file (by design, no cross-region bleed), workspace scope uses base for per-workspace isolation, demotion moves the line back to its own region; the dual de-dup guards (mergeMemoryInto's !lines.includes + moveMemoryEntry's pre-write !dstLines.includes) confirm a same-region repeat promotion yields no duplicate line. Covers the 97a9b38 robust-two-phase-move hardening + 9b77d1f chore landing (two commits). Verified: node --check green, test_move_entry_robust ALL PASSED, test_a1_handline ALL PASSED, numstat==--ignore-cr-at-eol zero line-ending churn; in the full run self_suicide_guard/image_e2e_sentinel are this-round-unrelated high-load flakies (single-run rc=0 confirmed). origin/main synced 0 0 at tag time, tree clean, the latest bundle dual-disk ALL GREEN locking 9b77d1f. baseline tag kept local-only per convention, backed by the E/F dual-disk bundle)
> Current latest rollback point (previous) = `v-baseline-2026-12-04-a` (commit `3c3a558a944846e5fe13ab5b7bbed9bce57bb1ce` = `3c3a558`, locking this colour/copy task chain's three commits: 3816886 badge copy rename (zh "本对话已省"→"惜字炉已省" / en "Saved in this conversation"→"CREMATOR saved", key unchanged, value-only; test_i18n 1601x2 PASSED, the two jsdom tests using the real t() test_cremator_badge_jsdom / test_ins_cremator_dual_jsdom updated to the new copy then green); d809be2 config enables schedule / skillhub / registry / example-server (drop enabled:false, restore default-on); 3c3a558 context-occupancy main readout #ins-ctx-sub and composition line #ins-ctx-split both switched to the same --st-info blue. Verified: real browser (_ctx_probe.html faithfully replicating index.html three link tags + data-theme=dark) read getComputedStyle().color, both elements = rgb(58,169,255) == the --st-info true value #3aa9ff; test_ctx_split_note_color 21 passed (incl. D1/D4 each with DECOY); full run_tests REGRESSION: ALL GREEN; origin/main synced 0 0 at tag time. baseline tag -a kept local-only, backed by the E/F dual-disk bundle)
> Current latest rollback point (previous) = `v-baseline-2026-12-03-e` (commit `f4991c08d4db78eca2eb87545610d14c6032e6e6` = `f4991c0`, locking this round's "Cremator layer-4 foldStaleToolResults + s-stalebar drawer-tunable threshold (f4991c0)"; origin/main synced 0 0 at registration time, baseline kept local-only, backed by the E/F dual-disk bundle)
> Current latest rollback point (previous) = `v-baseline-2026-12-03-d` (commit `d2197f6366e8b8851b531a8a82cd4ebec276605e` = `d2197f6`, locking this round's already-completed and pushed feature HEAD `d2197f6` 'perf(memory): reduce resident context injection + clean duplicate rules' (memTierWindow factory default 12->20 measured net ~14.3K saved + difflib de-dup merging RULES duplicate L24/L28 + landing one cross-line memory entry). This round struck baseline tag `-t` on this HEAD and pushed origin/main fast-forward `f1cc2e9..d2197f6`, after which a refetch confirms ahead/behind=`0 0`; baseline tag `-t` kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-03-c` (commit `db38fadf35b0b6de737d78e429da5f8f027e326c` = `db38fad`, locking this round's two feature commits: `6735868` raise the pure-thinking empty-round independent budget (emptyRoundMax) factory default 2->12, in lockstep DEFAULTS + runtime fallback + loadDrawer refill + collectSettings save fallback + index.html + i18n zh/en .ph/.tip, and updating test_autoresume_floor to the new default; and `db38fad` widen the compact-retention slider `#s-targetpct` lower bound 5%->1% (min/step changed to 1). Verified: both committed, after push origin/main fast-forward `5920d23..db38fad` a refetch confirms ahead/behind=0 0; test_compact_target (locks 50/25/5 monotonic + zero-value falls back to 25, unaffected by the min change) + test_autoresume_floor green; full quick suite ALL GREEN except test_shell_timeout (flaky, single-run rc=0). baseline tag -s kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-03-b` (commit `fb2ab6fa7356809ab94f3a79f5f0957ff7579097` = `fb2ab6f`, naming the ledger-register commit itself as a rollback point, per the -c/-g/-i/-o/-p convention: this register commit chains three feature commits (5e228ed: registry honours explicit enabled:false over skill re-injection; fb2ab6f: per-skill toggle read-path normalisation+propagation, atomic single-field write + honest not_found) plus config runtime-state and RULES-memory chore landings; HEAD=fb2ab6f pushed and consistent with origin/main; verified: full quick suite incl. test_per_skill_toggle + jsdom decoy ALL GREEN, numstat==--ignore-cr-at-eol zero line-ending churn; baseline tag -r kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-03-a` (commit `a815733a00478c11909f418a52a2208a932f85b0` = `a815733`, locking this round's two feature commits `804d016`->`a815733`: DEFAULTS.persona factory default upgraded to the full Nebula persona + persona-lock test token update; verified: node --check syntax green, persona lock/height/migrate gates green, full quick 313 suites ALL GREEN; baseline tag -q kept local-only per the owner's ruling, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-r` (commit `14b2be7c3c8ef95692cd32c7b0a82d41cd9e38ab` = `14b2be7`, naming the ledger-register commit 14b2be7 itself as a rollback point, per the -c/-g/-i/-o convention: it contains the README security note 9f4bcab + migrate DATA_KEEP adding private_recovery.json 440d6ad + the ledger registration -o 14b2be7; verified: the full migrate pack (with semantic.db) read-back confirms private.md + private_recovery.json + the README security note all present, full --full suite incl. post-green ALL GREEN and TAG IS A WORKING ROLLBACK POINT; baseline tag -p kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-q` (commit `776d320e7184ea2f5cb61d284be3dd991f87d0a1` = `776d320`, naming the ledger-register commit 776d320 itself as a rollback point, per the -c/-g/-i convention: the ledger commit 776d320 that registered `-n` is named `-o`; its child 440d6ad adds private_recovery.json to migrate_export DATA_KEEP (the recovery-code/QA-hash settings ride with the private library); verified: migrate --no-db read-back confirms private.md + private_recovery.json + the README security note all in-pack, full quick suite incl. this gate ALL GREEN; baseline tag -o kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-p` (commit `e5997ad1c5de035e91aeb25e44aa8ba1951e437f` = `e5997ad`, locking this round's "shared recovery-code front+back (Plan A) end-to-end test": after restarting 8099, a real POST to verify-code with a WRONG code -> {ok:false} (load-bearing comparison PASS, proving the endpoint is live on the relaunched gateway process); the recognise leg {ok:true} is proven by contract tests (the local store keeps only a hash, plaintext untested, that leg left to the owner); the persistent tool _e2e_verify_restart.ps1 is upgraded to run both legs via a plaintext env (E2E_RECOV_PLAIN) + wrong-code differential + DryRun; baseline tag -n kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-o` (commit `c0714b05b343625d21861dc7c8012a532de12314` = `c0714b0`, locking this round's "shared recovery code front+back (Plan A) + full-AND combo gate": the backend adds POST /api/private-recovery/verify-code which reads recovery_code_sha and compares with strip+lower SHA-256; the frontend unlockPrivate, after a local hash miss, fetches the backend fallback (with WebCrypto present the local fast-path passes directly; a mixed-case/spaced code that fails locally is recognised by the backend), fail-closed on fetch error; the existing 4 QA entries migrate to roles (anchor x1 birth-time + name x3 father/grandpa/grandma), check upgraded to full-AND cumulative in-session, recovery code kept as an independent OR escape. Verified: test_private_recovery_bridge B1-B4 (backend ok->unlock / not-ok->locked decoy / local-match fast-path / network-fail fail-closed) + test_private_recovery T16-T20 (combo-AND cumulative) all green. baseline tag -m kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-02-n` (commit `e6c1333afa85191017ec30d2adff4208aee3bc4e` = `e6c1333`, locking this round's "private-recovery backend tool-path HARD GATE + persistent unlock (single source of truth)": memory_server adds a single-source unlock state (a correct answer/code persists `unlocked` into data/private_recovery.json, survives restarts, clear drops it); while locked, recall/read_source skip explicitly private-flagged entries (meta.private truthy or a leading [sensitive] marker), normal entries surface unchanged (purely additive); the frontend browser passphrase lock stays independent (three independent locks, deliberately not merged). Verified: test_private_recovery 15 checks GREEN (incl. the new T12-T15 behavioural lock, unlock proven load-bearing by a single-variable differential); full suite ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution; baseline tag -l kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-m` (commit `f4c33804105830eb4881cc9bfee873213220a5d1` = `f4c3380`, locking the full commercial-legal loop: bilingual disclaimer + gate + README entry, bilingual CLA, speedview gate landed, commercial-intent gitignore rollback moved to a machine-local info/exclude guard)
> Current latest rollback point = `v-baseline-2026-12-02-k` (commit `d86c5edc1b8edf99d2ba7054f16f4d42991531cc` = `d86c5ed`, locking this round's "remote shows only the legal files, local holds the commercial intent": CLA fill-in sign-off + CLA.en English edition on remote, commercial-intent gitignore kept local, CLA = contributors sign to the maintainer, CLA.en CJK=0, full suite ALL GREEN): this registration commit is the next generation after -i, kept local-only per the owner's instruction with bundles as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-j` (commit `7d153f1882d814f729782d0bf7e4c1a6b8146dfa` = `7d153f1`, locking this round's "GitHub rename SKRX1 -> WSG1988 full sync (badge/frontend-links/gate-lock/cla_gate-whitelist-holds-both/remote), numeric ID 58912948 unchanged; legal texts sign with the natural-person name which does not track the account rename; full local regression ALL GREEN"): this registration commit is the next generation after -h, un-named per convention, E/F dual-disk bundles as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-i` (commit `d1aad74b0ef6e837694ccfc812cc7ca770591148` = `d1aad74`, locking this round's "fix the paint() RAF-callback null-busy race (auto-bug Cannot read properties of null reading sessionId): add a busy && guard to paint's scrollDown check"; includes code + runtime gate test_paint_busy_guard.mjs (grab-closure DECOY proves load-bearing) + updated test_switch_busy static lock; full --full suite ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution; baseline tag -g single-pushed to the remote by the owner, historical baselines stay local with E/F dual-disk bundles as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-h` (commit `55bf883f26d36cccfb960fb16cdd84f29db78a08` = `55bf883`, locking this round's "memTierWindow as a drawer-tunable setting (default 12, range 6-24)"; `-f` names the feature HEAD `55bf883f26d36cccfb960fb16cdd84f29db78a08` (pushed, matching origin/main); full --full suite ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution; baseline tag -f stays local per convention, E/F dual-disk bundles as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-02-g` (commit `9d17c61edeb605130fbf8f835e91ecdaedf2736b` = `9d17c61`, locking this round's "self-distill three-store soft-compaction threshold widened (SOFT_BUDGET: rules 60->100 / knowledge 150->350 / experience 240->350) plus de-literalising the regression fixtures that depended on the old threshold (lock behaviour, not numbers)"; see the standalone section below; full --full suite ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution; baseline tag -e stays local per convention, E/F dual-disk bundles as backstop)
> Current latest rollback point (previous) = `v-baseline-2026-12-01-p` (commit `41a07a338e26f035014b446e936bb2b10380f355` = `41a07a3`, locking "Continue button relaxed to the last non-streaming assistant turn (Plan A) + gate": this tag was struck by a prior session (deref=`41a07a3`, message matching the Plan-A result) but was missed in this ledger at the time; this round back-fills it under the "on resume, first diff-and-register un-logged entries" rule (overview line + standalone section, zh/en symmetric); baseline tag -d stays local per convention, E/F dual-disk bundles as backstop)
> Current latest rollback point = `v-baseline-2026-12-01-o` (commit `b588ea1ba2980250dade454f6950ae3938596465` = `b588ea1`, locking this round's 'mem: inject knowledge/experience by hit hot/cold tiering (Cremator plan-C step 2)'): the baseline tag `-c` for this round's authoritative commit `b588ea1` was already created in the previous (interrupted) round and identified via deref+message, so this round did NOT re-tag -- it only back-registered the ledger. baseline tag -c kept local-only per convention, E/F dual-disk bundle as backstop.)
> Current latest rollback point (previous) = `v-baseline-2026-12-01-n` (commit `4ae085b0751a18fe98882dd2c857ad9394e5c361` = `4ae085b`, locking this round's 'ledger (回春账) cards hidden by default + one-click clear + reject-branch gate' (owner's decision): the per-record cards default to hidden (`settings.ledgerShowCards` default OFF, switch `s-ledgershow`), the cumulative-savings banner stays visible even when OFF / empty ledger (empty = 0 B ~ 0 tokens, badge stays in sync), and a one-click clear button goes through `askConfirm` (only 'OK' fires DELETE; 'Cancel' deletes nothing, preventing accidental wipe). Verified: `tests/test_ledger_mgr_jsdom.mjs` behavioural `LEDGER-MGR: ALL PASSED` (OFF hides cards / banner still shown / one clear click fires exactly one DELETE / cancel fires zero DELETEs with cards intact / s-ledgershow default OFF all confirmed); baseline tag -b kept local-only per convention, E/F dual-disk bundle backstop.)
> Current latest rollback point (previous) = `v-baseline-2026-12-01-m` (commit `82511b30ca8adc8197cd728e249c315e73832940` = `82511b3`, locking this round's 'stop button runtime color -> solid orange --st-warn' (owner's 2026-12-08 decision): after measuring the candidate tokens' WCAG for both themes (text contrast + on-warm-surface legibility), it added a single-source token `--st-warn-ink` for 'dark ink on a solid warm surface' (same value in both themes placed in :root so it inherits, zero hard-coded colors) and overrode `.st-btn--secondary` via id specificity `#stop-btn` instead of a new global class, making the stop button a loud solid orange at runtime. Verified: real pixels via 8099 confirmed the solid-orange + dark-ink AA contrast is consistent across both themes; the full `run_tests.py --quick` produced `REGRESSION: ALL GREEN` (incl. CSS-NO-LINE-COMMENTS / CSS-SCROLL-X-LOCK); numstat==--ignore-cr-at-eol (app.css 7/0, tokens.css 2/0) zero line-ending pollution; baseline tag `v-baseline-2026-12-01-m` kept local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-02-f` (commit `bd364c335efc1358e43423048e90eb74476e9016` = `bd364c3`, locking this round's CREMATOR inspector-resident "cremator saved" badge + ledger promotion: add a "🔥 Cremator saved X (≈Y tokens)" line in the always-on inspector (honestly shows 0 when the ledger is empty, tone=muted, never hidden; boot once + poll every 5s read-only against api/ledger?n=1) + promote the fold-ledger block s-ledgermgr-row from deep inside the settings drawer to the top of st-drawer__body forming an entry(badge)+detail(ledger) two-tier view + add i18n keys insp.cremator / insp.cremator.tip en/zh paired (1516×2) + app.css themed via tokens with zero hard-coded colors + add test_cremator_badge_jsdom.mjs (T1-T5 with a load-bearing diff that neuters const cr) registered into run_tests.py SUITES; baseline tag stays local-only per convention, E/F dual-disk bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-02-e` (commit `93d4c5f10152cca6f09a21d03b1dfe906e67ffdc` = `93d4c5f`, locking this round's third-round widening of the test_default_hint_parity three-way gate to 67 assertions — SPECS adds memCompactIdleSec/memActivityGraceSec/answerFloor + closes autoresumeMax.hint/csbudget.range/ctxRefBudget.range + defNum quoted-string-number branch); the following RULES chore (2eadb02) and CHANGELOG entry (54c16db) are left unnamed per convention as descendants of `-e`; baseline tag kept local-only per convention, covered by the E/F dual-drive bundles)
> Current latest rollback point = `v-baseline-2026-12-02-d` (commit `edf714003009d8bff5fc9ea48ac7c6a9941da50d` = `edf7140`, locking this round's dedupeBar factory default lowered to 384 + a table-driven 12-field default-vs-说明 three-way parity gate + docs 512->384 repair + CHANGELOG entry; feature HEAD edf7140 containing all 5 of this round's commits; baseline tag kept local-only per convention, covered by the E/F dual-drive bundles)
> Current latest rollback point = `v-baseline-2026-12-02-c` (commit `6b99f4f76cd7c2bb475441f5790d6e401b320a50` = `6b99f4f`, "the ledger-registration commit itself named as a rollback point" -- i.e. the very commit 6b99f4f that registered `-b` (docs(ledger): register v-baseline-2026-12-02-b as current rollback point) is named `-c`, per the `-h`/`-i`/12-01-c convention). Verified: the full `run_tests.py` produced `REGRESSION: ALL GREEN` (HEAD 6b99f4f, pure-doc registration with zero breakage); numstat==--ignore-cr-at-eol zero line-ending churn; push then origin/main...HEAD 0 0; ledger S8 real-repo bootstrap rc=0. This `-c`-registration ledger commit (adding this section + the speedline -c line above) is itself the next child of `-c`, left unnamed per convention as the next baseline candidate; baseline tag -c kept local-only per convention, E/F dual-disk bundle as backstop (an ls-remote probe confirmed -c is inside both bundles).)
> Current latest rollback point = `v-baseline-2026-12-02-b` (commit `60b3f900c2906b93e48f133cb5cad8480d34a071` = `60b3f90`, pinning this round's CREMATOR three-layer context-fold landing: loop.py performs reversible folding on the wire COPY (the authoritative history stays verbatim, the cache prefix stays byte-stable) + the ledger panel's cumulative savings (http_server._api_ledger de-dupes the whole append-only ledger by id tail-wins and sums the bytes each fold took off the wire) + a hygiene true-handle (this round's newly-added swallow was dissolved by adding a [ledger-warn] stderr log, and the ratchet baseline was honestly lowered back to http_server=30); verified: the full `run_tests.py` produced `REGRESSION: ALL GREEN`, numstat==--ignore-cr-at-eol zero line-ending churn, push then origin/main...HEAD 0 0, ledger S8 real-repo bootstrap rc=0. This `-b`-registration ledger commit (adding this section + the speedline -b line above) is itself the next child of `-b`, left unnamed per convention as the next baseline candidate; baseline tag -b is kept local-only per convention, with the E/F dual-disk bundle as backstop (an ls-remote probe confirmed -b is inside both bundles).)
> Current latest rollback point = `v-baseline-2026-12-02-a` (commit `3cebed1dfc430b1a97dabe1915cffde942966358` = `3cebed1`, pinning this round's CREMATOR-style context-subtraction three layers (dedupe identical tool results / fruitless-search sealing / reversible fold-ledger) + the backend /api/ledger endpoint + the fold-ledger consumer restore panel + the zh/en design doc; 6 commits `3603bbb`..`3cebed1`. Verified: the full `run_tests.py --full` produced `REGRESSION: ALL GREEN` (rc=0) and the post-green hook checked out the latest tag `-a` and re-verified -> `VERDICT: TAG IS A WORKING ROLLBACK POINT (ALL GREEN)`; the live 8099 measured the new route GET /api/ledger -> HTTP 200 (not 404), confirming the restart took; the frontend pure functions are wire-assembly-layer and go live on static disk read; numstat==--ignore-cr-at-eol (zero line-ending churn); origin/main...HEAD 0 0. This `-a`-registration ledger commit (adding this section + the speedline -a line above) is itself the next child of `-a`, left unnamed per convention as the next baseline candidate; baseline tag -a is kept local-only per convention, with the E/F dual-disk bundle as backstop.)
> Current latest rollback point = `v-baseline-2026-12-01-j` (commit `8cbfa757a87d29f3007188a5040640e290dfcacf` = `8cbfa75`, pinning this round's README "Getting started" step 3 disambiguation (on Linux/macOS pass environment variables instead of editing `run_standalone.bat`) + the `docs/MEMORY-GUIDE` section-6 POSIX memory-library path note (symmetric zh/en edits, doc-only). Verified: the full `run_tests.py --full` produced `REGRESSION: ALL GREEN` and the post-green hook checked out the latest tag `-j` and re-verified -> `VERDICT: TAG IS A WORKING ROLLBACK POINT (ALL GREEN)`; numstat==--ignore-cr-at-eol (zero line-ending churn); origin/main...HEAD 0 0. This `-j`-registration ledger commit (the one adding this section + the speedline -j line above) is itself the next child of `-j`, left unnamed per convention as the next baseline candidate; baseline tag -j is kept local-only per convention, with the E/F dual-disk bundle as backstop.)
> Current latest rollback point = `v-baseline-2026-12-01-i`（commit `295298eae2a40c2c1f26604a8e34ec70d62b1052`，the ledger-registration commit itself named as a rollback point (per the -h / 12-01-g / 11-25-c convention): the ledger commit 295298e that registered `-h` (docs(ledger): register v-baseline-2026-12-01-h + fix -g speedline commit placeholder) is named `-i`. Verified: full `--full` regression ALL GREEN (incl. the post-green hook checking out the newest tag -i -> `VERDICT: TAG IS A WORKING ROLLBACK POINT`), ledger S8 real-repo bootstrap rc=0 ALL GREEN, numstat==--ignore-cr-at-eol zero line-ending pollution, origin/main...HEAD 0 0. The `-i`-registration commit itself (this submission adding this section plus the speedline -i line above) is the next generation after `-i`, left unnamed per convention as the next baseline candidate; baseline tag -i is kept local-only per convention, E/F dual-disk bundle as backstop）
> Current latest rollback point = `v-baseline-2026-12-01-h` (commit `e4f471f7b4dd5c64c39ce3f079f45828f0d986a8`, the ledger-registration commit itself named as a rollback point, per the -c / 12-01-g convention): the very commit e4f471f that registered `-g` (docs(ledger): register v-baseline-2026-12-01-g) is named `-h`. The `-h`-registration commit itself (the submission this line lives in) is the next generation after `-h`, left unnamed per convention as the next baseline candidate; baseline tag -h kept local per convention, not pushed, E/F dual-drive bundle as backstop)
> Current rollback point = `v-baseline-2026-12-01-g` (commit `2c675e5fa5a178a77d4e7a05c0ffea84a7003f02`, model-editor context-window GPU auto-probe hint -- a local-self entry (kind=local, empty base_url) with a blank context shows in #mf-ctx-hint that the gateway auto-probes the engine's real n_ctx and adapts to the GPU, while custom endpoints still read 'determined by the endpoint' (decoy); + `model_registry.merge()` symmetrically preserves the stored api_key_file value just like api_key; + CONTRIBUTING §3.6; + a chore landing of 5 cross-workline RULES memory entries (HEAD 2c675e5, snapshot-at-instruction 40a9c99). Verified: real-browser render with the real i18n PASS, quick full-suite ALL GREEN (incl. test_model_switcher T13), numstat==--ignore-cr-at-eol zero line-ending pollution; baseline tag -g kept local per convention, not pushed, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-01-f` (commit `35f0e7cbb4c20e1eb5c57f0240bc64e9ff971435`, locking the end-to-end 'external-model API-key hosting' chain: `api_key_file` indirection (load() hydrates the in-memory api_key from a gitignored `.Nebula-secrets/<id>.key`, the four downstream readers http_server/gateway/scheduler/model_forward untouched, public() still only exposes api_key_set) + a `model_registry.merge()` fix so a browser UI save no longer wipes api_key_file (the public view never echoes that field back, so it must be preserved like api_key) + deepseek-flash keeps its true 1M context_window=1024000 (Plan A: P1 narrowed to the 47831 base_url custom pool only; genuine off-origin cloud models are now guarded by P4 instead) + a bilingual README 'model API keys never reach the remote' section. Verified: the real 8099 routes `/api/models/test` and `/models/test` both return HTTP200 `ok:true connected; 2 model(s)` (the key resolved from api_key_file and forwarded with Bearer), secret_scan ALL GREEN (no plaintext in git), models_ctx_window ALL GREEN, full regression REGRESSION ALL GREEN; baseline tag -f kept local-only per convention, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-01-e` (commit `5290a1332df723b7244c95376be36f8928c98377`, README architecture-trade-offs section gained a 'data source' footnote and the tool-surface number was calibrated to the probe value (pure doc); baseline tag -e kept local-only per convention, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-01-d` (commit `cc3d8afc4f8197ed8771a096d8fc067f501d16e8`, the pure-doc commit that registered the -c current-rollback-point section into the ledgers, the direct parent of -e; ledger S8 gate + quick full regression ALL GREEN; baseline tag -d kept local-only per convention, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-12-01-c` (commit `a90d8d17b47e185097f1037f9e3662e1e63d4325`, locking the doc-backfill of "state-semantics raw hex extracted into tokens, single source for dark/light themes": tokens.css top header comment + DESIGN.md §8 register, per family, the values and purpose of the three semantic token families --st-avoid/--st-avoid-tint/--st-avoid-ink (the next-step "avoid" red tier: deep red #d42a10 on light / bright red #ff4326 on dark, auto-switching by theme), --st-wf-queue/think/gen/tool/tail (per-turn timing waterfall segments, same value in both themes, medium-saturation readable on both surfaces) and --st-proposal-warn (decision-card pending-approval badge, amber #e0a23b distinct from orange warn); this round first ran the full --full regression (incl. real-browser e2e) ALL GREEN, post-green re-verified v-baseline-2026-11-30-m -> cb9f2d0 as a WORKING ROLLBACK POINT, then --keep 14 backup-bundle fixed the final authoritative HEAD a90d8d1 into the E/F dual-disk bundle (carrying tag -m; both disks hold an identical 14-bundle set); numstat==--ignore-cr-at-eol zero EOL pollution; baseline tag -c kept local-only per convention, E/F dual-drive bundle as backstop (the bundle already carries this tag))
> Current latest rollback point = `v-baseline-2026-11-30-k` (commit `f71b1dacb113343546de084d9a3edb58fe10b4aa`, locking "the watchdog relaunch of 8099 now minimizes the new console window": gw_watchdog.py's launch() win32 branch used CREATE_NEW_CONSOLE to spawn run_standalone.bat, which popped a focus-stealing normally-shown command-line window on every self-heal; it now sets STARTUPINFO.dwFlags=STARTF_USESHOWWINDOW + wShowWindow=SW_SHOWMINIMIZED(2) so the new console starts minimized, keeping CREATE_NEW_CONSOLE so the gateway stays independent of the watchdog; the POSIX branch already runs detached via start_new_session (no window) and needed no change; runtime-tested the Popen args are valid (child starts, rc=0), watchdog xplat-dispatch gate W1-W5 + full quick regression ALL GREEN, numstat==--ignore-cr-at-eol zero EOL pollution; baseline tag -k kept local-only per convention, E/F dual-drive bundle as backstop (bundle carries this tag); it is the DAG-current latest rollback point, section grouped under its 11-30 naming date)
> Current latest rollback point = `v-baseline-2026-11-30-j` (commit `5abb1aaf128da878a8ecbe33b50a6b75d2fcabd9`, locking "shared KV/VRAM-pool contention auto-resume routes to compaction instead of the immediate resend (Plan A) maybeAutoResume gained a context_contention sub-lane routing to compactConversation (not the default immediate send), compaction shrinks this conversation prompt so it fits the pool then auto-resumes, with an independent contentionChain fuse (currently reusing the empty-round budget) handing back to the human when the pool stays stuck; full 283-suite regression ALL GREEN. **current latest rollback point**)
> Current latest rollback point = `v-baseline-2026-12-01-b` (commit `f8a4535e9a5e2709da964b44b60f013980048f14`, garbage-recycle factory-defaults upgrade: retention 72->1 hours ago (index.html `<option value="1" selected>` + the two fallbacks 72->1 in app.js populateRecycleControls/recycleRetentionH) + category default checks 4->7 all-on (run_logs/dir_logs/tool_log get checked) + category-title wording "4 by default"->"7 by default" (i18n recycle.category one per language); node --check green, i18n 1461x2 green, --full incl. post-green checkout of -b re-verified WORKING ROLLBACK POINT, numstat==--ignore-cr-at-eol zero EOL pollution; baseline tag -b kept local-only per convention, E/F dual-drive bundle as backstop (the bundle already carries this tag)
> Current latest rollback point = `v-baseline-2026-12-01-a` (commit `2166d085d0fd0985799b50680bff133c4b068cd3`, modal top-right close buttons unified from i-chevron (shown as a misleading > by app.css rotate(-90deg)) to the ready-made sprite i-close (X): 11 close buttons in index.html i-chevron->i-close; collapse-style buttons (sidebar-collapse/inspector-collapse etc.) keep the chevron via rotation to express expand/collapse; in lockstep test_group_card_jsdom.mjs a11y lock semantics legitimately updated to #i-close (still load-bearing); full --full ALL GREEN (incl. post-green checkout -i re-verify), numstat==--ignore-cr-at-eol zero EOL pollution; baseline tag -a kept local-only per convention, E/F dual-drive bundle as backstop (the bundle already carries this tag), follow-up HEAD 2e8f54f ledgers the off-line RULES.md entry (modal i-close rule)
> Current latest rollback point = `v-baseline-2026-11-30-i` (commit `96ece6a85293930ffe4b2db69f067ae748102963`, locking the plan-A fix "edit modal open/cancel no longer aborts an in-flight generation round": removed the premature abortStream in openEditModal + added the jsdom gate test_edit_open_no_abort.mjs (with differential load-bearing) + registered it in run_tests SUITES (96ece6a) + HEAD a40e676 registers 2 regression rules; ledger gate S8 green, quick full regression ALL GREEN; this round push main synced the remote, baseline tag -i kept local-only per convention, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-11-30-h` (commit `cfb7fa431ced224688ff22d3563434c7b9b198d5`, the FULL rollback point: rules-only register 63b773d + tools dead-scaffold clean-up eb225b5 + ledger register of the -f/-g sections cfb7fa4; ledger gate S8 green, quick full regression RETURN_CODE 0; this round push main synced remote to cfb7fa4, baseline tag -h kept local-only per convention, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-11-30-g` (commit `63b773d698e527c7d37a83c22c82fb685cb45b8c`, schedule-list dual-check register rule (a single rules-only memory line, 63b773d); quick full regression ALL GREEN (RETURN_CODE 0); this round push main synced remote to the clean-up commit, baseline tag -g kept local-only per convention, E/F dual-drive bundle as backstop)
> Current latest rollback point = `v-baseline-2026-11-30-e`> (commit `5fca9b021dc567386313b63737edac83944507d3`, 11 friendlier out-of-the-box factory defaults 24b6d5d + sync 2 control hints' stale default numbers 3a0263d + CHANGELOG [Unreleased] register 5fca9b0; i18n bilingual 1461x2 green, numstat==--ignore-cr-at-eol zero EOL pollution, the 8099-served i18n.js bytes == on-disk bytes proving a hard refresh picks up the new text)
> (commit `4a5a5315598850836d42549c5c94e899b605c8ef`, two chore registers after schedShowLabel -c: RULES.md off-line sunk-memory register ca8c8af + mcp_servers.json log-size-rotation daily-task register 4a5a531; full --full REGRESSION ALL GREEN, post-green re-verified this tag as a WORKING ROLLBACK POINT)
> (commit `894ddfec15fdcb8dd5477f8dd7012e0ebd671883`, bump the 8080 engine parked-conversation cache slots 12 -> 20 (on the owner's go-ahead): the out-of-repo live config E:\Program Files\Strata-0.2.13\strata-iq3_s.json args entry --conversation-cache-slots 12 -> 20 (only that one slot value touched; mib still 24576, max-context 131072 untouched, LF line endings preserved; backed up as .bak-cache-20261129181135), and the in-repo authoritative snapshot docs/engine-cache-baseline.json updated in lockstep (slots=20 / previous_slots=12 / restore_flags now 20); restarted via _restart_8080.ps1 self-respawn, netstat confirms the listener swapped 15660 -> 10676 and /metrics live-measures slots=20 mib=24576; the full run_tests --full is ALL GREEN (incl post-green, 120.5s); this round pushed origin main fast-forward to 894ddfe; baseline tag -h is kept local per recent convention (not pushed), backed by the E/F dual-disk bundles. Also includes a separate-line RULES.md three-entry chore commit b4d63ad.)
> The "current rollback point / current latest rollback point" wording in each section heading below is a point-in-time snapshot from when that tag was cut (11-21-i, 11-22-d, 11-23-c, 11-24-f, 11-25-n/o/p/q/r/s/t/u, 11-26-a/b/c/d/e/f/g, 11-28-a…g, 11-29-a/b/c/d/e/f/g/h/i/j/k … each was the newest baseline at its time); wherever it disagrees with this overview, this (newest = 11-30-h) section wins.

## 2026-11-21 series cleanup (keep -h = the v0.1.0 current rollback point)

On 2026-11-21 eight all-green milestone tags a~h were cut densely, forming a linear chain; `-h`
(HEAD 93e4727, the v0.1.0 corner-stamp finalization point) is kept as that day's latest representative
and the current rollback point; a~g are older points superseded by a later baseline, and are cleaned up.

| deleted tag | pointed commit | same-day semantics |
|---|---|---|
| v-baseline-2026-11-21-a | 99cdc009d03fd4043e29631b4243037dc8d4d2c5 | sidebar all-hidden 回归修复（decouple sidebarTabs from sampling） |
| v-baseline-2026-11-21-b | b7e338c43b00e9e0abbb31dea241e5af25e4063b | watchdog xplat register + content=None wire normalize |
| v-baseline-2026-11-21-c | bd12c55fac31e73079a95912a895d925898f90d9 | watchdog 8099 relaunch interval 10s->5s |
| v-baseline-2026-11-21-d | b0cd5b6e2822a3485028c7863b94351890b6e758 | CHECK_INTERVAL==5 pinned in watchdog gate |
| v-baseline-2026-11-21-e | 041a3e904ae2e2caecd631ce7b3a71107f08d55a | fs_allowed_roots 3 dirs landed from stale stash@1 |
| v-baseline-2026-11-21-f | 31ddbbd1335beb109d737a7f56832af2991dc21b | workspace tail-drop + reset-order |
| v-baseline-2026-11-21-g | 72d7ac21bf608d1f5a5e26567e4eabd7e2d4680b | review_semantic_log trend_n=30（term1 bundle 固化） |

## Rebuild commands (to restore a cleaned-up tag)

```bat
git tag -a v-baseline-2026-11-21-a 99cdc009d03fd4043e29631b4243037dc8d4d2c5 -m "baseline rollback point @99cdc00: sidebar all-hidden regression fix + gate G root-cause lock"
git tag -a v-baseline-2026-11-21-b b7e338c43b00e9e0abbb31dea241e5af25e4063b -m "baseline: watchdog xplat register + content=None wire normalize chain"
git tag -a v-baseline-2026-11-21-c bd12c55fac31e73079a95912a895d925898f90d9 -m "baseline: watchdog 8099 relaunch interval 10s->5s"
git tag -a v-baseline-2026-11-21-d b0cd5b6e2822a3485028c7863b94351890b6e758 -m "baseline: CHECK_INTERVAL==5 pinned in watchdog gate"
git tag -a v-baseline-2026-11-21-e 041a3e904ae2e2caecd631ce7b3a71107f08d55a -m "baseline: fs_allowed_roots 3 dirs landed from stale stash@1"
git tag -a v-baseline-2026-11-21-f 31ddbbd1335beb109d737a7f56832af2991dc21b -m "baseline: workspace tail-drop + reset-order"
git tag -a v-baseline-2026-11-21-g 72d7ac21bf608d1f5a5e26567e4eabd7e2d4680b -m "baseline rollback point: review_semantic_log trend_n=30 (term1 bundle)"
```


## 2026-11-21 batch cleanup: the 2026-10-22 ~ 2026-11-20 early series (keep -i and the non-ancestor 11-02-f)

The criterion: every commit a deleted tag pointed to is an ancestor of HEAD (master) (confirmed
anc=0 tag by tag with `merge-base --is-ancestor`); deleting the tags loses no commit. The newest
rollback point `v-baseline-2026-11-21-i` and the non-ancestor `v-baseline-2026-11-02-f` (deleting it
would lose a commit) are kept.

### Kept (not deleted)

- `v-baseline-2026-11-21-i` -> 7634820... (current rollback point, newest baseline on the HEAD chain)
- `v-baseline-2026-11-02-f` -> fc8ffd5fafe4ec628779ce5476e06ec37314a5ec (**not a HEAD ancestor**;
  deleting it would lose a commit, so it is kept): docs(rules): land this-round two propose-rules
  after verification (no unicode_escape in path normalization; static guards must pass differential
  self-proof before SUITES, ratchet baseline for known hits) - pure-doc, off-anchor

### Cleaned up (97, rebuild commands below)

```bat
git tag -a v-baseline-2026-10-22 ede2a36d5d8991d0b726f5bea117eefa81f215b8 -m "README: add scratch-hygiene clause to repo-convention section (root tools\ = pure scratch, per-file delete, never broad glob, never cross-dir)"
git tag -a v-baseline-2026-10-22-b 79861f7a968cea0163ca372fb0ef1c7f83c47522 -m "run_tests: post-green hook auto-runs _rollback_verify --no-nest on latest tag (recursion-guarded); _rollback_verify: parameterize --tag + --no-nest"
git tag -a v-baseline-2026-10-22-c 00bb0fd2d41f22561b9891356bd1d6acce5600d4 -m "config: runtime model selection drift committed separately (selected=swift-1.5-iq2_xs promoted, iq3-xxs kept as alternate; not part of the pagesim decision)"
git tag -a v-baseline-2026-10-23 e7dc6173105bba4cfc738d890dbb802098f67f05 -m "docs+rules: i18n two-state preview reuses existing keys (zero new = key-count gate holds); observation anchors referenced by README are promoted to tracked assets"
git tag -a v-baseline-2026-10-23-b 9267663152a75c393f2cafc6299f721bf6f483ff -m "ui: B1 two-state preview for the recommended-only autosteps checkbox (data-i18n phrases + data-state CSS, differential test)"
git tag -a v-baseline-2026-10-23-c 01ef8553f88318db8d97fdefb777478fb9c7a5b2 -m "feat(next-steps): 四档颜色即决定 + 退役勾选框"
git tag -a v-baseline-2026-10-23-d 21ccb8b5d01517708b98bea2ab1b0b4c01ee0abd -m "feat(prompt): next-steps 建议条数软约定放宽 2-4 -> 2-5"
git tag -a v-baseline-2026-10-23-e 18f1bef2a57284e45236705e39deb7294d423bd6 -m "rules+knowledge: land this session's memory entries (deploy_frontend.py /MIR semantics, mirror MD5 state, uncommitted-memory-entries follow-up)"
git tag -a v-baseline-2026-10-23-f b36dd700c4cba945211ca8ed99fb74f2cdb959ed -m "feat(gates): promote mirror-parity reconciliation to a permanent gate (tools/_mirror_parity_gate.py) and register it in run_tests SUITES -- locks the deploy rule that the parasite mirror must be byte-identical to serve/web (self-skips if the mirror folder is absent, no false red)"
git tag -a v-baseline-2026-10-23-g 11dd9bcd8154e1a06332e885c93baaea4e401cd1 -m "feat(frontend): decision card this turn = never auto-driven (human-pick guard, approved 2026-10-23); retired rule 'card turn ships no chips' -> card turn still ships all tiers, guard stops only the automatic run; aligned system-prompt wording; new differential contract test test_card_guard_no_autodrive registered in SUITES"
git tag -a v-baseline-2026-10-24 fe32948c4c49e7ada64768aef0019478e1a01dfa -m "feat(web): finish_reason=length feeds the auto-resume rail (Plan-A gap closed)"
git tag -a v-baseline-2026-10-24-b 7bbc4b7c2a8753b7d380471bf38f98bbd4c229ee -m "config: add local model entries swift-iq3_xxs and swift-iq3_s"
git tag -a v-baseline-2026-10-24-c a7e55faac3484faafcc0296b7b35e0539700ee92 -m "docs(README): advance gate anchors to v-baseline-2026-10-24-b + register this round (pure-doc, does not itself advance anchor)"
git tag -a v-baseline-2026-10-24-d e8b4244aeffd2a11eeee5291b4d150a12189284b -m "feat(rollback_verify): default-inject STRATA_MAX_OUTPUT_CEILING=32768 so the no-env false-red path is dodged (setdefault keeps explicit env authority)"
git tag -a v-baseline-2026-10-24-e 181b90c07d80703e372b325a8d6394c892a258c1 -m "feat(resident-retry): split a SHARED-pool 400 from a true window overflow - quiet one-resend then honest contention wording; differential gate registered (panel-53%% report)"
git tag -a v-baseline-2026-10-24-f 2223e46ae0b7cfe984c8780412e2120e31e2e483 -m "feat(rescue): map a bare server prefix back to its tool when that server exposes exactly one tool (no guessing); multi-tool servers stay prose; hallucinated_tool_call kept consistent via the same prefix map, differential fuzz test extended (15 checks)"
git tag -a v-baseline-2026-10-24-g 9a3ceefe5b122487c7f041343fe2d271b3803048 -m "feat: add undo toast to batchDelete (mirror new-btn pattern), reword delconfirm for undo"
git tag -a v-baseline-2026-10-25 94a42e2470bf0c57ddd8518f820c4a3bcb4514a5 -m "chore: track persistent restart-8099 ps1 so the tree is clean for the post-green gate"
git tag -a v-baseline-2026-10-25-b 71c4b8c611413109d808f016466fe99af56fe092 -m "feat: plan panel shows a complete-badge when fully ticked (symmetric to the close-out reminder); widen memory-card name to wrap (plan-A, gate flipped to lock the widening); + this-round rules landed"
git tag -a v-baseline-2026-10-25-c bed81ff4e44362a2641931290ae179cb5db81a47 -m "chore(css): land prior css anchor leftover (morebtn/opacity), already deployed and mirror-parity green"
git tag -a v-baseline-2026-10-25-d 1a0345d4a444308f2228f0ae50e062824abbcffb -m "test: replace dead mirror-parity gate with single-source gate after parasite retirement"
git tag -a v-baseline-2026-10-25-e 1070e8fb3724d0c4efd170dc8b7a0673030f2bec -m "feat(autosteps): recommended-only toggle drives the filter (default ON = green only, OFF = green+normal); wire loadDrawer/saveSettings/onclick+sub-checkbox, flip T6 differential"
git tag -a v-baseline-2026-10-25-f ff44bd4902b0065dbd7c9041f4abb69154ed18d9 -m "feat(sidebar): allow task ops while another task runs - batchDelete only blocks when the running task is in the selection, new-task-btn/newTaskInWorkspace allowed busy (reference handoff + composer send guard prevents running the new task until the current finishes); new-btn (clear current) stays blocked; i18n reused (no new keys); +T8 differential lock"
git tag -a v-baseline-2026-10-25-g b90402508597ccdd2c5d758fe80ab863f3401d14 -m "chore(config): land runtime model-select drift (iq3-s -> ixxs) so tree is clean for post-green; run-state not this rounds code change"
git tag -a v-baseline-2026-10-27-a e87a1d6ad34e64a2cb26b15a02027f5bebbbd842 -m "fix(mcp-base)+perf(run_tests): graceful exit on dead pipe (A); concurrent suite pool (B)"
git tag -a v-baseline-2026-10-27-b a9e43c6df6cdcca30b2b0238736ecfb9d27ea881 -m "fix(app.js)+test: tool-card title three-state (A+B) - running/progress neutral, ok===false red, ok===true result; new differential gate locks the live-progress-shown-as-error bug"
git tag -a v-baseline-2026-10-27-c 7949da1ef269a9e9a6d7a2f212a4910267d30a96 -m "test(gate): zombie-running finalize gate -- a card left running after turn end drops out of the tick scan (finalize drives 1->0, tick stops); registered in SUITES"
git tag -a v-baseline-2026-10-27-d 14af95683fcfec7b46987120a0828b18fd6bcfe1 -m "test(gate): cut-path finalize gate -- an external stream cut routed through catch must REACH finalize (no body early-return), zombie finalized, tick stops; registered in SUITES"
git tag -a v-baseline-2026-10-27-e 2cf71c2ccd91d349f9c3aa0d795bed694f5a51fb -m "feat(debug): promote debug page from drawer to full tab (memory-page paradigm) - sticky subtabs, card flow, bug box; flip stream_debug gate to new DOM; i18n pairs 1022x2"
git tag -a v-baseline-2026-10-27-f 9f118e8bdbf4001c3ca1a49727301a5c2cf9495f -m "fix(css): shared narrow flow container .about lacked justify-content, so short content got pushed to mid-screen and the sticky sub-tab bar floated (root cause of debug page looking wrong); make flex default explicit -> content+sticky hug the top; gate test_stream_debug ALL GREEN"
git tag -a v-baseline-2026-10-27-g 594507579cb1679d9e413064d6899aa93b89eaee -m "chore(models): runtime drift (daemon-selected model) committed to keep tree clean for post-green"
git tag -a v-baseline-2026-10-27-h 1321303c4596cba8249bb2baed18794ba0e431fd -m "chore(config): models.json runtime drift (selected field) reconciled for clean tree"
git tag -a v-baseline-2026-10-27-i c4fe6ae4123b9f018c7f4dc2bd62b580459b694c -m "perf(memory): A content-visibility light tier + B default recent-50 load-more for KB list"
git tag -a v-baseline-2026-10-28 0bbb90b4002537bf180edac7d5ca5a2c1661225d -m "chore: daemon runtime drift in models.json selected field"
git tag -a v-baseline-2026-10-28-b 50efcc89c35de2e70a51dc032f67feb3c1a9236f -m "fix(frontend): saveChat keeps base64 url when ref is empty (root cause of chat image loss on reload); add differential jsdom gate locking the real saveChat, registered in SUITES"
git tag -a v-baseline-2026-10-28-c 85adc4c407dc782e4ee7f1d05665c96b17d412d1 -m "test(spark): flip the IMG-stripped assertion to lock the new contract (IMG kept via allow-list, unsafe src stripped) - intended contract change from the spark image persistence feature"
git tag -a v-baseline-2026-10-28-d bcfdd0aeab054a668dfdce4349a00831fe52a43f -m "fix(spark/edit-modal): ref-only images survive reload in edit modal (filter+src+dblclick url||ref); spark add-box and list gained dblclick->openImageView delegation; differential jsdom gate 11/11 registered in SUITES"
git tag -a v-baseline-2026-10-28-e 65a5e327e01b5753fb878e75c0bc2556ebfc9875 -m "test: fix F1 static lock to a substring check (ESM strict-mode regex literals forbid brace escapes) + flip the edit-resend default-strategy lock soft->hard per the 2026-10-28 user decision (真删除 leftmost card is now the default)"
git tag -a v-baseline-2026-10-28-f b7c339c3b826c591b25ecff58f10b7531dff93cb -m "test: migrate stream_intel composer gates to contenteditable contract (value->textContent, att-thumb->chip--img)"
git tag -a v-baseline-2026-10-28-g 7ce35914e0a1ebb18e36a86457a0d622c7206eb8 -m "feat(ui): attachment chips show filename on hover title (icon-only, composer + edit modal); paste img keeps alt/title and sanitizeHtml lets IMG alt/title survive; lock via stream_intel icon-only gates"
git tag -a v-baseline-2026-10-28-h 6e7fa13dc37905f81691ffbda7289395b2418ae2 -m "chore: runtime drift - daemon rewrote models.json selected field"
git tag -a v-baseline-2026-10-28-i 9bd6a3ba59e2ab061ef764d350ffb72117555716 -m "feat(ui): image chips unified to a single inline thumbnail (composer + edit modal), name on hover title, hover-revealed delete; ceText rebuilds [img:N] from data-pid so storage/ordering survives; migrate chip--img gates to inline-thumbnail contract"
git tag -a v-baseline-2026-10-29 56178a3debe1aca31236135b7d09826617f9c352 -m "feat(css): shrink spark/composer/bubble-edit image thumbnails 44px to 32px"
git tag -a v-baseline-2026-10-29-a 8f6f25db1b32dfe9940fb7c3960a4cd4bf218ce7 -m "fix(composer): mixed text+image sends keep the typed text (paste path) - makeInlineThumb chips are now contenteditable=false (atomic, browser caret can no longer drop INSIDE the chip), pasteImageToRich moves the caret to AFTER the inserted chip (mirrors insertPlaceholder), and ceTextFromDom descends into a data-pid chip to COLLECT any user text node that landed inside it while still skipping the hover button/icon; differential locks P6 (the reported bug: text inside an atomic chip survives - RED on pre-fix code) + P7 (interleaved) + N3 (button label must not pollute)"
git tag -a v-baseline-2026-10-29-b 3a55667e5ad0defdf3aec1b32351918368a627f2 -m "chore: runtime drift - daemon rewrote models.json selected + bench_cnthink result"
git tag -a v-baseline-2026-10-29-c 8365d24d9ef3c7ef641084679911b67fa061e74e -m "chore(rules): empty-list = real delete intent (Array.isArray not .length)"
git tag -a v-baseline-2026-10-29-d 448b218452efc82ac2bb27450d9520e3ba5ae210 -m "feat(brand): AI display line -> Swift1.5-Qwen3.8Flash-Q3S (title + text, hardcoded HTML, no i18n key)"
git tag -a v-baseline-2026-10-29-e 2e810887b278f548bfec75ab3132d7f76e10c806 -m "feat(brand): tab-badge number text -> near-black #0a140f (was fallback white on green, both themes sub-AA)"
git tag -a v-baseline-2026-10-29-f 0daf65565fbd2a792716c203d263bcccec2c856f -m "feat(web): Backspace deletes an inline image chip (focused/adjacent/selection) with array+DOM splice together"
git tag -a v-baseline-2026-10-29-g ed2f6356be18fafdb8047bd3809533172103f0b4 -m "fix(web): reconcile composer/modal array to DOM before send + MutationObserver on chips (native-Backspace orphan was the source-of-truth gap)"
git tag -a v-baseline-2026-11-01-a d8c4373a9655a35e620fd6bce6ef10c237518123 -m "chore(rules): land leftover RULES line from previous session (README append four-step rule)"
git tag -a v-baseline-2026-11-01-b 757b3405451623519328921a78325ebaecacd211 -m "fix(sparks): preserve pasted images through the spark->chat push (sparkToPush extracts data-pid anchored imgs from s.html and rebuilds text with [img:N] anchors; sendUserMessage gains optional images param, 3 call sites routed through it)"
git tag -a v-baseline-2026-11-01-c 042696af17deb818c53f31cf7f5c2a03a95cda0c -m "feat(sparks): root-cause A migration + gates — migrateSparkDataPid() adds the missing data-pid anchor to a bare-img historical note so sparkToPush re-attaches the image (list shows, bubble drops); registers test_spark_datapid_anchor.mjs + test_spark_datapid_migrate.mjs into the gate list (differential PRE bare->images=[]/POST migrated->images=1 + IDEMPOTENT)"
git tag -a v-baseline-2026-11-02-a a9c505216892e8ef288fb523913ae0381dd10f75 -m "fix(sparks): spark inline thumbnail delete now WORKS -- bindInlineThumbDelete wires the three spark containers onto their own handler sparkThumbDelete(); stored-spark delete persists s.html via saveSparkEdit (chip dropped), add-box rides the shared editAttachments array, composer/modal stay on removeThumb. Gate test_spark_thumb_delete.mjs upgraded from root-cause lock to post-fix behavior lock: 5 static locks + 8 real-DOM-click differential pairs (stored-path delete/add-box array/composer control), 13/13 GREEN"
git tag -a v-baseline-2026-11-02-b ec5f82bccff4cfc7317624f237fa55298c037a13 -m "fix(sparks): delete-button icon no longer dies on SAVE -- sanitizeHtml USE-href whitelist broadened to ALSO accept the in-page sprite path web/sprite.svg# (icon() emits exactly that href); a paste-time chip was raw DOM so the icon showed, but SAVE ran sanitizeHtml which stripped the path-prefixed href -> empty <use> -> blank icon -> dead-shell delete button (the reported symptom). Off-site href STILL stripped (XSS net intact). Gate test_spark_thumb_icon.mjs upgraded to POST-FIX behavior lock (FIX survives + bare-# control + XSS-net), 5/5 GREEN; registered in SUITES"
git tag -a v-baseline-2026-11-02-d 9f229e7da3c7616656435ef2ea4a50080c4197e3 -m "fix(sparks): Shift+/ now types a question mark inside contenteditable inputs (edit-area / spark-add-input / spark-edit-ta) -- the global ? shortcut guard (app.js:8946) only exempted #input and TEXTAREA, so focused contenteditable DIVs fell through to preventDefault and popped the shortcut popover instead of typing; exemption now ALSO calls the existing isCE() helper. Root cause PINNED by reading the real focus-exemption. Gate test_question_key_contenteditable.mjs: static lock on the broadened exemption + runtime differential isCE true on the 3 shapes / false on a plain div (shortcut preserved), 9/9 GREEN; registered in SUITES"
git tag -a v-baseline-2026-11-02-e f806533d6c002ec4aaea3fe3a44b8fe887e19602 -m "feat(frontend): closing-out backstop (B mechanism) - renderNextSteps draws a minimal info-tone reminder when a closing-out turn (all-ticked plan OR a live decision card) has NO chips, so a missed fence is visible instead of purely model self-discipline; a plain empty-steps turn stays hidden so the existing hidden-on-empty gates stay green. New differential gate test_closeout_backstop (A/B/C/D + i18n pair) registered; i18n closeoutremind zh+en added; typo kun->wei fixed via read-back"
git tag -a v-baseline-2026-11-02-g 82117ac9ee52ea36ce4b86c9345b267f9ba718ed -m "perf(pixel-gate): parallelise the Edge capture segment with ThreadPoolExecutor (auto-scaled min(scenes,cpu,cap), per-scene profile) - differential contract A/C visible + B blank still locked after the change"
git tag -a v-baseline-2026-11-02-h 046aa722d30216116c567c643c54180bbeaa3d8b -m "fix(proposal-card): guard pros/cons type before .map in streaming render (real bug-log stack hit proposalCardHtml) - a quantized model sometimes writes pros/cons as a STRING, the old (o.pros||[]) guard returned that truthy string and .map threw EVERY streaming frame (8-shape direct-call probe all NO-THROW -> the crash is the decision-card render path, not markdown()); fix = Array.isArray gate (array renders, truthy string keeps content as one li, falsy empty); differential lock T7 added to test_proposal_card (string no-throw POS + array POS + absent NEG), differential-proof: red on the old code, green after"
git tag -a v-baseline-2026-11-02-i db9ce52d27e0dbd7ca1b15cbcac925e10c0b7111 -m "fix(compact-overflow): keep the generic red toast quiet on the compact-turn overflow error (the pendingCompact branch is its single owner: one accurate chunkfail notice + reroute through the chunked escape hatch); the catch used to DOUBLE-report this exact wording with a scary banner. Guard = skip the generic toast when pendingCompact AND the error matches this wording; a plain error still reports (differential control). New differential gate test_compact_overflow_quiet (TARGET quiet 0 / CONTROL reports 1, both proven to reach the stream), registered in SUITES; RULES anchor-chain rule landed."
git tag -a v-baseline-2026-11-02-j 4900fa0a77886aacc496e956dab2a9ff1d33d962 -m "feat(gate): orphan-chain gate -- post-green hook leaves HEAD detached, so a pure-doc register commit lands on it as an ORPHAN (master unmoved, branch --show-current empty, thrice reproduced). Live probe locks HEAD==master-tip AND on-branch; differential builds a REAL orphan in a temp repo and proves the predicate catches it (so the green is load-bearing, not vacuous). Registered in SUITES."
git tag -a v-baseline-2026-11-03-k 298b6e1e44f2ba21f9f95501b961244ccd7cc4d2 -m "feat(gates): A hidden-page compensating paint + B switch-back immediate paint, each with a differential gate. A: liveTimer paints the live session's body when document.hidden (rAF is paused by the browser on hidden pages); single-variable differential (only document.hidden differs, noop-rAF simulates the pause). B: renderChat tail paints immediately via paintLive() so switching back shows the newest chunk without waiting for the next rAF. Both gates registered in SUITES."
git tag -a v-baseline-2026-11-02-k 870369e298d33796a19bf227a0e4fcb99c479928 -m "feat(next-steps): live custom-text preview + IME/paste refresh on the composer (gate D)"
git tag -a v-baseline-2026-11-02-l 7307dd148b1c4a608a42c97dd86f5c00f8d2b1d8 -m "fix(spark-rerun): done-state button uses its own class spark-rerun (pending/error keep spark-exec) so the existing test_spark M1 contract (.spark-exec = pending only) holds unchanged, and click delegation also recognises spark-rerun so Re-run still works -- resolves the design collision without rewriting any test assertion"
git tag -a v-baseline-2026-11-03-m 1caac8f0ceeb301a98651eb0087f124ea70a0c20 -m "test: hr regex semantics baseline gate (ReDoS disproved, not autosize root cause); registered in SUITES"
git tag -a v-baseline-2026-11-03-n 972971d605dbe881319e60c0234569fd73c09def -m "feat(auto-resume): run to natural completion, fuse only on true loops; A main stop reads editable settings.autoresumeMax(24), B empty_round own separate budget(default 2), C i18n hint no longer hardcodes 3 (both langs); lane differential gate test_autoresume_lanes registered"
git tag -a v-baseline-2026-11-02-o 7b58ea771d26f466950dfc0d5d4de7e587ca0968 -m "feat(auto-resume): early-done lane (A+B) -- closing line while the model's OWN plan checklist still has UNCHECKED boxes = premature, not done; new fourth lane with its own counter+budget(2), never borrows main chain. B resume.cmd carries the plan self-check hard-constraint in BOTH langs (en restored to original sentence-open so the existing gate lock holds). differential gate test_early_done_lane registered (16/16 green, single-variable box-count load-bearing)"
git tag -a v-baseline-2026-11-03-a dfcfc0af1e9b110a5b9a73e9d877beb76d5283ee -m "fix(viewer): image-viewer CARD now hugs its content so a small original no longer sits in useless empty margins. Root cause: .img-viewer__card had a FIXED width:min(92vw,1100px) + flex-center body -> large blanks around a small picture (the img itself was never deformed; object-fit:contain + max-*, no !important). Fix = card width:fit-content with the upper bound retained as max-width:min(92vw,1100px) so LARGE images stay capped. New differential gate test_viewer_card_fit_content.mjs registered in SUITES."
git tag -a v-baseline-2026-11-03-b 78cdaadad010c14273e775aa74cdc4829e24e46b -m "fix(bugbox): double-click an inline thumbnail opens the viewer instead of folding the row (WIP-anchor)"
git tag -a v-baseline-2026-11-03-p 8e7e6badfc36a814821039e7fc5cc6f6b035841c -m "feat(footer): plan-A progressive reveal -- the streaming footer lights send-time-known data, above all the SEED (anchor-tip)"
git tag -a v-baseline-2026-11-03-q 5b3d46484d477615b91e62f09e9df84b3d67502a -m "feat(pagesim): scanScripts src resolve fallback mirrors _serve_static strip-first-segment"
git tag -a v-baseline-2026-11-03-r f5605c76611a20f9edb8d881949dab411675e039 -m "fix(paste): guard paste+upload on per-model modelAcceptsImages, not global health.images"
git tag -a v-baseline-2026-11-04-a c7991fdca89dbcbe475f41d0c8cd696c8af808bd -m "feat(pill): real tok/s on thinking/generating/tool states; kill first-frame Infinity"
git tag -a v-baseline-2026-11-04-b 0d37fe2727a0c16bdc76bba051257ac2c7a3b8c2 -m "feat(pill): idle copy uses its own key mon.pill.endpoint.idle (zh+en paired)"
git tag -a v-baseline-2026-11-04-c 710aa4d8f0a61ddcad1941ae560155dae6bcd5f6 -m "feat(models): expose context_window in model UI + make modal scrollable; declare 131k for swift-iq3_xxs"
git tag -a v-baseline-2026-11-05-a ba6ebcbf35b6c8456a975fcc2129abb517afb6d7 -m "monitor: raise decode byte/token estimate 3.5 -> 5.1 (backend+tooltip+test), RULES +5, model config drift"
git tag -a v-baseline-2026-11-05-b 6cd90d05b530a80d3a47e950158f372ee0392777 -m "fix(compact): cap chunked-compact re-entry + measure injection budget + slider"
git tag -a v-baseline-2026-11-05-c f999bed25be8deb8b27d208b42dd7c866fc6ac40 -m "chore(memory): record 8099 self-suicide restart rule (separate launch + report-evidence)"
git tag -a v-baseline-2026-11-05-d 0284de4b12efbc31b97639efd81a2c98cd963a18 -m "fix(rollback-verify): derive workspace root from __file__ (migration-proof)"
git tag -a v-baseline-2026-11-05-e a9b7170d628078271b64378b3c645ae52fb58eb7 -m "feat(nebula): raise orbit-spin clamp 40 -> 160 so animation can resolve fast vs slow"
git tag -a v-baseline-2026-11-05-f 150cf31f88dbdbb13f172fb4145408d5246fba1f -m "chore(memory): land leftover RULES entry (self-suicide guard, round ee1b35b)"
git tag -a v-baseline-2026-11-05-g 85ee4d8d010948e06c6f882b4f0408499d0d73ac -m "chore: runtime drift from daemon (mcp_servers.json + models.json)"
git tag -a v-baseline-2026-11-08-a 571fb50fde0edb1a74f32aaa4519d480ef8c435d -m "test(compact): static anchor locking the 3 custom 47831 models at context_window=131072 (not monitor default 32768) + sync continue-bends-send stub for the C2 activeId global + register the gate; chore: models.json runtime drift (selected=swift-iq3_s)"
git tag -a v-baseline-2026-11-08-b 00ab005b7a518edc0ccf572c2e2d24dfe263aa08 -m "chore: rules update, mcp path migration to current workspace, bat console width, utf-8-sig BOM tolerance in config_loader+gateway, encoding_canary ps-nobom downgraded to warn-only"
git tag -a v-baseline-2026-11-08-c 0020782515be5bc8f3363a261580060b1f2e6367 -m "fix(compact): chunk-budget SAFETY factor 0.92 in compactReqBudgetChars - CJK-heavy chunks run ~1 char/token vs the 1.8 perTok estimate, so a full chunk + inject + reply overflowed the real window -> engine 400 -> 'even when compacting' -> empty summary; gate test_safety_pad_gate.mjs (static lock + WITH/NO-PAD differential, registered in SUITES after test_chunkretry); chore: models.json runtime drift (selected=unsloth-ud-q4_k_xl)"
git tag -a v-baseline-2026-11-08-d b84b306766b6223242c1bc2d8525999d296a94e8 -m "feat(ctx): split fixed-overhead vs history in occupancy bar (scheme C) + archive low-freq rules to lazy knowledge.md (scheme A)"
git tag -a v-baseline-2026-11-09-a 895595c1584a59c4725eedf52c57e284d923d800 -m "docs(manifest): log real-machine acceptance of the continue-btn cut-truncation fix"
git tag -a v-baseline-2026-11-12 8fd71593d95a6aeeebfc01b94f64481f4f85b473 -m "feat(tests): make --quick the daily default tier, full explicit for release"
git tag -a v-baseline-2026-11-12-a 8fd71593d95a6aeeebfc01b94f64481f4f85b473 -m "feat(tests): make --quick the daily default tier, full explicit for release"
git tag -a v-baseline-2026-11-12-b 7673810438067fa1f41b0310b267b2ee83f0184f -m "fix(schedule): deliver payload carries workspace so scheduled sessions group correctly; drop stale (pending) label on session_stream"
git tag -a v-baseline-2026-11-12-c ecdb0f6a2943eee0c132dbe83361d807ccde38af -m "docs(readme): 登记 agent 工具改调度→侧栏自动刷新 A+B（feat 28d0e14，像素层 A 兜底肉眼复验通过）"
git tag -a v-baseline-2026-11-12-d 9429a71077055aa23dedbc13b40c8ffbdca9b4e9 -m "feat(brand): 空态白泽hero SVG+brand/pill星尘改五行命名(承接品牌改名功能线de523cc)"
git tag -a v-baseline-2026-11-12-e 20ce57dabafef878b44baa9562604cd1fa5d0d65 -m "feat(web)：压缩后自动续跑开关 settings.compactResume + 差分门禁"
git tag -a v-baseline-2026-11-12-f e80a5e2acacf8f2c7d9561b060cd22a7602fb233 -m "feat(websearch): pinyin brand-trap dictionary + in-tool guidance"
git tag -a v-baseline-2026-11-19-a bb06f16d380132ee820ecacc90f6a688b3958bee -m "fix(tools): selfcheck 日志目录自检注释统一为真实名 turn.jsonl"
git tag -a v-baseline-2026-11-20-a 47d1f0fb6ed1206677e7059dde57330e03cdee11 -m "feat(网关)：/api/version 路由补进 http_server 精确路由链（8099 重启后 tooltip 端到端生效）"
git tag -a v-baseline-2026-11-21-h 93e4727c6b2eb41b5a24de5735ecefce2427d334 -m "chore: 版本号 0.1.00 → 0.1.0（VERSION 源 + 前端静态兜底角标）"
```

## 2026-11-25 series (cont.): current rollback point upgraded to k then l (back-end modularization, all green)

This round cut named rollback point `v-baseline-2026-11-25-k`, pointing at commit `f4f7d4d75`
(`refactor(serve): extract tokenizer family out of server.py into serve/tokenizer.py`): the mutually decoupled
*incremental-decode + stop-string* family (ByteTokenizer / Detokenizer / stop_strings + OPENAI_MAX_STOP /
StopMatcher) lifted whole out of the 7,290-line `serve/server.py` monolith into a new module
`serve/tokenizer.py` — stdlib `codecs` only, no server globals; call sites keep their original names via a
try/except import. `test_pure_modules.py` gained its 12th module (3 load-bearing tests); CHANGELOG gained a
Changed entry (zh+en). Full regression measured ALL GREEN. This was the first back-end extraction in the chain.

Then this round cut named rollback point `v-baseline-2026-11-25-l`, pointing at commit `5f136f1a2`
(`refactor(serve): extract approval family out of server.py into serve/approval.py`): the mutually decoupled
*tool-approval policy* family (_DESTRUCTIVE_SHELL / _DESTRUCTIVE_SYMBOLS / _APPROVAL_TOOLS / _needs_approval /
_auto_deny / _approval_desc) lifted whole into a new module `serve/approval.py` — stdlib `json` + `re` only, no
server globals; `_PERM_TIERS` stays, call sites keep their original names via a try/except import. The textual
lockstep in tests/test_registry_server.py (approval.yaml ↔ frozenset) had its capture source moved from
server.py to approval.py (load-bearing); test_pure_modules.py gained its 13th module (3 load-bearing tests).
Full regression measured ALL GREEN. This is the second back-end extraction in the chain (after -k tokenizer).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-k | `f4f7d4d753f6ba1be6aa9964c7fff5ca15b070eb` | refactor(serve): tokenizer family extraction (1st back-end step; full regression ALL GREEN; confirmed on remote via ls-remote) |
| v-baseline-2026-11-25-l | `5f136f1a2c24ea90725827726731ccb9e4115510` | refactor(serve): approval family extraction (2nd back-end step; full regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: both are already on the remote (this round pushed origin main + each tag individually, main
0 0 synced, ls-remote hits both tags; bundle `strata-bundle-20261125-143554` already contains -l, E/F dual-drive
clone-rehearsal reproduced; the earlier bundle `strata-bundle-20261125-135313` contained -k).

### Rebuild commands (to restore named rollback points k / l)

```bat
git tag -a v-baseline-2026-11-25-k f4f7d4d753f6ba1be6aa9964c7fff5ca15b070eb -m "baseline: lock rollback point at f4f7d4d (first back-end extraction: serve/tokenizer.py family); full regression ALL GREEN"
git tag -a v-baseline-2026-11-25-l 5f136f1a2c24ea90725827726731ccb9e4115510 -m "baseline: lock rollback point at 5f136f1 (second back-end extraction: serve/approval.py family); full regression ALL GREEN"
```


## 2026-11-25 series (cont.): current rollback point upgraded to m (3rd back-end extraction: serve/conv_cache.py + bump 0.1.1-rc.1, all green)

This round cut named rollback point `v-baseline-2026-11-25-m`, pointing at commit `be31910`
(`feat(serve): extract conv_cache family into serve/conv_cache.py + bump 0.1.1-rc.1`): the mutually decoupled
*conversation-cache log reader* family (`ConvCacheLog`, the engine-stderr log reader + `conversation_cache_view`,
the Monitor card assembler) lifted whole into a new module `serve/conv_cache.py` — stdlib `os`/`re`/`time` only, no
server globals; call sites keep their original names via a try/except import, no textual-regex capture source was
involved (only two call sites in server.py); test_pure_modules.py gained its 14th module (2 load-bearing tests).
The same round sealed the verified [Unreleased] content into a new CHANGELOG section [0.1.1-rc.1] - 2026-11-25 and
bumped VERSION 0.1.0 -> 0.1.1-rc.1 (the back-end /api/version single-sources the VERSION file) plus the index.html
static fallback badge. Full regression measured ALL GREEN. This is the third back-end extraction in the chain
(after -k tokenizer, -l approval).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-m | `be319105105fb8ecdcdca802df8d41a9e16d5a76` | feat(serve): conv_cache family extraction + bump 0.1.1-rc.1 (3rd back-end step; full regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + push origin v-baseline-2026-11-25-m,
main 0 0 synced, ls-remote hits tag -m; bundle `strata-bundle-20261125-150412` already contains -m, E/F dual-drive
clone-rehearsal reproduced).

### Rebuild command (to restore named rollback point m)

```bat
git tag -a v-baseline-2026-11-25-m be319105105fb8ecdcdca802df8d41a9e16d5a76 -m "baseline: lock rollback point at be31910 (3rd back-end extraction: serve/conv_cache.py; bump VERSION+CHANGELOG to 0.1.1-rc.1); full regression ALL GREEN"
```


## 2026-11-25 series (cont.): current rollback point upgraded to n (4th back-end extraction serve/engine_diag.py + modularization doc + cut release 0.1.1, all green)

This round cut named rollback point `v-baseline-2026-11-25-n`, pointing at commit `29e1f10` (release 0.1.1). It
carries two commits: `23c1588` lifted the mutually decoupled *engine exit-status / start-log diagnostics* family
(`start_failure_hint` / `engine_exit_words` / `engine_crashed` / `start_log_marks` — four pure functions — plus the
four constants they read: `DRAFT_HEAD_FAIL` / `DRAFT_HEAD_HINT` / `_WIN_CRASH` / `TRANSIENT_START_MARKS`) whole into
a new module `serve/engine_diag.py` (stdlib os/signal only, no server globals; try/except import shim); test_pure_
modules.py gained its 15th module, and a bilingual doc `docs/backend-modularization(.en).md` was created logging the
full extraction-chain progress. `29e1f10` de-RC'd the 0.1.1-rc.1 candidate — repeatedly ALL GREEN across the full
regression — into the official release 0.1.1 (VERSION + the index.html badge + the CHANGELOG section header, three
places in step) and cut the v0.1.1 release tag to trigger build-release.yml CI. `cpu_isa_words` / `start_exit_note` /
`START_RETRIES` / `transient_start_failure` (start-retry + CPU-instruction-set probe, a heterogeneous responsibility)
stay in server.py. Full regression measured ALL GREEN. This is the fourth back-end extraction rollback point in the
chain (after -k tokenizer, -l approval, -m conv_cache) and the first official release point.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-n | `29e1f10b60d7ec9e44ca1d11d03eb5ef945a3882` | release 0.1.1 (engine_diag extraction + modularization doc + de-RC official release; full regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + push origin v0.1.1 + push origin
v-baseline-2026-11-25-n, main 0 0 synced, ls-remote hits tag -n; bundle `strata-bundle-20261125-153044` already
contains -n, E/F dual-drive clone-rehearsal reproduced).

### Rebuild command (to restore named rollback point n)

```bat
git tag -a v-baseline-2026-11-25-n 29e1f10b60d7ec9e44ca1d11d03eb5ef945a3882 -m "baseline: lock rollback point at 29e1f10 (4th back-end extraction serve/engine_diag.py + backend-modularization doc + cut release 0.1.1 de-RC from 0.1.1-rc.1); full regression ALL GREEN"
```


## 2026-11-25 series (cont.): current rollback point upgraded to o (5th back-end extraction serve/exceptions.py exception hierarchy, all green)

This round cut named rollback point `v-baseline-2026-11-25-o`, pointing at commit `a6afc2a` (`feat(serve): extract
exception hierarchy into serve/exceptions.py`): the mutually decoupled *engine / session exception hierarchy* family
(`EngineDied` / `EngineStarting` / `ClientGone` / `ModelBusy` / `EngineSilent` (subclassing EngineDied) /
`EngineNonFinite` / `SessionRefused` (with its kind->HTTP status property) / `EngineStuck` / `GpuBusy` (with
retry_after) — nine classes) was lifted whole into a new module `serve/exceptions.py`. They inherit only builtins
(RuntimeError / Exception / ValueError) or one another — zero imports, zero server globals; all nine classes'
references live inside server.py with no cross-file or textual-capture-source fallout, and call sites go through a
try/except double-path import. The AST out-deps=0 scan confirms this is the purest, most cohesive zero-dependency
family right now (real diff: server.py 4 added / 63 removed). test_pure_modules.py gained its 16th module (one test:
the fatal inheritance chain + a ValueError-vs-RuntimeError three-bases-are-distinct differential + the kind->status
mapping + the retry_after load), and docs/backend-modularization(.en).md gained a 16th row, keeping the three places
in lockstep at 16 modules. Full regression measured ALL GREEN. This is the fifth back-end extraction rollback point
in the chain (after -k / -l / -m / -n).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-o | `a6afc2a6ee1e8ea07b5740d77814a4044d9411b6` | feat(serve): exceptions hierarchy extraction (5th back-end step; full regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + push origin v-baseline-2026-11-25-o, main
0 0 synced, ls-remote hits tag -o; bundle `strata-bundle-20261125-160340` already contains -o, E/F dual-drive
clone-rehearsal reproduced).

### Rebuild command (to restore named rollback point o)

```bat
git tag -a v-baseline-2026-11-25-o a6afc2a6ee1e8ea07b5740d77814a4044d9411b6 -m "baseline: lock rollback point at a6afc2a (5th back-end extraction: serve/exceptions.py engine/session exception hierarchy; full regression ALL GREEN)"
```


## 2026-11-25 series (cont.): current rollback point upgraded to p (front-end chain new round serve/web/app_utils.js splitPath + back-end wrap-up doc, all green)

This round cut named rollback point `v-baseline-2026-11-25-p`, pointing at commit `58d0955` (`feat(web): extract
splitPath into app_utils.js`): after the back-end chain concluded naturally, the extraction turned to the front-end
`app.js` (an 11,935-line monolith) and, under the same discipline, surfaced the zero-dependency cohesive leaf
`splitPath` (splits an absolute path into clickable breadcrumb segments, Windows-flavoured: C:->C:\ drive root, a
leading / is root-relative) — it belongs to the same *path-handling* family as the existing firstPath already in
app_utils.js and was lifted whole into `app_utils.js`. It references only its argument + String/Array/RegExp builtins,
zero app.js globals, zero DOM; referenced in exactly two places in app.js with no textual-capture source, and the call
site keeps its original name. Blast radius: test_app_utils_contract.mjs EXPORTS gains splitPath, test_app_utils_jsdom.mjs
gains a behaviour gate, and test_workspace_picker.mjs merges app_utils.js + app.js into one win.eval scope. This round
also registered the back-end modularization wrap-up (CHANGELOG) + the ledger top overview (o→p). Full regression
measured ALL GREEN. This is the first rollback point of the front-end chain's new round after the spark family pause.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-p | `58d0955c379e8fc944b1b0372c91cb2294d21d09` | feat(web): splitPath extraction into app_utils.js (front-end chain new round + back-end wrap-up doc; full regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + push origin v-baseline-2026-11-25-p, main 0 0
synced, ls-remote hits tag -p; bundle `strata-bundle-20261125-164121` already contains -p, E/F dual-drive clone-rehearsal
reproduced, keep-14 pruned).

### Rebuild command (to restore named rollback point p)

```bat
git tag -a v-baseline-2026-11-25-p 58d0955c379e8fc944b1b0372c91cb2294d21d09 -m "baseline: lock rollback point at 58d0955 (front-end chain new round: splitPath extracted into app_utils.js; back-end modularization wrap-up doc; full regression ALL GREEN)"
```


## 2026-11-25 series (cont.): current rollback point upgraded to q (front-end chain round 2 serve/web/app_utils.js proposalMarkdown, all green)

This round cut named rollback point `v-baseline-2026-11-25-q`, pointing at commit `5e5cb71` (`feat(web): extract
proposalMarkdown into app_utils.js`): continuing the splitPath round, under the same discipline (zero external
dependency AST out-deps=0, zero app.js globals, zero DOM, no mutation) the cohesive leaf `proposalMarkdown` surfaced
(it serialises a proposal decision-card object into a human-readable markdown document: title + verified-state + options
comparison table + evidence + next) — it belongs to the same *markdown-render* family as the existing mdKindOf/mdImageTag
already in app_utils.js and was lifted whole into `app_utils.js`. It references only its argument's fields plus
Array/String/template builtins; referenced in exactly two places in app.js (one call site inside saveProposalToFile + one
definition), no regex-source capture, and the call site keeps its original name. Blast radius: test_app_utils_contract.mjs
EXPORTS gains proposalMarkdown, test_app_utils_jsdom.mjs gains a 5-assertion behaviour gate, and test_proposal_card.mjs's
Object.assign boot list gains proposalMarkdown (under outside-only, a top-level function does not cross win.eval scope).
This round also added the front-end round-2 CHANGELOG entry + ledger symbol-list row #35 (title count 34→35) + the top
overview (p→q). Full regression measured ALL GREEN.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-q | `5e5cb71fe9a73d95f38d9b9926063b9de3c78308` | feat(web): proposalMarkdown extraction into app_utils.js (front-end chain round 2, markdown-render family; full regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + push origin v-baseline-2026-11-25-q, main 0 0
synced, ls-remote hits tag -q; bundle `strata-bundle-20261125-171323` already contains -q, E/F dual-drive clone-rehearsal
reproduced, keep-14 pruned).

### Rebuild command (to restore named rollback point q)

```bat
git tag -a v-baseline-2026-11-25-q 5e5cb71fe9a73d95f38d9b9926063b9de3c78308 -m "baseline: lock rollback point at 5e5cb71 (front-end chain round 2: proposalMarkdown extracted into app_utils.js markdown-render family; full regression ALL GREEN)"
```

## 2026-11-26 series (cont.): current latest rollback point upgraded to d (back-end extraction chain step 6 + flaky fix + app_utils self-describing index, all green)

Owner sign-off: push this round's single commit to origin (behind=0 fast-forward, confirmed 0 0), then cut named rollback point `-d`
(annotated) at HEAD. `-d` is an annotated tag whose message records only facts actually verified by a real run (full regression
--full ALL GREEN incl. post-green hooks). This round's commit `505406e`:

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-d | `505406e6741ce425202c43db7d32dcf4bbddac90` | refactor(serve): sampling block extracted into req_args (byte-identical + diff test) + fixed schedule-contract flaky + app_utils self-describing index (full regression ALL GREEN) |

**On the remote**: already on the remote (this round pushed origin main, then pushed `v-baseline-2026-11-26-d` alone; main 0 0 synced,
ls-remote hits tag -d deref == 505406e6741ce425202c43db7d32dcf4bbddac90).

### Rebuild command (to restore named rollback point d)

```bat
git tag -a v-baseline-2026-11-26-d 505406e6741ce425202c43db7d32dcf4bbddac90 -m "baseline: sampling block extracted to req_args (byte-identical, diff test), schedule-contract flaky fixed (bounded poll), app_utils 42-sym/14-family doc index. Full regression --full ALL GREEN (incl post-green hooks)."
```

### app_utils.js extraction-chain full symbol inventory (source of truth = the EXPORTS list in tests/test_app_utils_contract.mjs, 42 total)

The symbols below have been moved whole from app.js into `serve/web/app_utils.js`; app.js no longer redefines them (contract two-way lock: app_utils must define + app.js must not redefine).
Load-order rule: index.html must load `<script src="web/app_utils.js">` before `web/app.js` so that app_utils, loading first, exposes the symbols below as globals for app.js call sites to use.

| # | symbol | topic group |
|---|---|---|
| 1 | `timeStr` | misc basics |
| 2 | `fmtBytesSel` | misc basics |
| 3 | `parsePlanItems` | plan/proposal text |
| 4 | `extractNextSteps` | plan/proposal text |
| 5 | `extractProposalsFromText` | plan/proposal text |
| 6 | `detectLang` | misc basics |
| 7 | `firstPath` | path/scope |
| 8 | `nextScopeUp` | path/scope |
| 9 | `nextScopeDown` | path/scope |
| 10 | `clone` | misc basics |
| 11 | `classifyTool` | tool-result classification |
| 12 | `bugBoxSigKey` | bug-box aggregation |
| 13 | `bugBoxStats` | bug-box aggregation |
| 14 | `bugBoxGroups` | bug-box aggregation |
| 15 | `thinkPeek` | pure think-text transforms |
| 16 | `dedupeThink` | pure think-text transforms |
| 17 | `configValue` | stateless helper |
| 18 | `safeCut` | stateless helper |
| 19 | `taskOrder` | stateless helper |
| 20 | `pickSeed` | stateless helper |
| 21 | `snapSent` | stream/think path |
| 22 | `toolSeq` | stream/think path |
| 23 | `noteStreamPhase` | stream/think path |
| 24 | `assembleStreamBubbles` | stream/session record |
| 25 | `computeWaterfall` | stream/session record |
| 26 | `nebTaskFromTool` | tool/task-name parsing |
| 27 | `inflightToolName` | tool/task-name parsing |
| 28 | `mdKindOf` | markdown render (kind by url) |
| 29 | `mdImageTag` | markdown render (image-tag construction) |
| 30 | `buildCtxArr` | context compaction (build compaction input array) |
| 31 | `renderMsgForCompact` | context compaction (per-message render+truncate) |
| 32 | `sparkIsExecuted` | spark execution check (pure boolean) |
| 33 | `sparkTimeCompare` | spark sort (pure comparator) |
| 34 | `splitPath` | path/scope (this round: app.js -> app_utils.js) |
| 35 | `proposalMarkdown` | markdown render (this round: app.js -> app_utils.js) |
| 36 | `designFileName` | string/identifier normalisation (this round: app.js -> app_utils.js) |
| 37 | `safeGroup` | string/identifier normalisation (this round: app.js -> app_utils.js) |
| 38 | `endpointKey` | string/identifier normalisation (this round: app.js -> app_utils.js) |
| 39 | `normalizeTags` | string/identifier normalisation (this round: app.js -> app_utils.js) |
| 40 | `toolResultText` | string/identifier normalisation (this round: app.js -> app_utils.js) |
| 41 | `_memEstTokens` | memory-text metrics (this round: app.js -> app_utils.js) |
| 42 | `_memEntryCount` | memory-text metrics (this round: app.js -> app_utils.js) |

## 2026-11-26 series (cont.): current latest rollback point upgraded to e (zh/en double-ledger alignment + RULES other-line landing, doc-only)

Owner sign-off: push this round's close-out commits to origin (behind=0 fast-forward, confirmed 0 0), then cut named rollback point `-e` (annotated) at the final HEAD. Because the owner asked to freeze the en ledger and this round's close-out **together**, `-e` points at the final HEAD `b67480a6f693fd9781ea1117262ae4ffe743c358` after items 2+3 (en/zh alignment 892619f + RULES landing b67480a), not the earlier 010a2ba. Two independent chore commits this round:

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-e | `b67480a6f693fd9781ea1117262ae4ffe743c358` | docs(archive.en): en ledger backfilled to the 11-26 series + app_utils 42-symbol inventory section (zh/en fully aligned) + chore(rules): other-line entry landed (doc-only, no code change) |

**On the remote**: already on the remote (this round pushed origin main, then pushed `v-baseline-2026-11-26-e` alone; main 0 0 synced, ls-remote hits tag -e deref == b67480a6f693fd9781ea1117262ae4ffe743c358).

### Rebuild command (to restore named rollback point e)

```bat
git tag -a v-baseline-2026-11-26-e b67480a6f693fd9781ea1117262ae4ffe743c358 -m "baseline: en ledger fully aligned to zh (11-26 series backfill + app_utils 42-symbol inventory section) + RULES other-line drift landed. Doc-only; tag points at the double-ledger alignment + RULES landing commit b67480a."
```

## 2026-11-25 series (cont.): current latest rollback point upgraded to r (WorkBuddy-trace purge: 137 test anchors + display strings + fallback, quick regression all green)

This round cut named rollback point `v-baseline-2026-11-25-r`, pointing at commit `835dad4` (`chore(workbuddy): purge stale WorkBuddy path traces from test harness + display + node fallback`): it removed the WorkBuddy-era paths left over after the project migrated to `E:\Nebula\NebulaBaize`. The runtime was already clean (the active mcp_servers.json launches the local .venv); the residue sat in the test-harness path anchors and a few display strings:

- **Scheme A** (load-bearing test anchors + display strings): the `createRequire("C:/Users/sk/.workbuddy/binaries/node/workspace/")` in 137 test files -> `E:/Nebula/NebulaBaize/` (the workspace-root node_modules holds the real jsdom/playwright; the old base dir no longer exists and was previously reached only through a NODE_PATH ancestor fallback); the `mem.kb.path.ph` placeholder in i18n (both langs), the `test_runtime_config_frontend.mjs` stub path, the stale python candidate line in `setup.bat`, and the doc examples in `test_registry_server`/`test_skillhub` -> all WorkBuddy-free.
- **Scheme B** (node/python fallback -> the system install): the node fallback in `run_tests.py`/`test_closeout_pixel.py` -> `E:\Program Files\nodejs\node.exe`; the workbuddy node glob in `browser_server._find_node()` -> `%ProgramFiles%\nodejs\*\node.exe`.
- **Kept per the rename iron rule**: the `audit.jsonl`/`logs`/`tool-log`/`config/.backups`/`*.bak-*`/"the old ROOT=E:\WorkBuddy bug" historical-narration comments (genuine fossils of "a little past code used WorkBuddy"; rewriting them would only distort history).

Measured this round: `tools/run_tests.py --quick` full suite **ALL GREEN** (incl. i18n 1392 keys x2 and the whole jsdom net); `--full` failed only on `test_shell_timeout`/`test_self_suicide_guard`, neither of which references a changed anchor and both ALL GREEN when run alone (per the existing flaky experience). numstat == --ignore-cr-at-eol, zero line-ending pollution; commit `835dad4` pushed to origin (fast-forward `b5dd74e..835dad4`, main 0 0 synced).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-r | `835dad49e1b1f52af17bb96cf8c840c32a4d948d` | chore(workbuddy): purge 137 test createRequire anchors + display strings + node/python fallback (WorkBuddy-trace purge; quick regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + push origin v-baseline-2026-11-25-r, main 0 0 synced, ls-remote hits tag -r deref == commit `835dad4`).

### Rebuild command (to restore named rollback point r)

```bat
git tag -a v-baseline-2026-11-25-r 835dad49e1b1f52af17bb96cf8c840c32a4d948d -m "WorkBuddy trace purge: 137 test createRequire anchors + display strings + node fallback; quick regression ALL GREEN"
```

## 2026-11-26 superseded-numbering cleanup (cut on 11-25 but labelled 11-26, out of date order · 5 removed)

The owner signed off on removing 5 superseded-numbering tags: they were actually created on **2026-11-25** (see `git for-each-ref --sort=-creatordate`: -a 17:27 / -b 17:53 / -c 18:22 / -d 20:06 / -e 20:28, all on 11-25) yet carry an 11-26 label, which conflicts with this repo's "tag name follows the real git date" convention and is reversed against date order. The criterion: every commit a deleted tag pointed to is an ancestor of HEAD (master) (confirmed anc=0 tag by tag with `git merge-base --is-ancestor`); deleting the tags **loses no commit** — the master chain already contains them; a tag is only a named pointer, rebuildable with the commands below. Both steps were done: local delete + `git push origin --delete`.

| deleted tag | pointed commit (40) | original semantics (existing ledger summary) |
|---|---|---|
| v-baseline-2026-11-26-a | `fcb8f9b6df5da01c0d18efc78f3068f441391748` | 11-26-series early baseline (superseded numbering, created on 11-25) |
| v-baseline-2026-11-26-b | `ca99cc274415a9bb7903acd20af8d203441df347` | 11-26-series early baseline (superseded numbering, created on 11-25) |
| v-baseline-2026-11-26-c | `9d4699eed6a4fac7ffc16a016e801e4af4b6146b` | 11-26-series early baseline (superseded numbering, created on 11-25) |
| v-baseline-2026-11-26-d | `505406e6741ce425202c43db7d32dcf4bbddac90` | back-end extraction chain step 6: sampling into req_args + flaky fix + app_utils self-describing index (--full all green) |
| v-baseline-2026-11-26-e | `b67480a6f693fd9781ea1117262ae4ffe743c358` | zh/en double-ledger alignment + app_utils 42-symbol inventory backfill + RULES other-line landing (doc-only) |

### Rebuild commands (to restore a removed superseded-numbering tag)

```bat
git tag -a v-baseline-2026-11-26-a fcb8f9b6df5da01c0d18efc78f3068f441391748 -m "superseded 11-26-series early baseline (created on 2026-11-25, date-order mismatch)"
git tag -a v-baseline-2026-11-26-b ca99cc274415a9bb7903acd20af8d203441df347 -m "superseded 11-26-series early baseline (created on 2026-11-25, date-order mismatch)"
git tag -a v-baseline-2026-11-26-c 9d4699eed6a4fac7ffc16a016e801e4af4b6146b -m "superseded 11-26-series early baseline (created on 2026-11-25, date-order mismatch)"
git tag -a v-baseline-2026-11-26-d 505406e6741ce425202c43db7d32dcf4bbddac90 -m "baseline: sampling block extracted to req_args (byte-identical, diff test), schedule-contract flaky fixed, app_utils 42-sym/14-family doc index. Full regression --full ALL GREEN"
git tag -a v-baseline-2026-11-26-e b67480a6f693fd9781ea1117262ae4ffe743c358 -m "baseline: en ledger fully aligned to zh (11-26 series backfill + app_utils 42-symbol inventory section) + RULES other-line drift landed. Doc-only"
```

## 2026-11-25 series (cont.): current latest rollback point upgraded to s (zh ledger backfill of -r + superseded-numbering cleanup, doc-only)

This round cut named rollback point `v-baseline-2026-11-25-s` at commit `b6a1777`, locking the state right after “the zh ledger backfilled the `-r` current-rollback-point section + registered the `2026-11-26` superseded-numbering cleanup” (doc-only: the zh ledger backfilled -r overview + the 11-26 cleanup section; no code / regression-scope change). Quick regression ALL GREEN, commit `b6a1777` pushed to origin (main 0 0), ls-remote confirms tag -s deref == commit `b6a1777` is on the remote.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-s | `b6a177736e4c5cd510a4e6dec4df305eddce05da` | zh ledger backfill of -r current-rollback-point section + registration of the 2026-11-26 superseded-numbering cleanup (doc-only; quick regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin main + pushed v-baseline-2026-11-25-s alone, main 0 0 synced, ls-remote hits tag -s deref == `b6a1777`).

### Rebuild command (to restore named rollback point s)

```bat
git tag -a v-baseline-2026-11-25-s b6a177736e4c5cd510a4e6dec4df305eddce05da -m "baseline: lock rollback point at b6a1777 (zh ledger backfill of -r + 2026-11-26 superseded-numbering cleanup; doc-only; quick regression ALL GREEN)"
```

## 2026-11-25 series (cont.): current latest rollback point upgraded to t (en ledger synced to zh, doc-only)

This round cut named rollback point `v-baseline-2026-11-25-t` at commit `798a3d0`, locking the “en ledger fully aligned to zh” point: the en ledger synced to zh — backfilled the `-r` current-rollback-point section (zh/en overviews both upgraded to `-r`) + the `2026-11-26` superseded-numbering cleanup section, making the zh/en ledgers fully aligned (doc-only; no code / regression-scope change). Quick regression ALL GREEN, commit `798a3d0` pushed to origin (main 0 0), ls-remote confirms tag -t deref == commit `798a3d0` is on the remote.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-t | `798a3d0747b86e7fe23960c46f02fa8fe0bc2ae8` | en ledger synced to zh: backfilled -r section + 2026-11-26 cleanup section so zh/en fully aligned (doc-only; quick regression ALL GREEN; confirmed on remote via ls-remote) |

**On the remote**: already on the remote (this round pushed origin v-baseline-2026-11-25-t, ls-remote hits tag -t deref == `798a3d0`).

### Rebuild command (to restore named rollback point t)

```bat
git tag -a v-baseline-2026-11-25-t 798a3d0747b86e7fe23960c46f02fa8fe0bc2ae8 -m "baseline: lock rollback point at 798a3d0 (en ledger synced to zh: -r current-rollback-point + 2026-11-26 cleanup backfilled; doc-only; quick regression ALL GREEN)"
```
## 2026-11-25 series (cont.): current latest rollback point upgraded to u (README gate-anchor column advanced from -g to -u, doc-only)

This round cut named rollback point `v-baseline-2026-11-25-u` at commit `4c5ade2b98c3820d1c763680b5d27de908c7068d`, locking the "README gate-anchor column full advance" point: the 13 gate-anchor table rows' "last real-green run (manual-observation anchor)" column was advanced in bulk from `v-baseline-20261113-g` (2026-11-13, anchor d7ec6ef) to `-u` (this point 4c5ade2), and the hard-coded suites count was corrected from the stale 172 to the real 292; the old `-g` series semantic note (d7ec6ef / sparkMaxBars differential lock) is kept as anchor-history, and the L323 historical prose registration is left intact as past fact. Doc-only; no code / regression-scope change.

Full regression ran on commit `4c5ade2` (the `-u` deref): of the 292 suites, **only** `tools/image_e2e_sentinel.py` flaked to FAIL because its fast-path took 62.9s > the 60s cap under 292-suite concurrent wall-clock contention; single-running that suite gave RC=0 (FAST 12.1s, ratio 0.93x), proving it is high-load jitter and not a regression from this round; the other 291 suites are green.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-25-u | `4c5ade2b98c3820d1c763680b5d27de908c7068d` | README gate-anchor column advanced -g to -u + suites 172 to 292 fix (doc-only; full suite 292 green except image_e2e_sentinel high-load flaky · single-run RC=0 · rest green; ls-remote confirms on remote) |

**On the remote**: already on the remote (ls-remote hits tag -u deref == `4c5ade2`; this round's single push of `-u` should be up-to-date).

### Rebuild command (to restore named rollback point u)

```bat
git tag -a v-baseline-2026-11-25-u 4c5ade2b98c3820d1c763680b5d27de908c7068d -m "baseline: lock rollback point at 4c5ade2 (README gate-anchor column advanced -g to -u; suites 172 to 292; doc-only; full suite 292 green except image_e2e_sentinel high-load flaky single-run RC=0)"
```
## 2026-11-26 series: current latest rollback point upgraded to a (doc-advance rollback point b673877, doc-only)

This round cut named rollback point `v-baseline-2026-11-26-a` at commit `b673877e09ea7f846e658e45f4a8807ec51e700b`, locking the state landed by commit b673877 (the README gate-anchor column -g to -u advance + the zh/en ledger -u section backfill).
This tag was created under the true date 2026-11-26 01:54, continuing after the previously cleaned-up 11-26 superseded numbers (old d/e); it is the first surviving 11-26 number, no superseded-numbering conflict. Doc-only; no code / regression-scope change; commit `b673877` pushed to origin (main and origin in 0 0 sync).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-a | `b673877e09ea7f846e658e45f4a8807ec51e700b` | doc-advance rollback point: b673877 (anchor column -g to -u + ledger -u section backfilled); doc-only; single-push of this tag ls-remote confirms on remote |

**On the remote**: this round pushed origin v-baseline-2026-11-26-a (new tag), ls-remote hits deref == `b673877`.

### Rebuild command (to restore named rollback point a)

```bat
git tag -a v-baseline-2026-11-26-a b673877e09ea7f846e658e45f4a8807ec51e700b -m "baseline: lock doc-advance rollback point at b673877 (v-baseline-2026-11-25-u gate-anchor column -g to -u landed + ledger -u section backfilled; doc-only)"
```
## 2026-11-26 series: current latest rollback point upgraded to b (CHANGELOG doc commit 395b479, doc-only)

This round cut named rollback point `v-baseline-2026-11-26-b` at commit `395b4798d0875851b9eb2e646ee0fdaf5d285416`, locking the state landed by commit 395b479 (the CHANGELOG Unreleased-section backfill of the v-baseline-2026-11-26-a milestone + the image_e2e_sentinel cap 60s to 75s flaky root-cause fix).
This tag was created under the true date 2026-11-26, the 2nd surviving 11-26 number (continuing after a), no superseded-numbering conflict; main already in 0 0 sync, single-push of this tag. Doc-only; no code / regression-scope change.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-b | `395b4798d0875851b9eb2e646ee0fdaf5d285416` | CHANGELOG doc commit rollback point: 395b479 (Unreleased section backfills the -a milestone + sentinel cap 60 to 75s); doc-only; single-push of this tag ls-remote confirms on remote |

**On the remote**: this round pushed origin v-baseline-2026-11-26-b (new tag), ls-remote hits deref == `395b479`.

### Rebuild command (to restore named rollback point b)

```bat
git tag -a v-baseline-2026-11-26-b 395b4798d0875851b9eb2e646ee0fdaf5d285416 -m "baseline: lock CHANGELOG-doc commit 395b479 (changelog logs v-baseline-2026-11-26-a + image_e2e_sentinel cap 60s to 75s; doc-only)"
```
## 2026-11-26 series: current latest rollback point upgraded to c (chore roots-reorder landing at 22c6ef4, clean all-green point)

This round cut named rollback point `v-baseline-2026-11-26-c` at commit `22c6ef4e5c963de7af65af40465cbdedf5239ae0`, locking the clean all-green state of the -b ledger-backfill doc commit (fb81124) plus the other-line chore that reordered the fs_allowed_roots whitelist entry (landed as 22c6ef4).
This tag was created under the true date 2026-11-26, the 3rd surviving 11-26 number (continuing after a/b), no superseded-numbering conflict; main already in 0 0 sync, single-push of this tag.

**Regression proof**: tools/run_tests.py --full **268 suites ALL GREEN** (incl. all live suites); the post-green rollback verify checked out tag -b(395b479) also ALL GREEN then restored to main; tree clean, main in 0 0 sync.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-c | `22c6ef4e5c963de7af65af40465cbdedf5239ae0` | clean all-green point: 22c6ef4 (the -b ledger-backfill doc commit fb81124 + the chore roots whitelist reorder landing); tools/run_tests.py --full 268 suites ALL GREEN (incl. live), post-green -b verify green; main 0 0; single-push of this tag ls-remote peel confirms on remote |

**On the remote**: this round pushed origin v-baseline-2026-11-26-c (new tag), ls-remote peel == `22c6ef4`.

### Rebuild command (to restore named rollback point c)

```bat
git tag -a v-baseline-2026-11-26-c 22c6ef4e5c963de7af65af40465cbdedf5239ae0 -m "baseline: lock clean all-green point at 22c6ef4 (chore roots reorder landed on top of fb81124 ledger backfill; tools/run_tests.py --full 268 suites ALL GREEN incl live; post-green -b rollback verify green; tree clean; main in 0 0 sync)"
```
## 2026-11-26 series: current latest rollback point upgraded to d (ledger-backfill -c doc commit 62db181, speed-view -c parity point, doc-only)

This round cut named rollback point `v-baseline-2026-11-26-d` at commit `62db181122091cc541a5f6e074187b1b0d54e517` (the doc commit where the ledger speed-view header/body/list were all upgraded to -c), locking the doc-consistency state where the archive speed-view three elements are all -c and every -a/-b/-c section table-row commit equals the git deref truth, i.e. the state locked by commit 62db181 (doc-only).
This tag was created under the true date 2026-11-26, the 4th surviving 11-26 number (continuing after a/b/c; the previously cleaned-up old d/e superseded numbers point to different commits and no longer exist); main was in 0 0 sync at the time, single-push of this tag.

**Note**: `-d` anchors the ledger-backfill doc commit 62db181 (not HEAD, not the all-green regression point 22c6ef4); it embodies the convention of cutting a tag to anchor the parity point each time the ledger speed-view is bumped.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-d | `62db181122091cc541a5f6e074187b1b0d54e517` | ledger speed-view -c parity point: 62db181 (the doc commit where the -c speed-view three elements are synced and each section table-row equals the deref truth); doc-only; main 0 0 at the time; single-push of this tag ls-remote peel==`62db181` confirms on remote |

**On the remote**: this round pushed origin v-baseline-2026-11-26-d (new tag), ls-remote peel == `62db181`.

### Rebuild command (to restore named rollback point d)

```bat
git tag -a v-baseline-2026-11-26-d 62db181122091cc541a5f6e074187b1b0d54e517 -m "baseline: lock ledger-speed-view -c parity at 62db181 (archive zh+en speed-view header/body/list all upgraded to -c; each -a/-b/-c section table-row commit == git deref truth; data-driven parity recheck PARITY OK; doc-only)"
```

## 2026-11-26 series: backfill named rollback point e (the other-line tag e4ae655: 8080 /web/ branch cache validators, all green)

This round backfills the missing `v-baseline-2026-11-26-e` section into the ledger to remove the e-gap ambiguity between a and f in the speed-view. The existing tag `v-baseline-2026-11-26-e` actually dereferences to `e4ae6551dc42f117ea922c763716c99b4d5a749d` (an other-line commit: feat(engine) gives the 8080 /web/ branch the same cache validators as the 8099 gateway - ETag + Last-Modified + 304 revalidation, with gate test_web_branch_cache.py registered in run_tests; full regression green; pushed to origin/main), not the old e (b67480a, removed by the superseded-number cleanup) that the speed-view had previously mislisted. This -e section records that existing tag truthfully, restoring the chronological a-f narrative of the speed-view.
Note: this -e tag was cut by another line, not by this round; this round only backfills the ledger and changes neither the tag nor code. The e=b67480a entry in the old superseded-number cleanup section is a deleted historical snapshot at a different commit from the existing -e=e4ae655; both are kept truthfully as-is.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-e | `e4ae6551dc42f117ea922c763716c99b4d5a749d` | other-line tag: feat(engine) 8080 /web/ branch cache validators (ETag+Last-Modified+304) + test_web_branch_cache registered in run_tests; --full green, on the remote |

**On the remote**: already on the remote (the other line pushed origin main then single-pushed this tag; ls-remote hits tag object 97a491283347ebb3e428c6e0719d997ab70b50de, peel == `e4ae655`).

### Rebuild command (to restore named rollback point e)

```bat
git tag -a v-baseline-2026-11-26-e e4ae6551dc42f117ea922c763716c99b4d5a749d -m "baseline 2026-11-26-e: workspace engine /web/ branch cache validators (ETag + Last-Modified + 304 revalidation)"
```


## 2026-11-26 series: current latest rollback point upgraded to f (askConfirm focus-trap + B5 a11y gate atomic point c1680a0, all-green)

This round cut the named rollback point `v-baseline-2026-11-26-f` at commit `c1680a0271c5ba8fe1a97c5d807d8185a0baa24f`, locking the atomic feature point of "native confirm fully migrated to askConfirm + focus trap (remembers opener / Tab and Shift+Tab kept inside the dialog / focus restored on close) + B5 jsdom a11y gate"; the full --full regression was ALL GREEN (RC=0, no flaky). Feature code and its regression lock were amended into a single commit, so the rollback point is atomic.
The tag was cut under the true date 2026-11-26, continuing after a/b/c/d (the ledger's existing newest registered entry was d; this round only appends the -f section).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-f | `c1680a0271c5ba8fe1a97c5d807d8185a0baa24f` | focus-trap + B5 a11y gate atomic point: c1680a0 (askConfirm focus trap + test_ask_confirm_jsdom.mjs B5 Tab-stays-inside / close-restore-opener); --full ALL GREEN |

**On the remote**: this round pushed origin main then single-pushed `git push origin v-baseline-2026-11-26-f`; main in 0 0 sync, ls-remote peel == `c1680a0`.

### Rebuild command (to restore named rollback point f)

```bat
git tag -a v-baseline-2026-11-26-f c1680a0271c5ba8fe1a97c5d807d8185a0baa24f -m "baseline: askConfirm focus-trap + B5 a11y gate (atomic, all-green)"
```
## 2026-11-26 series: current latest rollback point upgraded to g (pure-doc chore 82f52e5 that backfilled the -e section, full regression green)

This round cut the named rollback point `v-baseline-2026-11-26-g` at commit `82f52e54084f4ddc8826c5f48212d12ab923d479`, locking the ledger/code doc-sync point of "backfilling the existing tag `v-baseline-2026-11-26-e`(e4ae655) section into the zh/en double archive, restoring the a-f chronological order and removing the e-gap ambiguity"; the --full regression at this HEAD was ALL GREEN (RC=0, no flaky). Pure-doc chore, no code / regression-scope change.
The tag was cut under the true date 2026-11-26, continuing after a/b/c/d/e/f. This round pushed origin main (the ledger is on GitHub, main 0 0) then single-pushed this tag (ls-remote peel == `82f52e5`), and backup-bundle fixed the HEAD containing -g onto the E/F drives.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-g | `82f52e54084f4ddc8826c5f48212d12ab923d479` | ledger/code doc-sync point: 82f52e5 (zh/en archive backfilled the -e=e4ae655 section + speed-view upgraded to -g); --full ALL GREEN; on the remote |

**On the remote**: already on the remote (this round pushed origin main then single-pushed `git push origin v-baseline-2026-11-26-g`; main 0 0 sync, ls-remote peel == `82f52e5`, tag object 7a4bfb72).

### Rebuild command (to restore named rollback point g)

```bat
git tag -a v-baseline-2026-11-26-g 82f52e54084f4ddc8826c5f48212d12ab923d479 -m "baseline 2026-11-26-g: ledger/code sync point 82f52e5 (pure-doc, full regression green)"
```

## 2026-11-25 series (backfill a-j): register the early rollback points that were tagged but never entered the ledger (closing the a-j gap)

This section backfills the 2026-11-25 early tagged-but-unregistered rollback points a-j, extending the zh/en ledger's 11-25 registered letters from k-u to a contiguous a-u. Every sha below is the measured `git rev-parse <tag>^{}` deref and each commit passes `git merge-base --is-ancestor <commit> HEAD` (anc=0, on the HEAD chain, auditable). The early a/b/c/e/f/g rows in this archive wrapped their sha without backticks (so the gate ROW_RE did not pick them up); this section re-registers them in the canonical backticked form, with identical deref commits.

| tag | commit (40) | meaning that day |
|---|---|---|
| v-baseline-2026-11-25-a | `e73c3d5321e93d8cb9f59c2a7c04937e15a5f585` | fix(models): 为选中本地模型 qwen3.8-flash-next-iq3_s 声明 context_window 131072（kind=local base_url 空必声明 ctx_window，防低占用误判 overflow） |
| v-baseline-2026-11-25-b | `ab580073b2a5fb2dfcf4f39697112fb4ab2f0153` | chore(config): models.json daemon 运行态漂移落账（模型列表重排 + 补全 ctx_in/context_window） |
| v-baseline-2026-11-25-c | `ea2d93dbca09451fd6c41784198f01966cba47a3` | docs(ledger): 登记 v-baseline-2026-11-25-b（models.json drift @ab58007）账本登记 commit 本身作回滚点 |
| v-baseline-2026-11-25-d | `51182e9a6c11acd9fcbfb943e74a08d2410f2edf` | refactor(web): app_utils.js 续抽第三块纯叶子 firstPath/nextScope/clone + 补加载序契约测试 |
| v-baseline-2026-11-25-e | `c6568a9d72fb57a70dafdea85ca4a6608c97f820` | refactor(web): 抽离 classifyTool + TEST_RE + FILE_TOOL_BASE 进 app_utils.js |
| v-baseline-2026-11-25-f | `e458249170c1a382efde04d13ff393d9332be213` | refactor(web): 抽离 snapSent + toolSeq + noteStreamPhase 进 app_utils.js |
| v-baseline-2026-11-25-g | `704c3d0b5c8e506247c338860ea80e68cb621212` | refactor(web): 抽离 assembleStreamBubbles + computeWaterfall 进 app_utils.js |
| v-baseline-2026-11-25-h | `3827058eb209094a1d37f9f0af43798fb774a91e` | refactor(web): 抽离 mdKindOf + mdImageTag + MD_EXT_* 进 app_utils.js |
| v-baseline-2026-11-25-i | `416943d2a8970c73af9aa7c947b5f3f5427a309b` | refactor(web): 抽离 buildCtxArr + renderMsgForCompact 进 app_utils.js |
| v-baseline-2026-11-25-j | `8d8a27dd3852f053e810f710defa5ea34de185fe` | refactor(web): 抽离 sparkIsExecuted + sparkTimeCompare 进 app_utils.js |

### Rebuild commands (restore 11-25 early named rollback points on demand)

```bat
git tag -a v-baseline-2026-11-25-a e73c3d5321e93d8cb9f59c2a7c04937e15a5f585 "v-baseline-2026-11-25-a backfill"
git tag -a v-baseline-2026-11-25-b ab580073b2a5fb2dfcf4f39697112fb4ab2f0153 "v-baseline-2026-11-25-b backfill"
git tag -a v-baseline-2026-11-25-c ea2d93dbca09451fd6c41784198f01966cba47a3 "v-baseline-2026-11-25-c backfill"
git tag -a v-baseline-2026-11-25-d 51182e9a6c11acd9fcbfb943e74a08d2410f2edf "v-baseline-2026-11-25-d backfill"
git tag -a v-baseline-2026-11-25-e c6568a9d72fb57a70dafdea85ca4a6608c97f820 "v-baseline-2026-11-25-e backfill"
git tag -a v-baseline-2026-11-25-f e458249170c1a382efde04d13ff393d9332be213 "v-baseline-2026-11-25-f backfill"
git tag -a v-baseline-2026-11-25-g 704c3d0b5c8e506247c338860ea80e68cb621212 "v-baseline-2026-11-25-g backfill"
git tag -a v-baseline-2026-11-25-h 3827058eb209094a1d37f9f0af43798fb774a91e "v-baseline-2026-11-25-h backfill"
git tag -a v-baseline-2026-11-25-i 416943d2a8970c73af9aa7c947b5f3f5427a309b "v-baseline-2026-11-25-i backfill"
git tag -a v-baseline-2026-11-25-j 8d8a27dd3852f053e810f710defa5ea34de185fe "v-baseline-2026-11-25-j backfill"
```
## 2026-11-22 / 23 / 24 series (backfill a-h / a-c / a-h): register the early rollback points that were tagged but never recorded in parseable form (widens the gate continuity window)

This section backfills, in one pass, the early named rollback points on 2026-11-22 / 23 / 24 that were tagged but never recorded in the (zh/en) ledger in a gate-parseable form (a table row with the sha wrapped in backticks): series 11-22 a/b/c/d/e/f/g/h, 11-23 a/b/c, 11-24 a/b/c/d/e/f/g/h. The rows that did appear in those early sections left the sha un-backticked (so the gate ROW_RE does not capture them), which is why those three dates had an empty registered-letter set and their continuity window was OFF (whole day skipped, no false positives). Re-registering them here in the canonical backticked form fills the three days' registered letters to a-h / a-c / a-h — the real git tags for those days exactly cover that range (no in-window gap), so after the backfill the [min..max] window has no missing letter and turns green, widening the automatic lag-gap detection's date coverage. Every sha is the real `git rev-parse <tag>^{}` dereference, and `git merge-base --is-ancestor <commit> HEAD` returns anc=0 for all (on the HEAD chain, auditable, rebuildable).

| tag | commit (40-hex) | day semantics |
|---|---|---|
| v-baseline-2026-11-22-a | `bc9bc5357544811a3dad3e02b4e79deffd752108` | chore(master): land license-line stash (CONTRIBUTING email / gallery cleanup / RULES) |
| v-baseline-2026-11-22-b | `9041d3228088845b1763a227c3c226b88a598b62` | merge: license line (master 717 commits) merged into public main |
| v-baseline-2026-11-22-c | `1959dbc3a105cd24f18b743218daf59b35be9013` | fix(backup-bundle): rollback rehearsal resolves current branch dynamically, fixes master-hardcode RED on main |
| v-baseline-2026-11-22-d | `1621c6e673622d54cfefb66b419942d55ed22aed` | fix(backup-bundle): rehearse branch made keyword-only, fixes regression breaking _mirror_rehearse_gate |
| v-baseline-2026-11-22-e | `d9d6b1d1f51a8050d311738fe6f8fe2529d63d44` | docs(readme): topbar language-switch norm (docs full Chinese-default finalization point) |
| v-baseline-2026-11-22-f | `c5aa6e1c3395fecf9be9eb96d0dca6e64a89e7a4` | feat(web): model form outside-card click no longer silently drops, adds unsaved hint (no close) |
| v-baseline-2026-11-22-g | `a865bccfbcedf9d5fa01cbb32cfc2d7909d4cf35` | fix(web): ws-modal + bugbox-addmodal drop backdrop-close (loses form), add Esc + contract |
| v-baseline-2026-11-22-h | `aebb281cea0f2fbcffefd3b536cda6696a351738` | fix(css): vertical scroll containers pin horizontal axis, kills spurious scrollbar above composer |
| v-baseline-2026-11-23-a | `48a0358e6f3ae6184b90511045795f16da2619e6` | fix(compact): non-string tool results no longer sent as content upstream, fixes segmented-compact failure / context loss |
| v-baseline-2026-11-23-b | `34cec8d9fd13eea072b9ac79c4a0ca7a54f1e402` | fix(web): external sprite.svg icons inlined into index.html, kills icon flicker at answer start |
| v-baseline-2026-11-23-c | `c64de97067f543e7ff6698090eb80727e99121de` | setup: fs-allowlist auto-reset + one-shot backup_once (reset_fs_allowed_roots / --keep-roots) |
| v-baseline-2026-11-24-a | `195cd758d3afb48cedb5e5d96a719707dc800fae` | chore(rules): land the 10 pending cross-line memory entries |
| v-baseline-2026-11-24-b | `91719a511311e7716c0cb5c0f526f6ded9961914` | fix(web): fix note-list card body mis-rendering comment text + switcher keyboard a11y + collapsible time groups |
| v-baseline-2026-11-24-c | `ea118ad401978df68311ef915e0bebe59f167725` | chore(gallery): image_gallery.json runtime-data refresh (imported-entry category etc.) |
| v-baseline-2026-11-24-d | `54cea5da0344501d025bc6517956130c7b3506ea` | fix(regression): post-green rollback-verify target switched to the recorded real branch, eliminates detached HEAD |
| v-baseline-2026-11-24-e | `0dd37be4085fe4fb4d0de48dc99dd88460867f4d` | chore(rules): land 2 pending memory rules from prior line (harness CRLF in-place / SUITES timing gate) |
| v-baseline-2026-11-24-f | `df7b012448792ef6debee1d1f562c69b8fdf25b1` | feat(sampling): sampling-drawer snapshot upload + back-end /api/sampling-snapshot landing point (green anchor) |
| v-baseline-2026-11-24-g | `de62e1eeaaa322c05381c6da396fe9dd0c4bead3` | docs(ledger): register v-baseline-2026-11-24-f as current rollback point (the ledger-sync commit itself) |
| v-baseline-2026-11-24-h | `78c5142387c55e2ccff522f6fe49ff9c6cfb6a87` | feat(auto-resume): early-done lane adds a dangling-narration sub-lane, resumes interrupted promises without a plan block |

### Rebuild commands (to restore an early 11-22/23/24 named rollback point on demand)

```bat
git tag -a v-baseline-2026-11-22-a bc9bc5357544811a3dad3e02b4e79deffd752108 -m "v-baseline-2026-11-22-a backfill"
git tag -a v-baseline-2026-11-22-b 9041d3228088845b1763a227c3c226b88a598b62 -m "v-baseline-2026-11-22-b backfill"
git tag -a v-baseline-2026-11-22-c 1959dbc3a105cd24f18b743218daf59b35be9013 -m "v-baseline-2026-11-22-c backfill"
git tag -a v-baseline-2026-11-22-d 1621c6e673622d54cfefb66b419942d55ed22aed -m "v-baseline-2026-11-22-d backfill"
git tag -a v-baseline-2026-11-22-e d9d6b1d1f51a8050d311738fe6f8fe2529d63d44 -m "v-baseline-2026-11-22-e backfill"
git tag -a v-baseline-2026-11-22-f c5aa6e1c3395fecf9be9eb96d0dca6e64a89e7a4 -m "v-baseline-2026-11-22-f backfill"
git tag -a v-baseline-2026-11-22-g a865bccfbcedf9d5fa01cbb32cfc2d7909d4cf35 -m "v-baseline-2026-11-22-g backfill"
git tag -a v-baseline-2026-11-22-h aebb281cea0f2fbcffefd3b536cda6696a351738 -m "v-baseline-2026-11-22-h backfill"
git tag -a v-baseline-2026-11-23-a 48a0358e6f3ae6184b90511045795f16da2619e6 -m "v-baseline-2026-11-23-a backfill"
git tag -a v-baseline-2026-11-23-b 34cec8d9fd13eea072b9ac79c4a0ca7a54f1e402 -m "v-baseline-2026-11-23-b backfill"
git tag -a v-baseline-2026-11-23-c c64de97067f543e7ff6698090eb80727e99121de -m "v-baseline-2026-11-23-c backfill"
git tag -a v-baseline-2026-11-24-a 195cd758d3afb48cedb5e5d96a719707dc800fae -m "v-baseline-2026-11-24-a backfill"
git tag -a v-baseline-2026-11-24-b 91719a511311e7716c0cb5c0f526f6ded9961914 -m "v-baseline-2026-11-24-b backfill"
git tag -a v-baseline-2026-11-24-c ea118ad401978df68311ef915e0bebe59f167725 -m "v-baseline-2026-11-24-c backfill"
git tag -a v-baseline-2026-11-24-d 54cea5da0344501d025bc6517956130c7b3506ea -m "v-baseline-2026-11-24-d backfill"
git tag -a v-baseline-2026-11-24-e 0dd37be4085fe4fb4d0de48dc99dd88460867f4d -m "v-baseline-2026-11-24-e backfill"
git tag -a v-baseline-2026-11-24-f df7b012448792ef6debee1d1f562c69b8fdf25b1 -m "v-baseline-2026-11-24-f backfill"
git tag -a v-baseline-2026-11-24-g de62e1eeaaa322c05381c6da396fe9dd0c4bead3 -m "v-baseline-2026-11-24-g backfill"
git tag -a v-baseline-2026-11-24-h 78c5142387c55e2ccff522f6fe49ff9c6cfb6a87 -m "v-baseline-2026-11-24-h backfill"
```

## 2026-11-26 series: current latest rollback point upgraded to h (ledger<->tag deref parity gate three-piece landing point d170ed1, all green)

This round cuts named rollback point `v-baseline-2026-11-26-h` at commit `d170ed16cdbfea8965c20944d03ccfb637c7bff1`, pinning the landing point of the *ledger<->tag deref parity gate three-piece set*: `tools/ledger_tag_parity.py` (turns the -e class lag gap — git already has some baseline tag but the zh/en ledger never recorded that tag row — from a manual cross-check into an automatic gate; three criteria = deref match / zh-en set parity / per-registered-date letter continuity) + an 8-case differential lock `tests/test_ledger_tag_parity.py` (registered in run_tests SUITES, QUICK) + `.github/workflows/ledger-tag.yml` (push main / PR / manual, same source of truth as local). This round also backfills the 11-22(a-h)/11-23(a-c)/11-24(a-h) early tags into both zh/en ledgers to widen the continuity window (each sha is a real `rev-parse ^{}` dereference, anc=0). `v-baseline-2026-11-26-h` follows a/b/c/d/e/f/g and is cut under the real 2026-11-26 date.
Verified: the `ledger_tag_parity` gate is ALL GREEN; the differential lock's 8 cases are all green (incl. S8 real-repo self-boot); `run_tests --quick` 250 suites ALL GREEN; this tag's push made ledger-tag.yml auto-run completed/success on headSha `d170ed1` (CI green); the ledger, the overview and the tag history are all consistent.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-h | `d170ed16cdbfea8965c20944d03ccfb637c7bff1` | ledger<->tag deref parity gate three-piece landing point: ledger_tag_parity.py + tests/test_ledger_tag_parity.py (8-case differential, SUITES-registered) + .github/workflows/ledger-tag.yml; plus the 11-22/23/24 early-tag backfill widening the continuity window; quick suite 250 ALL GREEN; CI ran success |

**Already on remote?**: yes (this round first pushed origin main so HEAD advanced to the ledger-backfill commit, confirmed 0 0, then separately `git push origin v-baseline-2026-11-26-h`; remote tag object `cc582616`, peel == `d170ed16cdbfea8965c20944d03ccfb637c7bff1`, matching the ledger declaration).

### Rebuild commands (to restore named rollback point h)

```bat
git tag -a v-baseline-2026-11-26-h d170ed16cdbfea8965c20944d03ccfb637c7bff1 -m "baseline 2026-11-26-h: ledger<->tag deref parity gate landing point d170ed1"
```

## 2026-11-21 series (segmented-registration POC: j-k): register only the surviving real contiguous run, proving the gate window locks that sub-range with no false gap

This node runs the *segmented-registration* POC: 11-21's early a-i were deleted in the 11-21 batch-cleanup section (absent from git); the only surviving real tags are the contiguous j/k. This section registers only the surviving contiguous run j-k in canonical backticked form, flipping the gate's registered letters for that date from empty (window OFF) to {j,k} (window [j..k]). The window locks only the real contiguous run j..k; the deleted a-i are not in git so they take no part in deref/continuity and cannot false-report; the registered run contains no letter that is absent from git, so there is no in-window false gap. Every sha is a real `git rev-parse <tag>^{}` dereference with `git merge-base --is-ancestor` anc=0. This section is a low-risk POC demonstration that segmented-registration safely widens the window without backfilling every historical letter.

| tag | commit (40-hex) | day semantics |
|---|---|---|
| v-baseline-2026-11-21-j | `48c7338935399a3bd4d7eef13a2524706d45802b` | docs(archive): batch-archive cleanup of 10-22~11-20 early baseline tags (start of the surviving contiguous run j) |
| v-baseline-2026-11-21-k | `10f05b731470ca9ad3777f79d25594008bff5e98` | docs(rules): distill the 'delete-tag persistence needs both local-delete + push-delete-remote' rule |

### Rebuild commands (to restore the surviving 11-21 contiguous run j-k)

```bat
git tag -a v-baseline-2026-11-21-j 48c7338935399a3bd4d7eef13a2524706d45802b -m "v-baseline-2026-11-21-j segmented-POC"
git tag -a v-baseline-2026-11-21-k 10f05b731470ca9ad3777f79d25594008bff5e98 -m "v-baseline-2026-11-21-k segmented-POC"
```

## 2026-11-26 series: current latest rollback point upgraded to i (11-21 segmented-registration POC landing point de5b1ac, all green)

This round cuts named rollback point `v-baseline-2026-11-26-i` at commit `de5b1ac876441b764a44fbc34f5edfa4218a153a`, pinning the *11-21 surviving-real-contiguous-run j-k segmented-registration POC* ledger-landing rollback point: both zh/en ledgers gain a '2026-11-21 series (segmented-registration POC: j-k)' section registering only the surviving real contiguous run j/k (a-i were deleted in the 11-21 cleanup and are absent from git), flipping that date's gate-registered letters from empty (window OFF) to {j,k} (window [j..k]). A four-case differential POC over the gate's own run_checks pure functions proves segmented-registration locks only the real sub-range with no false in-window gap and is safer than a full window (POC-A registered-run 0 gap / POC-B out-of-window letters not pulled into the gap check / POC-C a full window missing a surviving letter MUST be red / POC-D a single-letter window is even narrower). Pure-doc; the --quick regression at this HEAD is ALL GREEN (250 suites, incl. the S8 real-repo self-boot). This tag is cut under the real 2026-11-26 date, after a/b/c/d/e/f/g/h.
Verified: the `ledger_tag_parity` gate is ALL GREEN (the 11-21 window flips from OFF to [j..k] with no false gap); quick suite 250 ALL GREEN; the ledger tag-by-tag registration history, the overview and the tag history are all consistent.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-i | `de5b1ac876441b764a44fbc34f5edfa4218a153a` | 11-21 segmented-registration POC landing point: both ledgers gain a '11-21 (segmented-registration POC: j-k)' section registering only the surviving contiguous run j-k, the gate's window for that date flips OFF -> [j..k] with no false gap; offline differential POC proves segmented registration is safe and beats a full window; quick suite 250 ALL GREEN; local tag, pushed per convention |

**Already on remote?**: this round first pushed origin main so HEAD advanced to the POC-landing commit, confirmed 0 0, then separately `git push origin v-baseline-2026-11-26-i` (below); remote peel == `de5b1ac876441b764a44fbc34f5edfa4218a153a` matching the ledger declaration.

### Rebuild commands (to restore named rollback point i)

```bat
git tag -a v-baseline-2026-11-26-i de5b1ac876441b764a44fbc34f5edfa4218a153a -m "baseline 2026-11-26-i: 11-21 segmented-registration POC landing point de5b1ac"
```

## 2026-10-30 series (segmented-registration POC: a-q): register the surviving real contiguous run a-q; 10-30 is the only structurally-applicable old date

This section is the second segmented-registration POC sample (following 11-21 j-k). The three-old-date profile measurement: 10-30 has real single-letter tags a-q in git (fully contiguous, no multi-letter suffix, no out-of-order), making it the only one of the three old dates (10-30/10-31/11-02) structurally applicable to a contiguity window -- 10-31 contains the multi-letter ctx and is out-of-order (window not applicable), 11-02 has only the single letter f (window degenerates to a point). So this round registers only 10-30's surviving real contiguous run a-q in canonical backticked form, flipping that date's gate-registered letters from empty (window OFF) to {a..q} (window [a..q]). The window locks only the real contiguous run a..q; all a-q really exist in git (each verified by `git rev-list -n1`, `git merge-base --is-ancestor` anc=0), exist fully covers the window, so there is no false in-window gap. This section proves segmented registration can safely widen the window for a structurally-applicable old date.

| tag | points to commit (40-hex) | day semantics |
|---|---|---|
| v-baseline-2026-10-30-a | `216d745505a9e3e3897ddb87fa0172e07abc91ef` | fix(chip): paste chip carries contenteditable=false (atomic-attribute fix) |
| v-baseline-2026-10-30-b | `c403c68b370728597cf5821c2e96a6151b7b06b6` | fix(css): .ce-input border repointed to real token --st-line |
| v-baseline-2026-10-30-c | `cc5571ece2ce0fe3a49fd7162fad739714db5814` | fix(modal+css): edit-modal autosize runs after un-hide; drop focus green-border |
| v-baseline-2026-10-30-d | `de4f5217ad5010f1844cd95ad4da62f02807653c` | revert(css): restore shared .ce-input focus green-border (covers composer + edit-area) |
| v-baseline-2026-10-30-e | `406abfb56871843bf29ebc54666135c9d7d00832` | feat(modal): edit-modal no mask-close + draggable title-bar handle + viewer z-index 80 |
| v-baseline-2026-10-30-f | `bb7ffb8dd159996a28d9a62430d0956d9f35bf32` | docs(readme): advance gate anchor -d to -e (pins real-green commit 406abfb) |
| v-baseline-2026-10-30-g | `836e59b80740831d06cb025741c85a9eebf92681` | polish(modal): edit-modal drag bar tuned (head bar 16px / min-height 28px) |
| v-baseline-2026-10-30-h | `51fa971961635e769551e768939553eae75fbc73` | chore(gitignore): ignore recycle one-shot tools + .strata-recycle runtime dir |
| v-baseline-2026-10-30-i | `e3ac0cfe6242fcf2ab60ec0e4eea5e6232f8d949` | chore(debug-tab): show sidebar on debug tab too |
| v-baseline-2026-10-30-j | `2a4ba37ff84ef6684b6c04002fd8947f99e94fb7` | perf(recycle): batched PowerShell trash (batch 10 x 4 procs sweet spot) |
| v-baseline-2026-10-30-k | `019722ad6abbc820e9619760aeb579ad8bb8a15e` | feat(recycle): select-all count line shows summed size; three-state selall |
| v-baseline-2026-10-30-l | `046ba3d34d6d92457dcd2cc7a1274467a0e9ef7e` | feat(memory+debug): persist item-level expand/collapse across refresh/restart |
| v-baseline-2026-10-30-m | `4591c4ee176a1d8ca87d132aa4ee4b039d948fb8` | test: e2e gate for expand persistence (real boot -> localStorage -> restore) |
| v-baseline-2026-10-30-n | `66d3bb267d1b2b25147d3697ab9ce69d32fb6078` | test: nav-tabs-level static+jsdom gate (8 tabs + 8 panels aria pairing bijection) |
| v-baseline-2026-10-30-o | `c3496c5147416796a6c91319c00d5292c2aea074` | chore(rules): nav-tabs-level gate jsdom-parse rule |
| v-baseline-2026-10-30-p | `be58852f2fa9f90442a97ccd43ac38ff71a39520` | feat(hallucination): A+B fence-hallucination guard, both chains covered |
| v-baseline-2026-10-30-q | `889e457f3830b98a417dc752fd88688d67491650` | chore(config): record websearch STRATA_PROXY env runtime drift (socks5 fallback) |

### Rebuild commands (to restore the 10-30 contiguous run a-q named rollback points)

```bat
git tag -a v-baseline-2026-10-30-a 216d745505a9e3e3897ddb87fa0172e07abc91ef -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-b c403c68b370728597cf5821c2e96a6151b7b06b6 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-c cc5571ece2ce0fe3a49fd7162fad739714db5814 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-d de4f5217ad5010f1844cd95ad4da62f02807653c -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-e 406abfb56871843bf29ebc54666135c9d7d00832 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-f bb7ffb8dd159996a28d9a62430d0956d9f35bf32 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-g 836e59b80740831d06cb025741c85a9eebf92681 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-h 51fa971961635e769551e768939553eae75fbc73 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-i e3ac0cfe6242fcf2ab60ec0e4eea5e6232f8d949 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-j 2a4ba37ff84ef6684b6c04002fd8947f99e94fb7 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-k 019722ad6abbc820e9619760aeb579ad8bb8a15e -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-l 046ba3d34d6d92457dcd2cc7a1274467a0e9ef7e -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-m 4591c4ee176a1d8ca87d132aa4ee4b039d948fb8 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-n 66d3bb267d1b2b25147d3697ab9ce69d32fb6078 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-o c3496c5147416796a6c91319c00d5292c2aea074 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-p be58852f2fa9f90442a97ccd43ac38ff71a39520 -m "10-30 segmented-registration POC a-q"
git tag -a v-baseline-2026-10-30-q 889e457f3830b98a417dc752fd88688d67491650 -m "10-30 segmented-registration POC a-q"
```


## 2026-11-26 series: current latest rollback point upgraded to j (10-30 a-q segmented-registration landing point d499c19, all green)

This round cuts named rollback point `v-baseline-2026-11-26-j` at commit `d499c196a74e238f1d4639051ff7bc4ed10e90d8`, pinning the *10-30 surviving-real-contiguous-run a-q segmented-registration landing* ledger rollback point: both zh/en ledgers gain a '2026-10-30 series (segmented-registration POC: a-q)' section registering 10-30's surviving real contiguous run a-q (17 rows; each sha verified by `git rev-list -n1`, `git merge-base --is-ancestor` anc=0), flipping that date's gate-registered letters from empty (window OFF) to {a..q} (window [a..q]). All a-q really exist in git and exist fully covers the window, so there is no false in-window gap. The three-old-date profile: 10-30 is the only date structurally applicable to a contiguity window (a-q fully contiguous, no multi-letter, no out-of-order); 10-31 has the multi-letter ctx and is out-of-order, 11-02 has only the single letter f -- both are structurally inapplicable and kept window-OFF as measured. The CHANGELOG [Unreleased] section records the POC trilogy (11-21 j-k / 10-30 a-q + the -i rollback point + the three-old-date profile) in zh/en. Pure-doc; the quick suite at this HEAD is 250 ALL GREEN and the full suite at the authoritative HEAD is ALL GREEN incl. post-green (post-green checkout -j=d499c19 re-verified VERDICT: TAG IS A WORKING ROLLBACK POINT). This tag is cut under the real 2026-11-26 date, after a/b/c/d/e/f/g/h/i.
Verified: the `ledger_tag_parity` gate is ALL GREEN (the 10-30 window flips from OFF to [a..q] with no false gap); full suite ALL GREEN incl. post-green (post-green really checks out -j and re-verifies green); the ledger tag-by-tag registration history, the overview and the tag history are all consistent.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-j | `d499c196a74e238f1d4639051ff7bc4ed10e90d8` | 10-30 a-q segmented-registration landing point: both ledgers gain a '10-30 (segmented-registration POC: a-q)' section registering the surviving real contiguous run a-q, the gate's window for that date flips OFF -> [a..q] with no false gap; CHANGELOG records the POC trilogy in zh/en; full incl. post-green ALL GREEN (post-green checkout -j re-verifies VERDICT: WORKING ROLLBACK POINT); local tag, pushed per convention |

**Already on remote?**: this round first pushed origin main so HEAD advanced to this registration commit, confirmed 0 0, then separately `git push origin v-baseline-2026-11-26-j` (below); remote peel == `d499c196a74e238f1d4639051ff7bc4ed10e90d8` matching the ledger declaration.

### Rebuild commands (to restore named rollback point j)

```bat
git tag -a v-baseline-2026-11-26-j d499c196a74e238f1d4639051ff7bc4ed10e90d8 -m "baseline 2026-11-26-j: 10-30 a-q segmented-registration landing point d499c19"
```

## 2026-11-26 series: current latest rollback point upgraded to k (segmented-registration line closure commit 135f3f2, all green)

This round cuts named rollback point `v-baseline-2026-11-26-k` at commit `135f3f2e797c80d7944d04ae259d5b4d698c2594`, pinning the *segmented-registration line closure* ledger rollback point: that commit adds a zh/en CHANGELOG [Unreleased] Changed note that a data-driven scan showed the only unregistered baseline-tag dates are `2026-10-31` (not a-start, multi-letter ctx out-of-order) and `2026-11-02` (lone letter f) -- both structurally inapplicable to a contiguity window (criterion: a-start + no multi-letter + fully-adjacent-contiguous + run>=2, all four required), so the 7 registered dates (`2026-10-30` / `2026-11-21~26`) are the terminal set of window-OFF structurally-applicable candidates; the line is closed as saturated with no candidate left. Pure-doc (CHANGELOG + this ledger); the full suite at this HEAD is ALL GREEN incl. post-green (post-green checks out the latest tag and re-verifies VERDICT: WORKING ROLLBACK POINT). This tag is cut under the real 2026-11-26 date, after a/b/c/d/e/f/g/h/i/j.
Verified: the `ledger_tag_parity` gate is ALL GREEN; full suite ALL GREEN incl. post-green; the ledger tag-by-tag registration history, the overview and the tag history are all consistent.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-k | `135f3f2e797c80d7944d04ae259d5b4d698c2594` | segmented-registration line closure commit: CHANGELOG [Unreleased] zh/en note 'window-OFF structurally-applicable legacy dates saturated' (10-31 not a-start with multi-letter ctx, 11-02 lone f, both inapplicable); pure-doc; full incl. post-green ALL GREEN; local tag, pushed per convention |

**Already on remote?**: this round first pushed origin main so HEAD advanced to this closure commit, confirmed 0 0, then separately `git push origin v-baseline-2026-11-26-k` (below); remote peel == `135f3f2e797c80d7944d04ae259d5b4d698c2594` matching the ledger declaration.

### Rebuild commands (to restore named rollback point k)

```bat
git tag -a v-baseline-2026-11-26-k 135f3f2e797c80d7944d04ae259d5b4d698c2594 -m "baseline 2026-11-26-k: segmented-registration line closure commit 135f3f2"
```

## 2026-11-26 series: current latest rollback point upgraded to l (cross-line memory-rules landing commit 1522579, all green)

This round cuts named rollback point `v-baseline-2026-11-26-l` at commit `15225792ec3504a6cfaabd1661d1df1062e6362a`, pinning the *cross-line memory-rules landing* ledger rollback point: that commit is a chore(rules) landing 2 RULES.md entries that had long been learned and in effect but left uncommitted -- (1) new stdlib gate scripts should split into a unit-testable pure `run_checks` (takes already-loaded data) plus an IO-only `main`, so the CI workflow / regression test / local reuse one source of truth, mirroring the existing secret_scan.py + secret-scan.yml + test_secret_scan.py triad; (2) a CI gate workflow whose check needs all tags/commits must set actions/checkout to fetch-depth: 0 + git fetch --tags --force, else the deref/continuity check is blind to missing tags. Pure-doc (memory rules); the full suite at this HEAD is ALL GREEN incl. post-green (post-green checks out -l and re-verifies VERDICT: WORKING ROLLBACK POINT). This tag is cut under the real 2026-11-26 date, after a/b/c/d/e/f/g/h/i/j/k.
Verified: the `ledger_tag_parity` gate is ALL GREEN; full suite ALL GREEN incl. post-green; the ledger tag-by-tag registration history, the overview and the tag history are all consistent.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-26-l | `15225792ec3504a6cfaabd1661d1df1062e6362a` | cross-line memory-rules landing commit (chore rules): RULES.md +2 entries (pure-stdlib gate split into run_checks + IO-only main mirroring secret_scan triad / CI gate needing all tags must set actions/checkout fetch-depth:0 + git fetch --tags --force); pure-doc; full incl. post-green ALL GREEN; local tag, pushed per convention |

**Already on remote?**: this round first pushed origin main so HEAD advanced to this landing commit, confirmed 0 0, then separately `git push origin v-baseline-2026-11-26-l` (below); remote peel == `15225792ec3504a6cfaabd1661d1df1062e6362a` matching the ledger declaration.

### Rebuild commands (to restore named rollback point l)

```bat
git tag -a v-baseline-2026-11-26-l 15225792ec3504a6cfaabd1661d1df1062e6362a -m "baseline 2026-11-26-l: cross-line memory-rules landing commit 1522579"
```


## 2026-11-27 series: current latest rollback point upgraded to b (codifying how-changes-take-effect doc commit 843f8ce, doc-only)

This round cuts named rollback point `v-baseline-2026-11-27-b` at commit `843f8ce9c74c880c918513fbb063ada86326e2f4`, pinning the *codifying-how-changes-take-effect* ledger rollback point: that commit turns the ratified plan-A contribution stance into documentation -- (1) `CONTRIBUTING.md` + `CONTRIBUTING.en.md` each add `### 3.5 How changes take effect`, a three-process matrix: frontend `serve/web/*` = hard browser refresh suffices / MCP subprocesses `servers/*.py` or the mcp-json env-args = click reload-children (`_reload_executor`) no restart / back-end gateway process `runtime/*.py`+`serve/*.py` new routes/new logic = must restart 8099; (2) `backend-modularization.md` + `.en.md` each add a "process boundary" section stating that `_reload_executor` in `runtime/http_server.py` re-reads the mcp json + re-spawns every `servers/` child and `stop_all()`s the old ones, **never touching the gateway's own already-imported `runtime/` and `serve/` code**, cross-referencing the frontend gate `tests/test_mcp_reload_jsdom.mjs` (jsdom boots app.js and proves reload POSTs only `api/servers/reload` and does not navigate on success) as mutual corroboration. Pure-doc; 4 files, 48 insertions, numstat == --ignore-cr-at-eol (zero line-ending churn). This tag is cut under the real 2026-11-27 date, after that day's a.
Verified: `node --check` / doc gates pass immediately after the edit; per-file numstat equals --ignore-cr-at-eol confirming zero line-ending churn; tag deref == `843f8ce`.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-27-b | `843f8ce9c74c880c918513fbb063ada86326e2f4` | codify-how-changes-take-effect doc commit (docs ops): CONTRIBUTING 3.5 (zh+en) three-process matrix + backend-modularization (zh+en) "process boundary" section (_reload_executor swaps only the servers/ children, never the gateway's own runtime/serve) + cross-ref frontend gate test_mcp_reload_jsdom.mjs; pure-doc; numstat == --ignore-cr-at-eol zero churn; local tag, pushed as a single tag after this round's push origin main |

**Already on remote?**: this round first pushed origin main so HEAD advanced to this backfill commit (containing 843f8ce), confirmed 0 0, then separately `git push origin v-baseline-2026-11-27-b`; remote peel == `843f8ce9c74c880c918513fbb063ada86326e2f4` matching the ledger declaration.

### Rebuild command (to restore named rollback point b)

```bat
git tag -a v-baseline-2026-11-27-b 843f8ce9c74c880c918513fbb063ada86326e2f4 -m "baseline 2026-11-27-b: reload gate + proxy boot-check + docs (CONTRIBUTING 3.5 / backend process boundary)"
```


## 2026-11-28 series: current latest rollback point upgraded to b (img2img fixes -a + sampling persisted-default / layout re-flow -b)

Under the real 2026-11-28 date two named rollback points are registered back-to-back (a->b linear-continuous within the day, satisfying the parity gate's intra-day continuity lock):

- `-a` cut at commit `374cf9de9bd3de0fdcf31228b8389f843f2f006c`, locking "img2img Flux scheduler restored + live-preview flicker fix + IEND completeness gate";
- `-b` cut at commit `dbc36d9865f3c541c68dff1eef26bb87cad25dc1`, locking "sampling method / scheduler settable as a persisted default + sampling-area layout re-flow" — (1) `runtime/http_server.py` adds GET/POST `/api/sampling-defaults` persisting to `data/sampling_defaults.json` (runtime state, gitignored), `load_sampling_defaults` returns None on missing; (2) frontend `opt-*-default` label text filled at runtime from the stored default (`paintSamplingDefaultLabel`) instead of hardcoded, "Set as default" an independent i-pin icon action row (fixing the earlier in-label placement that broke three-column equal-height + flex-wrap alignment); (3) `i18n.js` adds `img.setAsDefault.hint` (zh+en pair); (4) new `tests/test_sampling_default_wiring.mjs` + `tests/test_sampling_defaults_endpoint.py` registered into `run_tests.py` SUITES (quick tier). quick regression 92/93 (the only FAIL is `_single_source_gate`, a pre-existing sparse-checkout archive environment state, not introduced this round).

Verified: tag deref a == `374cf9de9bd3`, b == `dbc36d9865f3`; numstat == --ignore-cr-at-eol, zero line-ending churn; after backfill `test_ledger_tag_parity.py` S8 self-bootstrap confirms the 11-28 intra-day continuity a->b is ALL GREEN.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-28-a | `374cf9de9bd3de0fdcf31228b8389f843f2f006c` | img2img Flux scheduler restored + live-preview flicker fix + IEND completeness gate (commit 374cf9d); local tag, per baseline convention not pushed to origin (ls-remote confirms the remote has no such tag) |
| v-baseline-2026-11-28-b | `dbc36d9865f3c541c68dff1eef26bb87cad25dc1` | sampling method/scheduler settable as persisted default + sampling-area layout re-flow (commit dbc36d9): /api/sampling-defaults + frontend dynamic-default label + i-pin action row + two new tests registered; quick 92/93; this round first pushed origin main (374cf9d..dbc36d9, 0 0) then pushed this single tag; remote peel == dbc36d9865f3c541c68dff1eef26bb87cad25dc1 |

**On the remote**: `-b` was pushed after this round's push origin main; remote peel confirmed == `dbc36d9865f3c541c68dff1eef26bb87cad25dc1`, matching this ledger. `-a` (374cf9d) is a local tag, per baseline convention not pushed, pending owner's call.

### Rebuild commands (to restore named rollback points a / b)

```bat
git tag -a v-baseline-2026-11-28-a 374cf9de9bd3de0fdcf31228b8389f843f2f006c -m "baseline rollback point at 374cf9d - img2img Flux scheduler restored, live-preview flicker fixed, IEND completeness gate"
git tag -a v-baseline-2026-11-28-b dbc36d9865f3c541c68dff1eef26bb87cad25dc1 -m "baseline: sampling persisted default + sampling-area layout re-flow (commit dbc36d9)"
```



## 2026-11-28 series: current latest rollback point upgraded to c (edit-modal scroll fix, commit 4c4306c)

This round cuts named rollback point `v-baseline-2026-11-28-c` at commit `4c4306c9e724966ee37f1f378b693e2c0b3b58db`, pinning the fix of the "edit-modal input area cannot scroll when text overflows" frontend defect. Root cause (statically proven): #edit-area's class is `st-textarea ce-input` (built dynamically at app.js:8704); autosize() clamps its inline height to `innerHeight*0.4`, while the ONLY rule giving a `.ce-input` an overflow window is scoped `.st-composer .ce-input` -- matching only the composer `#input`, missing the modal body `#edit-area` (it is not inside `.st-composer`). Once height-clamped, content taller than the clamp falls back to the default `overflow:visible` (painted below the card edge and unscrollable) = "cannot view the full content after editing".

Fix (app.css): add an unscoped `.ce-input { max-height:40vh; overflow-y:auto; overflow-x:hidden }`. Its specificity (0,1,0) is lower than `.st-composer .ce-input` (0,2,0), so the composer keeps the identical value via the higher-specificity rule (no behaviour change) while #edit-area -- and any future .ce-input used outside .st-composer -- gets the same scrollable clamp. Hardened with a new pure static lock `tests/test_ce_input_overflow_lock.py` (jsdom/sim cannot compute CSS, so it reads shipped app.css textually; C1 asserts some exact `.ce-input` block declares overflow-y:auto + an overflow-x pin, C2 confirms the composer rule is still pinned, C3 strips the overflow-x pin to prove C1 flips red = load-bearing), registered into run_tests SUITES. We deliberately did NOT reuse test_css_scroll_x_lock.py's REQUIRED (its find_block returns the FIRST exact match = the plain base block, which has no overflow, so reusing it would false-red).

Verified: a headless real Chromium (NOT a jsdom stub) loaded a harness importing the real app.css, replicated the edit-modal structure and injected 120 long lines, then read #edit-area's computed style = overflowY:auto, overflowX:hidden, maxHeight:176.4px (=40vh), scrollHeight 2359 >> clientHeight 174; setting scrollTop=scrollHeight yields scrolledToEnd:true -- "a vertical scrollbar appears and it scrolls to the end" holds in a real browser. After backfill the full quick suite is `REGRESSION: ALL GREEN` (this test included ALL GREEN); tag deref == `4c4306c9e724966ee37f1f378b693e2c0b3b58db`; numstat equals --ignore-cr-at-eol, zero line-ending churn.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-28-c | `4c4306c9e724966ee37f1f378b693e2c0b3b58db` | edit-modal input not scrollable fix (commit 4c4306c): #edit-area (class st-textarea ce-input) missed the .ce-input overflow fallback -> added an unscoped `.ce-input{max-height:40vh;overflow-y:auto;overflow-x:hidden}` + pure static lock test_ce_input_overflow_lock.py; headless-Chromium verified it scrolls to the end |

**Already on remote?**: `-c` was pushed after this round's push origin main; remote peel confirmed == `4c4306c9e724966ee37f1f378b693e2c0b3b58db`, matching this ledger; the backfill commit then pushed origin main so HEAD advanced and confirmed 0 0.

### Rebuild command (to restore named rollback point c)

```bat
git tag -a v-baseline-2026-11-28-c 4c4306c9e724966ee37f1f378b693e2c0b3b58db -m "baseline 2026-11-28-c: edit-modal scroll fix (4c4306c); headless-Chromium verified #edit-area overflowY:auto + scrolls-to-end; lock test_ce_input_overflow_lock.py ALL GREEN"
```



## 2026-11-28 series (cont.): current latest rollback point upgraded to d (native dialog reused for MCP + /api/pick GET alias, commit ee14581)

This round cuts named rollback point `v-baseline-2026-11-28-d` at commit `ee14581a7a8bde3362f9344d6982c4167fc288eb`, pinning "reuse the native folder/file dialog for the agent (MCP tool) + /api/pick GET alias": (1) `servers/fs_server.py` adds a `pick_native` tool (`kind=folder|file`, optional `title/start/ext`) that **lazily imports** `runtime/native_picker` (runtime is a sibling of servers/, added to sys.path at call time), sharing the SAME dialog implementation as the frontend Browse buttons, so the agent can also raise the native dialog and get an absolute path; module load does not depend on runtime, so a host without a desktop / without runtime still loads fs_server and only this tool degrades to `unavailable`. (2) `do_GET` in `runtime/http_server.py` **prepends** a `/api/pick` branch (before the generic `path.startswith("/api/")` proxy, else `_api("GET")` forwards it upstream), and `_api_pick` reads `kind/title/start/ext` from the **query first**, falling back to the POST body only when there is no query -- browsers can trigger the native dialog by direct navigation.

Verified: fs_server tool list includes `pick_native` (the agent call really raises the dialog and returns `cancelled`), the GET alias raised the dialog (`DIALOG_SHOWN=True`), full regression ALL GREEN; tag deref == `ee14581a7a8bde3362f9344d6982c4167fc288eb`; numstat equals --ignore-cr-at-eol, zero line-ending churn.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-28-d | `ee14581a7a8bde3362f9344d6982c4167fc288eb` | native dialog reused for MCP (fs_server `pick_native`, lazy import shares the dialog) + `/api/pick` GET alias (do_GET prepend branch, _api_pick query-first) (commit ee14581); agent dialog + GET alias both verified live; local tag, not pushed per baseline convention (ls-remote confirms the remote lacks it) |

**Already on remote?**: `-d` is a **local tag**; this round's `git ls-remote --tags origin` confirms the remote has **no** `v-baseline-2026-11-28-d`; not pushed per baseline convention, left for the user's separate call.

### Rebuild command (to restore named rollback point d)

```bat
git tag -a v-baseline-2026-11-28-d ee14581a7a8bde3362f9344d6982c4167fc288eb -m "baseline 2026-11-28-d: native_picker reused for MCP (fs_server pick_native, lazy import) + /api/pick GET alias (do_GET prepend, _api_pick query-first); agent dialog + GET alias both verified live; full regression ALL GREEN"
```

## 2026-11-28 series (cont.): current latest rollback point upgraded to e (native dialog follows the system dark theme, commit 1d18031)

This round cuts named rollback point `v-baseline-2026-11-28-e` (**the current latest rollback point**) at commit `1d18031f8c7beb78f174ce598f72222b98798729`, pinning the "native folder/file dialog follows the system dark theme" fix. Root cause (read from source): `HKCU\…\Themes\Personalize AppsUseLightTheme=0` (system is dark) yet `native_picker.py` had zero dark-mode declaration -> the native dialog defaulted to light, clashing with the system. Fix (centralised in `_enable_dark_mode`, all three GET/POST/fs_server paths benefit): (1) **process-wide** `uxtheme.dll!SetPreferredAppMode(0=AllowDark)` makes common controls/dialogs follow the OS theme (dark when dark, light when light, never forcing a clash) -- not in the export name table, resolved defensively by name + ordinal 135 (Win10 1809+ & Win11) / 49 (older); uxtheme loaded with `ctypes.WinDLL` (stdcall) under a try-guard. (2) **window-level** `DwmSetWindowAttribute(DWMWA_USE_IMMERSIVE_DARK_MODE=20, fall back 19 on 1809)` paints the titlebar/border dark -- the folder dialog grabs the hwnd via the `BROWSEINFO.lpfn` callback at `BFFM_INITIALIZED(=1)`, the file dialog grabs the hdlg via `OPENFILENAME.lpfnHook` (requires `OFN_ENABLEHOOK 0x20`). A same-line precursor commit `e03f217` (foreground lock: inject a synthetic Alt key-up/down to defeat the lock + `AttachThreadInput` onto the foreground window and set `hwndOwner` to it, fixing the dialog being flashed to the taskbar and needing a manual click) is the foreground leg of the picker triple-fix and is already on this tag's anchor chain.

Verified: `DwmGetWindowAttribute rc=0 attr=1` (titlebar truly dark), `_dark_applied=True`, the lpfn callback does not crash and cancel returns `cancelled`, SetPreferredAppMode resolves; full regression ALL GREEN; tag deref == `1d18031f8c7beb78f174ce598f72222b98798729`; numstat equals --ignore-cr-at-eol, zero line-ending churn. See docs/native-picker-dialog-fixes.en.md (bilingual cheatsheet).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-28-e | `1d18031f8c7beb78f174ce598f72222b98798729` | native folder/file dialog follows the system dark theme (commit 1d18031): process-level uxtheme SetPreferredAppMode(AllowDark) + window-level DwmSetWindowAttribute(immersive-dark 20/19 via BROWSEINFO.lpfn / OFN hook); titlebar DWM dark attribute reads back 1; the dark leg of the picker triple-fix (foreground-unlock e03f217 on the same chain); local tag, not pushed per baseline convention |

**Already on remote?**: `-e` is a **local tag**; this round's `git ls-remote --tags origin` confirms the remote has **no** `v-baseline-2026-11-28-e`; not pushed per baseline convention, left for the user's separate call (HEAD 1d18031 is already synced with origin/main, 0 0).

### Rebuild command (to restore named rollback point e)

```bat
git tag -a v-baseline-2026-11-28-e 1d18031f8c7beb78f174ce598f72222b98798729 -m "baseline 2026-11-28-e: native folder/file dialog follows system dark theme (process-level uxtheme SetPreferredAppMode AllowDark + window-level DwmSetWindowAttribute immersive-dark 20/19 via BROWSEINFO.lpfn / OFN hook); DwmGetWindowAttribute titlebar attr=1 verified; part of the picker triple-fix (foreground-unlock e03f217 on the same chain); full regression ALL GREEN"
```



## 2026-11-28 series (cont.): current latest rollback point upgraded to f (ledger backfill of d/e + picker triple-fix cheatsheet, commit 395a625)

This round cuts named rollback point `v-baseline-2026-11-28-f` (**the current latest rollback point**) at commit `395a6253f9aeb5ceb03d7c5f816271e25d9f5520`, pinning the doc-only landing of "picker triple-fix ledger backfill + bilingual cheatsheet". The commit is doc-only (ledger backfill of d/e sections + new native-picker-dialog-fixes bilingual, no code change):

- `baseline-tag-archive(.en).md`: backfilled 11-28 `-d` (`ee14581`, native_picker reused for MCP via fs_server `pick_native` lazy-import sharing the dialog + `/api/pick` GET alias via a do_GET prepend branch) and `-e` (`1d18031`, native dialog follows the system dark theme: process-level uxtheme `SetPreferredAppMode(AllowDark)` + window-level `DwmSetWindowAttribute(immersive-dark 20/19)`, folder via BROWSEINFO.lpfn, file via OFN hook), and upgraded the "current latest rollback point" overview from `-c` to `-e` (the foreground-unlock `e03f217` is one leg of the triple-fix).
- New `docs/native-picker-dialog-fixes.md` + `.en.md`: distils the root cause + two-part fix of the native folder/file dialog triple-fix (foreground lock / dark theme / GET alias) -- `SetPreferredAppMode` + `DwmSetWindowAttribute` / `AttachThreadInput` + `hwndOwner` / do_GET prepend branch.

Verified: after backfill `ledger_tag_parity.py` gate + `test_ledger_tag_parity.py` differential S8 bootstrap are BOTH **ALL GREEN** (the 11-28 day range [a..e] is contiguous, all derefs match, zh/en sets equal); full quick suite `REGRESSION ALL GREEN`; both ledgers CRLF-pure, `bareLF=0`, zero line-ending churn; tag deref == `395a6253f9aeb5ceb03d7c5f816271e25d9f5520`; numstat equals --ignore-cr-at-eol, zero line-ending churn.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-28-f | `395a6253f9aeb5ceb03d7c5f816271e25d9f5520` | ledger backfill of 11-28 d/e into both zh+en ledgers + overview upgrade to e + new picker triple-fix cheatsheet (commit 395a625, doc-only): d=GET alias + MCP pick_native reuse, e=dark theme, e03f217=foreground unlock, cheatsheet at docs/native-picker-dialog-fixes(.en).md; verified ledger_tag_parity gate + differential S8 + quick regression ALL GREEN, zero line-ending churn |

**Already on remote?**: `-f` is an annotated tag; after this round's backfill doc commit, push origin main advances origin/main to the latest HEAD containing the `-f` anchor, then this tag is **pushed alone** (only this one, not --tags), and the remote peel is confirmed == `395a6253f9aeb5ceb03d7c5f816271e25d9f5520`, matching this ledger.

### Rebuild command (to restore named rollback point f)

```bat
git tag -a v-baseline-2026-11-28-f 395a6253f9aeb5ceb03d7c5f816271e25d9f5520 -m "baseline 2026-11-28-f: ledger backfill of 11-28 d/e into both zh+en ledgers + overview upgrade to e + new native-picker-dialog-fixes cheatsheet (doc-only, 395a625). d=GET alias + MCP pick_native reuse, e=dark theme, e03f217=foreground unlock; ledger_tag_parity gate + differential S8 + quick regression ALL GREEN, zero line-ending churn."
```



## 2026-11-28 series (cont.): current latest rollback point upgraded to g (native_picker py3.14 GetOpenFileNameW lpstrFile cast fix + both-dialog forensic, 5 commits past 395a625)

This round cuts named rollback point `v-baseline-2026-11-28-g` (**the current latest rollback point**) at commit `b3e6899f39d830e2c26c7712c05944b15cd64c21`, pinning the landing of "native_picker py3.14 file-dialog cast fix + both-dialog forensic confirmation + cheatsheet backfill".

- `runtime/native_picker.py`: on Python 3.14 ctypes `wintypes.LPWSTR` is tightened to `c_wchar_p` (no longer `POINTER(c_wchar)`), so `ofn.lpstrFile = cast(buf, POINTER(c_wchar))` produced an `LP_c_wchar` incompatible with the field type -> native file dialog creation threw `TypeError('incompatible types, LP_c_wchar instance instead of c_wchar_p instance')`, was swallowed by except and fell back to `_pick_tk` (visual unchanged but an extra hop + stderr noise). Fixed to `cast(buf, c_wchar_p)`; round-trip verified the field pointer == `addressof(buf)` and `buf.value` reads back correctly after a simulated native write (buffer stays writable). Real test: after the fix the real file dialog is foreground `class=#32770 / title=` the passed title (genuinely native, not the tk fallback), `NATIVE_FAILED_LINE=False` (the failed noise is gone).
- Both-dialogs forensic evidence (real desktop PIL grab + EnumWindows window classes, under gitignored `data/uploads/search/`): folder keeps legacy `SHBrowseForFolderW` (`#32770` Browse For Folder), file is `#32770` before and after the fix; both belong to the same Win32 common-dialog family, visually consistent.
- `docs/native-picker-dialog-fixes.md` + `.en.md`: appended a forensic section (folder legacy + file both #32770 before/after the cast fix, visual consistency confirmed).

`-g` is 5 commits ahead of `-f` (`395a625`): `98f1b5f` (docs ledger backfill of -f), `1e3a3ec` (fix app.js galleryMultiSel top-level TDZ), `8c6a77e` (fix servers shell/page-sim timeout ceiling configurable), `ebda411` (chore memory RULES backfill), `b3e6899` (fix native_picker).

Verified: full quick suite `REGRESSION ALL GREEN` (returncode 0); three files `numstat == --ignore-cr-at-eol` zero line-ending churn; tag deref == `b3e6899f39d830e2c26c7712c05944b15cd64c21`; zh/en ledger 11-28 range [a..g] contiguous, `test_ledger_tag_parity.py` differential S8 bootstrap ALL GREEN.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-28-g | `b3e6899f39d830e2c26c7712c05944b15cd64c21` | native_picker py3.14 GetOpenFileNameW lpstrFile cast fix (LPWSTR tightened to c_wchar_p; cast(buf, c_wchar_p), round-trip verified writable; file dialog genuinely native #32770, failed noise gone) + both-dialog #32770 forensic consistency + cheatsheet backfill (commit b3e6899); quick regression ALL GREEN, zero line-ending churn |

**Already on remote?**: `-g` is an annotated tag; this round's push origin main advances origin/main to the latest HEAD containing the `-g` anchor (b3e6899), then this tag is **pushed alone** (only this one, not --tags), and the remote peel is confirmed == `b3e6899f39d830e2c26c7712c05944b15cd64c21`, matching this ledger (same convention as `-f`: baseline tags are pushed individually after being cut).

### Rebuild command (to restore named rollback point g)

```bat
git tag -a v-baseline-2026-11-28-g b3e6899f39d830e2c26c7712c05944b15cd64c21 -m "baseline 2026-11-28-g: native_picker py3.14 GetOpenFileNameW lpstrFile cast fix (LPWSTR tightened to c_wchar_p; cast(buf, c_wchar_p), round-trip verified writable) + both-dialog #32770 forensic consistency + picker cheatsheet backfill; quick regression ALL GREEN, zero line-ending churn."
```


## 2026-11-29 series: current latest rollback point upgraded to a (Plan A cross-task read-only context injection + shared-VRAM-pool contention backoff and pool-full soft reminder)

This round cuts named rollback point `v-baseline-2026-11-29-a` (**the current latest rollback point**) at commit `ce64f4020fb35ec51feac56e99ea0c649d7ba498`, locking in "Plan A cross-task read-only context injection (same-workspace selected-session history digest) + Plan B shared-VRAM-pool contention backoff + Plan C pool-full soft reminder". It is 2 commits ahead of `-g` (b3e6899): `1b18b9c` (feat contest shared-VRAM-pool contention backoff + pool-full soft reminder), `ce64f40` (feat ctxref Plan A cross-task read-only context injection).

Verified: full quick suite `REGRESSION ALL GREEN` (returncode 0); tag deref == `ce64f4020fb35ec51feac56e99ea0c649d7ba498`; remote main already contains ce64f40 and the remote tag -a already exists (ls-remote hits it).

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-29-a | `ce64f4020fb35ec51feac56e99ea0c649d7ba498` | Plan A cross-task read-only context injection + shared-VRAM-pool contention backoff + pool-full soft reminder (quick suite ALL GREEN) |

**Already on remote?**: `-a` is an annotated tag, already on the remote (ls-remote hits refs/tags/v-baseline-2026-11-29-a; remote main already contains ce64f40).

### Rebuild command (to restore named rollback point a)

```bat
git tag -a v-baseline-2026-11-29-a ce64f4020fb35ec51feac56e99ea0c649d7ba498 -m "baseline 2026-11-29-a: Plan A cross-task read-only context injection + shared-VRAM-pool contention backoff + pool-full soft reminder"
```

## 2026-11-29 series: current latest rollback point upgraded to b (ctxref/compaction summary budget tunable + drawer live feedback + single-source token-char factor + RULES cross-line backfill)

This round cuts named rollback point `v-baseline-2026-11-29-b` (**the current latest rollback point**) at commit `fb9f14b3443befab9fb34862a334b45a2db6cb0e`, locking in "CTX_REF_BUDGET cross-task context reference summary budget made tunable in the sampling drawer (default 6000) + post-compaction summary budget settings.compactSummaryBudget tunable + s-csbudget/s-ctxrefbudget live feedback + the char-to-token conversion factor collapsed to a single-source constant TOKEN_CHARS_PER_TOKEN + two-tier default baseline lock + RULES.md cross-line distilled entries chore backfill + temp scratch cleanup". It is 8 commits ahead of `-a` (ce64f40).

Verified: full quick suite `REGRESSION ALL GREEN` (returncode 0); tag deref == `fb9f14b3443befab9fb34862a334b45a2db6cb0e`. `-b` is an annotated tag.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-29-b | `fb9f14b3443befab9fb34862a334b45a2db6cb0e` | ctxref/compaction summary budget tunable + drawer live feedback + single-source token-char factor + RULES cross-line backfill (quick suite ALL GREEN) |

**Already on remote?**: local tag, per convention not pushed, pending decision (ls-remote is empty refs/tags/v-baseline-2026-11-29-b).

### Rebuild command (to restore named rollback point b)

```bat
git tag -a v-baseline-2026-11-29-b fb9f14b3443befab9fb34862a334b45a2db6cb0e -F <msg-file>
```

## 2026-11-29 series: current latest rollback point upgraded to c (two startup-acceleration perf items: parallel MCP subprocess boot + shorter liveness probe timeout)

This round cuts named rollback point `v-baseline-2026-11-29-c` (**the current latest rollback point**) at commit `6cc48caea59e38226686b0feaf3c031ef0a5dad3`, locking in "two startup-acceleration perf items: (1) executor.start_all switched from serial to parallel boot of MCP stdio subprocesses (9 servers cold-start serial 0.422s -> parallel 0.097s, ~4.3x, removing accumulated serial handshakes); (2) selfcheck's check_upstream/check_proxy_config TCP probe timeout 3s -> 0.5s (no longer blocking the full 3s each when a port is not yet up; a loopback connect completes in <1ms, so only the dead-wait ceiling is shortened, behavior unchanged while the port is listening)". It is 3 commits ahead of `-b` (fb9f14b): `1fc66f7` (docs backfill of -b into the ledger), `d422ac4` (perf executor parallel boot), `6cc48ca` (perf selfcheck probe timeout).

Verified: 8099 was restarted via tools\_restart_8099.ps1 to load the new code (report listener=17716 -> killed -> new-listener=10500 VERDICT PASS; current netstat shows a brand-new PID 10500 listening); full quick suite `REGRESSION ALL GREEN` (returncode 0); selfcheck smoke still `0 hard 0 warn`; tag deref == `6cc48caea59e38226686b0feaf3c031ef0a5dad3`. `-c` is an annotated tag.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-29-c | `6cc48caea59e38226686b0feaf3c031ef0a5dad3` | two startup-acceleration perf items: parallel MCP subprocess boot (~4.3x) + shorter probe timeout (quick suite ALL GREEN) |

**Already on remote?**: local tag, per convention not pushed, pending decision (ls-remote is empty refs/tags/v-baseline-2026-11-29-c).

### Rebuild command (to restore named rollback point c)

```bat
git tag -a v-baseline-2026-11-29-c 6cc48caea59e38226686b0feaf3c031ef0a5dad3 -F <msg-file>
```

## 2026-11-29 series: current latest rollback point upgraded to d (fix slow 8099 open: ping delay swapped for a port-readiness probe)

This round cuts named rollback point `v-baseline-2026-11-29-d` (**the current latest rollback point**) at commit `dddda7c6e52c3b8fdd1d87bd33379289642ced0a`, locking in "the fix for slow 8099 page open". The true root cause was not the gateway but run_standalone.bat line 72, which gated the browser launch behind `ping -n 4 127.0.0.1` as a 'wait for gateway up' timer -- a loopback ping on this machine measurably costs 18.81s (Windows loopback ping has a large fixed cost) while the gateway binds 8099 in ~0.36s (measured), so the tab waited ~18s on ping for a ready port. The fix swaps that ping for a port-readiness probe tools\open_when_up.ps1 (a PowerShell TcpClient dialing %PORT%, opens the browser the instant the port accepts a connection, worst-case 12s backstop so it never hangs; the probe port is passed by the bat as a positional %PORT% arg -- differential test: passing 8099 = 0.08s vs passing 59999 = markedly longer, proving it is not hardcoded). This round also includes selfcheck probe timeout 0.5s -> 0.2s (cf2d424). It is 3 commits ahead of `-c` (6cc48caea59e38226686b0feaf3c031ef0a5dad3): `20b7737` (docs backfill of -c), `cf2d424` (perf selfcheck 0.2s), `dddda7c` (fix slow-open fix).

Verified: open_when_up.ps1 full run (incl powershell cold-start + port probe + opening the tab) is only 0.08s (old ping 18.81s); the backend is in ms throughout (cold-start bind 0.36s, first paint GET / 39ms, app.js 2ms, all APIs 1-2ms); full quick suite `REGRESSION ALL GREEN` (returncode 0); tag deref == `dddda7c6e52c3b8fdd1d87bd33379289642ced0a`. `-d` is an annotated tag.

| tag | commit | nature |
|---|---|---|
| v-baseline-2026-11-29-d | `dddda7c6e52c3b8fdd1d87bd33379289642ced0a` | fix slow 8099 open: ping delay swapped for a port-readiness probe (measured 18.8s -> 0.08s) (quick suite ALL GREEN) |

**Already on remote?**: on remote (pushed to origin this round on the owner's go-ahead via a single-tag push; ls-remote refs/tags/v-baseline-2026-11-29-d^{} peels to dddda7c, annotated tag object 2eba962).

### Rebuild command (to restore named rollback point d)

```bat
git tag -a v-baseline-2026-11-29-d dddda7c6e52c3b8fdd1d87bd33379289642ced0a -F <msg-file>
```

## 2026-11-29 same-day note (non-baseline: run_standalone.sh launcher syncs the slow-open fix)

This section records a **non-baseline** same-day change. The ledger's formal sections register only named baseline tags; per the owner's go-ahead this is an **optional supplementary note** -- this round's .sh symmetric fix is **not cut as a baseline tag and does not change the overview "latest rollback point" semantics** (the latest baseline remains `v-baseline-2026-11-29-d`).

- commit `40c6ee8` (fix(sh)): run_standalone.sh's first-start browser launch switched from a fixed `sleep 3` blind wait to the new tools\open_when_up.py (the POSIX counterpart of open_when_up.ps1: a socket dial of $PORT that opens the instant the port accepts; browser fallback chain xdg-open -> open -> webbrowser; worst-case 12s backstop, always exits 0, never hangs).
- Honest contrast with the .bat bug: the .bat's old form was `ping -n 4` measured at 18.81s (a pathological blind wait); the .sh's old `sleep 3` was NOT pathological (3s already covers a normal cold-start bind) but was still a blind wait -- on a slow disk / first cold-start, if bind came later than 3s it would pop an empty / connection-refused page with no retry. The real value of this port is **robustness (preventing an empty page on a slow cold-start)**, not raw speed.
- Measured (on Win11 via .venv python to verify the cross-platform socket logic): live port 8099 = 0.11s open, exit 0 (vs the old fixed 3s blind wait); dead port 59999 = 0.72s, burns the timeout then opens best-effort, exit 0, never hangs. Full quick suite ALL GREEN (RC=0); .sh keeps LF endings (crlf=0).
- bash -n not run locally (no bash on this Win11 box; .sh runs on Linux/macOS, syntax check deferred to a real POSIX environment).

## 2026-11-29 same-day note (non-baseline: schedule list drops the task[:80] display truncation)

This section records a **second non-baseline** same-day change (an ops-panel fix later the same day, after the .sh fix). The ledger's formal sections register only named baseline tags; per the owner's go-ahead this is an **optional supplementary note** -- this change is **not cut as a baseline tag and does not change the overview "latest rollback point" semantics** (the latest baseline remains `v-baseline-2026-11-29-d`).

- commit `7e439b4` (fix(schedule)): servers\schedule_server.py's list tool drops the display-layer truncation of task -- `"task": (e.get("task") or "")[:80]` -> returns the full task.
- Honest symptom-vs-root-cause split: the owner reported "the scheduled-task edit modal shows an incomplete task body". Reading config\mcp_servers.json showed all three tasks are already complete in storage (daily-code-backup 364 / memory-VACUUM 82 / memory-weekly-review 132, all >80); the "incomplete" came from the list tool cutting task to 80 chars, which openSchedModal then prefilled and saved straight back -> any save from the modal permanently truncated a full task to 80 (a real round-trip data corruption). After the fix the read/write round-trip is lossless.
- Measured: after dropping [:80], py_compile OK, bare_lf 0 (no CRLF pollution), numstat==--ignore-cr-at-eol==1/1 (pure single-line swap); the contract tests use short task strings so are unaffected; full quick suite ALL GREEN (RC=0); 8099 was cold-restarted to load the new code, and the list now returns the full task and the modal prefills it complete.

## 2026-11-29 same-day note (non-baseline: bundle filename prefix strata-bundle -> 星云白泽-bundle)

This section records a **third non-baseline** same-day change (a naming-unification ops change). The ledger's formal sections register only named baseline tags; per the owner's go-ahead this is an **optional supplementary note** -- it does **not get a baseline tag and does not change the "latest rollback point" semantics** (latest baseline remains `v-baseline-2026-11-29-d`).

- commit `04046e5` (chore(backup)): tools\backup-bundle.py's generated bundle filename prefix changed from `strata-bundle-` to `星云白泽-bundle-`, fully unifying with the `星云白泽备份` backup-directory naming; the top docstring's "the Strata repo" was synced to "the 星云白泽 (Nebula Baize) repo" so docs match the implementation.
- Key hazard of the prefix change, closed honestly: if prune_old's glob matched only the new prefix, the 14 existing old `strata-bundle-*` files on each of the E/F drives would strand forever outside the keep-14 window and bloat the directory. So prune merges two globs -- old `strata-bundle-*.bundle` plus new `星云白泽-bundle-*.bundle` -- and sorts them together so legacy files get folded into pruning and roll out over time (the temp-dir prefix `strata_restore_` lives outside the backup dir, is invisible to the user, and was out of scope, so left untouched).
- Measured: one real end-to-end run of backup-bundle.py --keep 14 was ALL GREEN -- new-prefixed `星云白泽-bundle-20261129-144037.bundle` landed on both E+F drives, HEAD e012761 / 1008 commits / 125 tags / main-reachable all four counts matched, mirror MD5 identical; the merged prune glob proven live (it pruned 1 old `strata-bundle-20261129-111747`). Full quick regression ALL GREEN (RC=0/REALFAIL=0); py_compile OK, bare_lf 0 (no CRLF pollution); no test references the old bundle prefix (renaming breaks no gate).

## 2026-11-29 same-day note (non-baseline: mixed-bubble ordered-list numbering keeps the author's number via <li value=N>)

This section records a **fourth non-baseline** same-day change (a front-end render fix). The ledger's formal sections register only named baseline tags; per the owner's go-ahead this is an **optional supplementary note** -- it does **not get a baseline tag and does not change the "latest rollback point" semantics** (latest baseline remains `v-baseline-2026-11-29-d`).

- commit `64d8e16` (fix(chat)): serve\web\app.js's blocks() now injects `<li value="N">` on ordered-list items so the browser shows the number the author actually wrote.
- Honest symptom-vs-root-cause split: the owner reported "in the edit modal I typed a mixed text+image 1. / 2. two-liner, but the sent bubble shows 1. / 1.". Reading serve\web\app.js:2422, the bubble mixed path calls markdown(sg.text,true) per text segment, while blocks() (1119-1123) discarded the user's number m[1] and pushed only the content m[2], relying on the HTML <ol> auto-numbering from 1. mixedSegments splits the text at each [img:N] anchor -> each segment becomes its own <ol> -> the second <ol> restarts at 1 -> "2." renders as "1.".
- Fix: blocks()'s ordered-list match now keeps the captured \d+ (m[1]) alongside the content as {c,n}, and flushList injects `<li value="N">` (unordered uls get no value=). This also makes non-mixed jump-numbered lists (3./5.) render faithfully. mixedSegments was left untouched (the splitting itself is correct).
- Measured: the browser sandbox markdown('1. A\n[img:1]\n2. B',true) produced `<ol><li value="1">A</li></ol>[img:1]<ol><li value="2">B</li></ol>` (segments carrying 1/2, olCount=2); a real-browser render of that output screenshot pixel-confirmed the markers read 1, 2; unordered uls carry no value=; a plain 1.2.3. carries value=1/3. Full quick regression of 269 suites ALL GREEN (incl. test_inline_flow/test_paste_contract/test_md_media all PASS); bare_lf 0 (no CRLF pollution). The front-end app.js takes effect on refresh, no gateway restart.

## 2026-11-29 same-day note (non-baseline: delete-confirm checkbox regains its label text -- askConfirm appended box not lab)

Fifth **non-baseline** same-day change (front-end render fix). Formal sections register only named baseline tags; per the owner's go-ahead this is an **optional note** -- **no baseline tag, "latest rollback point" unchanged** (still `v-baseline-2026-11-29-d`).

- commit `fdbf4d1` (fix(gallery)): serve\web\app.js's askConfirm + serve\web\i18n.js wording.
- Honest symptom: the owner noted "in the gallery multi/single delete confirm box, a field should show to the LEFT of the checkbox (this box means: ticked = also delete the file from its folder; unticked = index only)" -- but the box's left side had no text. Reading askConfirm's checkbox branch: L11807-11814 appended the text textNode AND box into lab (<label class=ask-confirm__check>), but L11829 actually appended box (card.appendChild(box)) -- appendChild moved box out of lab into card, leaving lab and its text as orphaned nodes that never render (screenshot showed a lone checkbox). The i18n key img.gallery.batch.alsoFile was non-empty (not a missing translation).
- Fix: widened let box=null to let box=null,lab=null and const lab -> lab= (hoisted to outer scope); L11829 now if(lab) card.appendChild(lab) (box stays inside lab, still in the DOM tree; emit reads box.checked, box.focus, and the Tab ring unshift(box) all keep working). Also reworded to match the owner's intent: zh '同时删除文件夹内的图片文件（送回收站）', en 'Also delete the image file from its folder (to the Recycle Bin)'.
- Measured: the browser sandbox askConfirm(...{checkbox:{label:...}}) probe returned {labCount:1, labText:..., hasCheckbox:true, checked:true, boxTag:INPUT}, confirming the text really enters the DOM; a real-browser screenshot pixel-confirmed the text renders to the LEFT of the checkbox; no test pins the old wording string (grep tests locks only checked:true / class / structure). Full quick regression ALL GREEN (i18n 1439 keys x2, test_ask_confirm/test_batch_delete/test_img_gallery all PASS); both files bare_lf 0. Front-end refresh only, no gateway restart.

## 2026-11-29 series (cont.): current latest rollback point upgraded to e (kept)

This round cuts named rollback point `v-baseline-2026-11-29-e` (**the current latest rollback point**) at commit `952c871e6bf15a994a822fe8e65fdad860dc2c82`, locking in "raise the parked conversation cache: the out-of-repo engine config goes from slots 4->12 / conversation-cache-mib 8192->24576 (24GB), so long-session parking is no longer thrashed by repeated evictions". Because the file actually changed by the upgrade -- `E:\Program Files\Strata-0.2.13\strata-iq3_s.json` -- lives outside this git repo (a tag cannot pin its parameter values themselves), this round adds an in-repo snapshot `Nebula-agent/docs/engine-cache-baseline.json` (holding the values, backup name, restore_flags and the measured evidence) so the baseline tag genuinely pins the config. `_restart_8080.ps1` also gained a poll-for-self-respawn + metrics-readback verification. Measured: a 6-session x 6-round round-robin switch stress gave parks=53 restores=31 reused=46, evictions stayed 0 throughout, peak 11279MiB < budget 24576MiB. It is 1 commit ahead of `-d` (dddda7c): `952c871` (feat pin the upgrade ps1+json).

| v-baseline-2026-11-29-e | `952c871e6bf15a994a822fe8e65fdad860dc2c82` | raise parked conversation cache slots 4->12/mib 8192->24576 (24GB) + in-repo config snapshot (stress: evictions 0 throughout) |

**Already on remote?**: local tag, per convention not pushed, pending decision (ls-remote is empty refs/tags/v-baseline-2026-11-29-e).

### Rebuild command (to restore the current rollback point e exactly)

```bat
git tag -a v-baseline-2026-11-29-e 952c871e6bf15a994a822fe8e65fdad860dc2c82 -F <msg-file>
```

## 2026-11-29 series (cont.): current latest rollback point upgraded to f (kept)

This round cuts named rollback point `v-baseline-2026-11-29-f` (**the current latest rollback point**) at commit `13de01d554a93a608b162e870012fe548353264f`, locking in "align the chunked-compaction test assertion to app.js plan-A factory summary budget 8192 (the two adaptive max_tokens upper bounds in `test_chunked_compact.mjs` go `<=4096` -> `<=16384`, accommodating the `compactChunkMaxTokens` factory default `COMPACT_SUMMARY_BUDGET_DEF=8192`; the test flips FAIL -> PASS under `--full`), and add the cross-workspace unified entry `tools/_dual_backup.py` thin forwarder (forwards argv + exit code verbatim to the git-tracked `backup-bundle.py`, without touching the body) + its forward-contract test `tests/test_dual_backup_forward.py` (locks argv verbatim / child exit-code verbatim / missing-target returns 2, with a decoy differential proving the rc-propagation line is load-bearing), registered in the `run_tests.py` QUICK backup cluster"

This round pushed `origin/main` fast-forward to `13de01d` (a pre-push fetch proved behind=0, a clean fast-forward; a refetch confirmed `0 0` fully in sync, only main advanced on the remote). It is 3 commits ahead of `-e` (952c871): `8992c39` (docs register -e), `2af9338` (fix compact assertion), `13de01d` (test _dual_backup forward contract + registration). This round re-ran the E/F dual-disk bundle via `_dual_backup.py --keep 14`; list-heads confirms the newest bundle contains main=13de01d + tag `-f`.

| v-baseline-2026-11-29-f | `13de01d554a93a608b162e870012fe548353264f` | align chunked-compaction test assertion to app.js plan-A budget 8192 (FAIL->PASS) + _dual_backup.py cross-workspace forwarder + forward-contract test registered in run_tests |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-29-f); only origin/main is synced to 13de01d.

### Rebuild command (to restore the current rollback point f exactly)

```bat
git tag -a v-baseline-2026-11-29-f 13de01d554a93a608b162e870012fe548353264f -F <msg-file>
```

## 2026-11-29 series (cont.): current latest rollback point upgraded to g (kept)

This round cuts named rollback point `v-baseline-2026-11-29-g` (**the current latest rollback point**) at commit `0aa2b3b8bbd68999da8e315a2df6a05f29d9f30f`, locking in "add the real-exit-code test for backup-bundle.py itself, tests/test_backup_bundle_paths.py (two differential tracks: the importable pure function rehearse_from_bundle on a throwaway bundle locks head/count/tag any-mismatch -> red>0 and a non-cloneable bundle -> clone-fail red>=1; an importlib-loaded main() with a fake sh() locks bundle-create-fail / verify-fail -> rc 1 and --no-mirror skipping the mirror with shutil.copy never called, plus a differential proving the mirror branch IS entered without --no-mirror), registered in the run_tests.py SUITES backup cluster (a PASS line under --quick, the full suite ALL GREEN)", plus the ledger -f registration (a785fbd, test_ledger_tag_parity self-bootstrap ALL GREEN).

It is 2 commits ahead of `-f` (13de01d): `a785fbd` (docs register -f), `0aa2b3b` (test the backup-bundle.py body). This round pushed `origin/main` fast-forward to `0aa2b3b` (a pre-push fetch behind=0, a post-push refetch `0 0`). It then re-ran the E/F dual-disk bundle via `_dual_backup.py --keep 14` (pinning the final HEAD that includes this registration commit + tag `-g`) and ran `git fsck --full` to check object-database integrity.

| v-baseline-2026-11-29-g | `0aa2b3b8bbd68999da8e315a2df6a05f29d9f30f` | add the two-track differential exit-code test for backup-bundle.py itself (mismatch / create / verify fail -> rc1 + --no-mirror switch) registered in run_tests + ledger register -f |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-29-g); origin/main is synced to 0aa2b3b.

### Rebuild command (to restore the current rollback point g exactly)

```bat
git tag -a v-baseline-2026-11-29-g 0aa2b3b8bbd68999da8e315a2df6a05f29d9f30f -F <msg-file>
```


## 2026-11-29 series (cont.): current rollback point upgraded to h (keep)

This round cut the named rollback point `v-baseline-2026-11-29-h` at commit `894ddfec15fdcb8dd5477f8dd7012e0ebd671883` (**current latest rollback point**), locking in "bump the 8080 engine parked-conversation cache slots 12 -> 20 (on the owner's go-ahead): the out-of-repo live config E:\Program Files\Strata-0.2.13\strata-iq3_s.json args entry --conversation-cache-slots 12 -> 20 (only that slot value touched, mib still 24576, max-context 131072 untouched, LF preserved; backup .bak-cache-20261129181135) and the in-repo authoritative snapshot docs/engine-cache-baseline.json updated in lockstep (slots=20 / previous_slots=12 / restore_flags 20)" — restarted via `_restart_8080.ps1` self-respawn, netstat confirms the listener swapped `15660 -> 10676` and `/metrics` live-measures `slots=20 mib=24576` (new config really loaded, refuting the restart script report's lagging empty new-listener line); the full `run_tests.py --full` is **REGRESSION ALL GREEN (incl post-green, 120.5s)**.

It is 3 commits ahead of `-g` (0aa2b3b): `b4d63ad` (chore separate-line RULES.md three entries), `894ddfe` (feat engine slots 12->20 + snapshot in lockstep). This round pushed `origin/main` fast-forward to `894ddfe` (pre-push behind=0, post-push refetch `0 0`). baseline tag -h is kept **local, not pushed to origin** per recent convention, backed by the E/F dual-disk bundles (latest bundle `星云白泽-bundle-20261129-182653.bundle`, byte-identical on E/F with md5 prefix 372652de, clone-rehearsal OK, pinning the final authoritative HEAD `c8f63aa`).

| v-baseline-2026-11-29-h | `894ddfec15fdcb8dd5477f8dd7012e0ebd671883` | bump 8080 engine conversation-cache-slots 12->20 (netstat+metrics live slots=20) + in-repo snapshot in lockstep + full --full ALL GREEN + separate-line RULES.md chore |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-29-h); origin/main is synced to 894ddfe.

### Rebuild command (to restore the current rollback point h exactly)

```bat
git tag -a v-baseline-2026-11-29-h 894ddfec15fdcb8dd5477f8dd7012e0ebd671883 -F <msg-file>

This round cut the named rollback point `v-baseline-2026-11-29-i` at commit `ecedc7f0f5abd6c16a061a76557ac09f65848260` (**the then-latest rollback point**; not cut this round -- it is a separate-line POSIX launcher-sentinel mirror change), locking in "mirror the page-open sentinel into the three POSIX (.sh) spots + extend `_gwtab_gate` to lock the three .sh lines": a guard in `run_standalone.sh`, a write in `open_when_up.py`, a clear in `start-shipangbaize.sh`; `_gwtab_gate` 16 checks ALL GREEN (incl POSIX locks E1/E2/F1/G1/G2 + diff mutations H1-H4); quick regression EXIT 0 ALL GREEN. It is 7 commits ahead of `-h` (894ddfe).
| v-baseline-2026-11-29-i | `ecedc7f0f5abd6c16a061a76557ac09f65848260` | mirror page-open sentinel into three POSIX (.sh) spots + extend _gwtab_gate to lock three .sh lines (_gwtab_gate 16 checks incl POSIX locks ALL GREEN) |
**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-29-i); origin/main is synced to ecedc7f.
git tag -a v-baseline-2026-11-29-i ecedc7f0f5abd6c16a061a76557ac09f65848260 -F <msg-file>

This round cut the named rollback point `v-baseline-2026-11-29-j` at commit `fa16b6a08e007724ef52689ae5c8af040773f6dd` (**the current latest rollback point**), locking in "the RULES.md input-box paste-link unified-mechanism rule + separate-line 3-rule RULES chore backfill (commit fa16b6a)": a new input-box rule -- the "pasting a single web link collapses to just its URL, shown as a colored clickable link" unified mechanism (input side reuses app.js pasteLinkOnlyIfNeeded(e,editable): the composer / bugbox-am-desc / sched-task three boxes each attach a paste listener; render side turns bare links into clickable ones via linkifyUrls(raw), esc once then wrap in <a target=_blank>), landed together with the 3 separate-line already-in-effect-but-uncommitted rules (CSS bytes Chinese-comment replacement / front-end CSS screenshot-finalize + WCAG precheck / pre-commit numstat vs ignore-cr-at-eol parity) as an independent chore commit, numstat 4/0 == --ignore-cr-at-eol 4/0 with zero line-ending pollution. This round pushed origin/main to fa16b6a (verified behind=0 pure fast-forward, `0 0` confirmed); the full `run_tests.py --full` is **REGRESSION ALL GREEN (297 suites incl post-green rollback verify, where -i was verified as a working rollback point, 145.9s)**. It is 8 commits ahead of `-i` (ecedc7f). baseline tag -j is kept local per repo convention, with the E/F dual-disk bundle as backstop.
| v-baseline-2026-11-29-j | `fa16b6a08e007724ef52689ae5c8af040773f6dd` | RULES.md input-box paste-link unified-mechanism rule + separate-line 3-rule chore backfill (push origin/main 0/0 + full --full ALL GREEN incl post-green) |
**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-29-j); origin/main is synced to fa16b6a.
git tag -a v-baseline-2026-11-29-j fa16b6a08e007724ef52689ae5c8af040773f6dd -F <msg-file>


This round cut the named rollback point `v-baseline-2026-11-29-k` at commit `2888aacf060a92522a801b81ae10796c021b6b3d` (**the current latest rollback point**), locking in the “Store UI-state authoritative backend copy (Plan A dual-write)” feature: front-end UI state (workspaces / sessions / tasks / sampling settings / sparks…) is upgraded from living only in the browser’s localStorage to an authoritative backend copy at data/ui_state.json — app.js’s store (the localStorage abstraction) on every store.set routes through _uiEnqueue with a 1.5s debounce incrementally POSTing to /api/store, on boot uiStateBoot GETs it back, null deletes; the write side trims sessions for upload (the 50 most-recent keep full messages, older ones keep only a summary). Motivation: after a system reinstall wipes the browser profile, as long as the workspace still exists, double-clicking the launcher to open 8099 restores it. Verified: the 8099 gateway was restarted to load the new backend route (netstat listener swap 14276→22024, the _restart_8099.ps1 report VERDICT PASS); runtime probe GET /api/store→HTTP 200, a decoy non-existent route→HTTP 404 (proving the dispatcher is live); the UI CRUD ran closed-loop (POST {v:1}→read back {“v”:1}, POST {v:2} incremental merge→read back {“v”:2}, POST null delete→read back {} with no residue on disk); a real browser loaded 8099 with zero JS errors (console only benign a11y notices). Pushed origin/main to 2888aac (verified behind=0 pure fast-forward, `0 0` confirmed) and pushed tag -k alone; ls-remote peel ^{} == 2888aac is on the remote. It is 1 commit ahead of `-j` (fa16b6a) — the Store commit.
| v-baseline-2026-11-29-k | `2888aacf060a92522a801b81ae10796c021b6b3d` | Store UI-state authoritative backend copy (Plan A dual-write): store.set debounce POST /api/store + uiStateBoot GET restore + null delete; 8099 restart swap + curl CRUD + real-browser boot zero-error (on remote) |
**Already on remote?**: confirmed on remote (ls-remote shows refs/tags/v-baseline-2026-11-29-k peel ^{} == 2888aac); origin/main synced to 2888aac.
git tag -a v-baseline-2026-11-29-k 2888aacf060a92522a801b81ae10796c021b6b3d -F <msg-file>
```

## 2026-11-30 series: current latest rollback point upgraded to b (Store UI-state backend-authoritative-copy stack, full green; backfill -a sched-modal autosize)

This round cut the named rollback point `v-baseline-2026-11-30-b` at commit `f84be58bc34a54a0c3b27e11c2e670180b7e2139` (**current latest rollback point**).
It leads the prior `v-baseline-2026-11-30-a` (a564a78, sched-modal task box autosize textarea) by 5 commits (Store UI-state backend-authoritative-copy stack: 2888aac backend authoritative copy, b6ff172 ledger -k, bce60ac first full migration, 0eb1aa0 native-browse path switch, 6505511 hygiene contextlib.suppress, f84be58 store_wiring S11).
This round also backfills the previously-cut-but-unregistered `v-baseline-2026-11-30-a` (sched-modal task box autosize, closing the 11-30 within-day gap at a).

| v-baseline-2026-11-30-a | `a564a78c444cd87bece58e7e1437670b4e218a9c` | sched-modal task box becomes autosize textarea (test_sched_task_autosize, 3 load-bearing decoys, quick all green) |
| v-baseline-2026-11-30-b | `f84be58bc34a54a0c3b27e11c2e670180b7e2139` | Store UI-state backend-authoritative-copy stack (Plan A dual-write) + hygiene + store_wiring S11, full run_tests --full ALL GREEN (incl post-green) |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-b); origin/main is already synced to f84be58.

### Rebuild commands (to restore named rollback points a / b)

```bat
git tag -a v-baseline-2026-11-30-a a564a78c444cd87bece58e7e1437670b4e218a9c -F <msg-file>
git tag -a v-baseline-2026-11-30-b f84be58bc34a54a0c3b27e11c2e670180b7e2139 -F <msg-file>
```

## 2026-11-30 series: current latest rollback point upgraded to c (schedule display-layer token localization, 3 fixes, quick full-green)

This round cut the named rollback point `v-baseline-2026-11-30-c` at commit `0e336786488c4885bb05d323ca1ef9bfa9b2da91` (HEAD) as the **current latest rollback point**, freezing three fixes to schedule-list trigger/next display localization: `b299c9a` adds schedShowLabel (renders tokens per UI language: zh -> Chinese, en returns raw, unknown falls back to raw); `f7aad21` fixes next=`today/tmr` compound token -> today/tomorrow; `2d72dc4` fixes the next-column bare space-prefix weekly/monthly/yearly; `0e33678` fixes the next-column every N min/h. With this, all 6 trigger types are localized across both trigger and next columns.

| current rollback-point tag | commit pointed to | that-day semantics |
|---|---|---|
| v-baseline-2026-11-30-c | `0e336786488c4885bb05d323ca1ef9bfa9b2da91` | schedule display-layer token localization, 3 fixes (schedShowLabel: trigger/next all 6 types bilingual) |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-c); origin/main advances with this round's ledger commit (containing all sched fixes).

Rebuild command:

```
git tag -a v-baseline-2026-11-30-c 0e336786488c4885bb05d323ca1ef9bfa9b2da91 -F <msg-file>
```

## 2026-11-30 series: current latest rollback point upgraded to d (schedule chore registers: off-line RULES entries + mcp log-rotation task, full-suite green)

This round cut the named rollback point `v-baseline-2026-11-30-d` at commit `4a5a5315598850836d42549c5c94e899b605c8ef` (HEAD) as the **current latest rollback point**, freezing two chore registers that followed schedShowLabel `-c` (0e33678): `ca8c8af` registered 4 RULES.md memory entries that had been written to disk and injected every turn but never committed (numstat==--ignore-cr-at-eol, zero EOL pollution); `4a5a531` registered the log-size-rotation daily task (daily 03:30) in mcp_servers.json, the companion config that was wrongly dropped as drift at commit b210b61 (feat(logs) rotate_logs).

The full `tools\run_tests.py --full` confirmed `ca8c8af..4a5a531` two chore commits **introduced zero regressions** (REGRESSION ALL GREEN; the post-green hook checked out this tag `-d` and re-verified it as a WORKING ROLLBACK POINT ALL GREEN). The single first-run FAIL, `test_recycle_job_model`, was proven by 4 single-runs all rc=0 to be a Windows Recycle-Bin COM timing flake (this round's diff only touched mcp_servers.json + RULES.md, zero code change, unrelated to the recycle module), not a regression.

| current rollback-point tag | commit pointed to | that-day semantics |
|---|---|---|
| v-baseline-2026-11-30-d | `4a5a5315598850836d42549c5c94e899b605c8ef` | schedule chore registers (RULES off-line 4 memory entries + mcp log-rotation daily task); full-suite green, post-green re-verified |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-d); origin/main already synced to ca8c8af, and this round's ledger register commit advances it further.

Rebuild command:

```
git tag -a v-baseline-2026-11-30-d 4a5a5315598850836d42549c5c94e899b605c8ef -F <msg-file>
```


## 2026-11-30 series: current latest rollback point upgraded to e (frontend 11 friendlier factory defaults + hint sync + CHANGELOG register)

This round cut the named rollback point `v-baseline-2026-11-30-e` at commit `5fca9b021dc567386313b63737edac83944507d3` (HEAD) as the **current latest rollback point**, freezing this session's three frontend commits: `24b6d5d` tuned 11 sampling/memory/compaction drawer factory defaults to friendlier out-of-the-box values (compactPct 0->80, compactTarget 25->5, sparkFreezeN 10->30, sparkMaxBars 24->30, speedDropPct 50->80, archiveOn default on->off, cnThink default off->on, autoMemory default off->on, memCompactIdleSec 12->30, memActivityGraceSec 6->30; precondenseMax already shipped at 2, unchanged) and legitimately re-pinned the contracts upended by the new defaults (test_mem_field_specs_parity / test_auto_memory / test_autorules_* / test_stream_intel / _archive_gate / test_ctxspark_bars / test_memory_compact / test_precondense_loopcap); `3a0263d` synced the two hints that hard-coded stale defaults (sparkmax 24->30, sparkfreeze 10->30, zh+en); `5fca9b0` registered the two above into the new CHANGELOG [Unreleased] section (bilingual).

i18n bilingual gate 1461x2 green; numstat==--ignore-cr-at-eol confirmed zero EOL pollution; the 8099-served i18n.js bytes == on-disk bytes (hard refresh picks up the new text). The full `tools\run_tests.py --full` re-verification at wrap-up is recorded in the closing log (the pre-existing test_shell_timeout high-load flaky was four-way-diffed into a known non-regression).

| current rollback-point tag | commit pointed to | that-day semantics |
|---|---|---|
| v-baseline-2026-11-30-e | `5fca9b021dc567386313b63737edac83944507d3` | frontend 11 friendlier factory defaults + hint sync + CHANGELOG register; i18n bilingual green, zero EOL pollution |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-e); origin/main already synced to 3a0263d, and this round's CHANGELOG/ledger register commits advance it further.

Rebuild command:

```
git tag -a v-baseline-2026-11-30-e 5fca9b021dc567386313b63737edac83944507d3 -F <msg-file>
```
## 2026-11-30 series: current latest rollback point upgraded to f (donate-page copy/theme tweaks + persona default-5-lines/drag fix + three chore registers)

This round cut the named rollback point `v-baseline-2026-11-30-f` at commit `d0ecb6bfdc1a2ce7913e0879b34fee61cf373b10` (HEAD) as the **current latest rollback point**, locking a batch of 15 commits after `v-baseline-2026-11-30-e` (5fca9b0): the donate hero/story/thanks/cta copy and anthropomorphism series ("it -> he", a "spark of fire can start a prairie blaze" vision line, dev-roster completion) + removing the plan-A dark skin to follow theme tokens across dark/light + restoring the accent color; `c160bf8` default-persona box shows 5 lines by default and fixes a manually dragged height not being saved; three chore registers `8bf40ca` sinks 3 rules, `61a2527` daily-backup deliver back to default, `d0ecb6b` gitignore the runtime sentinel .gw_opened.flag.

| current rollback-point tag | commit pointed to | that-day semantics |
| --- | --- | --- |
| v-baseline-2026-11-30-f | `d0ecb6bfdc1a2ce7913e0879b34fee61cf373b10` | donate-page copy/theme tweaks + persona default-5-lines/drag fix + rules/schedule/gitignore three chore registers |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-f); origin/main already synced along this register round.

### Rebuild command (to restore the current rollback point f exactly)

```bash
git tag -a v-baseline-2026-11-30-f d0ecb6bfdc1a2ce7913e0879b34fee61cf373b10 -F <msg-file>
```

## 2026-11-30 series: current latest rollback point upgraded to g (schedule-list dual-check register rule + tools dead-scaffold clean-up)

This round cut the named rollback point `v-baseline-2026-11-30-g` at commit `63b773d698e527c7d37a83c22c82fb685cb45b8c` (HEAD) as the **current latest rollback point**, locking two pure register/clean-up commits after `v-baseline-2026-11-30-f` (d0ecb6b): `63b773d` registers one already-sunk rule (the schedule__list tool reflects daemon run-time state; verifying whether a config change took effect requires both reading the on-disk json AND reading the schedule__list run-time fields, they must agree to be truly in effect); shortly after, `eb225b5` cleans 7 zero-reference historical dead scaffolds under tools/ (_autorules_gate_register / _repro_build / _repro_run / _knowledge_sched_route / _obs_anchor(.py/.txt) / _zip_web_snapshot; reference scan excluded history streams, zero external references, sent to the Windows Recycle Bin restorably, 350 deletions). This register also back-fills the previously omitted `-f` section to keep the 11-30 registration-day a->g letter continuity. No front-end/back-end code change, quick full regression ALL GREEN (RETURN_CODE 0).

| current rollback-point tag | commit pointed to | that-day semantics |
| --- | --- | --- |
| v-baseline-2026-11-30-g | `63b773d698e527c7d37a83c22c82fb685cb45b8c` | schedule-list dual-check register rule (+ tools dead-scaffold clean-up eb225b5); quick full regression ALL GREEN |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-g); origin/main already synced along this register round.

### Rebuild command (to restore the current rollback point g exactly)

```bash
git tag -a v-baseline-2026-11-30-g 63b773d698e527c7d37a83c22c82fb685cb45b8c -F <msg-file>
```
## 2026-11-30 series: current latest rollback point upgraded to h (the FULL rollback point: rules register + tools dead-scaffold clean-up + ledger register of -f/-g)

This round cut the named rollback point `v-baseline-2026-11-30-h` at commit `cfb7fa431ced224688ff22d3563434c7b9b198d5` (HEAD) as the **current latest rollback point**, locking a **complete rollback point**: `63b773d` registers the schedule-list dual-check rule (a single rules-only memory line) + `eb225b5` cleans 7 zero-reference historical dead scaffolds under tools/ (sent to the Windows Recycle Bin restorably, 350 deletions) + `cfb7fa4` registers the Chinese/English ledger `-f`/`-g` current-rollback-point sections and upgrades both overviews `-e -> -g` (docs-only, keeping the 11-30 registration-day letter continuity). `-h` carries two extra deliverables (clean-up + ledger register) over the earlier `v-baseline-2026-11-30-g` (63b773d) which pointed at a rules-only commit, making it the more complete rollback point. No front-end/back-end code change; ledger gate S8 green, quick full regression ALL GREEN (RETURN_CODE 0).

| current rollback-point tag | commit pointed to | that-day semantics |
| --- | --- | --- |
| v-baseline-2026-11-30-h | `cfb7fa431ced224688ff22d3563434c7b9b198d5` | the FULL rollback point: rules register 63b773d + tools dead-scaffold clean-up eb225b5 + ledger register of -f/-g cfb7fa4; ledger S8 green, quick RETURN_CODE 0 |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-h); origin/main is synced to cfb7fa4 (ahead of this register commit, carrying all the above deliverables).

### Rebuild command (to restore the current rollback point h exactly)

```bash
git tag -a v-baseline-2026-11-30-h cfb7fa431ced224688ff22d3563434c7b9b198d5 -F <msg-file>
```


## 2026-11-30 series: current latest rollback point upgraded to i (edit modal no longer aborts an in-flight generation + jsdom gate + regression-rule register)

This round cut the named rollback point `v-baseline-2026-11-30-i` at commit `96ece6a85293930ffe4b2db69f067ae748102963` (the fix itself) as the **current latest rollback point**, locking the plan-A fix "edit modal open/cancel no longer aborts an in-flight generation round": `96ece6a` removed the premature `abortStream()` inside openEditModal (the old stream is stopped only on confirm-resend confirmEdit -> editResend, which itself calls abortStream inline before truncating + regenerating) + added the jsdom gate `tests/test_edit_open_no_abort.mjs` (OPEN/CLOSE keep `signal.aborted=false` and busy untouched; only editResend sets `aborted=true` and its completion payload ends on the EDITED prompt with the old reply dropped; S1/S2 strip comments then statically lock; with differential load-bearing) + registered into `tools/run_tests.py` SUITES (quick tier); `a40e676` (HEAD) registers 2 regression rules sunk last round (a toString() source static lock must strip comment lines line-by-line before matching; judge editResend drop-and-regenerate by the upstream completion payload ending on EDITED, not by messages.length net change). `-i` adds the front-end fix + gate + rule register over `-h` (cfb7fa4), making it the current latest rollback point. Verified: jsdom gate test_edit_open_no_abort ALL PASSED + headless-browser harness (open/close keep signal.aborted=false & busy set; regenerate aborts and the completion payload ends on the EDITED prompt with the old reply dropped) + quick full regression ALL GREEN.

| current rollback-point tag | commit pointed to | that-day semantics |
| --- | --- | --- |
| v-baseline-2026-11-30-i | `96ece6a85293930ffe4b2db69f067ae748102963` | edit modal open/cancel no longer aborts an in-flight generation (plan A): removed the premature abortStream in openEditModal + added the jsdom gate test_edit_open_no_abort.mjs + registered run_tests (96ece6a) + HEAD a40e676 registers 2 regression rules; ledger S8 green, quick ALL GREEN |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-11-30-i); origin/main is synced to a40e676 (ahead of this register commit, carrying the fix 96ece6a and the rule register a40e676, all deliverables).

### Rebuild command (to restore the current rollback point i exactly)

```bash
git tag -a v-baseline-2026-11-30-i 96ece6a85293930ffe4b2db69f067ae748102963 -F <msg-file>
```


## 2026-11-30 series (cont.): v-baseline-2026-11-30-j (contention auto-resume via compaction + independent fuse-budget field, all green)

This section registers `v-baseline-2026-11-30-j`, cut at commit `5abb1aaf128da878a8ecbe33b50a6b75d2fcabd9` (the "contention routes to compaction" feat body), locking "Plan A: context_contention auto-resume changed from the immediate send to compactConversation" (note: the contention fuse budget split into its own drawer field contentionMax came in the later commit 014fce9 and was not given its own baseline tag).

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-11-30-j | `5abb1aaf128da878a8ecbe33b50a6b75d2fcabd9` | contention auto-resume via compaction: maybeAutoResume gained a context_contention sub-lane (compact not send) + contentionChain fuse + test_contention_lane.mjs differential gate |

**Already on remote?**: local tag, per convention not pushed (`ls-remote` is empty refs/tags/v-baseline-2026-11-30-j).

**Ordering note**: this tag’s naming date is 2026-11-30, but its commit/DAG order is LATER than the "2026-12-01 series" below (it is a descendant of f8a4535=12-01-b). By the ledger convention of grouping sections by the tag’s naming date it is registered here (the 11-30 series), yet it is the **current latest rollback point** (see the overview top line above).

### Rebuild command (to precisely restore current rollback point j)

```bash
git tag -a v-baseline-2026-11-30-j 5abb1aaf128da878a8ecbe33b50a6b75d2fcabd9 -F <msg-file>
```


## 2026-11-30 series (cont.): current latest rollback point upgraded to k (watchdog relaunch of 8099 minimizes the new console, all green)

This section registers `v-baseline-2026-11-30-k`, cut at commit `f71b1dacb113343546de084d9a3edb58fe10b4aa` (the fix body "watchdog relaunch of 8099 minimizes the new console window"), locking "the command-line window the watchdog pops when it restarts 8099 now starts minimized instead of stealing focus": gw_watchdog.py's launch() win32 branch sets STARTUPINFO.STARTF_USESHOWWINDOW + wShowWindow=SW_SHOWMINIMIZED(2), keeping CREATE_NEW_CONSOLE so the gateway stays independent of the watchdog.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-11-30-k | `f71b1dacb113343546de084d9a3edb58fe10b4aa` | watchdog relaunch of 8099 minimizes the new console: launch() win32 sets STARTUPINFO STARTF_USESHOWWINDOW + SW_SHOWMINIMIZED(2); runtime-tested Popen args valid (child starts rc=0); W1-W5 + full quick ALL GREEN; .sh verified by reading to need no change (POSIX uses start_new_session, no window) |

**Already on remote?**: local tag, per convention not pushed (`ls-remote` is empty refs/tags/v-baseline-2026-11-30-k).

**Ordering note**: this tag's naming date is 2026-11-30, but its commit/DAG order is LATER than the "2026-12-01 series" (it is a descendant of 5abb1aa=11-30-j and f8a4535=12-01-b, i.e. this round's HEAD). By the "group sections by the tag's naming date" convention it is registered here (the 11-30 series), yet it is the **current latest rollback point** (see the overview top line above).

### Rebuild command (to precisely restore current rollback point k)

```bash
git tag -a v-baseline-2026-11-30-k f71b1dacb113343546de084d9a3edb58fe10b4aa -F <msg-file>
```


## 2026-12-01 series: current latest rollback point upgraded to a (modal close buttons unified > -> X + a11y lock update)

This round cut the named rollback point `v-baseline-2026-12-01-a` at commit `2166d085d0fd0985799b50680bff133c4b068cd3` (the fix itself) as the **current latest rollback point**, locking "11 modal top-right close buttons unified from i-chevron to the ready-made sprite i-close (X)": 11 close buttons in index.html i-chevron->i-close; collapse-style buttons (sidebar-collapse/inspector-collapse etc.) keep the chevron via rotation; in lockstep test_group_card_jsdom.mjs a11y lock semantics legitimately updated from "must be #i-chevron" to "must be #i-close" (still load-bearing).

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-a | `2166d085d0fd0985799b50680bff133c4b068cd3` | modal close buttons unified to X: index.html 11x i-chevron->i-close + test_group_card a11y lock legitimately updated to #i-close; full --full ALL GREEN (incl. post-green checkout -i re-verify); baseline tag -a local-only, E/F dual-drive bundle as backstop (bundle carries this tag); follow-up HEAD 2e8f54f ledgers off-line RULES.md entry (modal i-close rule) |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-12-01-a); origin/main is synced to 2e8f54f (containing fix 2166d08 and RULES register 2e8f54f).

### Rebuild command (to precisely restore current rollback point a)

```bash
git tag -a v-baseline-2026-12-01-a 2166d085d0fd0985799b50680bff133c4b068cd3 -F <msg-file>
```


## 2026-12-01 series (cont.): current latest rollback point upgraded to b (garbage-recycle factory-defaults upgrade: retention 72->1 hours ago + category defaults 4->7 all-on)

This round cut the named rollback point `v-baseline-2026-12-01-b` at commit `f8a4535e9a5e2709da964b44b60f013980048f14` (the feat itself) as the **current latest rollback point**, locking "the garbage-recycle card (debug page) factory-defaults upgrade": retention 72->1 hours ago (index.html `<option value="1" selected>` + the two fallbacks 72->1 in app.js populateRecycleControls/recycleRetentionH); category default checks 4->7 all-on (index.html adds checked to run_logs/dir_logs/tool_log); category-title wording "4 by default"->"7 by default" (i18n recycle.category one per language).

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-b | `f8a4535e9a5e2709da964b44b60f013980048f14` | recycle factory-defaults upgrade: retention 72->1 hours + category 4->7 all-on + i18n wording sync (one per language); node --check green, i18n 1461x2 green, --full incl. post-green checkout of -b re-verified WORKING ROLLBACK POINT; baseline tag -b local-only, E/F dual-drive bundle as backstop (bundle carries this tag) |

**Already on remote?**: local tag, per convention not pushed (ls-remote is empty refs/tags/v-baseline-2026-12-01-b); origin/main is synced to this round ledger-register commit (containing fix f8a4535 and this ledger append).

### Rebuild command (to precisely restore current rollback point b)

```bash
git tag -a v-baseline-2026-12-01-b f8a4535e9a5e2709da964b44b60f013980048f14 -F <msg-file>
```



## 2026-12-01 series (cont.): current latest rollback point upgraded to c (state-semantic token doc-backfill: tokens.css header + DESIGN §8, full --full incl. real-browser e2e green)

This round cut the named rollback point `v-baseline-2026-12-01-c` at commit `a90d8d17b47e185097f1037f9e3662e1e63d4325` (a pure-doc backfill, commit a90d8d1) as the **current latest rollback point**, locking the doc-backfill of "state-semantic raw hex extracted into tokens, single source for dark/light themes": for the three semantic state-token families introduced by commit cb9f2d0 (tag v-baseline-2026-11-30-m), this adds the tokens.css top header comment registering each family per family, plus DESIGN.md §8 recording the background/decision/evidence/lock/cost of "state-semantic colours moved from raw hex into tokens, dual-theme single source". The three families are --st-avoid/--st-avoid-tint/--st-avoid-ink (the next-step "avoid" red tier: deep red #d42a10 on light / bright red #ff4326 on dark, auto-switching by theme, ink = white text on the solid chip), --st-wf-queue/-think/-gen/-tool/-tail (per-turn timing waterfall segments, same value in both themes, medium-saturation readable on both surfaces) and --st-proposal-warn (the decision-card pending-approval badge, amber #e0a23b distinct from the orange --st-warn).

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-c | `a90d8d17b47e185097f1037f9e3662e1e63d4325` | state-semantic token doc-backfill: tokens.css header per-family register + DESIGN §8; this round full --full regression (incl. real-browser e2e) ALL GREEN, post-green re-verified -m -> cb9f2d0 WORKING ROLLBACK POINT, backup-bundle fixed the final HEAD a90d8d1 into the E/F dual-disk bundle (carrying tag -m, both disks an identical 14-bundle set); numstat==--ignore-cr-at-eol zero EOL pollution; baseline tag -c local-only, E/F dual-drive bundle as backstop (bundle carries this tag) |

**Already on remote?**: local tag, per convention not pushed (ls-remote measured empty refs/tags/v-baseline-2026-12-01-c); origin/main is synced to this round ledger-register commit (containing fix cb9f2d0 + doc a90d8d1 and this ledger append).

### Rebuild command (to precisely restore current rollback point c)

```bash
git tag -a v-baseline-2026-12-01-c a90d8d17b47e185097f1037f9e3662e1e63d4325 -F <msg-file>
```

## 2026-12-01 series (cont.): current latest rollback point upgraded to d (the doc commit cc3d8af that registered the -c section, doc-only)

This round cut the named rollback point `v-baseline-2026-12-01-d` at commit `cc3d8afc4f8197ed8771a096d8fc067f501d16e8` (pure doc: only appended the `-c` current-rollback-point section to both the zh and en ledgers and synced both overviews, no code change) as the **then-current latest rollback point**, locking the "ledger-register commit of the state-semantic token doc-backfill" as the direct-parent rollback anchor for the later `-e`. Pure doc; `ledger_tag_parity` S8 gate ALL GREEN, quick full regression ALL GREEN (RETURN_CODE 0); numstat==--ignore-cr-at-eol zero EOL pollution. `-d` kept local-only per baseline convention, E/F dual-drive bundle as backstop.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-d | `cc3d8afc4f8197ed8771a096d8fc067f501d16e8` | the pure-doc commit (cc3d8af, direct parent of -e) that registered the -c current-rollback-point section into the ledgers; ledger S8 gate + quick full regression ALL GREEN; baseline tag -d local-only, E/F dual-drive bundle as backstop (bundle carries this tag) |

**Already on remote?**: local tag, per convention not pushed (baseline tags are kept local-only; the remote carries only main, with the E/F dual-disk bundles as backstop).

### Rebuild command (to precisely restore named rollback point d)

```bash
git tag -a v-baseline-2026-12-01-d cc3d8afc4f8197ed8771a096d8fc067f501d16e8 -F <msg-file>
```

## 2026-12-01 series (cont.): current latest rollback point upgraded to e (README architecture-trade-offs section gained a 'data source' footnote and the tool-surface number was calibrated to the probe value, doc-only)

This round cut the named rollback point `v-baseline-2026-12-01-e` at commit `5290a1332df723b7244c95376be36f8928c98377` (HEAD, pure doc) as the **current latest rollback point**, locking "the README architecture-trade-offs section gained a 'data source' footnote and the tool-count in the text was calibrated to the probe-measured tool-surface number": the README adds a footnote at the architecture-trade-offs point annotating the source of the tools/numbers, and aligns the described tool count to the total registered-tool count printed by the probe script (under tools/, run once to emit the current total). Pure doc; no code / regression-scope change. `-e` kept local-only per baseline convention, E/F dual-drive bundle as backstop.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-e | `5290a1332df723b7244c95376be36f8928c98377` | README architecture-trade-offs 'data source' footnote + tool-surface number calibrated to the probe value (pure doc, this round HEAD); baseline tag -e local-only, E/F dual-drive bundle as backstop (bundle carries this tag) |

**Already on remote?**: local tag, per convention not pushed (baseline tags are kept local-only; the remote carries only main, with the E/F dual-disk bundles as backstop).

### Rebuild command (to precisely restore named rollback point e)

```bash
git tag -a v-baseline-2026-12-01-e 5290a1332df723b7244c95376be36f8928c98377 -F <msg-file>
```

## 2026-12-01 series (cont.): current latest rollback point upgraded to f (external-model API-key hosting: api_key_file indirection + merge preserves the key against UI saves + deepseek true 1M)

This round cuts named rollback point `v-baseline-2026-12-01-f` (**the current latest rollback point**) at commit `35f0e7cbb4c20e1eb5c57f0240bc64e9ff971435` (fix(models): merge() must preserve api_key_file; restore it + e2e verify key chain), locking the 'external-model API keys never enter git / the remote' mechanism end-to-end:

- `serve/model_registry.py`: `api_key_file` indirection -- `load()` reads the secret from a gitignored `Nebula-agent/.Nebula-secrets/deepseek-flash.key` into memory and fills `api_key`, leaving the four downstream readers untouched; `normalize/save` only carry the path while the plaintext lives only in memory, never on disk; `public()` still exposes only `api_key_set`. `merge()` fix: a browser UI save never echoes back api_key_file/api_key, so it must preserve the existing stored value symmetrically with api_key -- otherwise any single web edit silently drops the key (the field was erased by a gateway UI save right after the previous round's commit; this is the load-bearing fix for that defect).
- `config/models.json`: deepseek-flash's plaintext sk- -> an `api_key_file` path; the secret body lives in the gitignored dir and never enters git (secret_scan GREEN). The owner's hand-set true `context_window=1024000` (DeepSeek official 1M) is preserved.
- `tests/test_models_ctx_window.mjs`: P1 narrowed to the 47831 base_url custom pool only (Plan A, owner-ratified); a genuine off-origin cloud model is no longer pinned to 131072 and is guarded by P4 (it only needs a declared context_window); a load-bearing differential is included.
- `README(.en).md`: a new bilingual 'model API keys never reach the remote' security section, with the key feature bullet pointing at it.

Verified: the real 8099 routes `/api/models/test` and `/models/test` both return HTTP200 `ok:true connected; 2 model(s)` (the very `probe()` the web UI's 'Test connection' button calls behind it); secret_scan ALL GREEN; models_ctx_window ALL GREEN; full regression ALL GREEN.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-f | `35f0e7cbb4c20e1eb5c57f0240bc64e9ff971435` | external-model API-key hosting chain: api_key_file indirection + merge preserves the key against UI saves + deepseek true 1M (Plan A) + bilingual README section; baseline tag -f local-only, E/F dual-drive bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (baseline tags are kept local-only; the remote carries only main, with the E/F dual-disk bundles as backstop).

### Rebuild command (to precisely restore named rollback point f)

```bash
git tag -a v-baseline-2026-12-01-f 35f0e7cbb4c20e1eb5c57f0240bc64e9ff971435 -F <msg-file>
```

## 2026-12-01 series (cont.): current latest rollback point upgraded to g (model-editor context-window GPU auto-probe hint + api_key_file symmetric merge + CONTRIBUTING §3.6 + RULES landing)

This round cuts named rollback point `v-baseline-2026-12-01-g` (**the current latest rollback point**) at commit `2c675e5fa5a178a77d4e7a05c0ffea84a7003f02` (HEAD, chore(rules): land 5 cross-workline RULES entries; the snapshot HEAD when the instruction was issued was 40a9c99, and this tag lands on 2c675e5 so the rollback point is the latest and includes the RULES landing), locking the 'model-editor context-window auto-probes per GPU' hint end-to-end:

- Model-editor context hint: for a local-self entry (kind=local with empty base_url) that leaves context blank, `#mf-ctx-hint` now reads 'the gateway will auto-probe the engine's real n_ctx at runtime and adapt to your GPU', with the placeholder matching ('blank = auto-probe the engine's real n_ctx, following your GPU; hand-fill a larger value for a bigger VRAM'); custom/external endpoints still read 'determined by the endpoint' (a load-bearing decoy). New i18n keys `ctx.local.tip` and `key.file.tip` added in both languages.
- `serve/model_registry.py`: `merge()` now preserves the stored api_key_file value symmetrically with api_key -- the browser public view never echoes the field back, so like api_key it must be refilled from the existing stored value, otherwise any single web save silently drops the key (http_server must pass the whole doc-with-models as existing when calling merge, not the single entry).
- `CONTRIBUTING.md` §3.6 plus a batch chore landing of 5 already-distilled-but-uncommitted RULES memory entries from other work lines (test-runner wrapper convention, api_key_file indirection, ctx-window gate division, merge symmetry, gate division).

Verified: real-browser render (real i18n copy, syncModelKind branch reproduced verbatim) PASS -- the local-self unreported-state hint really shows the auto-probe copy, custom endpoints show 'determined by the endpoint', new keys dictOK=true; quick full-suite regression ALL GREEN (incl. new test_model_switcher T13); before committing, numstat==--ignore-cr-at-eol confirmed zero line-ending pollution one by one. Orchestration: land the RULES chore first to advance HEAD -> push the new HEAD (origin/main 0 0) -> browser-measure for evidence -> land the tag on the latest HEAD (so the tag message can honestly say 'measured').

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-g | `2c675e5fa5a178a77d4e7a05c0ffea84a7003f02` | model-editor context GPU auto-probe hint + symmetric merge preserving api_key_file + CONTRIBUTING §3.6 + 5 RULES entries landed; baseline tag -g local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundles as backstop).

### Rebuild command (to precisely restore named rollback point g)

```bash
git tag -a v-baseline-2026-12-01-g 2c675e5fa5a178a77d4e7a05c0ffea84a7003f02 -F <msg-file>
```

## 2026-12-01 series (cont.): the ledger-registration commit itself named as rollback point h (points at commit e4f471f that registered -g; per the -c convention)

This round cuts a named rollback point `v-baseline-2026-12-01-h` for 'the ledger-registration commit itself', pointing at commit `e4f471f7b4dd5c64c39ce3f079f45828f0d986a8` -- the previous round's ledger commit `e4f471f` that registered `-g` (`docs(ledger): register v-baseline-2026-12-01-g as current rollback point`). It follows the 11-25 `-c` convention ('the commit ea2d93d that registered -b named as -c') and the 11-24 `-g` convention ('the ledger-registration point itself named as a rollback point'), so the ledger-registration point itself also becomes a named rollback point. The `-h`-registration commit itself (the submission adding this section plus the speedline -h line above) is the next generation after `-h`, left unnamed per convention as the next baseline candidate.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-h | `e4f471f7b4dd5c64c39ce3f079f45828f0d986a8` | the ledger commit e4f471f that registered -g named as a rollback point (per the 11-25 -c / 11-24 -g convention); baseline tag -h local-only, E/F dual-drive bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundles as backstop).

### The full orchestration of this ledger-registration chain (fixed into the rebuild notes for future replication)

This round (and any sibling 'ledger-registration point itself named as a rollback point' backfill) follows this exact chain; replicate it in this order:

1. **The ledger commit advances HEAD**: first write the ledger (upgrade the speedline to the newest tag + append a standalone section with the deref + the rebuild command), `git add` the two ledger files precisely, verify `git diff --cached --numstat == git diff --cached --ignore-cr-at-eol --numstat` (zero line-ending pollution), then `git commit -F <UTF-8 msg>`. This commit advances HEAD by one (a pure-doc registration).
2. **push main**: first `git fetch` and confirm `origin/main...HEAD = 0 1` (behind 0, a pure fast-forward), then `git push origin main`, reaching `0 0`. The ledger-registration commit lands on the remote main.
3. **Re-bundle to fix the final authoritative HEAD that includes the ledger commit**: run `python Nebula-agent\tools\backup_precheck.py` (fetch + 0 0, no divergence) then `python tools\backup-bundle.py --keep 14`. `--all` naturally carries the named-rollback-point tag pointer, so the bundle's authoritative HEAD = the new HEAD that includes the ledger commit (**not** parked before the backfill), E/F dual-disk clone-rehearsal reproduced + per-file keep-14 pruning.
4. **ledger S8 turns GREEN**: after the backfill, run `python -X utf8 tests\test_ledger_tag_parity.py` single; its S8 'real-repo bootstrap' must return `rc=0 ALL GREEN` (locking registered-day continuity, all derefs matching, EN/ZH set consistency).
5. **The rollback tag lands before the newest HEAD**: because `-h` points at the already-pushed `e4f471f` (HEAD was e4f471f at that time, so it need not precede the ledger commit advancing), run directly `git tag -a v-baseline-2026-12-01-h e4f471f7b4dd5c64c39ce3f079f45828f0d986a8 -F <msg-file>` (-F passes a UTF-8 file; for a Chinese message never inline-escape). The tag is local-only, not pushed, backstopped by the E/F dual-disk bundles.
6. **Close-out reconciliation**: send scaffolding to the Windows Recycle Bin (`Shell.Application.Namespace(10).MoveHere`), `git status` turns clean, `origin/main...HEAD = 0 0`.

### Rebuild command (to precisely restore named rollback point h)

```bash
git tag -a v-baseline-2026-12-01-h e4f471f7b4dd5c64c39ce3f079f45828f0d986a8 -F <msg-file>
```

## 2026-12-01 series (cont.): the ledger-registration commit itself named as rollback point i (points at commit 295298e that registered -h; per the -h convention)

This round cuts a named rollback point `v-baseline-2026-12-01-i` for "the ledger-registration commit itself", pointing at commit `295298eae2a40c2c1f26604a8e34ec70d62b1052` -- the previous round's ledger commit `295298e` that registered `-h` (`docs(ledger): register v-baseline-2026-12-01-h + fix -g speedline commit placeholder`). It follows this round's `-h` convention ("the commit e4f471f that registered -g named as -h") and the 11-25 `-c` / 11-24 `-g` conventions, so the ledger-registration point itself also becomes a named rollback point. The `-i`-registration commit itself (this submission adding this section plus the speedline -i line above) is the next generation after `-i`, left unnamed per convention as the next baseline candidate.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-i | `295298eae2a40c2c1f26604a8e34ec70d62b1052` | the ledger commit 295298e that registered -h named as a rollback point (per the -h / 11-25 -c / 11-24 -g convention); baseline tag -i local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundles as backstop).

### Facts verified this round (doc-only registration, no code change)

`-i` was already cut at `295298e` in the previous round; this round only registers it into this ledger (speedline + standalone section). Verified evidence: the full `run_tests.py --full` run produced `REGRESSION: ALL GREEN` and the post-green hook checked out the newest tag `-i` -> `VERDICT: TAG IS A WORKING ROLLBACK POINT (ALL GREEN)` (confirming `-i` is a real rollback point, doc-only changes broke nothing); ledger S8 real-repo bootstrap rc=0; the tag chain `v-baseline-2026-12-01-a..i` is nine contiguous with no gap.

### Rebuild command (to precisely restore named rollback point i)

```bash
git tag -a v-baseline-2026-12-01-i 295298eae2a40c2c1f26604a8e34ec70d62b1052 -F <msg-file>
```

## 2026-12-01 series (cont.): pinning this round's README+MEMORY-GUIDE cross-platform doc changes, named rollback point j (points at the feature commit 8cbfa75)

This round cuts a named rollback point `v-baseline-2026-12-01-j` at the functional HEAD `8cbfa75` (`docs(readme+memory-guide): step-3 .bat-vs-env-var disambiguation + memory-library POSIX path note`). This is the landing point of the round's decision "run the full suite to prove the doc-only change breaks nothing + cut a baseline tag to pin this round's README change": two doc-only changes (README getting-started step 3 stating that on Linux/macOS you pass environment variables instead of editing the .bat, and the MEMORY-GUIDE section-6 POSIX memory-library path note), applied symmetrically in zh and en. This `-j`-registration ledger commit (adding this section + the speedline -j line above) is itself the next child of `-j`, left unnamed per convention as the next baseline candidate.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-j | `8cbfa757a87d29f3007188a5040640e290dfcacf` | pinning this round's README step-3 disambiguation + the MEMORY-GUIDE memory-library POSIX path note (symmetric zh/en, doc-only); baseline tag -j kept local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundle as backstop).

### Facts verified this round (doc-only registration, no code change)

`-j` was already cut at `8cbfa75` in the previous round; this round only registers it into this ledger (speedline + standalone section). Verified evidence: the full `run_tests.py --full` produced `REGRESSION: ALL GREEN` and the post-green hook checked out the latest tag `-j` and re-verified -> `VERDICT: TAG IS A WORKING ROLLBACK POINT (ALL GREEN)` (proving `-j` is a real rollback point and the doc-only ledger change broke nothing); ledger S8 real-repo bootstrap rc=0; the tag chain `v-baseline-2026-12-01-a..j` is ten contiguous with no gap. This round also re-ran the E/F dual-disk bundle to fix the final authoritative HEAD containing `-j`, with an ls-remote probe confirming `-j` is inside both bundles.

### Rebuild command (to precisely restore named rollback point j)

```bash
git tag -a v-baseline-2026-12-01-j 8cbfa757a87d29f3007188a5040640e290dfcacf -F <msg-file>
```

## 2026-12-01 series (cont.): closing a ledger lag -- registering the already-existing rollback point k (test(cremator) fold-ledger-panel + e2e-restore wiring gate, points at commit d9c2bed)

This round registers the rollback point `v-baseline-2026-12-01-k`, which **already exists in git but the ledger had lagged behind and never recorded**, into the ledger. `-k` points at the functional commit `d9c2beda96e20bfb636cbdec5bbf05ebd3091b4b` (`test(cremator): wire the fold-ledger panel + e2e restore as a joined gate`, ci 2026-12-01 11:35), the rollback point locking the CREMATOR fold-ledger panel and e2e restore as a joined gate. Registering it is purely closing the ledger's lag against git's existing tags (the ledger had stopped at `-j` while git already had `-k`); **no new tag was cut**. Why this round must register it: the next section registers `-l`, which pushes the registered-letter interval out to `[a,l]`; if `-k` stayed unregistered, the git-real `-k` would fall inside that interval yet be unregistered and trip a ledger S8 gap -- registering `-k` is the technical prerequisite for the 12-01 registered chain `a..l` to stay contiguous.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-k | `d9c2beda96e20bfb636cbdec5bbf05ebd3091b4b` | closing a ledger lag: registering the git-existing rollback point `-k` (test(cremator) fold-ledger panel + e2e-restore wiring gate, points at d9c2bed); baseline tag -k kept local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundle as backstop).

### Facts verified this round (doc-only registration, no code change)

`-k` was already cut at `d9c2bed` (the test(cremator) joined-gate commit); this round only registers it into the ledger (standalone section with a table row). Verified evidence: `git rev-list -n1 v-baseline-2026-12-01-k` = `d9c2beda96e20bfb636cbdec5bbf05ebd3091b4b` confirms deref; after registration the ledger S8 real-repo bootstrap returned rc=0 and the 12-01 registered chain `a..l` is contiguous with no gap.

### Rebuild command (to precisely restore named rollback point k)

```bash
git tag -a v-baseline-2026-12-01-k d9c2beda96e20bfb636cbdec5bbf05ebd3091b4b -F <msg-file>
```

## 2026-12-01 series (cont.): pinning this round's --no-db migration-popup hint + the bilingual README migration section, named rollback point l (points at the feature commit 224e385)

This round cuts the named rollback point `v-baseline-2026-12-01-l` at the functional HEAD `224e38549c343a0672d007566d7098dce992616d` (`feat(migrate): surface the --no-db rebuild hint in the completion popup + README`, i.e. `224e385`). This is the landing point of the round's decision "cut a baseline tag to pin this round's authoritative HEAD + an E/F dual-disk bundle": this round's change "fixes the dead-code bug where the `--no-db` rebuild guidance never reached migrate_export.py's completion popup (now threaded through a real `no_db` parameter of `_notify_done`, appending the Chinese 'rebuild the semantic index' line to the popup body) + adds a symmetric zh/en 'Migrating to a new machine' section to README/README.en.md documenting the --no-db usage and the rebuild phrase". Runtime differential verification: `no_db=True` popup contains the rebuild line / skip-note, `no_db=False` does not, base body intact in both states (load-bearing).

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-l | `224e38549c343a0672d007566d7098dce992616d` | pinning this round's --no-db completion-popup Chinese rebuild line (dead-code-bug fix) + the bilingual README 'Migrating to a new machine' section; baseline tag -l kept local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundle as backstop).

### Facts verified this round

`-l` is cut at this round's functional HEAD `224e385` (the pushed authoritative commit, matching origin/main). Verified evidence: `git rev-list -n1 v-baseline-2026-12-01-l` = `224e38549c343a0672d007566d7098dce992616d` confirms deref; the E/F dual-disk bundle `星云白泽-bundle-20261201-231955` clone-rehearsals on each disk report tag-count 167 (incl. `-l`) and an ls-remote probe confirms `-l` is inside both bundles (tag object sha `a3a61d59`); the migrate_export.py popup line passed a runtime differential ALL GREEN; the bilingual README section is pure-LF with zero line-ending pollution.

### Rebuild command (to precisely restore named rollback point l)

```bash
git tag -a v-baseline-2026-12-01-l 224e38549c343a0672d007566d7098dce992616d -F <msg-file>
```

## 2026-12-02 series: current latest rollback point upgraded to a (CREMATOR-style three-layer context subtraction + /api/ledger + consumer panel)

This round cuts a named rollback point `v-baseline-2026-12-02-a` at the functional HEAD `3cebed1` (6 commits `3603bbb`..`3cebed1`: the tool-result subtraction switch+bar / fruitless-search sealing / the reversible fold-ledger backend endpoint / the frontend producer / the frontend consumer panel / the zh+en design doc). This is the landing point of the round's decision "cut a local baseline tag to pin the rollback point". This `-a`-registration ledger commit (adding this section + the speedline -a line above) is itself the next child of `-a`, left unnamed per convention as the next baseline candidate.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-a | `3cebed1dfc430b1a97dabe1915cffde942966358` | CREMATOR-style three-layer context subtraction (dedupe / sealing / reversible ledger) + backend /api/ledger + consumer restore panel + zh/en design doc; baseline tag -a kept local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundle as backstop).

### Facts verified this round

`-a` was already cut at `3cebed1` in the previous round; this round only registers it into this ledger (speedline + standalone section). Verified evidence: the full `run_tests.py --full` produced `REGRESSION: ALL GREEN` (rc=0, with this round's 5 newly-registered gates seal/dedupe/fold_ledger/ledger_mgr/ledger_endpoint all showing PASS lines) and the post-green hook checked out the latest tag `-a` and re-verified -> `VERDICT: TAG IS A WORKING ROLLBACK POINT (ALL GREEN)`; the live 8099 measured `GET /api/ledger?n=3` -> HTTP 200 `{"entries":[],"count":0}` (not 404), confirming the new route loaded after the restart; the frontend pure functions (dedupe/seal/renderLedgerManager) are wire-assembly-layer and go live on static disk read; this round also ran the E/F dual-disk bundle to fix the final authoritative HEAD containing `-a`, with an ls-remote probe confirming `-a` is inside both bundles; the tag chain `v-baseline-2026-12-02-a` is a single tag (coverage window [a..a]) with no gap.

### Rebuild command (to precisely restore named rollback point a)

```bash
git tag -a v-baseline-2026-12-02-a 3cebed1dfc430b1a97dabe1915cffde942966358 -F <msg-file>
```

## 2026-12-02 series (cont.): current latest rollback point upgraded to b (CREMATOR three-layer context-fold landing: back-end fold mirror + ledger cumulative savings + hygiene true-handle, full suite green)

This round names the functional HEAD `60b3f90` (one commit fixing in the CREMATOR back-end mirror / ledger cumulative-savings panel / hygiene true-handle) as the named rollback point `v-baseline-2026-12-02-b` (following the `-a` pattern of pointing at a functional HEAD). This is the landing point of the round's decision "cut a local baseline tag + fix the dual-disk bundle"; this `-b`-registration ledger commit (adding this section + the speedline -b line above) is itself the next child of `-b`, left unnamed per convention as the next baseline candidate.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-b | `60b3f900c2906b93e48f133cb5cad8480d34a071` | CREMATOR three-layer context-fold landing: loop.py wire-copy reversible fold mirror + http_server._api_ledger id-tail-wins cumulative-savings panel + hygiene true-handle dissolving a swallow (baseline http_server honestly lowered back to 30); baseline tag -b kept local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundle as backstop).

### Facts verified this round (doc-only registration, no code change)

`-b` was already cut at `60b3f90` in the previous round; this round only registers it into this ledger (speedline + standalone section). Verified evidence: push origin main fast-forward `be8ff25`→`60b3f90`, then refetch confirmed `origin/main...HEAD = 0 0`; the full `run_tests.py` produced `REGRESSION: ALL GREEN` (after this round's hygiene true-handle, test_code_hygiene flipped to `stub_files=1 swallow_files=15`); ledger S8 real-repo bootstrap rc=0 ALL GREEN; the E/F dual-disk bundle `星云白泽-bundle-20261201-133837.bundle` matched SHA/1136 commits/158 tags/main-reachable on both disks, and `git ls-remote <bundle> refs/tags/v-baseline-2026-12-02-b` returned `bfab7ff…` on both disks proving `-b` is inside both bundles; numstat==--ignore-cr-at-eol zero line-ending churn; the tag chain `v-baseline-2026-12-02-a..b` is two letters contiguous with no gap.

### Rebuild command (to precisely restore named rollback point b)

```bash
git tag -a v-baseline-2026-12-02-b 60b3f900c2906b93e48f133cb5cad8480d34a071 -F <msg-file>
```

## 2026-12-02 series (cont.): current latest rollback point upgraded to c ("the ledger commit that registered -b" itself named as a rollback point, per -h/-i/12-01-c)

This round names the "ledger-registration commit itself" as the named rollback point `v-baseline-2026-12-02-c`, pointing at commit `6b99f4f76cd7c2bb475441f5790d6e401b320a50` -- i.e. the very commit that registered `-b` in the previous round (`docs(ledger): register v-baseline-2026-12-02-b as current rollback point`) is itself named `-c` (following the `-h`/`-i`/12-01-c convention: name the ledger commit that registered the previous tag as a rollback point). This `-c`-registration ledger commit (adding this section + the speedline -c line above) is itself the next child of `-c`, left unnamed per convention as the next baseline candidate.

| Current rollback tag | Points at commit | Same-day semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-c | `6b99f4f76cd7c2bb475441f5790d6e401b320a50` | "the ledger commit that registered -b" itself named as a rollback point (6b99f4f = the ledger commit registering -b, per -h/-i/12-01-c); baseline tag -c kept local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, per convention not pushed (ls-remote origin confirmed absent this tag; baseline tags are kept local-only, the remote carries only main, with the E/F dual-disk bundle as backstop).

### Facts verified this round (doc-only registration, no code change)

`-c` was already cut at `6b99f4f` (the ledger commit registering `-b`) in the previous round; this round only registers it into this ledger (speedline + standalone section). Verified evidence: the full `run_tests.py` produced `REGRESSION: ALL GREEN` (HEAD 6b99f4f, pure-doc registration with zero breakage; test_code_hygiene `stub_files=1 swallow_files=15` within baseline); ledger S8 real-repo bootstrap rc=0 ALL GREEN (confirming the a..c registration range is contiguous, deref all-match, zh/en sets equal); the E/F dual-disk bundle `星云白泽-bundle-20261201-135606.bundle` matched SHA/1137 commits/159 tags/main-reachable on both disks, and `git ls-remote <bundle> refs/tags/v-baseline-2026-12-02-c` returned `aa1d09e…` on both disks proving `-c` is inside both bundles; numstat==--ignore-cr-at-eol zero line-ending churn; the tag chain `v-baseline-2026-12-02-a..b..c` is three letters contiguous with no gap.

### Rebuild command (to precisely restore named rollback point c)

```bash
git tag -a v-baseline-2026-12-02-c 6b99f4f76cd7c2bb475441f5790d6e401b320a50 -F <msg-file>
```

## 2026-12-02 series (cont.): latest rollback point upgraded to d (dedupeBar factory default 384 + table-driven 12-field three-way parity gate)

This round names a rollback point `v-baseline-2026-12-02-d` on the feature HEAD `edf714003009d8bff5fc9ea48ac7c6a9941da50d` (`edf7140`, containing all 5 of this round's commits: dedupeBar fold byte threshold factory default 512->**384** synced across five places + defaultsVersion 1->2 migrate upgrade + sparkFreeze/sparkMax index.html no-JS fallback stale 10/24->30 fix + new table-driven read-only gate `tests/test_default_hint_parity.mjs` (12-field per-edge parity, DECOY-proven load-bearing) + `docs/context-subtraction-cremator.md(.en.md)` 2 spots each of dedupeBar 512->384 repair + CHANGELOG entry). This `-d` registration commit (appending this section + the -d overview line above) is itself the next generation of `-d`, left unnamed per convention as the next baseline candidate.

| Current rollback-point tag | Points to commit | Day semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-d | `edf714003009d8bff5fc9ea48ac7c6a9941da50d` | dedupeBar factory default lowered to the cost/benefit sweet spot 384 (the owner's benchmarked value) + a table-driven 12-field default-vs-说明 three-way parity gate (DEFAULTS==i18n 'default N'==index no-JS fallback==input value= per-edge, DECOY tamper proving load-bearing) + spark fallback alignment + docs 512->384 repair + CHANGELOG entry; the full quick suite is ALL GREEN (incl. the new gate 50 pass 0 fail); numstat==--ignore-cr-at-eol confirms zero line-ending pollution; baseline tag -d kept local-only, covered by the E/F dual-drive bundles |

**Already on remote?**: local tag, not pushed per convention (ls-remote origin confirmed to lack it; baseline tags stay local-only, remote keeps only main, E/F dual-drive bundles cover them).

### This-round verification (registration)

`-d` is named on this round's feature HEAD `edf714003009d8bff5fc9ea48ac7c6a9941da50d`. Evidence: the full `run_tests.py --quick` printed `REGRESSION: ALL GREEN` (incl. newly registered `tests/test_default_hint_parity.mjs` at 50 pass 0 fail, 0.055s, stays in the QUICK main list); ledger S8 real-repo self-boot rc=0 ALL GREEN (confirms the 12-02 registration range a..d is contiguous, deref all match, zh/en sets identical); numstat==--ignore-cr-at-eol confirms zero line-ending pollution; after push `origin/main...HEAD = 0 0`; E/F dual-drive bundles cover `-d`.

### Rebuild command (to precisely restore named rollback point d)

```bash
git tag -a v-baseline-2026-12-02-d edf714003009d8bff5fc9ea48ac7c6a9941da50d -F <msg-file>
```

## 2026-12-02 series (cont.): latest rollback point upgraded to e (test_default_hint_parity third-round widening to 67 assertions)

This round names a rollback point `v-baseline-2026-12-02-e` on the feature HEAD `93d4c5f10152cca6f09a21d03b1dfe906e67ffdc` (`93d4c5f`, `test(drawer): widen test_default_hint_parity to 67 assertions`) (mirroring 12-02-a->3cebed1's "name a feature commit as a rollback point" pattern: locking the third-round widening of the three-way parity gate — table-driven SPECS adds memCompactIdleSec/memActivityGraceSec (MEM_FIELD_SPECS def:30, number in drawer.memidle/memidle2.range, input value=30) and answerFloor (DEFAULTS string default "16384") + closes autoresumeMax.hint/csbudget.range/ctxRefBudget.range + defNum gains a quoted-string-number branch to read answerFloor:"16384"; browserMaxBytes cited as an example was confirmed absent from this repo and honestly left out). This `-e` registration commit (appending this section + the -e overview line above) is itself the next generation of `-e`, left unnamed per convention as the next baseline candidate.

| Current rollback-point tag | Points to commit | Day semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-e | `93d4c5f10152cca6f09a21d03b1dfe906e67ffdc` | test_default_hint_parity three-way gate widened to 67 assertions in its third round (SPECS adds memCompactIdleSec/memActivityGraceSec/answerFloor + closes autoresumeMax.hint/csbudget.range/ctxRefBudget.range + defNum quoted-string-number branch); the full quick suite is ALL GREEN (67 pass 0 fail); numstat==--ignore-cr-at-eol confirms zero line-ending pollution; baseline tag -e kept local-only, covered by the E/F dual-drive bundles |

**Already on remote?**: local tag, not pushed per convention (ls-remote origin confirmed to lack it; baseline tags stay local-only, remote keeps only main, E/F dual-drive bundles cover them).

### This-round verification (registration)

`-e` is named on this round's feature HEAD `93d4c5f10152cca6f09a21d03b1dfe906e67ffdc`. Evidence: the gate `tests/test_default_hint_parity.mjs` printed `67 passed, 0 failed`; the full `run_tests.py --quick` printed `REGRESSION: ALL GREEN`; numstat==--ignore-cr-at-eol confirms zero line-ending pollution; after push `origin/main...HEAD = 0 0`; ledger S8 real-repo self-boot rc=0 (confirms the 12-02 registration range a..e is contiguous, deref all match, zh/en sets identical); E/F dual-drive bundles cover `-e`. This round additionally ran the full `--full` suite (incl. real-browser e2e) to confirm the widened gate is not flaky under full load.

### Rebuild command (to precisely restore named rollback point e)

```bash
git tag -a v-baseline-2026-12-02-e 93d4c5f10152cca6f09a21d03b1dfe906e67ffdc -F <msg-file>
```


## 2026-12-02 series (cont.): latest rollback point upgraded to f (inspector-resident "cremator saved" badge + ledger promotion)

This round names a rollback point `v-baseline-2026-12-02-f` on the feature HEAD `bd364c335efc1358e43423048e90eb74476e9016` (`bd364c3`, `feat(cremator): inspector-resident "cremator saved" badge + ledger promotion`) (following 12-02-a/e "name the feature commit as the rollback point"): locking this round's three CREMATOR changes — (1) add a "🔥 Cremator saved X (≈Y tokens)" line to the always-on inspector, honestly showing 0 when the ledger is empty (tone=muted, text says saved 0 B / 0 tokens) instead of hiding it, so "how much saved" is always visible (Plan A), boot once + poll every 5s read-only against `api/ledger?n=1`; (2) promote the fold-ledger block `s-ledgermgr-row` from deep inside the settings drawer to the top of `st-drawer__body`, forming an entry(panel badge)+detail(top-of-drawer ledger) two-tier view; (3) add i18n keys `insp.cremator` / `insp.cremator.tip` en/zh paired, `app.css` themed via tokens with zero hard-coded colors. This `-f` registration commit (appending this section + the -f line in the overview above) is itself the next generation of `-f`, left unnamed per convention as the next baseline candidate.

| Current rollback-point tag | Points to commit | Day semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-f | `bd364c335efc1358e43423048e90eb74476e9016` | Inspector-resident "cremator saved" badge (honest 0 when empty, tone=muted) + ledger promoted to drawer top + insp.cremator i18n en/zh paired + test_cremator_badge_jsdom.mjs (T1-T5 with load-bearing diff) registered into run_tests SUITES; full run_tests.py REGRESSION: ALL GREEN, numstat==--ignore-cr-at-eol zero line-ending pollution, push leaves origin/main...HEAD 0 0, app.js/index.html pulled from the running 8099 port contain all this round's new lines (confirming front-end reads disk live); baseline tag -f stays local-only, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, not pushed per convention (ls-remote origin confirmed to lack it; baseline tags stay local-only, remote keeps only main, E/F dual-disk bundle as backstop).


`-f` is named on this round's feature HEAD `bd364c335efc1358e43423048e90eb74476e9016`. Evidence: the new `tests/test_cremator_badge_jsdom.mjs` (T1-T5, with a load-bearing diff that neuters `const cr`) printed ALL PASS and was registered into the SUITES of `tools/run_tests.py`; full `run_tests.py` printed `REGRESSION: ALL GREEN`; numstat==--ignore-cr-at-eol zero line-ending pollution; push left `origin/main...HEAD = 0 0`; `app.js`/`index.html` pulled from the running 8099 port contained all this round's new lines (confirming the front-end reads disk live); ledger S8 real-repo bootstrap rc=0 (confirming 12-02 registered range a..f is contiguous, deref all matches, en/zh sets agree); E/F dual-disk bundle backstop contains `-f`.

### Rebuild command (to precisely restore named rollback point f)

```bash
git tag -a v-baseline-2026-12-02-f bd364c335efc1358e43423048e90eb74476e9016 -F <msg-file>
```

## 2026-12-08 series: current latest rollback point upgraded to b (ledger cards hidden by default + one-click clear, owner's decision)

This round names a rollback point `v-baseline-2026-12-01-n` on the feature HEAD `4ae085b0751a18fe98882dd2c857ad9394e5c361` (`4ae085b`, `test(回春账): 一键清理补 reject 分支门禁`, on top of `feat(回春账): 折叠账本默认隐藏卡片并加一键删除`) (following the 12-02-a/e/f 'name a feature commit as a rollback point' convention): locking this round's ledger-panel change -- per-record cards default to hidden (`settings.ledgerShowCards` default OFF, switch `s-ledgershow`), the cumulative-savings banner stays visible even when OFF / empty (stats computation moved above the empty-return, threshold `if(stats)` instead of `stats.distinct>0`, so 'how much saved' shows 0 B ~ 0 tokens even on an empty ledger), and a one-click clear button goes through `askConfirm` (only 'OK' DELETEs; 'Cancel' deletes nothing). This `-b` registration commit (appending this section row + the -b pointer above) is itself the next generation of `-b`, left unnamed per convention as the next baseline candidate.

This round names a rollback point `82511b30ca8adc8197cd728e249c315e73832940` on the feature HEAD `82511b3` (`v-baseline-2026-12-01-m`, `feat(ui): stop button runtime color -> solid orange --st-warn (owner's 2026-12-08 decision)`) (following 12-02-a/e/f's 'name the feature commit as the rollback point' convention): locking this round's front-end button-color change - the owner decided the stop button's runtime color becomes a loud solid orange. It first measured the candidate tokens' WCAG for both themes (text contrast + on-warm-surface legibility), then added a single-source token `--st-warn-ink` for 'dark ink on a solid warm surface' (same value in both themes placed in `:root` so it inherits, no hard-coded colors), and overrode `.st-btn--secondary` via id specificity `#stop-btn` rather than a new global class. This `-a` registration commit (appending this section + the -a overview line above) is itself the next generation of `-a`, left unnamed per convention as the next baseline candidate.

| Current rollback-point tag | Points to commit | Day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-m | `82511b30ca8adc8197cd728e249c315e73832940` | Stop button runtime color -> solid orange `--st-warn` (owner's 2026-12-08 decision): after measuring the candidate tokens' WCAG for both themes it added a single-source token `--st-warn-ink` (same value in both themes in :root, zero hard-coded colors) and overrode `.st-btn--secondary` via id `#stop-btn` (no new global class); real pixels via 8099 confirmed the solid-orange + dark-ink AA contrast consistent across both themes; full `run_tests.py --quick` `REGRESSION: ALL GREEN` (incl. CSS-NO-LINE-COMMENTS / CSS-SCROLL-X-LOCK); numstat==--ignore-cr-at-eol (app.css 7/0, tokens.css 2/0) zero line-ending pollution; baseline tag -a kept local-only per convention, E/F dual-disk bundle as backstop |
| v-baseline-2026-12-01-n | `4ae085b0751a18fe98882dd2c857ad9394e5c361` | ledger (回春账) cards hidden by default + one-click clear + reject gate: cards default hidden (`settings.ledgerShowCards` default OFF / switch `s-ledgershow`), cumulative-savings banner stays visible OFF/empty (0 B ~ 0 tokens), one-click clear via `askConfirm` (only 'OK' DELETEs); verified `tests/test_ledger_mgr_jsdom.mjs` behavioural `LEDGER-MGR: ALL PASSED`

**Already on remote?**: local tag, not pushed per convention (ls-remote origin confirmed to lack it; baseline tags stay local-only, remote keeps only main, E/F dual-disk bundle as backstop).

### This-round verification (registration)

`-a` is named on this round's feature HEAD `82511b30ca8adc8197cd728e249c315e73832940` (the already-pushed authoritative commit, in sync with origin/main). Evidence: real pixels via the running 8099 confirmed the stop button renders a loud solid orange with dark-ink AA contrast consistent across both themes; the full `run_tests.py --quick` produced `REGRESSION: ALL GREEN` (incl. the CSS-NO-LINE-COMMENTS / CSS-SCROLL-X-LOCK gates); numstat==--ignore-cr-at-eol (app.css 7/0, tokens.css 2/0) zero line-ending pollution; ledger S8 real-repo bootstrap rc=0 (confirming the 12-08 registered range is only a, contiguous, deref matches, zh/en sets identical); E/F dual-disk bundle backstop contains `-a`.

### Rebuild command (to precisely restore named rollback point a)

```bash
git tag -a v-baseline-2026-12-01-m 82511b30ca8adc8197cd728e249c315e73832940 -F <msg-file>
```
## 2026-12-08 series (cont.): current latest rollback point upgraded to c (mem hit hot/cold tiering injection, Cremator plan-C step 2)

This round names a rollback point `v-baseline-2026-12-01-o` on the feature HEAD `b588ea1ba2980250dade454f6950ae3938596465` (`b588ea1`, `feat(mem): inject knowledge/experience by hit hot/cold tiering (Cremator plan-C step 2)`) (following the 12-02-a/e/f 'name a feature commit as a rollback point' convention): locking this round's 'mem hit hot/cold tiering injection' change. The `-c` tag was already created in the previous interrupted round (deref=`b588ea1`, message matches this round's result); this round identified it via deref+message and did NOT re-tag, only back-registered it into this ledger (the -c pointer line + this section, zh/en symmetric). This `-c` registration commit (appending this section row + the -c pointer above) is itself the next generation of `-c`, left unnamed per convention as the next baseline candidate.

| Current rollback-point tag | Points to commit | Day semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-o | `b588ea1ba2980250dade454f6950ae3938596465` | mem hit hot/cold tiering injection of knowledge/experience (Cremator plan-C step 2): tag `-c` already created in the previous interrupted round (deref=`b588ea1`); this round identified it via deref+message, did NOT re-tag, only back-registered the ledger; baseline tag -c kept local-only per convention, E/F dual-disk bundle as backstop |

**Already on remote?**: local tag, not pushed per convention (ls-remote origin confirmed to lack it; baseline tags stay local-only, remote keeps only main, E/F dual-disk bundle as backstop).

### This-round verification (registration)

`-c` is named on this round's feature HEAD `b588ea1ba2980250dade454f6950ae3938596465` (the already-pushed authoritative commit, in sync with origin/main). Evidence: `git rev-list -n1 v-baseline-2026-12-01-o` deref = `b588ea1ba2980250dade454f6950ae3938596465`; `git tag -n -l` message matches 'mem hit hot/cold tiering ...'; `git ls-remote origin refs/tags/v-baseline-2026-12-01-o` returned empty (local-only, unpushed); ledger S8 real-repo bootstrap rc=0 (confirming the 12-08 registered range a..c is contiguous, deref matches, zh/en sets identical); E/F dual-disk bundle backstop contains `-c`.

### Rebuild command (to precisely restore named rollback point c)

```bash
git tag -a v-baseline-2026-12-01-o b588ea1ba2980250dade454f6950ae3938596465 -F <msg-file>
```
## 2026-12-08 series (cont.): back-fill the missed d + upgrade to e (self-distill three-store soft-compaction threshold widened, SOFT_BUDGET)

This round first named rollback point `v-baseline-2026-12-02-g` on this round's feature HEAD `9d17c61edeb605130fbf8f835e91ecdaedf2736b` (`9d17c61`, `feat(memory): widen the self-distill three stores' soft-compaction threshold SOFT_BUDGET + behavioural/deterministic fixtures`) (following the 12-02 / 12-08-a~c "name-the-feature-commit-as-a-rollback-point" convention). While back-filling we also found that a prior session had struck `v-baseline-2026-12-01-p` (deref=`41a07a338e26f035014b446e936bb2b10380f355`, "Continue button relaxed to the last non-streaming assistant turn (Plan A) + gate") but left it out of this ledger -- without registering d the 12-08 registered-letter range would be a gap a/b/c/e missing d, tripping ledger S1, so this round back-fills both d and e (overview line + a standalone section each, zh/en symmetric). This registration commit (adding the section lines above + the e/d overview lines) is itself the next generation after `-e`, un-named per convention, left as the next baseline candidate.

| Current rollback-point tag | Pointing commit | That day's semantics |
| --- | --- | --- |
| v-baseline-2026-12-01-p | `41a07a338e26f035014b446e936bb2b10380f355` | Continue button relaxed to the last non-streaming assistant turn (Plan A) + gate (`tests/test_continue_btn_always.mjs` C1-C7 single-variable differential lock): tag struck by a prior session but omitted from the ledger, back-filled this round; baseline tag -d stays local, E/F dual-disk bundles as backstop |
| v-baseline-2026-12-02-g | `9d17c61edeb605130fbf8f835e91ecdaedf2736b` | Widen the self-distill three stores' soft-compaction threshold SOFT_BUDGET (rules100/knowledge350/experience350) + make test_memory_compact/test_auto_memory fixtures reference api.SOFT_BUDGET dynamically (lock behaviour), and switch test_mem_tier_readout to a deterministic synthetic fixture (hot=11/cold=29/lines=40); full --full suite ALL GREEN; baseline tag -e stays local, E/F dual-disk bundles as backstop |

**Already on remote?**: both local tags, not pushed per convention (ls-remote origin confirmed to lack `v-baseline-2026-12-01-p`/`-e`; baseline tags stay local, only main lives on the remote, E/F dual-disk bundles as backstop).

### This-round verification (registration)

`-e` is named on this round's feature HEAD `9d17c61edeb605130fbf8f835e91ecdaedf2736b` (the already-pushed authoritative commit, matching origin/main). Evidence: `git rev-list -n1 v-baseline-2026-12-02-g` deref = `9d17c61edeb605130fbf8f835e91ecdaedf2736b`; `-d` deref = `41a07a338e26f035014b446e936bb2b10380f355` (struck by a prior session, message matching the Continue-button Plan A); `git ls-remote origin refs/tags/v-baseline-2026-12-01-p` and `...-e` both return empty (local-only, not pushed); after back-filling, the 12-08 registered range a..e is contiguous with every deref matching and the zh/en sets agreeing, so ledger S8 real-repo bootstrap returns rc=0; the full `tools/run_tests.py --full` run printed `REGRESSION (incl. post-green): ALL GREEN`; numstat==--ignore-cr-at-eol confirms zero line-ending pollution; the E/F dual-disk bundles as backstop contain `-d`/`-e`.

### Rebuild command (to precisely restore named rollback points d / e)

```bash
git tag -a v-baseline-2026-12-01-p 41a07a338e26f035014b446e936bb2b10380f355 -F <msg-file>
git tag -a v-baseline-2026-12-02-g 9d17c61edeb605130fbf8f835e91ecdaedf2736b -F <msg-file>
```

## 2026-12-08 series (cont.): current latest rollback point upgraded to f (memTierWindow as a drawer-tunable setting, default 12, range 6-24)

This round names rollback point `v-baseline-2026-12-02-h` on this round's feature HEAD `55bf883f26d36cccfb960fb16cdd84f29db78a08` (`55bf883`, `feat(memory): memTierWindow made a drawer-tunable setting (default 12, range 6-24)`) (following the 12-02/12-08-a~e "name-the-feature-commit-as-a-rollback-point" convention): W=12 in app_utils.js _memShingleHit was extracted into a drawer field memTierWindow (single-source table MEM_FIELD_SPECS def=12, index.html fallback value/i18n three-way parity-locked); W threaded through _memMatchedRecs -> _memTier/_memTierStats (4-arg legacy calls byte-identical); new data-driven gate test_mem_shingle_window.mjs locks strict W monotonicity (load-bearing); test_mem_field_specs_parity widened to memTierWindow three-way. This registration commit (adding the section lines above + the f overview line) is itself the next generation after `-f`, un-named per convention, left as the next baseline candidate.

| Current rollback-point tag | Pointing commit | That day's semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-h | `55bf883f26d36cccfb960fb16cdd84f29db78a08` | memTierWindow drawer-tunable setting (default 12, range 6-24): new data-driven gate locks strict W monotonicity (hot(6)>hot(12)>hot(24) load-bearing) + parity three-way; full --full ALL GREEN; baseline tag -f stays local, E/F dual-disk bundles as backstop |

**Already on remote?**: local tag, not pushed per convention (ls-remote origin confirmed to lack it; baseline tags stay local, only main lives on the remote, E/F dual-disk bundles as backstop).

### This-round verification (registration)

`-f` is named on this round's feature HEAD `55bf883f26d36cccfb960fb16cdd84f29db78a08` (the already-pushed authoritative commit, matching origin/main). Evidence: `git rev-list -n1 v-baseline-2026-12-02-h` deref = `55bf883f26d36cccfb960fb16cdd84f29db78a08`; `git ls-remote origin refs/tags/v-baseline-2026-12-02-h` returns empty (local-only, not pushed); after back-filling the 12-08 registered range a..f is contiguous with every deref matching and the zh/en sets agreeing, so ledger S8 real-repo bootstrap returns rc=0; the full `tools/run_tests.py --full` main suite is green (the two timing-flaky concurrent-pool items — test_turn_budget/image_e2e_sentinel — were isolated single-run 3/3+2/2 green confirming not a round regression); numstat==--ignore-cr-at-eol zero line-ending pollution; E/F dual-disk bundles as backstop contain `-f`.

### Rebuild command (to precisely restore named rollback point f)

```bash
git tag -a v-baseline-2026-12-02-h 55bf883f26d36cccfb960fb16cdd84f29db78a08 -F <msg-file>
```


## 2026-12-08 series (cont.): current latest rollback point upgraded to g (fix the paint() null-busy race: RAF callback reads the global busy with no guard, all green)

This round names rollback point `v-baseline-2026-12-02-i` on this round's fix commit `d1aad74b0ef6e837694ccfc812cc7ca770591148` (`d1aad74`, `fix(paint): busy=null race guard -- fix the 'reading sessionId of null' auto-bug`) (following the 12-08-a~f convention of naming a verified-this-round bug-fix HEAD as a rollback point). Root cause: paint() is a RAF-scheduled callback that captures m but reads the GLOBAL busy; once the stream ends/aborts and busy is cleared to null, a still-queued paint runs -> reading busy.sessionId throws (the adjacent liveTimer already guards this with a busy check; paint was the lone unguarded reader). The fix adds a busy && guard to paint's scrollDown check, matching the liveTimer guard (byte-identical while busy is alive; only a null-busy paint safely skips the scroll). New runtime gate test_paint_busy_guard.mjs (grab-closure rebuild of the real paint body + single-variable flip of busy null-vs-live, DECOY dropping the guard -> red, proving load-bearing) registered in run_tests SUITES; test_switch_busy.mjs line-123 static lock updated to the guarded shape. This registration commit (adding this section + the g overview line, demoting f to previous) is itself the next generation after `-g`, un-named per convention, left as the next baseline candidate.

| Current rollback-point tag | Pointing commit | That day's semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-i | `d1aad74b0ef6e837694ccfc812cc7ca770591148` | fix the paint() RAF-callback null-busy race (bug: reading sessionId of null): add busy && guard + runtime gate DECOY proves load-bearing + update test_switch_busy static lock; full --full ALL GREEN; baseline tag -g single-pushed to the remote by the owner, historical baselines stay local with E/F dual-disk bundles as backstop |

**Already on remote?**: ON the remote (the owner opted on 2026-12-02 to single-push this tag; ls-remote origin now confirms `refs/tags/v-baseline-2026-12-02-i`). The remaining historical baseline tags still stay local per convention, with E/F dual-disk bundles as backstop.

### This-round verification (registration)

`-g` is named on this round's fix commit `d1aad74b0ef6e837694ccfc812cc7ca770591148` (the already-pushed authoritative commit, matching origin/main). Evidence: `git rev-list -n1 v-baseline-2026-12-02-i` deref = `d1aad74b0ef6e837694ccfc812cc7ca770591148`; `git ls-remote origin refs/tags/v-baseline-2026-12-02-i` returns empty (local-only, not pushed); after back-filling the 12-08 registered range a..g is contiguous with every deref matching and the zh/en sets agreeing, so ledger S8 real-repo bootstrap returns rc=0; the full `tools/run_tests.py --full` suite is ALL GREEN (incl. post-green rollback re-verify); numstat==--ignore-cr-at-eol zero line-ending pollution; E/F dual-disk bundles as backstop contain `-g`.

### Rebuild command (to precisely restore named rollback point g)

```bash
> **Clarification (2026-12-05)**: commit `d1aad74b0ef6e837694ccfc812cc7ca770591148` (`d1aad74`) was historically tagged with **two deref-identical tags** -- the ledger's authoritative name `v-baseline-2026-12-02-i`, plus a **duplicate alias** `v-baseline-2026-12-08-g` (which merely happened to read '12-08+g', was never registered in this ledger, had been pushed to origin, and was in truth a redundant second tag on the SAME commit rather than an independent rollback point). The owner decided on 2026-12-05 to **delete that alias** (both `git tag -d` locally and `git push origin --delete`); after deletion `12-02-i` is the sole tag on `d1aad74`. `git grep 2026-12-08-g` returns real exit code rc=1 (zero residual references repo-wide) and ledger S8 stays rc=0. So wherever this section and the overview show `12-02-i`, that IS the authoritative rollback-point name for that commit -- do not mistake it for a rollback point separate from `12-08-g`.
git tag -a v-baseline-2026-12-02-i d1aad74b0ef6e837694ccfc812cc7ca770591148 -F <msg-file>
```
## 2026-12-08 series (cont.): current latest rollback point upgraded to h (GitHub rename SKRX1 -> WSG1988, full sync, all green)

This round names rollback point `v-baseline-2026-12-02-j` on the rename-sync final authoritative HEAD `7d153f1882d814f729782d0bf7e4c1a6b8146dfa` (`7d153f1`, `chore(branding): GitHub username/repo SKRX1 -> WSG1988 full sync`) (following the 12-08-a~g convention of naming a verified-this-round HEAD as a rollback point). The owner renamed his GitHub account to WSG1988 (initials of his real name Wang Suo-gang + birth year; online name Shikong Xiangrong); the numeric ID is still 58912948, unchanged. Full sync: README zh/en sponsor badges / frontend about-card License+Source links / gate lock values test_license_card_jsdom (7 places) / cla_gate whitelist (add 58912948+wsg1988 and KEEP the old +skrx1 -- the 3 historical commits still credit the old noreply, same person same ID, history is not rewritten so the whitelist must hold both or the gate goes RED) / run_tests / secret_scan / cla-gate.yml / git remote origin, all SKRX1 -> WSG1988. The legal texts (CLA.md / COMMERCIAL-LICENSE.md) sign with the natural-person name Shikong Xiangrong, which does not change with the account name, so they stay as-is; CONTRIBUTING.md has zero SKRX1 references on measurement. This registration commit (adding this section + the h overview line, demoting g to previous) is itself the next generation after `-h`, un-named per convention, left as the next baseline candidate.

| Current rollback-point tag | Pointing commit | That day's semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-j | `7d153f1882d814f729782d0bf7e4c1a6b8146dfa` | GitHub rename SKRX1->WSG1988 full sync (badge/frontend-links/gate-lock/cla_gate-whitelist-holds-both/remote), numeric ID 58912948 unchanged; legal texts sign with the natural-person name which does not track the account rename; full local regression ALL GREEN; baseline tag local-only, E/F dual-disk bundles as backstop |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-j is empty on measurement); E/F dual-disk bundles are the backstop.

### This-round verification (registration)

`-h` is named on the rename-sync HEAD `7d153f1882d814f729782d0bf7e4c1a6b8146dfa` (the already-pushed authoritative commit, matching origin/main, local/remote 0 0). Evidence: `git rev-list -n1 v-baseline-2026-12-02-j` deref = `7d153f1882d814f729782d0bf7e4c1a6b8146dfa`; `git cat-file -t` = tag (annotated, matching existing baselines); GitHub raw README badge line HTTP 200 contains WSG1988, shields.io License image HTTP 200, sponsors/WSG1988 page HTTP 200 (contains the "This user hasn't set up" placeholder, i.e. not yet enabled -- once enabled it can take payments), old name sponsors/SKRX1 HTTP 404 (released); cla_gate self-boot all green (whitelist covers both old+new emails for the 3 historical commits); full local regression ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution. After back-filling, the 12-08 registered range a..h is contiguous with every deref matching and the zh/en sets agreeing, so ledger S8 real-repo bootstrap returns rc=0.

### Rebuild command (to precisely restore named rollback point h)

```bash
git tag -a v-baseline-2026-12-02-j 7d153f1882d814f729782d0bf7e4c1a6b8146dfa -F <msg-file>
```
## 2026-12-08 series (cont.): current latest rollback point upgraded to i (CLA fill-in sign-off + CLA.en English edition + commercial-intent gitignore kept local, all green)

This round names rollback point `v-baseline-2026-12-02-k` on the final authoritative HEAD `d86c5edc1b8edf99d2ba7054f16f4d42991531cc` (`d86c5ed`) (following the 12-08-a~h convention of naming a verified-this-round HEAD as a rollback point). Final authoritative state = "remote shows only the legal files, local holds the commercial intent": the local main chain is CLA.md fill-in sign-off (zh/en section) + CLA.en.md English contributor edition + the commercial-intent `.gitignore` rule (COMMERCIAL-LICENSE-TEMPLATE family); the two CLA legal commits were cherry-picked onto the top of origin/main and pushed, while the commercial-intent gitignore commit was kept local (remote `.gitignore` confirmed WITHOUT the template rule, local WITH it; LR origin/main...HEAD = 0 1, remote is an ancestor of local, fast-forwardable, no real divergence). The CLA direction = contributors sign it to the maintainer (retain copyright + grant commercial-relicense rights); it is a public legal file and belongs on the remote. Verified: full run_tests ALL GREEN (incl. post-green); CLA.en.md CJK count = 0 (proving pure English), zero line-ending pollution; cla_gate self-boot ALL GREEN; numstat==--ignore-cr-at-eol zero pollution. This registration commit (adding this section + the i overview line, demoting h to previous) is itself the next generation after `-i`, kept local-only per the owner's instruction with bundles as backstop, left as the next baseline candidate.

| Current rollback-point tag | Pointing commit | That day's semantics |
| --- | --- | --- |
| v-baseline-2026-12-02-k | `d86c5edc1b8edf99d2ba7054f16f4d42991531cc` | CLA fill-in sign-off + CLA.en English contributor edition (on remote) + commercial-intent gitignore kept local; CLA = contributors sign to the maintainer (retain copyright + grant commercial-relicense rights); CLA.en CJK=0 pure English; full suite ALL GREEN; baseline tag local-only, E/F dual-disk bundles as backstop |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-k is empty on measurement); E/F dual-disk bundles are the backstop.

### This-round verification (registration)

`-i` is named on the final authoritative HEAD `d86c5edc1b8edf99d2ba7054f16f4d42991531cc`. Evidence: `git rev-list -n1 v-baseline-2026-12-02-k` deref = `d86c5edc1b8edf99d2ba7054f16f4d42991531cc`; `git cat-file -t` = tag (annotated, matching existing baselines); `git ls-remote origin refs/tags/v-baseline-2026-12-02-k` returns empty (local-only, not pushed); CLA.en.md CJK count = 0, CLA.md contains the fill-in sign-off; remote .gitignore has no template rule while local does; LR origin/main...HEAD = 0 1 (remote c17866d is an ancestor of local); full local regression ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution. After back-filling, the 12-08 registered range a..i is contiguous with every deref matching and the zh/en sets agreeing, so ledger S8 real-repo bootstrap returns rc=0.

### Rebuild command (to precisely restore named rollback point i)

```bash
git tag -a v-baseline-2026-12-02-k d86c5edc1b8edf99d2ba7054f16f4d42991531cc -F <msg-file>
```

## 2026-12-08 series (cont.): current latest rollback point upgraded to j (full commercial-legal loop, all green)

This round names rollback point `v-baseline-2026-12-02-l` on the final authoritative HEAD `f4c33804105830eb4881cc9bfee873213220a5d1` (`f4c3380`), mirroring the 12-08-a~i convention (name this round's measured, confirmed full commercial-legal loop as a rollback point).

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-02-l | `f4c33804105830eb4881cc9bfee873213220a5d1` | full commercial-legal loop: bilingual DISCLAIMER + README entry + disclaimer_parity gate, bilingual CLA, speedview gate landed, commercial-intent gitignore rollback (moved to a machine-local info/exclude guard) |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-l confirmed empty); backstopped by the E/F dual-drive bundle.

`-j` is named on the final authoritative HEAD `f4c33804105830eb4881cc9bfee873213220a5d1`. Evidence: `git rev-list -n1 v-baseline-2026-12-02-l` deref = `f4c3380`; the full `tools\run_tests.py --full` printed `REGRESSION (incl. post-green): ALL GREEN`; both ledgers' `test_ledger_tag_parity` S8 bootstrap green.

### Rebuild command (to precisely restore the current rollback point j)

git tag -a v-baseline-2026-12-02-l f4c33804105830eb4881cc9bfee873213220a5d1 -F <msg-file>

## 2026-12-08 series (cont.): current latest rollback point upgraded to k (full copyright-header/fingerprint coverage, all green)

This round names rollback point `v-baseline-2026-12-02-m` on the final authoritative HEAD `6aa869e382444fa22e1014fcdb86b9194e147cfb` (`6aa869e`), mirroring the 12-08-a~j convention (name this round's measured, confirmed full copyright-header/fingerprint coverage as a rollback point). It covers the first-round 5 core modules + this round's 19 serve/ pure-leaf modules (24 files total), each with a top SPDX AGPL-3.0 copyright header + one non-logic fingerprint constant placed at EOF for py (so it never precedes from __future__) / a top const for JS.

| Current rollback point tag | points to commit | the day's meaning |
| |--|--|--|
| v-baseline-2026-12-02-m | `6aa869e382444fa22e1014fcdb86b9194e147cfb` | full copyright-header/fingerprint coverage: first-round 5 core (server/gateway/memory/pathlocate/app.js) + this round's 19 serve/ pure leaves (stdlib-only, no first-party deps), 24 files total, each a top SPDX header + EOF fingerprint constant; zero runtime overhead |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-m confirmed empty); backstopped by the E/F dual-drive bundle.

### This-round verification (registration)

`-k` is named on the final authoritative HEAD `6aa869e382444fa22e1014fcdb86b9194e147cfb`. Evidence: `git rev-list -n1 v-baseline-2026-12-02-m` deref = `6aa869e`; `git cat-file -t` = tag (annotated, matching existing baselines); `git ls-remote origin refs/tags/v-baseline-2026-12-02-m` returns empty (local-only, not pushed); all 24 files parse via AST with from __future__ as the first statement; secret_scan green; node --check app.js passes; the full `tools\run_tests.py` suite printed ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution (index=LF, insertions written as LF).

### Rebuild command (to precisely restore the current rollback point k)

```bash
git tag -a v-baseline-2026-12-02-m 6aa869e382444fa22e1014fcdb86b9194e147cfb -F <msg-file>
```


## 2026-12-08 series (cont.): current latest rollback point upgraded to l (private-recovery backend hard gate + persistent unlock, all green)

This round names rollback point `v-baseline-2026-12-02-n` on the final authoritative HEAD `e6c1333afa85191017ec30d2adff4208aee3bc4e` (`e6c1333`), mirroring the 12-08-a~k convention (name this round's measured, confirmed "private-recovery backend tool-path HARD GATE + persistent unlock (single source of truth)" as a rollback point). memory_server adds a single-source unlock state (a correct answer/code persists `unlocked` into data/private_recovery.json, survives restarts; clear drops it); while locked, recall/read_source skip explicitly private-flagged entries (meta.private truthy or a leading [sensitive] marker), normal entries surface unchanged; the frontend browser passphrase lock stays independent (three independent locks by design, deliberately not merged).

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-02-n | `e6c1333afa85191017ec30d2adff4208aee3bc4e` | private-recovery backend hard gate + persistent unlock: single-source `unlocked` field in private_recovery.json (correct answer persists unlock, clear revokes it); while locked recall/read_source filter private-flagged entries; the frontend browser passphrase lock stays independent |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-n confirmed empty); backstopped by the E/F dual-drive bundle.

### This-round verification (registration)

`-l` is named on the final authoritative HEAD `e6c1333afa85191017ec30d2adff4208aee3bc4e` (`e6c1333`). Evidence: `git rev-list -n1 v-baseline-2026-12-02-n` deref = `e6c1333`; `git cat-file -t` = tag (annotated, matching existing baselines); `git ls-remote origin refs/tags/v-baseline-2026-12-02-n` returns empty (local-only, not pushed); `test_private_recovery.py` 15 checks GREEN (incl. the new T12-T15 behavioural lock, unlock proven load-bearing by a single-variable differential); the full `tools\run_tests.py` suite printed ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending pollution.

### Rebuild command (to precisely restore the current rollback point l)

```bash
git tag -a v-baseline-2026-12-02-n e6c1333afa85191017ec30d2adff4208aee3bc4e -F <msg-file>
```

## 2026-12-08 series (cont.): current latest rollback point upgraded to q (DEFAULTS.persona factory default upgraded to the full Nebula persona + persona-lock token update, all green)

This round names rollback point `v-baseline-2026-12-03-a` on the final authoritative HEAD `a815733a00478c11909f418a52a2208a932f85b0` (`a815733`, `feat(persona): finalize DEFAULTS.persona`), mirroring the 12-08-a~p convention (naming the verified HEAD of this round as a rollback point). It contains two feature commits: `804d016` (DEFAULTS.persona set to the full Nebula persona + persona-lock test token changed from the 4-char compound to a standalone token, since the new persona spells the two name parts separately and the 星云 part is already a standalone token so the tracked token is now 白泽) + `a815733` (final trimmed version dropping two redundant words). Verified: node --check syntax green, test_default_persona_lock / test_persona_height / test_defaults_version_migrate gates green, full quick 313 suites ALL GREEN; numstat==--ignore-cr-at-eol zero line-ending churn.

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-03-a | `a815733a00478c11909f418a52a2208a932f85b0` | DEFAULTS.persona factory default upgraded to the full Nebula persona (great beauty / only reverts to the white-ze form at full battle power / loyalty-gentle-playful / three spiral arms) + persona-lock token update; contains the 804d016->a815733 pair |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-03-a confirmed empty); backstopped by the E/F dual-disk bundle (an ls-remote probe confirmed -q is inside both bundles; both bundles already capture the final authoritative HEAD containing a815733).

### Rebuild command (to precisely restore the current rollback point q)

```bash
git tag -a v-baseline-2026-12-03-a a815733a00478c11909f418a52a2208a932f85b0 -F <msg-file>
```

## 2026-12-08 series (cont.): back-register m (this round's verified rollback point, zh/en symmetric back-fill, time-ordered after l before q)

shared recovery-code front+back (Plan A) + full-AND combo gate: backend adds POST /api/private-recovery/verify-code reading recovery_code_sha and comparing with strip+lower SHA-256; frontend unlockPrivate, after a local hash miss, fetches the backend fallback (with WebCrypto present the local fast-path passes directly), fail-closed on fetch error; the 4 QA entries migrate to roles (anchor x1 birth-time + name x3 father/grandpa/grandma), check upgraded to full-AND cumulative in-session, recovery code kept as an independent OR escape; verified test_private_recovery_bridge B1-B4 + test_private_recovery T16-T20 all green

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-02-o | `c0714b05b343625d21861dc7c8012a532de12314` | shared recovery-code front+back (Plan A) + full-AND combo gate |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-o confirmed empty); backstopped by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point m)

```bash
git tag -a v-baseline-2026-12-02-o c0714b05b343625d21861dc7c8012a532de12314 -F <msg-file>
```

## 2026-12-08 series (cont.): back-register n (this round's verified rollback point, zh/en symmetric back-fill, time-ordered after l before q)

locking the "shared recovery-code front+back (Plan A) end-to-end test": after restarting 8099, a real POST to verify-code with a WRONG code -> {ok:false} (load-bearing comparison PASS, proving the endpoint is live on the relaunched gateway process); the recognise leg {ok:true} is proven by contract tests (local store keeps only a hash, plaintext untested, that leg left to the owner); persistent tool _e2e_verify_restart.ps1 upgraded to run both legs via a plaintext env + wrong-code differential + DryRun

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-02-p | `e5997ad1c5de035e91aeb25e44aa8ba1951e437f` | locking the "shared recovery-code front+back (Plan A) end-to-end test" |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-p confirmed empty); backstopped by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point n)

```bash
git tag -a v-baseline-2026-12-02-p e5997ad1c5de035e91aeb25e44aa8ba1951e437f -F <msg-file>
```

## 2026-12-08 series (cont.): back-register o (this round's verified rollback point, zh/en symmetric back-fill, time-ordered after l before q)

naming the ledger-register commit 776d320 itself as a rollback point, per the -c/-g/-i convention: the ledger commit 776d320 that registered -n is named -o; its child 440d6ad adds private_recovery.json to migrate_export DATA_KEEP (recovery-code/QA-hash settings ride with the private library); verified migrate --no-db read-back confirms private.md + private_recovery.json + the README security note all in-pack, full quick suite incl. this gate ALL GREEN

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-02-q | `776d320e7184ea2f5cb61d284be3dd991f87d0a1` | naming the ledger-register commit 776d320 itself as a rollback point, per the -c/-g/-i convention |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-q confirmed empty); backstopped by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point o)

```bash
git tag -a v-baseline-2026-12-02-q 776d320e7184ea2f5cb61d284be3dd991f87d0a1 -F <msg-file>
```

## 2026-12-08 series (cont.): back-register p (this round's verified rollback point, zh/en symmetric back-fill, time-ordered after l before q)

naming the ledger-register commit 14b2be7 itself as a rollback point, per the -c/-g/-i/-o convention: it contains the README security note 9f4bcab + migrate DATA_KEEP adding private_recovery.json 440d6ad + the ledger registration -o 14b2be7; verified the full migrate pack (with semantic.db) read-back confirms private.md + private_recovery.json + the README security note all present, full --full suite incl. post-green ALL GREEN and TAG IS A WORKING ROLLBACK POINT

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-02-r | `14b2be7c3c8ef95692cd32c7b0a82d41cd9e38ab` | naming the ledger-register commit 14b2be7 itself as a rollback point, per the -c/-g/-i/-o convention |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-02-r confirmed empty); backstopped by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point p)

```bash
git tag -a v-baseline-2026-12-02-r 14b2be7c3c8ef95692cd32c7b0a82d41cd9e38ab -F <msg-file>
```

## 2026-12-08 series (cont.): back-register r (this round's verified rollback point, zh/en symmetric back-fill, time-ordered after q)

Naming the ledger-register commit itself as a rollback point, per the -c/-g/-i/-o/-p convention: it contains three feature commits — `5e228ed` (registry honours explicit enabled:false over skill re-injection, any skill toggleable + hot-reload restore) + `fb2ab6f` (per-skill toggle: read-path _describe normalises enabled + registry_server._server_summary propagates it + _set_servers_enabled atomic single-field write + honest not_found); plus config runtime-state landing (lean enabled:false + selected switch) and RULES-memory landing as two chores. Verified: full quick suite incl. test_per_skill_toggle (E/F behaviour + G contract + H decoy) + test_mcp_toggle_jsdom all green; origin/main...HEAD=0/0 synced; numstat==--ignore-cr-at-eol zero line-ending churn.

| Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-03-b | `fb2ab6fa7356809ab94f3a79f5f0957ff7579097` | per-skill toggle: read-path enabled normalisation+propagation, atomic single-field write + honest not_found (contains 5e228ed+fb2ab6f)|

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-03-b confirmed empty); backstopped by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point r)

```bash
git tag -a v-baseline-2026-12-03-b fb2ab6fa7356809ab94f3a79f5f0957ff7579097 -F <msg-file>
```

## 2026-12-08 series (cont.): back-register s (this round's verified rollback point, bilingual symmetric register, time order after r)

This round names the rollback point `v-baseline-2026-12-03-c` at commit `db38fadf35b0b6de737d78e429da5f8f027e326c` = `db38fad` (HEAD, pushed and consistent with origin/main), locking this round's two feature commits:

- `6735868` -- raise the pure-thinking empty-round independent budget (emptyRoundMax) factory default 2->12, in lockstep DEFAULTS + runtime fallback + loadDrawer refill + collectSettings save fallback + index.html + i18n zh/en .ph/.tip, and updating test_autoresume_floor to the new default;
- `db38fad` -- change the compact-retention slider `#s-targetpct` `min` from 5 to 1 and `step` from 5 to 1 so it can land precisely on 1% (app.js read/save paths have no clamp, the slider min IS the lower bound, no change needed); the contract test test_compact_target locks 50/25/5 monotonic + zero-value falls back to 25, unaffected by the min change.

Verified: both committed, after push origin/main fast-forward `5920d23..db38fad` a refetch confirms ahead/behind=`0 0`; test_compact_target + test_autoresume_floor green; full quick suite ALL GREEN except test_shell_timeout (flaky, single-run rc=0 PASS). baseline tag -s kept local-only (not pushed); backed by the E/F dual-disk bundle (after this register commit lands, run one more bundle to lock the final authoritative HEAD that includes this back-register).

**Current rollback point (overview -- upgraded to s this round)**

|Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-03-c | `db38fadf35b0b6de737d78e429da5f8f027e326c` | empty-round default 2->12 + compact-retention slider lower bound to 1% (incl. 6735868+db38fad) |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-03-c measured empty); backed by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point s)

```bash
git tag -a v-baseline-2026-12-03-c db38fadf35b0b6de737d78e429da5f8f027e326c -F <msg-file>
```

## 2026-12-08 series (cont.): current latest rollback point upgraded to t (locking the already-completed and pushed feature HEAD d2197f6; baseline tag local-only)

This round names the rollback point `v-baseline-2026-12-03-d` at commit `d2197f6366e8b8851b531a8a82cd4ebec276605e` = `d2197f6` (HEAD, pushed and consistent with origin/main), locking this round's feature commit `d2197f6` 'perf(memory): reduce resident context injection + clean duplicate rules':

- memTierWindow factory default 12->20: measured on the real _memTier + an 853-entry hit ledger, W=12 hot-tier injection 17059 tok -> W=20 only 2737 tok, net ~14.3K saved. Changed MEM_FIELD_SPECS.def (source of truth) + index.html fallback value + i18n zh/en hint/range; updated the test_mem_field_specs_parity def pin 12->20. The app_utils algorithm-layer fallback 12 stays unchanged.
- Slimmed the workspace RULES.md: a data-driven similarity scan (difflib, threshold 0.5) merged the single real duplicate pair (L24/L28 both about the three-path resume detection), losslessly keeping all facts then deleting the redundant line.
- Also landed a cross-line already-distilled-but-uncommitted valid entry (memory-page card display order is determined by index.html physical DOM order).

Verified: this HEAD is fully committed and pushed, origin/main fast-forwarded `f1cc2e9..d2197f6`, a refetch confirms ahead/behind=`0 0`; `git rev-list -n1 v-baseline-2026-12-03-d` deref=`d2197f6`, `git cat-file -t` =tag (annotated). The 3-line retire-RULES deletion done separately in this round belongs to the work-tree after t (not yet committed, not in this tag's anchor chain).

**Current rollback point (overview -- upgraded to t this round)**

|Current rollback point tag | points to commit | the day's meaning |
|--|--|--|
| v-baseline-2026-12-03-d | `d2197f6366e8b8851b531a8a82cd4ebec276605e` | reduce resident context injection (memTierWindow 12->20) + clean RULES duplicates (= feature HEAD d2197f6) |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-03-d measured empty); backed by the E/F dual-disk bundle.

### Rebuild command (to precisely restore the current rollback point t)

```bash
git tag -a v-baseline-2026-12-03-d d2197f6366e8b8851b531a8a82cd4ebec276605e -F <msg-file>
```


## 2026-12-08 series (cont.): current latest rollback point upgraded to u (Cremator layer-4 stale-result folding + s-stalebar threshold in the settings drawer, all green)

This round back-registers the already-named rollback point `v-baseline-2026-12-03-e` into this ledger (speedview + own section) — it was omitted from the ledger when the tag was created in an earlier round; registering it now removes the t→u speedview pointer lag. It sits on the final authoritative feature HEAD `f4991c08d4db78eca2eb87545610d14c6032e6e6` (`f4991c0`, `feat(cremator): wire the stale-fold threshold into the s-stalebar settings drawer`), locking this round's work: a new CREMATOR layer-4 `foldStaleToolResults` (folds already-consumed large tool results into a recoverable ledger pointer, closing the gap where layer-1 only folds byte-identical repeats and cannot touch distinct-argument large outputs; measured realistic history 443KB→19KB≈106K tokens / 95.7%) + `s-stalebar` wired into the settings drawer (default 1024, measured to be the dual-objective sweet spot) + threshold selection rationale doc.

**Evidence**: `test_stale_tool_results` S1–S8 all PASS (4 reverse diffs + a real UI-wiring round-trip); `test_i18n` 1593×2 key parity; the full `run_tests.py --full` at tag time produced `REGRESSION (incl. post-green): ALL GREEN`; `git rev-list -n1 v-baseline-2026-12-03-e` deref=`f4991c0`.

| tag | commit | content |
|---|---|---|
| v-baseline-2026-12-03-e | `f4991c08d4db78eca2eb87545610d14c6032e6e6` | Cremator layer-4 stale-result folding + s-stalebar drawer-tunable threshold (= feature HEAD f4991c0) |

**Already on remote?**: local tag, not pushed per baseline convention (ls-remote origin refs/tags/v-baseline-2026-12-03-e measured empty); backed by the E/F dual-disk bundle.

**Rebuild command** (if needed):
```
git tag -a v-baseline-2026-12-03-e f4991c08d4db78eca2eb87545610d14c6032e6e6 -F <msg-file>
```