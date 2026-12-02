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
RECOVERY_PATH = os.path.join(DATA, "private_recovery.json")


def _sha64(text):
    """Full 64-hex SHA-256 for recovery answers/codes (stored, never plaintext)."""
    import hashlib
    return hashlib.sha256((text or "").strip().lower().encode("utf-8")).hexdigest()


def _load_recovery():
    """Read data/private_recovery.json (gitignored). Missing -> empty skeleton."""
    try:
        with io.open(RECOVERY_PATH, "r", encoding="utf-8") as f:
            d = json.load(f)
            return d if isinstance(d, dict) else {}
    except FileNotFoundError:
        return {}
    except Exception as exc:  # corrupt -> start fresh, keep old as .bad (mirror _load_usage)
        try:
            os.replace(RECOVERY_PATH, RECOVERY_PATH + ".bad")
        except OSError as keep:
            sys.stderr.write("[privrec] could not keep .bad copy: %s\n" % keep)
        sys.stderr.write("[privrec] load failed, reset: %s\n" % exc)
        return {}


def _save_recovery(d):
    tmp = RECOVERY_PATH + ".tmp"
    with io.open(tmp, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
    os.replace(tmp, RECOVERY_PATH)   # atomic


def _priv_unlocked():
    """Single source of truth for the private-memory unlock state.

    The dialog-only recovery flow (`privaterecovery_check`) sets `unlocked` in
    data/private_recovery.json on a correct answer/code; `clear` drops it back to
    locked. It persists across restarts (the file is gitignored, on-disk). While
    locked, the agent tool path (recall / read_source) MUST NOT surface entries
    flagged private (meta.private truthy, or a leading "[sensitive]" marker) -- that
    is the hard gate this adds. Returns True when unlocked (or no gate is configured
    yet, mirroring the frontend "no gate => open" posture).
    """
    d = _load_recovery()
    if not (d.get("recovery_code_sha") or d.get("qa")):
        return True  # no recovery gate configured yet => open (matches frontend)
    return bool(d.get("unlocked"))


def _lock_skips(meta, text):
    """True when this entry is private AND the gate is locked -> surface path skips it.

    Private is flagged by meta.private truthy or a leading "[sensitive]" marker (the
    shape the private store uses). Non-private entries are never skipped, so the gate
    is purely additive: it only hides entries explicitly marked private.
    """
    priv = bool((meta or {}).get("private")) or str(text).lstrip().startswith("[sensitive]")
    return priv and not _priv_unlocked()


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
        {"name": "privaterecovery_set", "description": "设置私密记忆找回（仅走对话）。action=add_qa 加一道问答(question明文,answer只存SHA-256哈希不落盘明文);action=set_code 设恢复码(code明文只存哈希,明文用户自存手机/纸);action=clear 清空全部找回(需 confirm=true)。",
         "inputSchema": {"type": "object", "properties": {"action": {"type": "string", "enum": ["add_qa", "set_code", "clear"]}, "question": {"type": "string"}, "answer": {"type": "string"}, "code": {"type": "string"}, "confirm": {"type": "boolean"}, "role": {"type": "string", "enum": ["anchor", "name"], "description": "add_qa 用；组合闸角色：anchor=组合锚点(出生时间)，name=配对项(姓名)；留空则该问答不参与全 AND 累计(单独 OR)"}}} },
        {"name": "privaterecovery_check", "description": "找回核对(仅走对话):answer 逐条答已设问答;带 role 的问答走全 AND 累计(anchor+all name 全中才解锁,会话内凑齐),无 role 的单条命中即 OR;code 输恢复码=独立 OR 逃生通道。核对通过只授权后端侧找回通道,不改浏览器主口令锁。",
         "inputSchema": {"type": "object", "properties": {"answer": {"type": "string"}, "code": {"type": "string"}}}},
        {"name": "privaterecovery_list", "description": "列出现有找回设置:恢复码是否已设、各问答的题目(明文)。绝不回显答案明文(本机只存哈希)。",
         "inputSchema": {"type": "object", "properties": {}}},
    ]

    def __init__(self):
        super().__init__()
        self.episodic = EpisodicMemory(os.path.join(DATA, "episodic.jsonl"))
        self.semantic = SemanticMemory(os.path.join(DATA, "semantic.db"), store_embedding=False)
        # full-AND combo: in-session cumulative answers (memory-only, lost on restart).
        # holds the answer-hashes satisfied so far this session; once the full role set
        # (>=1 anchor + all names) is covered, check() persists unlocked=True.
        self._combo_solved = set()

    def call_tool(self, name, args):
        if name == "recall":
            q = args.get("query", "")
            epi = self.episodic.search(q)
            sem = self.semantic.search(q, top_k=5)
            out = []
            for e in epi[:5]:
                if _lock_skips(e.get("meta", {}), e.get("event", "")):
                    continue
                out.append(f"[episodic] {e.get('event','')} {e.get('meta','')}")
            for s in sem[:5]:
                if _lock_skips(s.get("meta", {}), s.get("text", "")):
                    continue
                out.append(f"[semantic] {s.get('text','')}")
            # C hot/cold step 1: log which entries this query actually hit. semantic
            # entries carry a stable int id; episodic are keyed by their event hash.
            hit_keys = [("sem:%s" % s.get("id"), s.get("text", ""))
                        for s in sem[:5]
                        if s.get("id") is not None and not _lock_skips(s.get("meta", {}), s.get("text", ""))]
            hit_keys += [("epi:%s" % _ehash(e.get("event", "")), e.get("event", ""))
                         for e in epi[:5]
                         if e.get("event") and not _lock_skips(e.get("meta", {}), e.get("event", ""))]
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
            items = [t for t in items if not _lock_skips(t.get("meta", {}), t.get("text", ""))]
            if not items:
                return f"no chunks for {src}"
            return "\n\n".join(f"[chunk {i + 1}]\n{t['text']}" for i, t in enumerate(items))
        if name == "privaterecovery_set":
            return self._privrec_set(args)
        if name == "privaterecovery_check":
            return self._privrec_check(args)
        if name == "privaterecovery_list":
            return self._privrec_list(args)
        raise Exception(f"unknown tool: {name}")

    # --- private recovery (dialog-only; three independent locks) ---
    def _privrec_set(self, args):
        action = args.get("action")
        d = _load_recovery()
        if action == "add_qa":
            q = (args.get("question") or "").strip()
            a = (args.get("answer") or "").strip()
            if not q or not a:
                return "add_qa 需要 question 和 answer"
            row = {"q": q, "a_sha": _sha64(a)}
            role = (args.get("role") or "").strip().lower()
            if role:
                row["role"] = role  # "anchor" (combo anchor) or "name" (pairing)
            d.setdefault("qa", []).append(row)
            _save_recovery(d)
            return "已加问答 #%d（答案只存 SHA-256 哈希，明文未落盘）" % len(d["qa"])
        if action == "set_code":
            code = (args.get("code") or "").strip()
            if not code:
                return "set_code 需要 code"
            d["recovery_code_sha"] = _sha64(code)
            _save_recovery(d)
            return "已设恢复码（只存哈希；明文请自存手机/纸，勿落本机）"
        if action == "clear":
            if not args.get("confirm"):
                return "clear 需 confirm=true 确认"
            self._combo_solved.clear()
            _save_recovery({})
            return "已清空全部找回设置"
        return "未知 action"

    def _privrec_check(self, args):
        d = _load_recovery()
        # answer branch
        ans = args.get("answer")
        if ans is not None and str(ans).strip() != "":
            want = _sha64(ans)
            matched = [row for row in (d.get("qa", []) or []) if row.get("a_sha") == want]
            if not matched:
                return "答错：答案哈希无匹配（不解锁）"
            row = matched[0]
            # role-less qa keeps the original single-hit OR semantics
            if not row.get("role"):
                d["unlocked"] = True; _save_recovery(d)
                return "答对：命中问答「%s」→ 后端找回通道已确认（已解锁私密读写）" % row.get("q", "")
            # role-bearing qa -> full-AND cumulative (in-session, memory-only)
            got = self._combo_solved
            if want not in got:
                got.add(want)
            need_anchor = [r for r in (d.get("qa", []) or []) if r.get("role") == "anchor"]
            need_name = [r for r in (d.get("qa", []) or []) if r.get("role") == "name"]
            need_all = need_anchor + need_name
            done_anchor = sum(1 for r in need_anchor if r.get("a_sha") in got)
            done_name = sum(1 for r in need_name if r.get("a_sha") in got)
            if done_anchor >= 1 and done_name >= len(need_name):
                d["unlocked"] = True; _save_recovery(d)
                return "答对且凑齐：锚点 %d/%d + 姓名 %d/%d 全中 → 后端找回通道已确认（已解锁私密读写）" % (
                    done_anchor, len(need_anchor), done_name, len(need_name))
            return "答对一道（累计中，本会话内）：锚点 %d/%d、姓名 %d/%d；还需凑齐全部才解锁（恢复码可 OR 逃生）" % (
                done_anchor, len(need_anchor), done_name, len(need_name))
        # code branch: independent OR escape channel
        code = args.get("code")
        if code is not None and str(code).strip() != "":
            want = _sha64(code)
            if d.get("recovery_code_sha") and want == d["recovery_code_sha"]:
                d["unlocked"] = True; _save_recovery(d)
                return "恢复码正确 → 后端找回通道已确认（已解锁私密读写）"
            return "恢复码不符（不解锁）"
        return "请提供 answer 或 code"

    def _privrec_list(self, args):
        d = _load_recovery()
        lines = []
        lines.append("恢复码：%s" % ("已设（仅存哈希）" if d.get("recovery_code_sha") else "未设"))
        qa = d.get("qa", []) or []
        if qa:
            lines.append("问答 %d 道：" % len(qa))
            for i, row in enumerate(qa):
                role = row.get("role")
                tag = ("（角色 %s，参与全 AND 累计）" % role) if role else "（单独 OR）"
                lines.append("  #%d 题：%s%s" % (i + 1, row.get("q", ""), tag))
        else:
            lines.append("问答：无")
        return "\n".join(lines)


def main() -> int:
    """入口：源码版由 __main__ 调它；闭源产物里由 `gateway --server <name>` 调它。

    闭源版把 servers/*.py 编成 <name>.pyd（Nuitka --mode=module），扩展模块里
    `__name__` 是模块名而非 "__main__"，故必须由编译后的 gateway 显式调用本函数。
    """
    return MemoryServer().run()


if __name__ == "__main__":
    sys.exit(main())
_NB_FINGERPRINT = 'NB-APPLAYER-2026-memory'  # attribution anchor; not used by any logic
