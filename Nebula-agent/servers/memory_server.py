#星云白泽 (Nebula Baize) — original application layer. (c) 2026 时空象容 (Shikong Xiangrong)
#SPDX-License-Identifier: AGPL-3.0-only
#AGPL-3.0 public track + commercial dual-license from the copyright holder.
"""Memory MCP server: expose episodic + semantic memory as tools (pure std lib)."""
from __future__ import annotations

import io
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "runtime"))
from _mcp_base import McpServerBase  # noqa: E402
from memory.episodic import EpisodicMemory  # noqa: E402
from memory.semantic import SemanticMemory  # noqa: E402

DATA = os.environ.get("AGENT_DATA", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data"))

# --- recall hit ledger (C hot/cold tiering, step 1) -------------------------------
# memory__recall used to be read-only: it never recorded WHICH entries a query hit,
# so there was no signal to tell hot knowledge from cold. This ledger is the ONLY
# source of that signal. Best-effort: a write failure must never block a recall, so
# every write is wrapped and logged to stderr (no silent swallow).
USAGE_PATH = os.path.join(DATA, "mem_usage.json")


def _ehash(text):
    """Stable short id for an episodic event, matching the dedup hash the stores use."""
    import hashlib
    return hashlib.sha256((text or "").strip().lower().encode("utf-8")).hexdigest()[:16]


def _load_usage():
    try:
        with io.open(USAGE_PATH, "r", encoding="utf-8") as f:
            d = json.load(f)
            return d if isinstance(d, dict) else {}
    except FileNotFoundError:
        return {}
    except Exception as exc:  # corrupt json -> start fresh, keep old as .bad
        try:
            os.replace(USAGE_PATH, USAGE_PATH + ".bad")
        except OSError as keep:
            sys.stderr.write("[mem_usage] could not keep .bad copy: %s\n" % keep)
        sys.stderr.write("[mem_usage] load failed, reset: %s\n" % exc)
        return {}


def _bump_usage(keys, query):
    """Accumulate hit counts + last_ts for the entries a recall just returned.

    keys: iterable of "id" strings OR (id, text) tuples (text is kept as a
    preview for cross-store mapping). Best-effort: any
    failure logs to stderr and returns without raising, so recall never breaks on
    ledger trouble.
    """
    try:
        now = time.time()
        usage = _load_usage()
        for item in keys:
            k, preview = (item if isinstance(item, tuple) else (item, ""))
            rec = usage.get(k)
            if not isinstance(rec, dict):
                rec = {"hits": 0, "first_ts": now, "last_ts": 0}
                usage[k] = rec
            rec["hits"] = int(rec.get("hits", 0)) + 1
            rec["last_ts"] = now
            # keep a longer text preview: the ledger is the bridge that lets the
            # frontend map a semantic/episodic recall hit back to the knowledge.md
            # line it corresponds to (the stores are textually different on purpose).
            if preview:
                # A wider preview raises the odds that some contiguous run of this
                # recalled text also appears verbatim inside the matching knowledge.md
                # line, which is exactly what _memShingleHit detects on the frontend.
                # 180 was too short: only 2/202 knowledge lines ever matched a ledger
                # record. 600 keeps the whole entry body for most store entries.
                rec["t"] = preview[:600]
            if "q" not in rec:
                rec["q"] = (query or "")[:60]
        tmp = USAGE_PATH + ".tmp"
        with io.open(tmp, "w", encoding="utf-8") as f:
            json.dump(usage, f, ensure_ascii=False)
        os.replace(tmp, USAGE_PATH)   # atomic: a crash mid-write never truncates the ledger
    except Exception as exc:
        sys.stderr.write("[mem_usage] bump failed (recall unaffected): %s\n" % exc)


class MemoryServer(McpServerBase):
    name = "memory"
    tools = [
        {"name": "recall", "description": "按关键词检索跨会话记忆",
         "inputSchema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
        # NOTE: "remember" / "store" (the raw semantic/episodic WRITE tools) are intentionally
        # NOT exposed to the model. They let the model write facts straight into data/semantic.db,
        # bypassing the user-gated, scoped, audited three-library system (rules/knowledge/
        # experience via the ```propose-* fences) AND ignoring the autoMemory toggle. Autolearn
        # still feeds semantic.db through fsWrite + ingest; recall still reads it. Removing the
        # direct write tools is what makes the designed auto-deposition actually fire.
        {"name": "ingest", "description": "学习一份参考文档：解析、切块并按来源 id 存储，以便日后检索并作为整体删除",
         "inputSchema": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}},
        {"name": "forget", "description": "删除从某个来源学到的全部记忆（即 ingest 创建的那个单元），或按 id 删除单条",
         "inputSchema": {"type": "object", "properties": {"source": {"type": "string"}, "id": {"type": "integer"}}}},
        {"name": "sources", "description": "列出已存储的各来源及其分块数量，便于用户决定删除哪些",
         "inputSchema": {"type": "object", "properties": {}}},
        {"name": "read_source", "description": "返回在某个来源 id 下存储的全部分块，便于用户查看已学习文档的内容",
         "inputSchema": {"type": "object", "properties": {"source": {"type": "string"}}, "required": ["source"]}},
    ]

    def __init__(self):
        super().__init__()
        self.episodic = EpisodicMemory(os.path.join(DATA, "episodic.jsonl"))
        self.semantic = SemanticMemory(os.path.join(DATA, "semantic.db"), store_embedding=False)

    def call_tool(self, name, args):
        if name == "recall":
            q = args.get("query", "")
            epi = self.episodic.search(q)
            sem = self.semantic.search(q, top_k=5)
            out = []
            for e in epi[:5]:
                out.append(f"[episodic] {e.get('event','')} {e.get('meta','')}")
            for s in sem[:5]:
                out.append(f"[semantic] {s.get('text','')}")
            # C hot/cold step 1: log which entries this query actually hit. semantic
            # entries carry a stable int id; episodic are keyed by their event hash.
            hit_keys = [("sem:%s" % s.get("id"), s.get("text", ""))
                        for s in sem[:5] if s.get("id") is not None]
            hit_keys += [("epi:%s" % _ehash(e.get("event", "")), e.get("event", ""))
                         for e in epi[:5] if e.get("event")]
            _bump_usage(hit_keys, q)
            return "\n".join(out) if out else "nothing found"
        if name == "ingest":
            from corpus import ingest_file
            res = ingest_file(self.semantic, args["path"], source=args.get("source"))
            if res.get("skipped"):
                return f"skipped: {res['skipped']}"
            return f"ingested {res['chunks_added']} chunks from {res['source']}"
        if name == "forget":
            if "id" in args and args["id"] is not None:
                return "deleted" if self.semantic.delete(int(args["id"])) else "nothing deleted"
            if args.get("source"):
                n = self.semantic.delete_source(args["source"])
                return f"deleted {n} items from {args['source']}"
            return "provide source or id"
        if name == "sources":
            lst = self.semantic.list_sources()
            return "\n".join(f"{s['source']}: {s['chunks']} chunks" for s in lst) or "no sources"
        if name == "read_source":
            src = args.get("source", "")
            items = self.semantic.get_by_source(src)
            if not items:
                return f"no chunks for {src}"
            return "\n\n".join(f"[chunk {i + 1}]\n{t['text']}" for i, t in enumerate(items))
        raise Exception(f"unknown tool: {name}")


def main() -> int:
    """入口：源码版由 __main__ 调它；闭源产物里由 `gateway --server <name>` 调它。

    闭源版把 servers/*.py 编成 <name>.pyd（Nuitka --mode=module），扩展模块里
    `__name__` 是模块名而非 "__main__"，故必须由编译后的 gateway 显式调用本函数。
    """
    return MemoryServer().run()


if __name__ == "__main__":
    sys.exit(main())
_NB_FINGERPRINT = 'NB-APPLAYER-2026-memory'  # attribution anchor; not used by any logic
