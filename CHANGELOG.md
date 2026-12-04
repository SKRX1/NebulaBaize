# Changelog

本项目的所有显著改动都记录在此文件。
格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

本项目のすべての主な変更点は本書に記録します。

All notable changes to this project are documented in this file.

## [Unreleased]

### Added / 新增

- **fingerprint‑scan 举证门禁三件套：GitHub Actions 工作流 + NB‑APPLAYER 编号台账 + docs README 反向链接**（2026-12-08，纯文档＋CI，低风险）：给「应用层原创模块须 SPDX 头 ↔ NB‑APPLAYER‑2026‑ 举证指纹成对」这道原创代码来源举证加 GitHub Actions 工作流 `.github/workflows/fingerprint-scan.yml`（仿 secret-scan.yml / cla-gate.yml 同族，on: push main + pull_request + workflow_dispatch，push 时跑判据差分测试 `test_fingerprint_scan.py`）；新建 `docs/attribution-fingerprints.md`(+`.en.md`) 编号→源文件对照台账（24 模块＋测试锚 FS01，便于按号索源）；并在 docs README 中英各加一条反向链接统一检索入口。防自扫铁律：扫描器扫被 git 跟踪文件，凡正文出现连续精确标记串会误判不成对——台账/RULES/注释里的编号一律「前缀＋后缀」两列拆分＋连字符用非断行 ‑(U+2011) 断开。GitHub 端实测 run#1/#2 均 conclusion=success；门禁本体 rc=0（含SPDX/含指纹/成对一致，孤儿0、不成对0）；全套 ALL GREEN。
  *fingerprint-scan attribution gate (three-piece set): GitHub Actions workflow + NB‑APPLAYER code ledger + docs README backlink* (2026-12-08, pure docs + CI, low risk): adds a GitHub Actions workflow (`.github/workflows/fingerprint-scan.yml`, same family as secret-scan.yml / cla-gate.yml; on push main + pull_request + workflow_dispatch; runs the differential lock `test_fingerprint_scan.py`) to guard the "application-layer modules must pair an SPDX header with their NB‑APPLAYER‑2026‑ attribution-fingerprint constant" originality attestation; creates the `docs/attribution-fingerprints.md`(+`.en.md`) code→file ledger (24 modules + the test anchor FS01, for source-lookup by code); and adds a backlink to it in the docs README (both languages) to unify the search entry. Anti-self-scan rule: the scanner scans git-tracked files, so any contiguous exact marker string in a body is misjudged as unpaired — codes in the ledger/RULES/comments are split into prefix+suffix columns with non-breaking hyphens (‑, U+2011). Measured on GitHub: run#1/#2 both conclusion=success; the gate itself rc=0 (SPDX/fingerprint/paired counts agree, 0 orphans, 0 unpaired); the full suite is ALL GREEN.*


### Changed / 变更

- **自主沉淀三库软压缩阈值放宽 SOFT_BUDGET：rules 60→100 / knowledge 150→350 / experience 240→350**（2026-12-08，前端，低风险）：与已上调的硬墙（rules=150 / knowledge=500 / experience=500）保持约 0.67~0.7 缓冲，留足「软触发压缩 → 硬墙前仍可继续写」的余量；`test_memory_compact` 第3/5/7节的 seed 与断言改为动态引用 `api.SOFT_BUDGET.knowledge`（锁「跨阈值触发去重」这一行为，而非锁死旧的 102/201 行数字），未来再调软阈值不再破锁；配套把 `test_mem_tier_readout` 改用确定性合成 fixture（每行内嵌唯一 base 字母 token→滑窗 12-gram 跨行互斥→hot=11 cold=29 lines=40 稳定，探针实测），替代读 gitignored 的 `knowledge.md`，根治 hot 随本机运行态数据漂移的既存红。全套 --full ALL GREEN；numstat==--ignore-cr-at-eol 零行尾污染。baseline tag `-e` 固化本轮权威 HEAD。
- **记忆预览命中匹配窗口 memTierWindow 做成设置抽屉可调项（默认仍 12，范围 6–24）**（2026-12-08，前端，低风险）：把 app_utils.js `_memShingleHit` 里硬编码的 W=12 抽成 drawer 字段 `memTierWindow`（单一真源表 MEM_FIELD_SPECS 的 def=12，index.html 兜底 value/i18n 三处同步并由 parity 门禁锁定）；判定一行记忆与 recall 预览文本要重叠多长连续字符才算「命中→保留全文」——调大=需更长精确子串才算命中=更少行算热=更保守，调小=短片段即命中=更激进，便于日后随命中账本增长微调。W 参数沿 `_memMatchedRecs`→`_memTier`/`_memTierStats` 透传（4 参旧调用默认仍 12 行为逐字节不变）；短行守卫阈值与 head-equality 作为算法固有结构常量保持不动。
  - 新增门禁 `tests/test_mem_shingle_window.mjs`（数据驱动 fixture runA25/B19/C7，锁 W 严格单调 hot(6)>hot(12)>hot(24) 证 load-bearing + 默认路径==显式12 + 越界回退12）并登记 run_tests；`test_mem_field_specs_parity` 扩纳 memTierWindow 三边对账（min6/max24/def12 + decoy 翻转即红）。全套 --full ALL GREEN；numstat==--ignore-cr-at-eol 零行尾污染。
  *Widen the three self-distill stores' soft-compaction threshold SOFT_BUDGET: rules 60->100 / knowledge 150->350 / experience 240->350* (2026-12-08, frontend, low risk): keeps ~0.67-0.7 headroom against the already-raised hard walls (rules=150 / knowledge=500 / experience=500), leaving room between a soft-budget merge firing and the hard wall being hit; the seeds and assertions in `test_memory_compact` sections 3/5/7 now reference `api.SOFT_BUDGET.knowledge` dynamically (locking the behaviour -- crossing the budget triggers lossless dedup -- rather than the old hard-coded 102/201 line counts), so future soft-budget tuning can no longer break the lock; alongside, `test_mem_tier_readout` switched to a deterministic synthetic fixture (each line embeds a unique base-letter token so the sliding 12-gram windows are pairwise-exclusive across lines -> hot=11 cold=29 lines=40 stable, probe-verified), replacing the read of the gitignored `knowledge.md` and ending the pre-existing RED where `hot` drifted with on-disk runtime data. The full suite is ALL GREEN; numstat==--ignore-cr-at-eol confirms zero line-ending pollution; baseline tag `-e` pins this round's authoritative HEAD.*

- **`--no-db` 一键迁移完成弹窗补「重建语义索引」中文话术 + README 中英新增「迁移到新机器」章节**（2026-12-01，后端+文档，低风险）：修 `migrate_export.py` 一处死代码 bug——`--no-db` 的重建提示此前只到命令行 log、原生完成弹窗始终不提它（先前补丁用 `getattr(_notify_done, "no_db", False)` 标志位承载，但在后续重写中被漏设致分支恒 False）。改为把 `no_db` 作 `_notify_done(zpath, size, n, no_db=False)` 的**真参数**传入，并在 body 末尾按 `no_db` 追加中文话术（「本包未含语义索引库…对我说一句『重建语义索引』…几秒内重建」）。运行时差分实测（stub `_interactive()->True` + 捕获 `MessageBoxW(body)`）：`no_db=True` 弹窗含「重建语义索引/未含语义索引库」、`no_db=False` 不含、基础 body 两态完好（load-bearing）；端到端 headless 实跑 `--no-db` 坐实 zip 真剔 `data/semantic.db`（瘦包 12.81MB）而重建源 `knowledge.md`/`experience.md`/`episodic.jsonl` 仍在包内 → 话术非空承诺。`README.md`/`README.en.md` 中英对称新增「## 迁移到新机器」/「## Migrating to a new machine」章节，文档化默认带语义索引开箱即用 + `--no-db` 小体积迁移与「重建语义索引」话术（纯 LF 写回、零行尾污染）。配套账本补登 git 已存在的回滚点 `-k` + 本轮 `-l`（中英对称、ledger S8 a..l 连续）；baseline tag `-l` 固化本轮权威 HEAD、E/F 双盘 bundle 兜底；全套 --quick/--full ALL GREEN（含 post-green 钩子复验最新 tag = WORKING ROLLBACK POINT）；numstat==--ignore-cr-at-eol 零行尾污染。
  *Backfill the `--no-db` migration completion-popup with the Chinese "rebuild the semantic index" line, and add a bilingual "Migrating to a new machine" section to the README* (2026-12-01, backend + docs, low risk): fixed a dead-code bug in `migrate_export.py` -- the `--no-db` rebuild guidance previously reached only the command-line log while the native completion popup stayed silent about it (an earlier patch carried the flag via `getattr(_notify_done, "no_db", False)`, but the set-site was dropped in a later rewrite, leaving the branch permanently False). `no_db` is now threaded through as a real parameter of `_notify_done(zpath, size, n, no_db=False)`, appending the Chinese guidance to the body only when `no_db`. Runtime-differential verification (stubbing `_interactive()` True and capturing `MessageBoxW(body)`): the `no_db=True` popup carries the rebuild line / skip-note, `no_db=False` does not, base body intact in both states (load-bearing); an end-to-end headless `--no-db` run confirms the zip really drops `data/semantic.db` (slim 12.81MB) while the rebuild sources `knowledge.md`/`experience.md`/`episodic.jsonl` still ride along -- so the line is no empty promise. `README.md`/`README.en.md` gain a symmetric "## Migrating to a new machine" / "Migrating to a new machine" section documenting the default ships-the-index behaviour plus the `--no-db` small-zip migration and the rebuild phrase (pure-LF write-back, zero line-ending pollution). The accompanying ledger backfill registers the git-existing rollback point `-k` plus this round's `-l` (zh/en symmetric, ledger S8 a..l contiguous); baseline tag `-l` pins this round's authoritative HEAD with the E/F dual-disk bundle as backstop; the full quick+full suite is ALL GREEN (incl. the post-green hook verifying the newest tag as a WORKING ROLLBACK POINT); numstat==--ignore-cr-at-eol confirms zero line-ending pollution.*

- **test_default_hint_parity 三边对账门禁第三轮扩面至 67 断言**（2026-12-01，测试，低风险）：表驱动 SPECS 追加 `memCompactIdleSec`/`memActivityGraceSec`（MEM_FIELD_SPECS def:30、写死数字在 `drawer.memidle`/`memidle2.range`、input value=30）与 `answerFloor`（DEFAULTS 字符串默认 "16384"、写死数字在 .hint）；补 `autoresumeMax.hint` / `csbudget.range` / `ctxRefBudget.range` 三条已有字段此前漏锁的边；`defNum` 新增「带引号字符串数字」分支以解 `answerFloor: "16384"`；主人例举的 `browserMaxBytes` 经侦察在本仓不存在（DEFAULTS/app.js/i18n/index 全无）故据实未纳入，不硬塞假字段造空门禁；全套 --quick ALL GREEN（门禁 67 pass 0 fail）；numstat==--ignore-cr-at-eol 零行尾污染。
  *Third-round widening of the `test_default_hint_parity` three-way gate to 67 assertions* (2026-12-01, tests, low risk): the table-driven SPECS adds `memCompactIdleSec`/`memActivityGraceSec` (MEM_FIELD_SPECS def:30, number hard-coded in `drawer.memidle`/`memidle2.range`, input value=30) and `answerFloor` (DEFAULTS string default "16384", number in .hint); closes three previously-unlocked edges on existing fields (`autoresumeMax.hint` / `csbudget.range` / `ctxRefBudget.range`); `defNum` gains a quoted-string-number branch to read `answerFloor: "16384"`; `browserMaxBytes`, cited as an example by the owner, was confirmed absent from this repo (nothing in DEFAULTS/app.js/i18n/index) and honestly left out rather than forced into an empty lock; the full quick suite is ALL GREEN (67 pass 0 fail); numstat==--ignore-cr-at-eol confirms zero line-ending pollution.*

- **dedupeBar 出厂默认降到性价比甜点 384 + 固化「默认数字×说明文案」三边对账门禁**（2026-12-01，前端+后端+文档，低风险）：把 CREMATOR 工具结果折叠字节阈值 `settings.dedupeBar` 出厂默认 512→**384**（主人评测甜点值：触发面比 512 更广、仍正向净省），五处同步改（`runtime/cremator.py` BAR_BYTES_DEF、app.js DEFAULTS.dedupeBar + DEDUP_BAR_BYTES_DEF、index.html value/output/hint、i18n zh/en hint）+ defaultsVersion 1→2 给 migrateDefaults 加 `[dedupeBar,512]` 升级项（只升仍在 512 的历史浏览器、自定义值保留）；顺带修 sparkFreeze/sparkMax 的 index.html 无-JS 兜底文本残留旧值 10/24→30 与 i18n 对齐；新增只读回归门禁 `tests/test_default_hint_parity.mjs`（表驱动 12 字段：写死的出厂默认数字须 DEFAULTS == i18n「默认N/defaultN」== index 无-JS兜底 == input value= 逐边一致，DECOY 篡改证 load-bearing）防未来改默认再漏同步；补修本轮漏同步的 docs/context-subtraction-cremator.md(.en.md) 各 2 处 dedupeBar「默认512→384」。配套正当更新被新默认推翻的 test_defaults_version_migrate（新增 S4 512→384/S5 自定义不动）与 test_dedupe_tool_results（锁 defBar===384）；全套 --quick/--full ALL GREEN；numstat==--ignore-cr-at-eol 零行尾污染。
  *Lower dedupeBar factory default to the cost/benefit sweet spot 384 and add a three-way default-vs-说明 parity gate* (2026-12-01, frontend+backend+docs, low risk): the CREMATOR tool-result fold byte threshold `settings.dedupeBar` factory default 512->**384** (the owner's benchmarked sweet spot: a wider trigger surface than 512 while still net-positive), synced across five places (runtime/cremator.py BAR_BYTES_DEF, app.js DEFAULTS.dedupeBar + DEDUP_BAR_BYTES_DEF, index.html value/output/hint, i18n zh/en hint) plus defaultsVersion 1->2 with a migrateDefaults `[dedupeBar,512]` upgrade (only promotes browsers still on 512; custom values survive); along the way fixed the stale 10/24 index.html no-JS fallback numbers for sparkFreeze/sparkMax back to 30 to match i18n; added a read-only regression gate `tests/test_default_hint_parity.mjs` (a table-driven 12-field lock: every hard-coded factory default must agree across DEFAULTS == i18n 'default N' (zh+en) == index no-JS fallback == input value= edge-by-edge, with a DECOY tamper proving it load-bearing) so a future default change can't again miss a 说明 copy; and repaired the docs dedupeBar 512->384 in context-subtraction-cremator.md(.en.md), 2 spots each. Contracts upended by the new default were legitimately re-pinned (test_defaults_version_migrate added S4 512->384 / S5 custom-untouched, and test_dedupe_tool_results now pins defBar===384); the full quick+full suite is ALL GREEN; numstat==--ignore-cr-at-eol confirms zero line-ending pollution.*

- **11 项设置出厂默认调为更省心的开箱值 + 同步控件说明文案**（2026-11-30，前端，低风险）：把采样/记忆/压缩抽屉字段出厂默认改为「开箱即用更不打扰、更省心」的档位（commit `24b6d5d`）——compactPct 0(自动)→**80**、compactTarget 25→**5**、sparkFreezeN 10→**30**、sparkMaxBars 24→**30**、speedDropPct 50→**80**、archiveOn 默认**开→关**、cnThink 默认**关→开**、autoMemory 默认**关→开**、memCompactIdleSec 12→**30**、memActivityGraceSec 6→**30**（precondenseMax 出厂已=2 无需改）；并同步 drawer.sparkmax.hint「默认 24→30」、drawer.sparkfreeze.hint「默认 10→30」两处 zh+en 说明（甄别 autoresume「default 24」=续跑硬止损计数不在本轮、precondmax「默认 2」本就未改）。配套正当更新被新默认推翻的旧契约锁（test_mem_field_specs_parity / test_auto_memory / test_autorules_* / test_stream_intel / _archive_gate / test_ctxspark_bars / test_memory_compact / test_precondense_loopcap）；i18n 双语门禁 1461×2 绿；8099 在线下发 i18n.js 字节==磁盘坐实硬刷新即生效。
  *Bump the sampling/memory/compaction drawer factory defaults to friendlier out-of-the-box values (commit `24b6d5d`): compactPct 0(auto)->80, compactTarget 25->5, sparkFreezeN 10->30, sparkMaxBars 24->30, speedDropPct 50->80, archiveOn default on->off, cnThink default off->on, autoMemory default off->on, memCompactIdleSec 12->30, memActivityGraceSec 6->30 (precondenseMax already shipped at 2, unchanged); plus sync the two control hints that hard-coded the old defaults (sparkmax 24->30, sparkfreeze 10->30, zh+en each). Contracts upended by the new defaults were legitimately re-pinned (test_mem_field_specs_parity / test_auto_memory / test_autorules_* / test_stream_intel / _archive_gate / test_ctxspark_bars / test_memory_compact / test_precondense_loopcap); i18n bilingual gate 1461x2 green; the 8099-served i18n.js bytes == on-disk bytes, proving a hard refresh picks up the new text.*


## [0.1.4] - 2026-12-04

### Added / 新增

- **v0.1.4 源码版对外发布（GitHub Release）**（2026-12-04，文档/配置/发布，低风险）：把当前权威 main 冠名 0.1.4 并公开发布。三方版本号单一真源落点全部同步：`Nebula-agent/VERSION` 0.1.3→0.1.4（`api/version` 每次请求实时读、改即生效）、`serve/web/index.html` brand-version 兜底文本 v0.1.3→v0.1.4（无-JS/加载前闪现兜底）；`i18n.js` 无硬编码版本号（运行时读 `api/version`）故无需改。新增 annotated tag `v0.1.4`（与既有 v0.1.x 同类型，deref = 本次版本号 bump commit），仅单推该 tag 不裹 `--tags`；建纯源码 GitHub Release（`gh release create`，ASSET_COUNT=0，仅含 GitHub 自动源码归档 zip/tar.gz，不含任何编译产物，不触发闭源 `build-release.yml`，它仅 workflow_dispatch）。隐私三重实测坐实公开源码不泄露本地数据：`.Nebula-memory/`（含 private.md/private-birthday.md 记忆库）由 `.gitignore:83` 忽略、`.Nebula-secrets/`（密钥本体）由 `.gitignore:170` 忽略，均不在归档；`models.json` 现 HEAD 用 `api_key_file` 间接引用无明文密钥。仓库本就是 public。
  - *v0.1.4 source-code public release (GitHub Release)* (2026-12-04, docs/config/release, low risk): the current authoritative main is named 0.1.4 and published publicly. All three single-source-of-truth version points are kept in sync: `Nebula-agent/VERSION` 0.1.3 to 0.1.4 (`api/version` reads it live per request, takes effect immediately) and `serve/web/index.html` brand-version fallback text v0.1.3 to v0.1.4 (the no-JS / pre-load flash fallback); `i18n.js` has no hardcoded version (it reads `api/version` at runtime) so it needed no change. A new annotated tag `v0.1.4` (same type as the existing v0.1.x series, deref = this release's version-bump commit) is pushed on its own -- never with `--tags`; a pure source-only GitHub Release is created (`gh release create`, ASSET_COUNT=0, containing only GitHub's auto-generated source archives zip/tar.gz, no compiled artifacts, and it does not trigger the closed-source `build-release.yml`, which is workflow_dispatch-only). A three-fold privacy check confirms the public source leaks no local data: `.Nebula-memory/` (the memory stores, incl. private.md/private-birthday.md) is ignored by `.gitignore:83` and `.Nebula-secrets/` (the actual secret keys) by `.gitignore:170`, both absent from the archive; the current HEAD `models.json` uses `api_key_file` indirection with no plaintext key. The repo was already public.

## [0.1.2] - 2026-11-30

### Changed / 变更

- **定时任务列表显示层 token 本地化：trigger/next 6 类触发器中英双语（schedShowLabel）**（2026-11-30，前端，低风险）：新增 `schedShowLabel` 显示层 helper，按 UI 语言渲染定时任务 trigger/next 两列的内部 token——仅 zh 把 `every N min/h`、`weekly/monthly/yearly` 裸前缀、`today/tmr` 复合串转中文（每 N 分钟/小时、每周/每月/每年、今天/明天），en 原样返回 raw、未知 token 回退 raw。四次修复覆盖全部 6 类触发器：`b299c9a` 新增 helper、`f7aad21` next=`today/tmr` 复合串、`2d72dc4` weekly/monthly/yearly 裸空格前缀、`0e33678` next 列 every N min/h。配套两笔 chore 落账固化：`ca8c8af`（RULES 别线记忆条目）、`4a5a531`（mcp 日志体积轮转每日任务）。
  *Schedule-list display-layer token localization: trigger/next columns across all 6 trigger types are now bilingual (commits `b299c9a` / `f7aad21` / `2d72dc4` / `0e33678`): a new `schedShowLabel` display-layer helper renders each internal token per UI language — only under zh it turns `every N min/h`, the bare `weekly/monthly/yearly` prefix and the `today/tmr` compound token into Chinese (per N min/h, weekly/monthly/yearly, today/tomorrow); under en it returns the raw token unchanged, and unknown tokens fall back to raw. Two companion chore registers freeze the work: `ca8c8af` (off-line RULES memory entries) and `4a5a531` (mcp log-size-rotation daily task).*

- **本轮别线工作线代为整理提交：5-commit 落账（gateway fix + 排障笔记 + 环境/配置/数据 chore）**（2026-11-28，后端/文档/配置，低风险）：按工作线拆分、逐线 numstat==--ignore-cr-at-eol 行尾门禁后落账，全套 quick 回归 ALL GREEN 后 push。
  - `c457456` gateway `_combo_check` 改在调用点运行时读 `gw_state.executor`，取代 boot 期闭包捕获的旧 executor；配合 `/api/servers/reload` 全局换血后前端 browser__sim 探活不再持失效旧句柄。
  - `9fbb7d3` 新增排障笔记「误开 sparse-checkout 致主仓 servers/tools 集体消失」中英对照（cone 裁列表外目录 + skip-worktree 假象、`checkout-index --ignore-skip-worktree-bits` 找回 + `sparse-checkout disable` 拆雷，铁律主仓永不启用稀疏检出），并登记进 docs/README 索引。
  - `b96fccb` 启动器 `run_standalone.bat` 与 `mcp_servers.json` 的 example-server 改用本机 `.venv\Scripts\python.exe` 绝对解释器，任意 cwd 启动都用项目 venv。
  - `e87af65` models.json 模型改名 `-abliterated`、生图 sd-cli 升 `sd-new-3b0426f` 并把扩散/编码器模型升 Q3_K、vae 换官方 safetensors、模型目录重组为 image/vae/Encoder，工作区白名单加入「坦克大战」。
  - `6cb6924` 画廊导入 2026-11-28 的 4 张本地 import 图、prompt_book 更新为「闭上眼睛」编辑指令。
- **舞台大图实时预览不再每拍拆建：galleryLiveRefresh 原地换 src 消除生成中预览闪烁**（2026-11-27，前端，低风险）：承接前两轮 preview 半写修复与网格 sig_guard。实测坐实——网格缩略图的 `<img>` 每拍只在同一节点上 setAttribute 换 src（浏览器解码新帧期间保留旧帧、不闪），但**舞台大图**的 live panel 仍每约 2 秒轮询时被整块 `remove()` 再由 `galleryLivePass` 建一张 src 带全新 `?t=` 的新 `<img>`，浏览器随即重新 fetch + 重新解码，旧帧消失与新帧解码之间的空窗就是「预览消失一下又跳出来」「下面缩略图内容甩到生成图位置、闪一下才正常」「闪几下像停止生成」的主观来源（后端其实正常完成、成品完整入库，预览 png 实测全 IEND 完好）。修复：`galleryLiveRefresh` 刷新舞台预览改为**复用已有 `.img-gallery__live[data-live]` panel、在同一 `<img>` 上原地换 src、并原地更新 eta 文本**，仅当 panel 缺失（或 liveSel 清空）才回退到整体重建。回归：新增 `tests/test_stage_preview_flicker_jsdom.mjs`（CONTROL 跨 poll tick 保持同一舞台 `<img>` 节点且 src 每拍前进、DECOY 回退拆建则节点被重建，差分 load-bearing），登记进 run_tests SUITES·QUICK。quick 全套 **REGRESSION ALL GREEN（exit 0，含 code_hygiene PASS）**；node --check 通过、bare-LF=0 零行尾污染。前端静态改动硬刷新浏览器即生效。
  - *The big stage live-preview no longer tears down and rebuilds every poll tick: galleryLiveRefresh now swaps the src in place, ending the mid-generation preview flicker* (2026-11-27, frontend, low risk): continuing the prior two rounds' preview half-write fix and the grid sig_guard. Measured -- the grid thumbnails swap `src` on the SAME `<img>` node each tick (the browser keeps painting the previous frame while the new one decodes, so no flicker), but the STAGE (the big image on the right) still had its whole live panel `remove()`d every ~2 s poll tick and rebuilt by `galleryLivePass` as a brand-new `<img>` whose src carried a fresh `?t=`. The browser then re-fetched AND re-decoded it, and the gap between the old frame vanishing and the new one decoding is exactly the reported "the preview blanks then snaps back / a thumbnail jumps into the big-image slot, flickers then settles" and "flickers a few times as if generation stopped" (the backend actually completed normally and the finished image was persisted whole; every preview png was verified intact with an IEND). The fix: galleryLiveRefresh now refreshes the stage preview IN PLACE (reuses the existing .img-gallery__live[data-live] panel, swaps the SAME preview <img>'s src via setAttribute, patches the eta text in place), falling back to a full rebuild only when the panel is absent or liveSel was cleared. Regression: a new tests/test_stage_preview_flicker_jsdom.mjs (CONTROL keeps the SAME stage <img> node across poll ticks while its src advances; DECOY reverting the in-place branch RE-CREATES the stage <img> every tick -- a load-bearing differential) is registered in run_tests SUITES/QUICK. The quick suite ran **REGRESSION ALL GREEN (exit 0, code_hygiene PASS included)**; node --check passes, bare-LF=0 with zero line-ending pollution. A frontend static change takes effect on a browser hard-refresh.

- **把「PNG 写完整」校验推广到成品图入库：copyfile 后验 IEND 才登记画廊**（2026-11-27，后端，低风险）：承接上一轮 preview 半写修复，把 `_png_is_complete` 思路用于成品持久化——`_gen_local` 在 `shutil.copyfile(pngp, dest)` 之后、登记进画廊之前，新增校验 `dest` 确为写完整的 PNG（含 IEND 尾）。成品图目录实测曾出现 8 字节的 PNG 签名残片（仅 `\x89PNG\r\n\x1a\n`、零 chunk），这类残片一旦入库就成永久破图条目。损坏时 `os.remove` 删除本次刚写的 dest 残片（它是本次生成产物、非用户既有数据，物理删即杜绝入库），并 raise 让本次生成诚实报错（源 `pngp` 仍在 work/ 供排查）；`b64_json` 随之改读校验后的 dest。回归：新增 `tests/test_gen_png_complete.py`（monkeypatch 差分：完整 PNG→入库 1 张不报错、8B 残片→raise 且画廊 0 文件，C3 锁 `_png_is_complete` 对 8B 判 False 作单一支点），登记进 run_tests SUITES·QUICK。quick 全套 **REGRESSION ALL GREEN（exit 0，含 code_hygiene PASS）**；numstat==--ignore-cr-at-eol 零行尾污染。
  - *Extend the 'fully-written PNG' check into finished-image persistence: copyfile then verify IEND before registering into the gallery* (2026-11-27, backend, low risk): continuing last round's preview half-write fix, `_png_is_complete` is now applied to finished-image persistence -- after `shutil.copyfile(pngp, dest)` and before registering into the gallery, `_gen_local` now verifies `dest` is a fully-written PNG (ends with an IEND trailer). The finished-images dir was observed to hold an 8-byte PNG-signature remnant (just the `\x89PNG\r\n\x1a\n` magic, zero chunks); once persisted such a remnant becomes a permanent broken-image entry. On corruption it `os.remove`s the just-written dest (this round's own product, not pre-existing user data, so a physical delete is the right way to keep it out of the store) and raises so the run fails honestly (the source `pngp` stays in work/ for inspection); `b64_json` now reads the validated dest. Regression: a new `tests/test_gen_png_complete.py` (monkeypatch differential: a complete PNG lands 1 file with no raise, an 8B remnant raises and leaves 0 gallery files, C3 locks `_png_is_complete` judging the 8B remnant False as the single load-bearing pivot) is registered in run_tests SUITES/QUICK. The quick suite ran **REGRESSION ALL GREEN (exit 0, code_hygiene PASS included)**; numstat == --ignore-cr-at-eol, zero line-ending pollution.

- **生成中预览闪烁重叠的根因修复：preview_ready 改判 PNG 是否写完整（IEND 尾）**（2026-11-27，后端，低风险）：实测坐实根因——sd-cli `--preview vae --preview-interval 1` 每步**非原子重写同一预览 png**，而后端 `preview_ready` 仅判 `os.path.isfile`（存在≠写完），前端每约 2 秒轮询强抓（`?t=` cache-buster）常撞上引擎正在覆盖写、写到一半的 png → 浏览器解码出撕裂/旧帧/空白 = 「渐变预览与下层预览不停闪烁重叠」。成品图目录里 8 字节的 PNG 签名残片（仅 `\x89PNG\r\n\x1a\n`、无任何 chunk）实证该环境确有「isfile 真但未写完」窗口。修复：新增 `_png_is_complete()` 判 png 是否以 IEND chunk+其 CRC 结尾（写完整），`preview_ready` 改判 `isfile AND _png_is_complete`。非采样器/调度器问题——后端仅用户手填才透传 `--sampling-method`/`--scheduler`，引擎内置默认对 Qwen-Image-Turbo 正常（txt2img 成品无扭曲佐证）。回归：新增 `tests/test_preview_png_complete.py`（含「同 body 加 IEND=True、不加 IEND=False」差分锁，登记进 run_tests SUITES·QUICK），quick 全套 **REGRESSION ALL GREEN（exit 0）**；numstat==--ignore-cr-at-eol 零行尾污染。
  - *Fix for the while-generating preview that flickers/overlaps the row below — preview_ready now checks whether the PNG is fully written (IEND trailer)* (2026-11-27, backend, low risk): confirmed by measurement — sd-cli's `--preview vae --preview-interval 1` rewrites the SAME preview png every step non-atomically, yet the backend's `preview_ready` only checked `os.path.isfile` (exists != fully-written); the frontend polls every ~2s with a `?t=` cache-buster and often catches the engine mid-overwrite on a half-written png, so the browser decodes a torn/blank frame = the reported 'gradient preview endlessly flickers and overlaps the preview below'. An 8-byte PNG-signature remnant in the finished-images dir (just the `\x89PNG\r\n\x1a\n` magic, zero chunks) proves this environment really has an 'isfile-true-but-not-fully-written' window. Fix: a new `_png_is_complete()` returns True only when the png ends with an IEND chunk + its CRC, and `preview_ready` now checks `isfile AND _png_is_complete`. Not a sampler/scheduler issue -- the backend only forwards `--sampling-method`/`--scheduler` when the user sets them, and the engine's built-in defaults are fine for Qwen-Image-Turbo (undistorted txt2img outputs corroborate). Regression: a new `tests/test_preview_png_complete.py` (with a differential lock: same body + IEND = True, without = False) is registered in run_tests SUITES/QUICK; the quick suite ran **REGRESSION ALL GREEN (exit 0)**; numstat == --ignore-cr-at-eol, zero line-ending pollution.

- **图生图/图片编辑产出比原图扭曲的根因修复：降重绘幅度 + 高清修复二次精修**（2026-11-27，前端 + 后端，低风险）：读实坐实根因——img2img 默认 `strength=0.75`（前端 index.html value + 引擎 `--strength` 缺省）撞上 Turbo 仅 8 步，有效去噪只剩 `8×0.75=6` 步且噪声起点过高，原图被重绘 75% 致人脸/招牌文字糊变形、海鸥形态漂移（生成图与原图构图几乎一致，证明非尺寸拉伸而是重绘过度）。修复三处：① 重绘幅度默认 `0.75→0.45`（贴合 Turbo 8 步，前端 input value + 后端在拼装 `--strength` 之前补 `strength is None→0.45` 缺省，修正了「缺省设在拼装之后形同虚设」的时序坑）；② 新增「生成后高清修复」可选勾选（默认开），img2img/edit 时追加 `--hires --hires-upscaler Lanczos --hires-denoising-strength 0.3 --hires-scale 1.5`，Lanczos 上采样 + 二次去噪精修去糊；③ 强度滑条 i18n 文案补中文刻度提示（0.3 轻微润色 / 0.45 推荐 / 0.75 大幅易扭曲），中英双语对账 1413×2 绿。monkeypatch 探针实测 cmd 拼装坐实：img2img 默认注入 `--strength 0.45`+Lanczos hires，用户显式 0.8 不被覆盖，txt2img 不带任何 img2img 参数，hires 关时确不注入。quick 全套回归 **REGRESSION: ALL GREEN（exit 0）**；numstat 与 --ignore-cr-at-eol 两列相等即零行尾污染。
  - *Fix for img2img/edit outputs warping vs the source — lower redraw strength + high-res second-pass refine* (2026-11-27, frontend + backend, low risk): root cause read from code and confirmed — img2img's default `strength=0.75` (frontend index.html value + the engine `--strength` default) collides with Turbo's mere 8 steps, leaving only `8×0.75=6` effective denoise steps from an over-high noise start, so the source is 75% repainted and faces/signage text smear while gull shapes drift (the output's composition matches the source, proving over-redraw rather than size-stretch). Three fixes: (1) redraw strength default `0.75 to 0.45` to suit Turbo's 8 steps (frontend input value + backend setting `strength is None to 0.45` BEFORE `--strength` is assembled, fixing a timing trap where the default sat after assembly and never took effect); (2) a new opt-in 'high-res fix after generation' (on by default) that appends `--hires --hires-upscaler Lanczos --hires-denoising-strength 0.3 --hires-scale 1.5` for img2img/edit -- Lanczos upscale + second-pass denoise to de-smear; (3) the strength slider's i18n copy gains a Chinese scale hint (0.3 light / 0.45 recommended / 0.75 heavy, may warp), en/zh parity at 1413x2 green. A monkeypatch probe of the assembled cmd confirmed: img2img default injects `--strength 0.45` + Lanczos hires, an explicit user 0.8 is not overwritten, txt2img carries no img2img flags, and with hires off nothing is injected. The quick regression ran **REGRESSION: ALL GREEN (exit 0)**; numstat equalled --ignore-cr-at-eol for both columns, i.e. zero line-ending pollution.

- **分段登记工作线结案：「窗 OFF 且结构适用」的老日期已登记全饱和**（2026-11-26，纯文档 / 数据侦察，零代码改动）：数据驱动扫描 git 全量 9 个 baseline tag 日期 vs 账本已登记集——未登记的仅 `2026-10-31`（非 a 起点、含多字母 `ctx` 乱序）与 `2026-11-02`（仅孤字母 `f`），二者均「结构不适用连续性窗」（适用判据：a 起点 + 无多字母 + 整段相邻连续 + run>=2，四条件须全满足才适用）。故 7 个已登记日（`2026-10-30` / `2026-11-21~26`）即全部「窗 OFF 且结构适用」候选的终态，分段登记工作线饱和结案，无后续可补登项。
  - *Segmented-registration line closed: window-OFF structurally-applicable legacy dates fully saturated* (2026-11-26, pure doc / data recon, zero code change): a data-driven scan of git's 9 baseline-tag dates vs the ledger's registered set found the only unregistered dates are `2026-10-31` (not a-start, multi-letter `ctx` out-of-order) and `2026-11-02` (lone letter `f`) -- both structurally inapplicable to a contiguity window (criterion: a-start + no multi-letter + fully-adjacent-contiguous + run>=2, all four required). So the 7 registered dates (`2026-10-30` / `2026-11-21~26`) are the terminal set of all window-OFF structurally-applicable candidates; the segmented-registration line is closed as saturated with no further candidate to register.

- **账本分段登记 POC（11-21 j-k / 10-30 a-q）+ `-i` 续位**（2026-11-26，纯文档，低风险）：在 ledger-tag 门禁「只对已登记日判窗内缺」的机制下，对结构适用的历史老日期做低风险分段登记：11-21 现存真实连续段 j-k、10-30 现存真实连续段 a-q（三老日期画像实测——10-31 含多字母 `ctx` 且乱序、11-02 仅单字母 `f`，均结构不适用连续性窗，据实不强开保持窗 OFF）。给 11-21 POC 落地点 `de5b1ac` 打命名回滚点 `v-baseline-2026-11-26-i`（续 a-h 之后），账本中英各 append 对应登记节 + 速览升级 i。门禁 LEDGER-TAG 全程 ALL GREEN；quick 全套 250 ALL GREEN（含差分 S8 真仓自举）；权威 HEAD 上 `--full` incl. post-green ALL GREEN。
  - *Ledger segmented-registration POC (11-21 j-k / 10-30 a-q) + `-i` rollback point* (2026-11-26, pure doc, low risk): under the ledger-tag gate's "only check in-window gaps on registered days" mechanism, low-risk segmented registration is applied to structurally-applicable old dates: 11-21's surviving contiguous run j-k and 10-30's surviving contiguous run a-q (measured three-old-date profile: 10-31 has the multi-letter `ctx` and is out-of-order, 11-02 has only the single letter `f` -- neither is structurally applicable to a contiguity window, so both are kept OFF as measured). The 11-21 POC landing point `de5b1ac` is pinned by named rollback point `v-baseline-2026-11-26-i` (after a-h); both ledgers gain the matching registration section and the overview is upgraded to i. LEDGER-TAG stays ALL GREEN throughout; quick suite 250 ALL GREEN (incl. the S8 real-repo self-boot); `--full` incl. post-green is ALL GREEN at the authoritative HEAD.

- **账本↔tag deref 一致性门禁三件套（ledger-tag gate）**（2026-11-26，纯工具 + 文档，低风险）：把曾发生一次的「git 已有某 baseline tag 但中英账本未登记该 tag 行」-e 类滞后断层，从人工核对固化为自动门禁三件套——① `tools/ledger_tag_parity.py`：三道判据（账本每行声明的 tag 必在 git 存在且 deref commit 与声明 sha 一致 / 中英两账本登记 tag 名集合完全相同防单边漂移 / 对账本已登记的每个日期，其登记字母 [min,max] 区间内若 git 真实存在的单字母 tag 未登记即报「账本内断层」）；② `tests/test_ledger_tag_parity.py` 8 用例差分锁（登记进 run_tests SUITES·QUICK，S1 缺字母必红 / S2 补上必绿等，含 S8 真仓自举全绿）；③ `.github/workflows/ledger-tag.yml`（push main / PR / 手动三触发，`fetch-depth: 0 + git fetch --tags --force` 抓全 tag，与本地共用同一 `run_checks` 真相源）。随附向中英双账本补登 11-22(a-h)/11-23(a-c)/11-24(a-h) 早期 tag 扩宽连续性窗。实测：门禁 ALL GREEN、差分 8 用例全绿、quick 全套 250 ALL GREEN、CI 对 headSha `d170ed1` 实跑 completed/success。命名回滚点 `v-baseline-2026-11-26-h`（deref=`d170ed1`）。
  - *Ledger<->tag deref parity gate (three-piece set)* (2026-11-26, pure tooling + docs, low risk): turns the once-occurring -e class lag gap — git already has a baseline tag but the zh/en ledger never recorded that tag row — from a manual cross-check into an automatic three-piece gate. (1) `tools/ledger_tag_parity.py`: three criteria — every tag declared in a ledger row must exist in git with its deref commit matching the declared sha; the zh and en ledgers must register identical tag-name sets (anti one-sided-drift); and for every date the ledger has registered, if a single-letter tag that really exists in git for that date falls inside the registered [min,max] letter range but is itself unregistered, it is reported as an in-ledger gap. (2) `tests/test_ledger_tag_parity.py`, an 8-case differential lock registered in run_tests SUITES (QUICK): S1 a missing letter MUST be red, S2 filled MUST be green, etc., incl. S8 real-repo self-boot green. (3) `.github/workflows/ledger-tag.yml` (push main / PR / manual; `fetch-depth: 0 + git fetch --tags --force` to grab all tags), sharing one `run_checks` source of truth with local. Backfills the 11-22(a-h)/11-23(a-c)/11-24(a-h) early tags into both ledgers to widen the continuity window. Verified: the gate ALL GREEN, the 8 differential cases green, quick suite 250 ALL GREEN, CI ran completed/success on headSha `d170ed1`. Named rollback point `v-baseline-2026-11-26-h` (deref=`d170ed1`).

- **baseline 回滚点 `v-baseline-2026-11-26-a` + image sentinel 高载 flaky 根治**（2026-11-26，纯文档 + 哨兵阈值，低风险）：给文档推进 commit `b673877`（README 门禁锚点列 -g→-u 推进 + 中英账本 -u 节补登）在今日真实日期下打命名回滚点 `v-baseline-2026-11-26-a`，为先前已清理超前标号之后 11-26 系列现存首个标号，无冲突；并将 `tools/image_e2e_sentinel.py` 的 `FAST_TIMEOUT_S` 由 60s 放宽到 75s（`SLOW_RATIO_MAX=3.0` 不动），消除 292 套件全套并发墙钟争用下 fast-path 60~63s 的反复 flaky（单跑实测仅 ~12s）。放宽后重跑 full 全套 **292 套件 FAIL=0 全绿**，post-green 钩子复验最新 tag = WORKING ROLLBACK POINT。全仓无测试锁定 60 这个值（grep 坐实）。
  - *baseline rollback point `v-baseline-2026-11-26-a` + image-sentinel high-load flaky root-caused* (2026-11-26, doc-only + sentinel threshold, low risk): named rollback point `v-baseline-2026-11-26-a` was cut at the doc-advance commit `b673877` (README gate-anchor column -g to -u + zh/en ledger -u section backfill) under the true date, the first surviving 11-26 number after the prior superseded-numbering cleanup, no conflict; and `tools/image_e2e_sentinel.py`'s `FAST_TIMEOUT_S` was relaxed 60s to 75s (`SLOW_RATIO_MAX=3.0` unchanged) to stop the repeated fast-path 60~63s flaky under 292-suite concurrent wall-clock contention (single-run ~12s). After the relaxation the full suite re-ran with **292 suites, 0 FAIL, ALL GREEN**, and the post-green hook verified the newest tag as a WORKING ROLLBACK POINT. No test locks the 60 value (grep-confirmed).

- **记忆文本度量族抽离到 `app_utils.js`（前端续抽链第四轮 · 42 符号刻度）** — 沿同纪律
  （零依赖 AST out-deps=0、零 app.js 全局、零 DOM、零 mutation）扫出同族内聚的「记忆文本度量」
  纯叶子两个：`_memEstTokens`（对一段记忆 store 文本做 CJK 加权 token 粗估）、`_memEntryCount`
  （数出非注释行数）。二者职责同质：都作用于一份 .md 记忆正文、返回一个纯度量值，均只引用入参
  + String/Array/Math 内建；字节逐字一致整搬。app_utils.js 顶部族分组索引随之扩到 42 符号 / 14 族。
  - **连带面**：`test_app_utils_contract.mjs` EXPORTS 40→42；`test_app_utils_jsdom.mjs` HELPERS/EXPOSE 补齐两个；
  `test_mem_chunk_compact.mjs`、`test_ws_persona_count.mjs` 两测试 boot 此前只 eval app.js，运行时经 persona/compact
  路径间接调用 `_memEstTokens`，补拼 app_utils.js boot（classic script 下 app_utils 全局先于 app.js 可见）。
  - *Memory-text-metrics family extracted into `app_utils.js` (front-end chain, round 4 — 42-symbol milestone):*
  same discipline surfaced two cohesive leaves: `_memEstTokens` (CJK-weighted token estimate over a memory-store
  blob) and `_memEntryCount` (non-comment line count). Both measure a .md memory body and return a pure number,
  referencing only their argument plus String/Array/Math builtins; byte-for-byte identical move. The FAMILY INDEX
  header grows to 42 symbols / 14 families.
  - *Blast radius:* `test_app_utils_contract.mjs` EXPORTS 40→42; `test_app_utils_jsdom.mjs` HELPERS/EXPOSE gains the two;
  `test_mem_chunk_compact.mjs` and `test_ws_persona_count.mjs` booted by evaluating app.js only and reach
  `_memEstTokens` through the persona/compact path at runtime, so their boot now prepends app_utils.js.
- **字符串/标识符规范化族抽离到 `app_utils.js`（前端续抽链第三轮 · 40 符号刻度）** — 继 proposalMarkdown 那轮，同纪律
  （零依赖 AST out-deps=0、零 app.js 全局、零 DOM、零 mutation）扫出同族内聚的「字符串/标识符规范化」纯叶子五个：
  `designFileName`（标题→安全 .md 文件名）、`safeGroup`（组名→去非法字符）、`endpointKey`（URL→匹配键）、
  `normalizeTags`（标签→去重数组）、`toolResultText`（任意值→字符串）。五者职责同质：纯文本输入 → 规范输出，
  均只引用参数 + Array/String/JSON 内建，零 DOM、零 app.js 全局、不改变字入参；调用点保持原名。字节逐字一致整搬。
  同时在 `app_utils.js` 顶部新增一段「族分组索引」注释：按 13 个职责族逐列 40 个导出符号（含本轮新增五个），
  便于定位与防漏抽。
  - **连带面**：`test_app_utils_contract.mjs` EXPORTS 35→40；`test_app_utils_jsdom.mjs` HELPERS/EXPOSE 补齐五个；
  三个以「只 eval app.js / 拼 app_utils」方式 boot 的测试因调用这些符号需补 `app_utils.js` boot：
  `test_tool_result_content.mjs`（直接引 toolResultText）、`test_spark_edit_nodrag.mjs`（spark 添加流程调 normalizeTags）
  补拼 app_utils boot；`test_stream_intel.mjs`（designFileName）、`test_auto_memory.mjs`（safeGroup）已拼 app_utils 无需改。
  - *String/identifier-normalization family extracted into `app_utils.js` (front-end chain, round 3 — 40-symbol milestone):*
  following the proposalMarkdown round, the same discipline (zero external dependency AST out-deps=0, zero app.js globals,
  zero DOM, no mutation) surfaced five cohesive leaves of the string/identifier-normalization family: `designFileName`
  (title → safe .md filename), `safeGroup` (group name → strip illegal chars), `endpointKey` (URL → match-key),
  `normalizeTags` (tags → deduped array), `toolResultText` (any value → string). All five share one responsibility —
  plain-text input → normalized output — and reference only their argument plus Array/String/JSON builtins, with zero DOM,
  zero app.js globals and no input mutation; call sites keep their original names. Byte-for-byte identical move. A new
  family-index header comment at the top of `app_utils.js` lists all 40 exported symbols grouped into 13 responsibility
  families (including the five added this round) for orientation and anti-miss extraction.
  - *Blast radius:* `test_app_utils_contract.mjs` EXPORTS 35→40; `test_app_utils_jsdom.mjs` HELPERS/EXPOSE gains the five;
  three jsdom tests that boot by evaluating app.js (with app_utils pre-concatenated or not) and call these symbols needed
  the app_utils boot added: `test_tool_result_content.mjs` (references toolResultText directly) and `test_spark_edit_nodrag.mjs`
  (spark-add flow calls normalizeTags) got app_utils prepended to their boot; `test_stream_intel.mjs` (designFileName) and
  `test_auto_memory.mjs` (safeGroup) already concatenate app_utils and needed no change.
- **`proposalMarkdown` 抽离到 `app_utils.js`（前端续抽链第二轮 · markdown 渲染族）** — 沿续 splitPath 那轮，同纪律
  （零依赖 AST out-deps=0、零 app.js 全局、零 DOM、零 mutation）扫出零依赖内聚纯叶子 `proposalMarkdown`：
  把建议决策卡对象序列化为人类可读 markdown（标题 + 验证状态 + 选项对照表 + 验证方式 + 下一步）。
  它与 app_utils.js 里既有的 `mdKindOf`/`mdImageTag` 同属「markdown 渲染」族，整搬后天然内聚。它只引用参数字段 +
  Array/String/模板内建，零 app.js 全局、零 DOM、不改变字入参；全仓仅 app.js 两处引用（`saveProposalToFile` 里的
  1 调用点 + 1 定义）、无测试正则抓源；调用点保持原名（classic script 全局声明、app_utils.js 先于 app.js 加载）。
  字节逐字一致整搬。
  - **连带面**：`test_app_utils_contract.mjs` EXPORTS 集合加 `proposalMarkdown`（L2a 定义 / L2b 不重定义锁全绿）；
  `test_app_utils_jsdom.mjs` 的 HELPERS/EXPOSE 加 `proposalMarkdown` 并补 5 项行为门禁（title+options→表格、仅
  title→无表格、verified true/false→已验证/待验证状态词、evidence/next 字段渲染）；`test_proposal_card.mjs` 的
  `Object.assign(window,{...})` boot 清单补 `proposalMarkdown`（outside-only 下 function 不跨 win.eval 作用域，需在
  app_utils eval 时重新发布到 window，后续 injected eval 的裸引用才能经 global lookup 命中）。
  - *`proposalMarkdown` extracted into `app_utils.js` (front-end chain, round 2 — markdown-render family):* continuing
  the splitPath round, the same discipline (zero external dependency AST out-deps=0, zero app.js globals, zero DOM, no
  mutation) surfaced the cohesive leaf `proposalMarkdown` — it serialises a proposal decision-card object into a
  human-readable markdown document (title + verified-state + options comparison table + evidence + next). It belongs to
  the same *markdown-render* family as the existing `mdKindOf`/`mdImageTag` already in app_utils.js, so the move is
  naturally cohesive. It references only its argument’s fields plus Array/String/template builtins — zero app.js globals,
  zero DOM, does not mutate its input; across the whole tree it is referenced in exactly two places in app.js (one call
  site inside `saveProposalToFile` + one definition), with no regex-source capture, and the call site keeps its original
  name (classic-script global declaration, app_utils.js loads before app.js). Byte-for-byte identical move.
  - *Blast radius:* `test_app_utils_contract.mjs` EXPORTS gains `proposalMarkdown` (L2a defines / L2b no-redefine locks
  stay green); `test_app_utils_jsdom.mjs` gains `proposalMarkdown` in HELPERS/EXPOSE plus a 5-assertion behaviour gate
  (title+options→table, title-only→no table, verified true/false→state wording, evidence/next fields); and
  `test_proposal_card.mjs`’s `Object.assign(window,{...})` boot list gains `proposalMarkdown` (under jsdom
  outside-only, a top-level `function` does not cross `win.eval` scopes, so it must be re-published onto window during
  the app_utils eval for the later injected eval’s bare reference to resolve).
- **`splitPath` 抽离到 `app_utils.js`（前端续抽链新一轮）** — 后端续抽链自然收尾后转回前端
  `app.js`（11,935 行单体）。按同一纪律扫出零依赖内聚纯叶子 `splitPath`：把绝对路径拆成可点击
  面包屑段，每段携自己的绝对前缀（Windows 风味：`C:`→`C:\` 盘符根、前导 `/` → 根相对）。它与 app_utils.js 里
  既有的 `firstPath` 同属「路径处理」族，整搬后天然内聚。它只引用参数 + `String`/`Array`/`RegExp` 内建，零
  app.js 全局、零 DOM；全仓仅 app.js 两处引用（1 调用点 + 1 定义）、无测试文本抓源，调用点保持原名不改
  （classic script 全局声明、app_utils.js 先于 app.js 加载）。字节逐字一致整搬。
  - **连带面**：`test_app_utils_contract.mjs` 的 EXPORTS 集合加 `splitPath`（L2a 定义 / L2b 不重定义锁全绿）；
  `test_app_utils_jsdom.mjs` 的 HELPERS/EXPOSE 加 `splitPath` 并补行为门禁：drive-letter 臂（`C:`→`C:\`）、
  前导斜杠根臂（`/x`→`\x` 而非裸 `x`）、相对路径臂（首段保持裸 `a`）、空/null → `[]` 不抛。
  前一轮前端链停在 spark 族，本轮路径处理族 `splitPath` 开启新一轮。

  - *`splitPath` extracted into `app_utils.js` (front-end chain, new round):* after the back-end chain concluded
  naturally, the extraction moved back to the front-end `app.js` (an 11,935-line monolith). The same discipline
  surfaced the zero-dependency cohesive leaf `splitPath` — it splits an absolute path into clickable breadcrumb
  segments, each carrying its own absolute prefix (Windows-flavoured: `C:`→`C:\` drive root, a leading `/` is
  root-relative). It sits in the same *path-handling* family as the existing `firstPath` already in app_utils.js, so
  the move is naturally cohesive. It references only its argument plus `String`/`Array`/`RegExp` builtins — zero
  app.js globals, zero DOM; across the whole tree it is referenced in exactly two places in app.js (one call site +
  one definition), with no textual-capture source, and the call site keeps its original name (classic-script global
  declaration, app_utils.js loads before app.js). Byte-for-byte identical move.
  - *Blast radius:* `test_app_utils_contract.mjs` EXPORTS gains `splitPath` (the L2a defines / L2b no-redefine locks
  stay green); `test_app_utils_jsdom.mjs` gains `splitPath` in HELPERS/EXPOSE plus a behaviour gate — the drive-letter
  arm (`C:`→`C:\`), the leading-slash root arm (`/x`→`\x`, not bare `x`), the relative-path arm (first segment stays
  bare `a`) and empty/null → `[]` without throwing. The front-end chain had paused at the spark family; this round
  opens a new one with the path-handling `splitPath`.
- **后端模块化收官小结（续抽链第 1–5 步，自然收尾）** — `serve/server.py` 原为 **7,290 行**单体，按
  「零外部依赖（AST out-deps=0）、零模块全局、零 mutation」纪律，逐族整搬内聚纯叶子到独立 `serve/*.py`，
  累计五步：① `serve/tokenizer.py`（分词 / 上下文窗口计算）② `serve/approval.py`（工具审批分级）
  ③ `serve/conv_cache.py`（引擎会话缓存日志读取 + Monitor 缓存卡视图）④ `serve/engine_diag.py`（引擎
  退出状态词 / 崩溃判定 / draft-head 提示 / GPU-runtime marks）⑤ `serve/exceptions.py`（引擎/会话异常层级，9 类，
  零 import）。每步均打命名回滚点 tag + `git bundle` E/F 双盘快照，全套回归 ALL GREEN。server.py 逐族
  瘦身：第五步（exceptions）令其从 6,985 行减到 **6,926 行**；整条链从 7,290 行单体累计降到 6,926 行
  （累计约减 364 行）。随后重扫 AST out-deps=0：唯一内聚族 `_recycle_send_to_bin` / `_recycle_restore_file`
  触发候选质量下降停止条件——该对跨 `runtime/http_server.py` + `serve/server.py` 两个子系统各存一份
  共享 helper，被 `tests/test_recycle_xplat_dispatch.py` X4 锁死「两份 helper 源码逐字节相同」反漂移，抽成
  单模块会破坏 `extract_helper` 字节抓取契约、需连带改测试，属非等价改动；其余纯叶子全是零散单函数
  不成族——后端续抽链到此自然收尾；server.py 下一阶段拆分需换切面（如按路由 handler 分组），已非
  「摘纯叶子」能覆盖。
  - *Back-end modularization wrap-up (chain steps 1–5, concluded naturally):* `serve/server.py` was a **7,290-line**
  monolith; following *zero external dependency (AST out-deps=0), zero module globals, zero mutation*, cohesive pure
  leaves were lifted family-by-family into standalone `serve/*.py` across five steps — `tokenizer` → `approval` →
  `conv_cache` → `engine_diag` → `exceptions` (the 9-class engine/session exception hierarchy, zero imports). Each step
  cut a named rollback tag + a `git bundle` E/F dual-drive snapshot with a full regression ALL GREEN. Step 5 cut the
  file from 6,985 to **6,926** lines; over the whole chain the 7,290-line monolith came down to 6,926 (≈ 364 lines
  removed in total). Re-scanning AST out-deps=0 then surfaced only the `_recycle_send_to_bin` / `_recycle_restore_file`
  pair as a family, which hit the diminishing-returns stop condition: that pair is duplicated across `runtime/http_server.py`
  and `serve/server.py`, and `tests/test_recycle_xplat_dispatch.py` X4 locks the two copies byte-identical (anti-drift)
  — extracting one module breaks the `extract_helper` byte-capture contract and needs a test rewrite, so it is not an
  equivalence move; every remaining pure leaf is a one-off singleton forming no family. The back-end chain thus concluded
  naturally; further splitting server.py needs a different cut (e.g. by route handler), which *lift-a-pure-leaf* no longer
  covers.
- **`serve/exceptions.py` 抽离 — 续抽链第五族：把 serve/server.py 里彼此零耦合的「引擎/会话
  异常层级」一族整搬进新模块 `serve/exceptions.py`：`EngineDied` / `EngineStarting` / `ClientGone` / `ModelBusy` /
  `EngineSilent`（继承 `EngineDied`）/ `EngineNonFinite` / `SessionRefused`（带 kind→HTTP `status` 属性）/
  `EngineStuck` / `GpuBusy`（带 `retry_after`）九类异常。它们仅继承内置 `RuntimeError`/`Exception`/`ValueError` 或
  同族成员，零 import、零 server 全局；所有 raise / except 调用点保持原名经 try/except 双路径 import 兜回（9 类
  引用全在 server.py 内、无跨文件/无测试文本抓取源牵连）。AST out-deps=0 扫描坐实为当前最纯最内聚的零依赖族。
  - **连带面**：无文本正则抓取源牵连；`test_pure_modules.py` 加第 16 个纯模块 `serve/exceptions`（一测试：
  EngineSilent<EngineDied 的 fatal 继承 + ValueError vs RuntimeError 三基类互不相同差分防误接线 +
  SessionRefused kind→status 映射（storage 507/invalid 400/memory 503/未知回退 io 500）+ published 标志 +
  GpuBusy retry_after 载荷与默认 None），带 load-bearing 差分。`docs/backend-modularization(.en).md` 进度表加
  第 16 行续抽链第 5 步；backend-modularization / test_pure_modules docstring / run_tests 三处 16 模块对账一致。

  *`serve/exceptions.py` extraction (fifth back-end modularization step):* the fifth chain family — the mutually
  decoupled *engine / session exception hierarchy* — is lifted whole out of `serve/server.py` into a new module
  `serve/exceptions.py`: `EngineDied` / `EngineStarting` / `ClientGone` / `ModelBusy` / `EngineSilent` (subclassing
  `EngineDied`) / `EngineNonFinite` / `SessionRefused` (with its kind->HTTP `status` property) / `EngineStuck` /
  `GpuBusy` (with `retry_after`), nine exception classes. They inherit only builtins (RuntimeError / Exception /
  ValueError) or one another — zero imports, zero server globals; every raise / except site keeps its original name
  through a try/except double-path import (all 9 classes' references live inside server.py, no cross-file or textual-
  capture-source fallout). The AST out-deps=0 scan confirms this is the purest, most cohesive zero-dependency family
  right now.
  - *Blast radius:* no textual-regex capture source was involved; `test_pure_modules.py` gains its 16th module
  `serve/exceptions` with one test (EngineSilent<EngineDied fatal inheritance + a three-bases-are-distinct
  ValueError-vs-RuntimeError differential guarding against a mis-wired base move + SessionRefused kind->status mapping
  (storage 507 / invalid 400 / memory 503 / unknown -> io 500) + the published flag + GpuBusy's retry_after load and
  None default), with a load-bearing differential. `docs/backend-modularization(.en).md` gains a 16th row (chain step
  5); backend-modularization / the test_pure_modules docstring / run_tests stay in lockstep at 16 modules.

## [0.1.1] - 2026-11-25

### Changed / 变更

- **app_utils 纯函数抽离链（阶段性）** — 按「零 DOM、零 app.js 模块全局、无 mutation」纪律，从单体 `app.js` 持续摘取内聚纯叶子移入 `app_utils.js`。本轮 spark 族：`sparkIsExecuted`（判定便签是否已执行：`executedAt` 已设或 `status==done`）+ `sparkTimeCompare`（时间模式排序比较器：未执行置顶、新建在上，已执行置底、最近执行在上）整搬（commit `8d8a27d`），二者同族彼此依赖、对外零依赖；前序已固化 `buildCtxArr`+`renderMsgForCompact`、`mdKindOf`+`mdImageTag`+`MD_EXT_*` 等纯叶子。
  - **连带面**：5 个 jsdom boot 类回归 harness（`test_spark_sort` / `test_spark_edit_imgdrag` / `test_spark_group_kbd` / `test_spark_thumb_delete` / `test_spark_image_only_save`）的 `appCode` 读源改为先拼 `app_utils.js` 再拼 `app.js`，确保 boot 作用域能解析已搬离的符号（`test_app_utils_contract.mjs` EXPORTS 双向锁同步扩面）。

  *app_utils pure-function extraction chain (milestone):* by the discipline of *no DOM, no other app.js module globals, no mutation*, cohesive pure leaves are steadily lifted from the monolithic `app.js` into `app_utils.js`. This round the spark family: `sparkIsExecuted` (a note has run when `executedAt` is set or `status==done`) + `sparkTimeCompare` (the time-mode sort comparator: unexecuted on top / newest-created first, executed below / most-recently-executed first) moved whole (commit `8d8a27d`); the two depend only on each other and on nothing else. Earlier in the chain, `buildCtxArr`+`renderMsgForCompact` and `mdKindOf`+`mdImageTag`+`MD_EXT_*` were already extracted.
  - *Blast radius:* 5 jsdom boot-style regression harnesses (`test_spark_sort` / `test_spark_edit_imgdrag` / `test_spark_group_kbd` / `test_spark_thumb_delete` / `test_spark_image_only_save`) now prepend `app_utils.js` before `app.js` in their `appCode` read so the boot scope can resolve the extracted symbols (`test_app_utils_contract.mjs` EXPORTS double-lock extended in step).
- **`serve/tokenizer.py` 抽离（后端模块化第一步）** — 把 serve/server.py（7,290 行单体）里彼此零耦合的
  「增量解码 + 停止串」一族整搬进新模块 `serve/tokenizer.py`：`ByteTokenizer`（测试用字节分词替身：每
  UTF-8 字节一个 id、special 为 id≥256）、`Detokenizer`（增量解码，跨 token 拆分的多字节字符挂起至完整）、
  `stop_strings` + `OPENAI_MAX_STOP`（解析 OpenAI `stop` / Anthropic `stop_sequences`，越限/错型抛 400）、
  `StopMatcher`（在首个停止串处截断，挂住可能开启停止串的尾部）。仅依赖 stdlib codecs、无 server 全局。
  调用点（构造 / `stop_strings`）保持原名经 try/except import 兜回。
  - **连带面**：`test_pure_modules.py`（纯模块行为锁文件）新增第 12 个模块 `serve/tokenizer` 的三个测试
  （字节往返 / 增量解码挂起 / stop 上限与错型 400 + StopMatcher 挂尾），均带 load-bearing 差分。

  *`serve/tokenizer.py` extraction (first back-end modularization step):* the mutually decoupled
  *incremental-decode + stop-string* family is lifted whole out of the 7,290-line `serve/server.py` monolith into
  a new module `serve/tokenizer.py`: `ByteTokenizer` (a test stand-in tokenizer: one id per UTF-8 byte, specials
  as ids >= 256), `Detokenizer` (incremental decode; a multi-byte character split across tokens is held until
  complete), `stop_strings` + `OPENAI_MAX_STOP` (parse OpenAI `stop` / Anthropic `stop_sequences`; over-cap /
  wrong-type raise a 400) and `StopMatcher` (cut at the first stop string, holding back a tail that could still
  start one). Depends on stdlib `codecs` only, no server globals. Call sites keep their original names via a
  try/except import.
  - *Blast radius:* `test_pure_modules.py` gains its 12th module `serve/tokenizer` with three tests (byte
  round-trip / incremental hold / stop cap-and-type 400 + StopMatcher hold-tail), each with a load-bearing
  differential.
- **`serve/approval.py` 抽离（后端模块化第二步）** — 延续 tokenizer 抽离链，把 serve/server.py 里彼此零耦合的
  「工具审批策略」一族整搬进新模块 `serve/approval.py`：`_DESTRUCTIVE_SHELL` / `_DESTRUCTIVE_SYMBOLS`（破坏性
  shell 命令的两组正则：词边界式 rm -rf 与分隔符锚定式 `> /dev/sda`/fork 炸弹）、`_APPROVAL_TOOLS`（六个 registry
  写操作的 frozenset）、`_needs_approval` / `_auto_deny` / `_approval_desc` 三个纯谓词。仅依赖 stdlib json + re、无
  server 全局（AST out-deps 扫描坐实 free names 仅 json/re + 参数名）。`_PERM_TIERS`（tier 列表，run_with_mcp 用）
  留下。调用点保持原名经 try/except import 兜回。
  - **连带面**：`tests/test_registry_server.py` 的 approval.yaml↔frozenset 文本对账，抓取源由 serve/server.py
  改到 serve/approval.py（load-bearing，docstring 同步更新）；`test_pure_modules.py` 加第 13 个纯模块
  `serve/approval`（三测试：六写操作 gate / 破坏性 shell deny + 词边界 vs 分隔符两组正则 / desc 320 字截断，
  均带 load-bearing 差分）。

  *`serve/approval.py` extraction (second back-end modularization step):* continuing the tokenizer chain, the
  mutually decoupled *tool-approval policy* family is lifted whole out of `serve/server.py` into a new module
  `serve/approval.py`: `_DESTRUCTIVE_SHELL` / `_DESTRUCTIVE_SYMBOLS` (the two destructive-shell regexes — word-
  boundary `rm -rf` and separator-anchored `> /dev/sda` / fork-bomb forms), `_APPROVAL_TOOLS` (the frozenset of the
  six registry mutations), and the three pure predicates `_needs_approval` / `_auto_deny` / `_approval_desc`.
  Depends on stdlib `json` + `re` only, no server globals (AST out-deps scan: free names are json/re + parameters).
  `_PERM_TIERS` (the tier tuple, used by run_with_mcp) stays. Call sites keep their original names via a try/except
  import.
  - *Blast radius:* `tests/test_registry_server.py`'s approval.yaml↔frozenset textual lockstep now reads its
  capture source from serve/approval.py instead of serve/server.py (load-bearing; docstring updated in step), and
  `test_pure_modules.py` gains its 13th module `serve/approval` with three tests (six-mutation gate / destructive-
  shell deny covering both the word-boundary and separator-anchored regex sets / desc 320-char cap), each with a
  load-bearing differential.

- **`serve/conv_cache.py` 抽离（后端模块化第三步）** — 延续 tokenizer→approval 抽离链，把 serve/server.py 里彼此
  零耦合的「会话缓存日志读取」一族整搬进新模块 `serve/conv_cache.py`：`ConvCacheLog`（解析引擎 stderr 里
  `conversation cache: parked/restored ...` 行、维护 parked/bytes/evictions/parks/restores 累计态的日志读取器，
  只读 stdlib os/re/time）+ `conversation_cache_view`（由入参 info/hist/totals/parked 组装 Monitor「会话缓存」卡片
  dict，零外部依赖）。AST out-deps 扫描坐实 free names 仅 os/re/time + 参数名、无 server 全局；调用点（构造 +
  Monitor 卡片）保持原名经 try/except import 兜回。
  - **连带面**：无文本正则抓取源牵连（引用仅 server.py 两处调用点）；`test_pure_modules.py` 加第 14 个纯模块
  `serve/conv_cache`（二测试：view 卡片的 int>0 opt-in 门 + totals/parked 拼装 + 停用边界 / 日志解析的 park vs
  skip vs restore 计数 + dropped-superseded 仅改 parked + evictions），均带 load-bearing 差分。

  *`serve/conv_cache.py` extraction (third back-end modularization step):* continuing the tokenizer→approval chain,
  the mutually decoupled *conversation-cache log reader* family is lifted whole out of `serve/server.py` into a new
  module `serve/conv_cache.py`: `ConvCacheLog` (parses the engine's `conversation cache: parked/restored ...`
  stderr lines into running parked/bytes/evictions/parks/restores state; stdlib os/re/time only) +
  `conversation_cache_view` (assembles the Monitor conversation-cache card dict purely from its arguments
  info/hist/totals/parked, zero external deps). The AST out-deps scan confirms the free names are os/re/time +
  parameters, no server globals; call sites keep their original names via a try/except import.
  - *Blast radius:* no textual-regex capture source was involved (only two call sites in server.py);
  `test_pure_modules.py` gains its 14th module `serve/conv_cache` with two tests (the view card's int>0 opt-in gate
  + totals/parked splat + disabled boundaries / log-parse park-vs-skip-vs-restore counting + dropped-superseded
  only touching parked + evictions), each with a load-bearing differential.
- **`serve/engine_diag.py` 抽离（后端模块化第四步）** — 续抽链第四族：把 serve/server.py 里彼此零耦合的「引擎
  退出状态/启动日志诊断」一族整搬进新模块 `serve/engine_diag.py`：`start_failure_hint`（MTP draft-head 未塞进
  VRAM 时从引擎自身 `strata mtp:` 行给建议，否则用文字版提示）+ `engine_exit_words`（进程退出状态译成词：POSIX
  信号 / Windows NTSTATUS）+ `engine_crashed`（判定引擎是否被系统终结＝崩溃而非自行退出）+ `start_log_marks`
  （日志里命中的 GPU-runtime 失败标记）四个纯函数，连同其读取的 `DRAFT_HEAD_FAIL` / `DRAFT_HEAD_HINT` /
  `_WIN_CRASH` / `TRANSIENT_START_MARKS` 四常量一并搬出。AST out-deps 扫描坐实 free names 仅 stdlib os/signal +
  这些族内常量、无 server 全局；调用点保持原名经 try/except import 兜回。`cpu_isa_words` / `start_exit_note` /
  `START_RETRIES` / `transient_start_failure`（启动重试与 CPU 指令集探测＝异质职责）留在 server.py（后者读
  `TRANSIENT_START_MARKS` 经 import 兜回）。
  - **连带面**：无文本正则抓取源牵连（server.py 内多处调用点 + transient_start_failure 读常量均经 import 兜回）；
  `test_pure_modules.py` 加第 15 个纯模块 `serve/engine_diag`（二测试：exit_words 的表内 vs 段内未列 vs 普通退出码
  三路差分 + crashed 的 NTSTATUS 真/普通退出假/None 假 / start_log_marks 仅返回命中项 + start_failure_hint 非
  draft-head 短语返空、命中则拼出 mtp 建议），均带 load-bearing 差分。

  *`serve/engine_diag.py` extraction (fourth back-end modularization step):* the fourth chain family — the mutually
  decoupled *engine exit-status / start-log diagnostics* family is lifted whole out of `serve/server.py` into a new
  module `serve/engine_diag.py`: `start_failure_hint` (MTP draft-head-did-not-fit advice from the engine's own
  `strata mtp:` lines, else the advice in words) + `engine_exit_words` (a process exit status rendered in words:
  POSIX signal / Windows NTSTATUS) + `engine_crashed` (True when the system ended the engine — a crash, not a clean
  exit) + `start_log_marks` (which GPU-runtime failure texts the log holds), four pure functions lifted together
  with the four constants they read (`DRAFT_HEAD_FAIL` / `DRAFT_HEAD_HINT` / `_WIN_CRASH` / `TRANSIENT_START_MARKS`).
  The AST out-deps scan confirms the free names are stdlib os/signal + these in-family constants, no server globals;
  call sites keep their original names via a try/except import. `cpu_isa_words` / `start_exit_note` / `START_RETRIES` /
  `transient_start_failure` (start-retry + CPU-instruction-set probe, a heterogeneous responsibility) stay in
  server.py (the last one reads `TRANSIENT_START_MARKS` through the import shim).
  - *Blast radius:* no textual-regex capture source was involved (several call sites in server.py +
  transient_start_failure reading the constant, all through the import shim); `test_pure_modules.py` gains its 15th
  module `serve/engine_diag` with two tests (exit_words' in-table vs in-range-not-listed vs plain-exit-code
  three-way differential + crashed's NTSTATUS-true / plain-exit-false / None-false / start_log_marks returning only
  matched marks + start_failure_hint returning empty off the draft-head phrase and building the mtp advice on a hit),
  each with a load-bearing differential.

### Fixed / 修复

- **侧边栏「所有标签页突然全部隐藏」bug** — 把便签推送到对话（或任意触发采样保存的操作）后，左侧任务栏会在【每个】标签页一起变隐藏、所有显隐开关显示为关，只有点「恢复默认」才救回（commit `a75ab84`）：
  - **根因**：采样抽屉「应用」按钮（`s-apply`）用对象字面量**整体重建 `settings`，但字面量漏了 `sidebarTabs` 字段** → 运行期内存里的 `settings.sidebarTabs` 变成 `undefined`。`sidebarVisApply` 旧写法读 `settings.sidebarTabs || []` 退化成空数组 → body 在每个标签页都被加 `no-sidebar`，侧边栏全关。持久化的独立键 `strata.sidebar.tabs` 本身没坏，所以刷新/恢复默认可临时救回，但运行期一直卡在隐藏态。复现路径：便签推送 → `executeSpark` 调 `showTab("chat")` → `sidebarVisApply` 读到被抹掉的字段。
  - **修复**：`sidebarVisApply` / `renderSidebarSettings` 改经新 helper `sidebarShowList()` **直接读权威独立键 `strata.sidebar.tabs`**（缺失才回退内存字段、再回退空列表），契合既有「`sidebar.tabs` 才是权威源、`sampling` 键不含 `sidebarTabs`」的解耦设计。任何重建 `settings` 的路径都不再能在运行期抹掉侧边栏。
  - 回归门禁：`tests/test_sidevis_sapply_clobber_jsdom.mjs`（A helper 读权威键 / B 抹掉内存字段后 chat 仍显示侧边栏 / C 单变量差分：key+字段都缺才退化隐藏，证 helper 是 B-1 的真兜回）。

  *Sidebar silently hidden on every tab:* pushing a spark into the chat (or any action that triggers a sampling save) used to hide the left sidebar on EVERY tab at once, with all show-switches reading off — only “Reset to default” would bring it back. Root cause: the sampling drawer’s Apply button rebuilds the whole `settings` object with a literal that omits `sidebarTabs`, so the in-memory `settings.sidebarTabs` went `undefined`; `sidebarVisApply` then read `|| []` → empty → `body.no-sidebar` on every tab. The independent `strata.sidebar.tabs` key itself was intact (hence a reload/Reset recovered it), but the live session stayed hidden. Fix: `sidebarVisApply` / `renderSidebarSettings` now read the authoritative `strata.sidebar.tabs` key via a new `sidebarShowList()` helper (falling back to the field, then empty), matching the existing decoupling design where `sidebar.tabs` is the source of truth and the `sampling` key carries no `sidebarTabs`. Gated by `tests/test_sidevis_sapply_clobber_jsdom.mjs` (load-bearing single-variable differential).

## [0.1.0] - 2026-11-24

### Added / 新增

- **采样设置双层默认值模型（方案A）** — 采样抽屉「重置 / 设为默认值 / 应用」三个按钮的语义重新划分（commit `25fc4c9`）：
  - **设为默认值**：先把当前界面值 `应用`（写入 `sampling` 键、立即生效），再把它固化进新的 `sampling.default` 键——即「重置时会回到的基线」。
  - **重置**：恢复到 `sampling.default`；**若从未设过默认值则回落出厂 `DEFAULTS`**，永不落空。重置只刷新抽屉界面，仍需点「应用」才写盘。
  - **应用**：语义不变（把当前界面值写入 `sampling` 键）。
  - 三按钮的悬浮提示文案已同步更新（中英双语）以反映新语义。
  - 回归门禁：`tests/test_sampling_default_layer_jsdom.mjs`（L1 双写 / L2 取消不写 / L3 有默认回落基线 / L4 无默认回落出厂 / L3-vs-L4 单变量差分 load-bearing / L5 重置只刷界面不落盘）。

  *Sampling drawer two-layer default model (Plan A):* **Set to default** now applies the on-screen values (writes `sampling`, takes effect immediately) and then freezes them into a new `sampling.default` key — the baseline Reset returns to. **Reset** restores `sampling.default`, falling back to factory `DEFAULTS` when none was ever set (never blank); it only updates the form, pressing Apply is still required to persist. **Apply** is unchanged. Tooltips updated in both languages. Gated by `tests/test_sampling_default_layer_jsdom.mjs`.

- **调试页 / 记忆页卡片默认折叠双开关（对称）** — 新增两个设置抽屉开关（commit `e6c3453`）：「调试页卡片默认折叠」`settings.debugFold`（默认开=折叠）与「记忆页卡片默认折叠」`settings.memFold`（默认关=展开）。两者各自只管自己的卡片、互不越界；用户对某张卡的手动展开/折叠仍被记住并优先于开关。回归门禁：`tests/test_card_fold_settings.mjs`（四象限可控 + 单变量差分 load-bearing + 跨隔离 + 用户手动优先）。

  *Debug / memory card default-collapse switches (symmetric):* `settings.debugFold` (default on = collapsed) and `settings.memFold` (default off = expanded), each scoped to its own cards; a per-card manual toggle is remembered and wins over the switch. Gated by `tests/test_card_fold_settings.mjs`.
