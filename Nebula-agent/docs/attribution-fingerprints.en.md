# NB‑APPLAYER Attribution Fingerprint Ledger (source-lookup by code)

> [简体中文](attribution-fingerprints.md) | **English**

> This ledger records the "attribution-fingerprint code ↔ source file" mapping for
> Nebula Baize's **original application-layer** code, so that provenance claims ("this
> project used Nebula Baize's original code") can be sourced by code later. Every original
> module carries a top-of-file SPDX header (`SPDX‑License‑Identifier: AGPL‑3.0‑only`) plus
> a fingerprint constant that **takes part in no logic**; the two are paired.
> `tools/fingerprint_scan.py` verifies the pairing (one source of truth across local/CI/regression).

## Why this table exists

- Open-source code can have its header stripped and be recompiled by a third party — **runtime
  locking is a misconception**; the only reliable fact is "this code is my original work," attested
  via the SPDX header + a unique fingerprint constant as a **text anchor**.
- The fingerprint constant is deliberately **not part of any logic**: removing it leaves behavior
  unchanged, so it is not a functional dependency but purely an attribution anchor; precisely for
  that reason it works as a feature string that "the original author has, a cloner easily omits."
- The ledger is a human-readable "source-lookup by code" index: give a code, immediately land on the file.

## ⚠ How codes are written in this table (anti self-scan pollution)

The scanner `fingerprint_scan.py` scans **all git-tracked files**. If the exact marker string
appears contiguously in this file's body, this file gets collected into the "has fingerprint" set
without a matching SPDX header, and would be misjudged as a "fingerprint-without-SPDX" orphan.
So every code below is written as a "prefix + suffix" two-column split; outside the tables the
hyphens are written as non-breaking hyphens (‑). The "suffix" column holds the real code suffix
(in source, prefix and suffix are concatenated).

## Code table

| Prefix | Suffix (code) | Source file | Category |
|---|---|---|---|
| NB‑APPLAYER‑2026‑ | gateway | `Nebula-agent/runtime/http_server.py` | runtime |
| NB‑APPLAYER‑2026‑ | approval | `Nebula-agent/serve/approval.py` | serve |
| NB‑APPLAYER‑2026‑ | boot_diagnose | `Nebula-agent/serve/boot_diagnose.py` | serve |
| NB‑APPLAYER‑2026‑ | conv_cache | `Nebula-agent/serve/conv_cache.py` | serve |
| NB‑APPLAYER‑2026‑ | engine_diag | `Nebula-agent/serve/engine_diag.py` | serve |
| NB‑APPLAYER‑2026‑ | engine_stall | `Nebula-agent/serve/engine_stall.py` | serve |
| NB‑APPLAYER‑2026‑ | env_probe | `Nebula-agent/serve/env_probe.py` | serve |
| NB‑APPLAYER‑2026‑ | exceptions | `Nebula-agent/serve/exceptions.py` | serve |
| NB‑APPLAYER‑2026‑ | gpu_config | `Nebula-agent/serve/gpu_config.py` | serve |
| NB‑APPLAYER‑2026‑ | gpu_score | `Nebula-agent/serve/gpu_score.py` | serve |
| NB‑APPLAYER‑2026‑ | model_forward | `Nebula-agent/serve/model_forward.py` | serve |
| NB‑APPLAYER‑2026‑ | model_registry | `Nebula-agent/serve/model_registry.py` | serve |
| NB‑APPLAYER‑2026‑ | net_gate | `Nebula-agent/serve/net_gate.py` | serve |
| NB‑APPLAYER‑2026‑ | pathlocate | `Nebula-agent/serve/path_locate.py` | serve |
| NB‑APPLAYER‑2026‑ | ram_guard | `Nebula-agent/serve/ram_guard.py` | serve |
| NB‑APPLAYER‑2026‑ | req_args | `Nebula-agent/serve/req_args.py` | serve |
| NB‑APPLAYER‑2026‑ | req_stats | `Nebula-agent/serve/req_stats.py` | serve |
| NB‑APPLAYER‑2026‑ | runconfig | `Nebula-agent/serve/runconfig.py` | serve |
| NB‑APPLAYER‑2026‑ | server | `Nebula-agent/serve/server.py` | serve |
| NB‑APPLAYER‑2026‑ | tokenizer | `Nebula-agent/serve/tokenizer.py` | serve |
| NB‑APPLAYER‑2026‑ | webapp | `Nebula-agent/serve/web/app.js` | frontend |
| NB‑APPLAYER‑2026‑ | wire_codec | `Nebula-agent/serve/wire_codec.py` | serve |
| NB‑APPLAYER‑2026‑ | workspace_fs | `Nebula-agent/serve/workspace_fs.py` | serve |
| NB‑APPLAYER‑2026‑ | memory | `Nebula-agent/servers/memory_server.py` | serve |

## Test & tool anchors (non-business modules, called out under the pairing rule)

| Prefix | Suffix | File | Note |
|---|---|---|---|
| NB‑APPLAYER‑2026‑ | FS01 | `Nebula-agent/tests/test_fingerprint_scan.py` | the gate's differential lock; it carries SPDX + its own fingerprint constant so it stays paired when scanned (honors item3) |

> Note: the scanner `tools/fingerprint_scan.py` itself contains an SPDX header, but it **excludes
> itself** when scanning (self-pollution rule), so it is not collected into the "has fingerprint"
> set and has no fingerprint constant, hence is not counted in the pairing statistics above.
> The `LICENSE` body carries only the SPDX field, holds no fingerprint constant, and is whitelisted.

## Count check (measured, not from memory)

- Original **code modules** carrying the SPDX identifier (excluding LICENSE and this ledger): equal to the business-module count in the table above.
- Original modules with a fingerprint constant + the test anchor: equal to the table entries, **all paired**, zero unexpected orphans, zero unpaired.
- Run `python tools/fingerprint_scan.py` (local) to verify; CI is at `.github/workflows/fingerprint-scan.yml`.

## Related code / tests / gates

- `Nebula-agent/tools/fingerprint_scan.py` — read-only ledger (pure stdlib, scans git-tracked files, excludes itself, Chinese paths utf-8 with gbk fallback)
- `Nebula-agent/tests/test_fingerprint_scan.py` — the differential lock (pure run_checks + single-variable differential + real-repo self-boot), one source of truth reused across three places
- `.github/workflows/fingerprint-scan.yml` — runs the differential lock on push (same family as secret-scan.yml / cla-gate.yml)
- `Nebula-agent/tools/run_tests.py` — full regression registers the test (right beside the sibling secret_scan)
