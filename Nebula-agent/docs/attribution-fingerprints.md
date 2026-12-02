# NB‑APPLAYER 举证指纹编号台账（原创代码来源按号索源）

> **简体中文** | [English](attribution-fingerprints.en.md)

> 本台账登记星云白泽**原创应用层**代码的「举证指纹编号 ↔ 源文件」对照，便于日后
> 举证「他用了星云白泽的原创代码」时按号索源。每个原创模块顶部有 SPDX 版权头
> （`SPDX‑License‑Identifier: AGPL‑3.0‑only`）+ 一个**不参与任何逻辑**的举证指纹常量，
> 二者成对。`tools/fingerprint_scan.py` 据此核对成对性（本地/CI/回归三处同一真相源）。

## 为什么需要这张表

- 开源代码对方可删掉版权头后重编译——**运行时锁定是误区**，唯一可信的是「这段代码是我
  原创的」这一事实本身，靠 SPDX 头 + 独特指纹常量作**文本锚**举证。
- 指纹常量刻意**不参与逻辑**：删掉它程序行为不变，所以它不是功能依赖，纯作归属锚点；
  也正因如此，它能作为「原作者独有、复刻者容易漏」的特征串。
- 台账是「按号索源」的人类可读索引：给一个编号，立刻定位到对应源文件。

## ⚠ 本表编号书写约定（防自扫污染）

扫描器 `fingerprint_scan.py` 会扫**所有被 git 跟踪的文件**。若本台账正文出现
**连续的精确标记串**，本文件会被扫进「含指纹」集合、却不配套 SPDX 头，从而被误判为
「有指纹无 SPDX」孤儿。因此下表编号一律拆成「前缀 + 后缀」两列书写，前缀里的连字符
在非表格处用非断行连字符（‑）断开。表格里「后缀」列才是真实编号后缀（源码里前缀与后缀
连写）。

## 编号表

| 前缀 | 后缀（编号） | 源文件 | 类别 |
|---|---|---|---|
| NB‑APPLAYER‑2026‑ | gateway | `Nebula-agent/runtime/http_server.py` | 运行时 |
| NB‑APPLAYER‑2026‑ | approval | `Nebula-agent/serve/approval.py` | 服务 |
| NB‑APPLAYER‑2026‑ | boot_diagnose | `Nebula-agent/serve/boot_diagnose.py` | 服务 |
| NB‑APPLAYER‑2026‑ | conv_cache | `Nebula-agent/serve/conv_cache.py` | 服务 |
| NB‑APPLAYER‑2026‑ | engine_diag | `Nebula-agent/serve/engine_diag.py` | 服务 |
| NB‑APPLAYER‑2026‑ | engine_stall | `Nebula-agent/serve/engine_stall.py` | 服务 |
| NB‑APPLAYER‑2026‑ | env_probe | `Nebula-agent/serve/env_probe.py` | 服务 |
| NB‑APPLAYER‑2026‑ | exceptions | `Nebula-agent/serve/exceptions.py` | 服务 |
| NB‑APPLAYER‑2026‑ | gpu_config | `Nebula-agent/serve/gpu_config.py` | 服务 |
| NB‑APPLAYER‑2026‑ | gpu_score | `Nebula-agent/serve/gpu_score.py` | 服务 |
| NB‑APPLAYER‑2026‑ | model_forward | `Nebula-agent/serve/model_forward.py` | 服务 |
| NB‑APPLAYER‑2026‑ | model_registry | `Nebula-agent/serve/model_registry.py` | 服务 |
| NB‑APPLAYER‑2026‑ | net_gate | `Nebula-agent/serve/net_gate.py` | 服务 |
| NB‑APPLAYER‑2026‑ | pathlocate | `Nebula-agent/serve/path_locate.py` | 服务 |
| NB‑APPLAYER‑2026‑ | ram_guard | `Nebula-agent/serve/ram_guard.py` | 服务 |
| NB‑APPLAYER‑2026‑ | req_args | `Nebula-agent/serve/req_args.py` | 服务 |
| NB‑APPLAYER‑2026‑ | req_stats | `Nebula-agent/serve/req_stats.py` | 服务 |
| NB‑APPLAYER‑2026‑ | runconfig | `Nebula-agent/serve/runconfig.py` | 服务 |
| NB‑APPLAYER‑2026‑ | server | `Nebula-agent/serve/server.py` | 服务 |
| NB‑APPLAYER‑2026‑ | tokenizer | `Nebula-agent/serve/tokenizer.py` | 服务 |
| NB‑APPLAYER‑2026‑ | webapp | `Nebula-agent/serve/web/app.js` | 前端 |
| NB‑APPLAYER‑2026‑ | wire_codec | `Nebula-agent/serve/wire_codec.py` | 服务 |
| NB‑APPLAYER‑2026‑ | workspace_fs | `Nebula-agent/serve/workspace_fs.py` | 服务 |
| NB‑APPLAYER‑2026‑ | memory | `Nebula-agent/servers/memory_server.py` | 服务 |

## 测试与工具锚（非业务模块，成对约定下特别说明）

| 前缀 | 后缀 | 文件 | 说明 |
|---|---|---|---|
| NB‑APPLAYER‑2026‑ | FS01 | `Nebula-agent/tests/test_fingerprint_scan.py` | 门禁判据差分测试，自带 SPDX+指纹常量成对（守 item3 约定），被扫描自身时算「成对」不误判孤儿 |

> 说明：扫描器 `tools/fingerprint_scan.py` **自身**含 SPDX 头，但扫描时会**排除自身**
> （自污染铁律），故不进「含指纹」集合；它也没有指纹常量，因此不计入上表成对统计。
> `LICENSE` 许可证本体只含 SPDX 字段、不放指纹常量，走白名单豁免。

## 计数核对（实测，勿凭记忆）

- 含 SPDX 标识符的**原创代码模块**（不含 LICENSE、不含台账本身）：与上表业务模块数一致。
- 含指纹常量的原创模块 + 测试锚：与上表条目一致，**全部成对**，意外孤儿 0、不成对 0。
- 跑 `python tools/fingerprint_scan.py`（本地）核对；CI 见 `.github/workflows/fingerprint-scan.yml`。

## 相关代码 / 测试 / 门禁

- `Nebula-agent/tools/fingerprint_scan.py` — 只读盘点（纯 stdlib，扫 git 跟踪文件，排除自身，中文路径 utf-8 回退 gbk）
- `Nebula-agent/tests/test_fingerprint_scan.py` — 判据差分锁（run_checks 纯函数 + 单变量差分 + 真实仓库自举），三处复用同一真相源
- `.github/workflows/fingerprint-scan.yml` — push 时跑判据锁（与 secret-scan.yml / cla-gate.yml 同族）
- `Nebula-agent/tools/run_tests.py` — 全套回归登记该测试（紧挨同族 secret_scan）
