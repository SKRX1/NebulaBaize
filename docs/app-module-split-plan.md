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

- **阶段一（本轮，A 档）**：摘 A 档纯叶子到 `app_calc.js`，净减 app.js ~1200–1500 行，不动任何 jsdom 测试的 boot 方式。
- **阶段二（B 档）**：单 store 数据层进 `app_data.js`，store 句柄参数化注入。
- **阶段三（C 档）**：立 AppState namespace + app_core 接线契约后才拆视图；jsdom 190 项 harness 一次性改多文件 boot。

## 每阶段统一纪律（沿用既有铁律）

1. 改 app.js 前先备份 `app.js.bak-<主题>`。
2. 候选必须经 AST 级扫描：大括号平衡定精确行区间 → 收集体内引用的模块全局名 → external-deps 为空或仅引用待搬集合内成员 才算安全叶子；DOM/运行时态依赖者留原处不强搬。
3. 搬出后与原文做 byte-identical 逐字比对作硬证（等价迁移）。
4. 调用点一律不改名。
5. 新模块加契约门禁（导出集合即真相源，仿 `test_app_utils_contract.mjs`）并登记进 `tools/run_tests.py` SUITES。
6. 收尾：node --check → 对应 jsdom 门禁 → run_tests.py 全套 ALL GREEN → git numstat==--ignore-cr-at-eol 零行尾污染 → commit -F。
7. app.js/app_calc.js 写回统一 CRLF。
