> **简体中文** | [English](context-subtraction-cremator.en.md)

# 上下文减法：CREMATOR 风格三层（去重 / 封存 / 可逆账本）

> 适用：星云前端 `serve/web/app.js` 发往上请求的 message 组装链路（`apiMessages` → `assistantMessages`）。
> 状态：三层均已落地并有 jsdom / 后端门禁锁定（见文末门禁矩阵）。

## 1. 动机：为什么需要"减法"

星云的自动压缩在长会话里有个反复出现的痛点：**压缩之后上下文占用仍下不来**——
固定开销里很大一块是 *工具结果*（tool result）的重复与冗余，而非对话文本本身。

参考对象 [Agent-Memory-CREMATOR](https://github.com/zman406986/Agent-Memory-CREMATOR)
（一个 TypeScript 库）给出了一条与我们"让模型总结历史"不同的路线：

| CREMATOR 机制 | 源码事实 | 作用 |
|---|---|---|
| **只删不摘要** | 全文不出现 "summarize"，它反对让模型总结自己的历史 | 摘要有损且会吞掉 recall id |
| **确定性证明** | 代码"证明"某段历史已死（过期/被取代），**从不判断有用性** | 删得干净、可证伪 |
| **封存 Seal** | 一个全 miss 的失败搜索 episode 关闭后追加一条 negative fact | 把徒劳搜索压成一行负事实 |
| **rewind+append，绝不 edit** | 被删内容退场后逐字保留其余、每个删除追加一行 receipt | 省 prompt cache |

星云是 JS 前端，整包移植成本极高（要 result 拦截 / 历史改写 / at-rest hook 四个 harness seam）。
因此我们**取其思想、用纯前端纯函数在 `messages`/wire 数组上做**——零 LLM 成本、可离线实测。

## 2. 三层设计

### 第 1 级 · 重复工具结果去重（`dedupeIdenticalToolResults`）

* **判据（确定性，非启发）**：同一 assistant 回合登记的 `tool_calls` 里，
  `function.name + arguments` 构成的 key **完全相同**、且两次返回的 body **逐字节相同** →
  后出现的那份是冗余，折叠其 content，**首份原文逐字保留**。
* **折叠而非删除**：tool *消息* 永不删除（`tool_call_id ↔ assistant.tool_calls` 配对不破），
  只把后出现副本的 content 换成一行 receipt。
* **同参不同字节不算重复**：body 变了就重新锚定（"读同一文件但内容已变"必须保留）。
* **低于阈值不折**：body 短于 `settings.dedupeBar`（默认 384B，对齐 CREMATOR）折不出收益。

### 第 2 级 · 失败搜索封存（`sealFruitlessSearches`）

* **episode 判定**：**连续 ≥ 2 次** 同类 0 命中的 search / recall / grep 结果构成一次徒劳搜索。
* **折中间、留首末**：首条与末条原文保留（模型仍看得见"在那儿开搜、也在那儿以落空收尾"），
  中间的徒劳结果折成一行 `0 hits` 负事实。
* **0 命中判据据实**：匹配 MCP server **真实 ASCII 文案**（websearch `no results`、
  memory `nothing found`/`no chunks for`/`no match`、fs grep 空/`not found:`），
  按 **工具名**（`sealSearchLikeName`：search|recall|grep|find|glob|lookup）过滤——
  一个恰好回 "no results" 的 shell 不会被误封；按 **长度**（>240B 视为真命中）兜底。

### 第 3 级 · 可逆账本（`/api/ledger` + `parkFoldLedger` + 还原面板）

折叠发生在**发往上请求的 wire 组装层**，本地 `t.result` 原文始终还在。账本的真实价值是把
「被折叠 / 未来会被压缩归档抹掉」的**原文按稳定 id 持久化备查**：

* **id = `ledgerKey(body)`**：对**原文**（非 `tool_call_id`，后者每次请求都重新 mint）做 8 位
  FNV-1a 十六进制散列。同一 body 的两次折叠塌缩成同一条记录，账本保持追加轻量。
* **append-only**：`data/recall-ledger.jsonl` 一行一记录；一次 fold 永不重写或丢弃更早记录（可逆性不变式）。
* **producer**：`apiMessages` 给 dedup/seal 各传一个**可选 sink**（向后兼容：不传时折叠行为完全不变，
  仅额外顺带把原文 park 一份）；`parkFoldLedger` fire-and-forget POST，**按唯一 id 去重**、
  永不抛错/阻塞真实对话请求（离线或无路由时折叠照常发生、仅账本滞后）。
* **consumer**：设置抽屉里的「折叠账本」面板（仿冷归档管理面板）：按新→旧列出记录，
  每行「查看原文」展开 verbatim body（GET `?id=` tail-wins）、「复制原文」把折叠前结果送回剪贴板
  （reversibility 的可粘贴回灌入口）。

## 3. 关键不变式

| 不变式 | 保证 |
|---|---|
| **纯函数在 wire 层** | 三层都是 `messages`→wire 数组上的纯变换，不改本地会话态 |
| **tool 消息永不删** | `tool_call_id ↔ tool_calls` 配对不破，折叠只换 content 文本 |
| **prompt-cache 前缀不动** | 前缀 `[0, cut)` 逐字保留，前缀哈希仍命中 |
| **一个总开关** | `settings.dedupeOn=false` 时三层全部失效、历史完全不动 |
| **向后兼容** | dedup/seal 的 `sink` 参数可选；单参调用折叠行为与改动前逐字节一致 |
| **receipt 嵌 id** | 折叠行里带 `ledger#<hex>`，把被折的回合指回它的账本记录 |

## 4. 配置面

| 项 | 落点 | 说明 |
|---|---|---|
| `settings.dedupeOn` | 设置抽屉开关（默认开） | 三层减法总开关，关=历史不动 |
| `settings.dedupeBar` | 设置抽屉数值框（默认 384，对齐 CREMATOR） | 仅作用于 layer-1 折叠阈值 |
| `settings.staleBar` | 设置抽屉数值框（默认 1024，域 256–8192） | 仅作用于 layer-4 消陈的字节阈值（见下方选型依据） |
| 账本文件 | `data/recall-ledger.jsonl`（运行时态，gitignore） | 可用 `STRATA_LEDGER` 覆写 |
| 账本端点 | `POST/GET /api/ledger` | POST 存一条按 id；GET `?id=` 取最新、`?n=` tail |

### 阈值选型依据（实测，2026-12）

* `dedupeBar=384`：对齐 CREMATOR 参考实现，是其对“重复工具结果”取的经验值，保持不变。
* `staleBar=1024`：用真实折叠函数生成真实占位文本（190B），在贴近真实的工具结果长度分布上扫描各阈值的净省。
  结论：**净省最高≠最优**。
  - 阈值压到 256 时净省最高（≈98.3%），但多折的全是 <1024B 的高信息密度短结果（命令回显、报错头、代码段），
    每条边际只省百级字节，却白白引入“需回查才能看”的还原摩擦；80B 这类折了甚至是**负净省**（占位 190B > 原文 80B）。
  - `1024` 天然放过所有 <1024B 的短小高价值结果，又已拿到 97.9% 净省（与理论上界仅差 0.4%，而那点差距全来自
    不该折的短结果）。故 1024 是“字节收益 vs 信息损失”双目标下的甜点，调小徒增摩擦、调大漏折 1–8K 的 diff/测试片段。
  - 复测口径：`foldStaleToolResults` 纯函数对真实形态历史开/关对比；占位文本真实长度=190B 是负净省拐点判据。
## 5. 落点清单

* `serve/web/app.js`：`dedupeIdenticalToolResults(out, sink)`、`sealFruitlessSearches(out, sink)`、
  `ledgerKey` / `parkFoldLedger`、`renderLedgerManager`；调用点 `apiMessages` 串两层 + 传 sink + park。
* `runtime/http_server.py`：`LEDGER` 常量、`_ledger_append`/`_ledger_rotate`/`_ledger_find` 助手、
  `_api_ledger` 方法、`/api/ledger` 路由（仿 interrupt-log 三处固定改法）。
* `serve/web/index.html`：折叠账本面板（`#ledger-mgr-refresh` / `#ledger-mgr-hint` / `#ledger-mgr-list`）。
* `serve/web/i18n.js`：`drawer.ledger.*` 中英成对键。

## 6. 门禁矩阵

| 测试 | 锁什么 |
|---|---|
| `tests/test_dedupe_tool_results.mjs` | layer-1：逐字节重复折叠 + 同参不同字节/不同参/低于阈值不折 + 配对 + 接线锁 |
| `tests/test_seal_fruitless.mjs` | layer-2：三连击折中间 / 单条不封 / 命中破链 / 非搜索工具不封 / 幂等 / 接线锁 |
| `tests/test_fold_ledger_jsdom.mjs` | layer-3 producer：sink 收原文+稳定 id / 按 id 去重 POST / 关=无 POST / fire-and-forget 不抛 / 向后兼容 |
| `tests/test_ledger_mgr_jsdom.mjs` | layer-3 consumer：列表新→旧 + 查看展开原文 + 复制入剪贴板 + loadDrawer 挂钩 decoy + 无 inline onclick |
| `tests/test_ledger_endpoint.py` | layer-3 后端：按 id 持久 / tail-wins / append-only（旧 same-id 行仍在盘）/ unknown-id found:false / ?n= 尾序 / 错误分支 |

## 7. 与 CREMATOR 的取舍

* **继承**：只删不摘要、确定性判据、封存负事实、append-only 可逆账本、省 prompt-cache。
* **本地化**：在 JS 前端的 wire 组装层做成纯函数（而非 TS 库的 result 拦截/at-rest hook），
  代价是只能在"发请求时"折叠、不持久改写会话历史——这正是我们把第 3 级账本做成
  **独立持久文件**的原因：把"被折叠原文"的持久性从易失的 wire 层外移到 `data/` 落盘。
* **未采纳**：agent 裁决表（fork 副本发 keep/forget）需 fork 主 transcript 与 cache，前端改造大，暂留作后续候选。

## 相关

* 第 1 级最小切片先行的决策（先做去重、跑通再扩封存与账本）。
* `backup-soft-alert.md`：可恢复性侧的姊妹实践（软告警不阻断）。
