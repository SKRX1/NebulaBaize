# app.js 模块化拆分计划（升级版）

> 升级日期：2026-12-09　决策依据：app.js 实测 13761 行 / 顶层 893 声明（633 函数 + 260 模块级共享状态）；
> index.html 四脚本皆为 classic script（无 type=module）→ 共享同一全局 realm，app_utils.js 已验证「纯函数摘到独立 classic script、调用点不改名」安全可行。

## 核心裁决：按「状态耦合度」分层拆，不按行数/视图硬切

「按视图拆」的直觉会撞上状态耦合最重的一批函数（视图函数读写 messages/settings/流式闭包，多对多）。
正确边界是按「是否依赖模块级共享状态」分三档，耦合越低越先拆。

| 档 | 内容 | 状态耦合 | 目标文件 | 风险 | 接线契约 |
|---|---|---|---|---|---|
| **A 纯叶子** | 压缩预算计算 / 惜字炉三段(省墨·哑火折·回春账)纯函数 / 模型纯判定 | ≈0（输入→输出） | `app_calc.js` | 低 | 复用 app_utils 模式：classic script 在 app.js 前加载、调用点不改名、配契约门禁 |
| **B 单 store 数据层** | spark / promptbook / seedbook / gallery 的 `*Load/*Save/*Toggle` | 只读写单一持久化对象 | `app_data.js` | 中 | store 句柄作参数注入，不裸引用全局 |
| **C 视图/面板/流式** | render(65) / stream / session / drawer / modal | 读写多状态、多对多 | app_chat / app_settings / app_gallery_view … | 高 | 须先把共享状态收进 `window.AppState` namespace + app_core 装配 + jsdom harness 改按序多文件 eval |

## 加载顺序（逐步演进，每阶段都是合法前端）

```
i18n.js → app_utils.js → [app_calc.js] → [app_data.js] → app.js
```

## 三阶段路线

- **阶段一（已完成 · A 强档）**：AST 扫描后坐实「真·零状态耦合（输入→输出）的可 byte-identical 搬的纯叶子仅 3 个」——`estMsgChars` / `modelCompareKey` / `modelSameWeights`，实测净减 app.js **~27 行**（非原估的 1200–1500；压缩预算组 + 惜字炉三函数依赖 `let maxCtx`/`settings` 可变全局，按计划纪律属 B 档留原处）。已搬到 `app_calc.js`，byte-identical 逐字节硬证 + 契约门禁 + 全套回归 ALL GREEN。注：原「不动任何 jsdom 测试的 boot 方式」经实测**证伪**——A 档一搬，boot `app.js` 的测试即 `ReferenceError`，必须给 7 个受影响测试加加载 `app_calc.js`（concat/inject/合并抽源三种 boot 模式）。
- **阶段二（B 档）**：单 store 数据层进 `app_data.js`，store 句柄参数化注入。
- **阶段三（C 档）**：立 AppState namespace + app_core 接线契约后才拆视图；jsdom 190 项 harness 一次性改多文件 boot。

## 阶段一执行结果（2026-12-05，commit 0e6649e / tag v-baseline-2026-12-05-a）

- **真·零状态耦合纯叶子 = 3 个**：`estMsgChars`（压缩预算的字符估算）、`modelCompareKey` + `modelSameWeights`（模型「同权重」判定对，互相引用故必须共址）。实测逐字节 byte-identical：659 / 213 / 303 字节与搬前备份完全相等。
- **被证伪的计划假设**：原「阶段一净减 1200–1500 行 + ≈0 耦合」偏乐观。AST 扫描（跳注释/字符串/模板/正则的花括号平衡定行区间 + 收集体内引用的 top-level 符号）显示：压缩预算组（`compactReqBudgetChars`/`compactChunkMaxTokens`/`computeTailBudgetChars`/`_compactInjectTok`/`autoCompactThreshold`）依赖 `let maxCtx`(L3644)/`let settings`(L1501) 可变全局，惜字炉三函数（`dedupeIdenticalToolResults`/`foldStaleToolResults`/`sealFruitlessSearches`）依赖 settings + 跨函数辅助——均非 byte-identical 可搬，归入 B 档（需参数注入模式）。
- **boot 接线修正（前几轮反复被打断的真因）**：搬走 boot 期被调的纯函数后，凡 inline 拼接 `app_utils.js + app.js` 或 inject index.html script-marker 来 boot 的测试若触到被搬函数即 `ReferenceError`。本轮接线 7 个：`test_model_dot_norm`(合并 app.js+app_calc.js 再抽)、`test_compact_resume_guard`/`test_compact_resume.js`(加 `inject("app_calc.js",...)`)、`test_precondense_loopcap`/`test_inject_positive_jsdom`/`test_compact_fallback_jsdom`/`test_stream_intel.mjs`(拼接串里 app_utils 与 app.js 之间插 app_calc)。
- **接线**：`index.html` 加载序 `i18n → app_utils → app_calc → app`（classic script 共享全局 realm，调用点不改名）。新契约门禁 `test_app_calc_contract.mjs`（加载序锁 + export set + app.js 不重定义 + 共址对 + 3 decoy 证 load-bearing）登记进 `tools/run_tests.py` SUITES。
- **收尾硬证**：全套回归 `REGRESSION: ALL GREEN`（RC=0，含 app_calc 契约门禁）；`node --check` 过；`git numstat == --ignore-cr-at-eol` 零行尾污染。本阶段的真正价值不是减行，而是建起 `app_calc.js` 这个合法、回归全绿、可回滚的 A 档起点。

## 每阶段统一纪律（沿用既有铁律）

1. 改 app.js 前先备份 `app.js.bak-<主题>`。
2. 候选必须经 AST 级扫描：大括号平衡定精确行区间 → 收集体内引用的模块全局名 → external-deps 为空或仅引用待搬集合内成员 才算安全叶子；DOM/运行时态依赖者留原处不强搬。
3. 搬出后与原文做 byte-identical 逐字比对作硬证（等价迁移）。
4. 调用点一律不改名。
5. 新模块加契约门禁（导出集合即真相源，仿 `test_app_utils_contract.mjs`）并登记进 `tools/run_tests.py` SUITES。
6. 收尾：node --check → 对应 jsdom 门禁 → run_tests.py 全套 ALL GREEN → git numstat==--ignore-cr-at-eol 零行尾污染 → commit -F。
7. app.js/app_calc.js 写回统一 CRLF。
