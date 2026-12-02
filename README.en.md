# 星云白泽 · Nebula Baize
[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE) [![Sponsor](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-pink.svg)](https://github.com/sponsors/WSG1988)

> An original **application-layer** agent — gateway, runtime, skills, memory, and web UI —
> **powered by Strata** inference engine.

**Author:** 时空象容

> Language / 语言：[简体中文](README.md)（仓库默认 default） | **English**（对照译）
>
> ℹ️ GitHub renders only the bare-name `README.md` for every visitor and does **not** auto-switch by browser language. This file is the English counterpart reached via the link above; the Chinese default is the linked `README.md`.

---

## Architecture

A one-line picture of "what this repo ships" vs "what it runs on top of":

```
+----------------------------------------------------------------+
|  Nebula Baize / 星云白泽  (THIS repository)                    |   <- original application layer
|  gateway / runtime / skills / scheduler / memory / tools       |      (AGPL-3.0, (c) 2026 时空象容)
|  web frontend (serve/web)                                      |
+----------------------------------------------------------------+
                                |
                 --url (HTTP / OpenAI-compatible)
                                |
                                v
+----------------------------------------------------------------+
|  Strata inference engine  (runtime prerequisite, NOT bundled)  |   <- runtime dep
|  native backend: src / include / metal / sycl / third_party    |      (separately licensed by its authors)
+----------------------------------------------------------------+
```

The arrow `--url` is the *only* link between the two. This repository = the top box only.

### An architectural trade-off: why MCP, rather than an either/or with CLI/API

A common argument is "CLI is cheaper than MCP." 星云白泽's answer: **use all three, each where it's strongest** — MCP is the standard tool layer, the `shell` tool is itself a full CLI channel (git / python / pipes run directly), and external services can hit an API straight. That is exactly the hybrid shape the 2026 reports recommend.

Lay out the shortfalls MCP is often criticized for, then check whether they actually bite here:

| Common concern | Measured in 星云 | Verdict |
|---|---|---|
| Tool schema eats context (e.g. one MCP's 93 tools ≈55K tokens) | the 43 tools advertised to the model ≈ **4.3K tokens**, only **~3.3%** of a 131K window | nothing left to save, not a bottleneck |
| stdio resident-process overhead | change an MCP tool and a panel reload swaps the subprocess — **no gateway restart** | the cost buys live reload + process isolation |
| many servers, tool bloat, unpredictable behavior | 308 regression checks (jsdom gates + Python) + tagged rollback points lock the tool surface | stability is already locked; ripping it out for CLI is net-negative |

In short: **the few context tokens a pure-CLI setup saves don't outweigh losing live reload, ecosystem discovery, and audit-reversible tooling.** 星云 already sits on the optimal hybrid point.

> **Data source**: the numbers above come from a re-runnable probe script, [`Nebula-agent/tools/tool_count_probe.py`](Nebula-agent/tools/tool_count_probe.py) — it boots every MCP server through the gateway's own `Executor` and counts them (43 = 42 MCP tools + 1 synthetic `recall_tool_log`); the token figure is a mixed-encoding estimate. **The tool count floats up or down as the registry changes** — run the script once to refresh the snapshot.

---

## What this is

星云白泽 (Nebula Baize) is the **original application layer** of this project: the agent gateway,
runtime, skills, scheduling, memory subsystem, tools, and the web frontend. This code was authored
for Nebula Baize and is what this repository ships.

It is **not** the inference engine. At runtime it connects to a separately-installed
**Strata** engine over a network endpoint (`--url http://127.0.0.1:8080/v1`). The Strata engine
and its native backend are **not bundled** in this release — they are a runtime prerequisite you
supply yourself.

## Features

A local-first agent you run entirely on your own machine, with the model of your choice:

- **Local-first gateway + agent loop.** An OpenAI-compatible gateway (`runtime/`) runs the full
  tool-calling agent loop locally. Your files, commands, and conversations stay on your machine.
- **Works with any model.** Point it at the local **Strata** engine (incl. vision), or any
  OpenAI-compatible cloud endpoint you add from the web UI (keys stay local and never reach the
  remote — see [Model API-key hosting](#security-model-api-keys-never-reach-the-remote) — applied
  live without a restart). Cloud models get the same local tools as long as they support function-calling.
- **~39 local tools over MCP.** File, shell, browser, web search, scheduling, memory, skill
  registry, and more — all executed locally, not in a cloud sandbox.
- **A web UI, no framework.** The frontend (`serve/web/`) is plain HTML/JS with no external
  network dependencies; served straight from the gateway at `http://127.0.0.1:8099`.
- **Skills & self-extending tooling.** Add MCP servers / skills and let the agent propose new
  ones; everything is registered, audited, and reversible.
- **Memory that compounds.** The more you use it, the better it fits your workflow — see
  [How it gets smarter with use](#how-it-gets-smarter-with-use) below, and the
  [full memory & experience guide](docs/MEMORY-GUIDE.en.md) for the mechanism.
- **Self-healing launcher.** One double-click starts a gateway watchdog that keeps port 8099 up
  (crash-restart loop) and never forces an inference engine you may not need.
- **Reproducible & auditable.** A full regression suite (jsdom gates + Python tests) guards both
  frontend and backend; deletions go to the OS recycle bin, and rolling git bundles back up the
  whole repo at tagged rollback points.

## Security: model API keys never reach the remote

External cloud models (DeepSeek, OpenAI, ...) need an API key. `models.json` is pushed to the remote
repo, so it **never holds a plaintext key** — it stores a *path* to a gitignored file instead:

```jsonc
{
  "id": "deepseek-flash",
  "kind": "custom",
  "base_url": "https://api.deepseek.com",
  "model": "deepseek-flash",
  "api_key_file": "../.Nebula-secrets/deepseek-flash.key",   // just a path; the secret lives elsewhere
  "context_window": 1024000
}
```

The secret itself sits in a single gitignored line: `Nebula-agent/.Nebula-secrets/deepseek-flash.key`.
The backend `serve/model_registry.py` reads that file into memory at `load()` and fills `api_key` for
the gateway to forward; the frontend only ever sees `api_key_set: true` and never displays the plaintext.

- **Your key never enters git and never reaches the remote.**
- **Someone who clones the source:** the file is absent, the key resolves to empty, so they just paste
  their own key in the model editor in the web UI (or create a matching file under `.Nebula-secrets/`) —
  no edit to `models.json` required.
- Adding a key for a new model: type it once in the editor and save, or point an `api_key_file` at your
  own `.Nebula-secrets/<id>.key`.

> `tests/test_secret_scan.py` + `tools/secret_scan.py` scan every git-tracked file on each commit/CI and
> flag red on any plaintext token (`sk-…`, `ghp_…`, real credential shapes) — baking "keys never in git"
> into a machine-enforced gate.

## Getting started

1. **Clone, then bootstrap the venv once** (a fresh clone has no `.venv`, so the launchers
   fail until this runs): `setup.bat` on Windows, or `bash setup.sh` on Linux/macOS.
   It creates `.venv`, installs the pinned deps (pillow/psutil/PySocks), rewrites config,
   and verifies all servers + the gateway import.
2. Install and run a **Strata** engine (the runtime prerequisite), serving an OpenAI-compatible
   endpoint, e.g. `http://127.0.0.1:8080/v1`.
   If you have not installed Strata yet, head to the [official Strata repository](https://github.com/Niko1221/Strata) to download and install the engine, and have the matching model (a GGUF pack) ready, then come back to wire it up.
3. Point this app layer at it via `--url` / model / port: **on Windows** edit `run_standalone.bat`;
   **on Linux/macOS do not edit the `.bat`** — pass environment variables instead (no file edit):
   `UPSTREAM_URL=... MODEL=... PORT=... bash Nebula-agent/run_standalone.sh`.
4. Start it: `星云白泽.bat` (Windows) double-clicks a watchdog that brings up the gateway on demand;
   or run `run_standalone.bat` / `run_standalone.sh` directly under `Nebula-agent/`. Open the local
   frontend (default http://127.0.0.1:8099).

### Starting on Linux / macOS

The steps above apply on Linux and macOS too — the POSIX launchers ship in the repo
(`run_standalone.sh` / `gw_watchdog.sh` / `星云白泽.sh`, each a one-to-one counterpart of its Windows
`.bat`). Swap step 4 for whichever of these you prefer:

- **One-shot watchdog (recommended, the equivalent of double-clicking `星云白泽.bat` on Windows):**
  from the repo root run `bash 星云白泽.sh`. It only brings up the gateway watchdog `gw_watchdog.sh`,
  which in turn auto-launches `run_standalone.sh` (with its crash-restart loop) whenever 8099 is down;
  the launcher then exits and does not hold the terminal.
- **Run in the foreground:** `bash Nebula-agent/run_standalone.sh`. Runs the gateway directly with the
  same crash-restart loop; Ctrl-C, or create `.gw_stop.flag` under `Nebula-agent/`, soft-stops that loop.
- **Point at a custom upstream:** the script reads environment variables — pass them as needed (same as
  step 3): `UPSTREAM_URL=http://127.0.0.1:8080/v1 MODEL=strata PORT=8099 bash Nebula-agent/run_standalone.sh`.
  Add `API_KEY=sk-...` for a cloud endpoint; set `AGENT_MODE=0` for a transparent-proxy-only mode.

The only prerequisite is step 1's `bash setup.sh`, which creates the `.venv` (the venv interpreter lives
at `.venv/bin/python`, which the launchers find automatically). Once it is up, open `http://127.0.0.1:8099`
in a browser.

### Prerequisites

- **Python 3.14 (latest patch recommended; 3.10 minimum)** — required. On Windows `setup.bat`
  first probes for an existing usable Python (`py -3` / `where python` / install-dir scan);
  **if it finds ≥3.10 it does not download or install** — only when none is available does it
  silently fetch and install Python 3.14. On Linux/macOS supply your own Python 3.14.
- **Node.js** — *not needed to run this app layer*; it is only required to run the JS test
  suites (jsdom gates / Playwright e2e). Nebula Baize itself is pure Python, no Node dependency.
- **Image generation** — done by an **external `sd-cli` executable** invoked via `subprocess`.
  It is **not a Python package and not in `requirements.txt`**; bring your own Stable-Diffusion CLI
  to use image features.
- **Python dependencies** — see `Nebula-agent/requirements.txt`: hard runtime deps are only
  `pillow / psutil / PySocks` (all pre-built wheels, no local compiler needed).
  `PyYAML / send2trash / strata_tokenizer` are optional and degrade gracefully via `try` /
  `find_spec`, so they are deliberately left out of requirements.
- **Browser (for the front end)** - needs a browser with **full modern HTML / CSS / JS** support: the front end leans heavily on CSS custom properties, `fetch` + SSE streaming, `async/await`, contenteditable rich input and newer selectors like `:has()`. **Prefer the latest Microsoft Edge or Google Chrome** (Chromium/Blink). The Alibaba-family domestic browsers (Quark, UC, ...) are also Chromium/Blink shells, so they should work in principle, but their engines are often older and heavily modified, so a missing newer feature (e.g. `:has()` needs Chromium 105+) or intercepted popups / fullscreen can limit parts of the UI - **usable but not the first choice**; switch to Edge/Chrome if anything misbehaves.

## How it gets smarter with use

星云白泽 keeps a **memory you own and can audit** — it is not hidden inside a model's weights.
Each conversation can deposit reusable knowledge into three separate, user-gated libraries that are
injected into future turns, so the agent progressively learns your file layout, build commands,
naming rules, and known pitfalls:

- **Rules** — stable operating conventions you confirm (directory layout, build/deploy commands,
  approval model, recurring gotchas).
- **Knowledge** — confirmed facts, API quirks, environment conclusions (toolchain behavior, versions).
- **Experience** — short post-task retrospectives ("context → decision → outcome → lesson").

**How it works, verbatim from the implementation:**

- A memory MCP server (`servers/memory_server.py`) exposes `recall` (retrieve cross-session memory
  by keyword), `ingest` / `forget` / `sources` / `read_source` (learn & manage reference documents).
  Retrieval runs over an **episodic store** (`data/episodic.jsonl`) and a **semantic store**
  (`data/semantic.db`), both pure standard library.
- Writes are **deliberately user-gated.** The model cannot write facts straight into the database;
  every deposition goes through a `propose-*` fence into the scoped, auditable three-library system,
  is written as a new entry you can **undo in one click**, and respects your auto-memory toggle.
  Auto-distillation can also feed the semantic store after a task — still recallable, still yours to review.
- Net effect: confirmed conventions take effect on every future conversation, wrong turns stay
  one-click reversible, and nothing is silently baked in.

For the full mechanism, the three-library lifecycle, and how to curate it, see the
**[full memory & experience guide](docs/MEMORY-GUIDE.en.md)**.

## License

- The original application-layer code in this repository is released under the
  **[AGPL-3.0 License](LICENSE)** + commercial dual-licensing (see `COMMERCIAL-LICENSE.md`), Copyright (c) 2026 **时空象容**.
- A separate use-conduct **Disclaimer** also applies (you are responsible for how you use it); see **[Disclaimer](DISCLAIMER.en.md)**.
- Bundled third-party runtime dependencies and their permissive licenses are listed in
  **[THIRD-PARTY-NOTICES](THIRD-PARTY-NOTICES)**.
- The **Strata** engine is **not bundled** and is **not** covered by this repository's license.
  It is a separate, independently-licensed project used as a runtime dependency; "Strata" is a
  name owned by its authors — this project is *powered by* Strata, not an official Strata product.

## Recovery

- Backups are rolling git bundles (`--keep 14`), on E: (primary) and F: (mirror) under
  `星云备份\星云白泽备份`. Each carries the full repo (commits + all baseline tags).

Clone the newest bundle to restore the repo at any rollback point (commits + tags):

```bat
:: Clone the newest bundle (incl. all tag rollback points), then checkout the target tag
for /f "delims=" %%F in ('dir /b /o-d "E:\星云备份\星云白泽备份\*.bundle" ^| more +0') do (
  git clone "E:\星云备份\星云白泽备份\%%F" restore_dir
  git -C restore_dir checkout v-baseline-2026-11-21-h
  goto :done
)
:done
```

Current newest sample: `strata-bundle-20261121-182344.bundle` (HEAD 48c7338, baseline tag v-baseline-2026-11-21-j).

Rehearsed clone drill (kept for reference)
Verified on 2026-11-21: clone bundle `182344` → checkout `v-baseline-2026-11-21-j` → restore HEAD `48c7338`
(a clean rollback point; the ledger cleanup block reads back in the restored tree), every step rc 0:

```bat
git clone "E:\星云备份\星云白泽备份\strata-bundle-20261121-182344.bundle" restore_dir
git -C restore_dir checkout v-baseline-2026-11-21-j
git -C restore_dir rev-parse HEAD   :: should print 48c7338935399a3bd4d7eef13a2524706d45802b
```

## Migrating to a new machine

To move this install to another machine: double-click `记忆迁移.bat` (Windows) / run `记忆迁移.sh`
(Linux/macOS). It packs the memory that lives **outside git** — `.Nebula-memory/`, the API keys in
`.Nebula-secrets/`, the semantic index `data/semantic.db` and key data files — together with every
tracked source/config file into one zip dropped beside the repo root. Copy it to the new machine,
unzip anywhere (don't hardcode a drive), then double-click `setup.bat` / `bash setup.sh`, which
rebuilds the venv and re-points every absolute path to the new location.

- **Ships the semantic index by default** (`data/semantic.db`): the new box has full semantic recall
  out of the box, nothing to do.
- **Want a smaller zip?** Add `--no-db` (`记忆迁移.bat --no-db` / `bash 记忆迁移.sh --no-db`); it drops
  `data/semantic.db` (~62MB — the bulk of the zip). That db is only a derived, rebuildable index: the
  pack still carries `knowledge.md` / `experience.md` and `episodic.jsonl`, so after `setup` on the new
  box **just tell Nebula "rebuild the semantic index"** and it rebuilds semantic recall in seconds
  (approximate recovery, not a verbatim copy).
- **Security note**: the migration pack contains the **plaintext** of the private library `private.md` (the recovery code / QA answers are stored only as hashes, but the library body itself is plaintext) — carrying this zip elsewhere or onto a new machine is equivalent to carrying private data in the clear, so treat the landed machine as a **sensitive medium**.

### After a machine switch: restore machine-local git ignore rules

`.git/info/exclude` is not in git and not in bundle backups; it is a **machine-local** config. After a cross-machine clone (or a restore from the migration pack) it reverts to the git factory default (comments only), and the private files this repo protects with it **leak into `git status`**. On the new machine, manually add these commercial-license protection rules back at the end of `.git/info/exclude`:

```
# 商业授权填空模板（本地专属，永不远端）
COMMERCIAL-LICENSE-TEMPLATE.md
COMMERCIAL-LICENSE-*.md
```

> These rules must **never** be hardcoded into the tracked `.gitignore` - that would expose the intent that "this project maintains a commercial dual-track licensing" to the remote. Keep info/exclude machine-local and re-add them manually when switching machines.

## Preserving Strata performance tuning across engine upgrades

This repo does not bundle the Strata engine. If you configure **conversation-cache tuning** for Strata (e.g. `--conversation-cache-slots 20 --conversation-cache-mib 32768`), those flags get dropped by the fresh out-of-box config that a new version's setup writes on upgrade (unzipping a folder like `Strata-0.2.15`). Put them in the engine config's `user_args` field and they survive upgrades (that field is outside setup's rewrite keys and is authoritatively merged on every launch); mirror them into `args` too so the new engine picks them up on its next start.

---

*Original application layer © 2026 时空象容 · AGPL-3.0 (dual-licensed). Powered by Strata.*
