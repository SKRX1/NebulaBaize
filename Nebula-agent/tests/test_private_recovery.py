"""Private recovery backend gate (pure stdlib).

Locks the three dialog-only recovery tools on memory_server:
  privaterecovery_set / privaterecovery_check / privaterecovery_list
Scenarios:
  T1/T2  set_code + check round-trip (match confirms, mismatch rejects)
  T3/T4  add_qa + check (answer-hash match confirms, mismatch rejects)
  T5-T7  NO-PLAINTEXT-ON-DISK invariant: only SHA-256 hashes persist, never plaintext
  T8/T9  clear requires confirm=true; confirm wipes all
  T10/T11 list surfaces question (plaintext, like security Qs) but NEVER answer plaintext
Uses AGENT_DATA env to isolate data/ so it never touches the real store (STRATA_* style).
"""
import json, os, sys, tempfile, hashlib

_tmp = tempfile.mkdtemp(prefix="privrec_test_")
os.environ["AGENT_DATA"] = _tmp
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "servers"))
import memory_server  # noqa: E402

FAILURES = []


def check(label, cond):
    print("  " + ("OK   " if cond else "FAIL ") + label)
    if not cond:
        FAILURES.append(label)


def sha64(s):
    return hashlib.sha256((s or "").strip().lower().encode("utf-8")).hexdigest()


srv = memory_server.MemoryServer()

# T1/T2: set_code round-trip
srv.call_tool("privaterecovery_set", {"action": "set_code", "code": "MySuperCode123"})
check("T1 code match confirms", "确认" in srv.call_tool("privaterecovery_check", {"code": "MySuperCode123"}))
check("T2 code mismatch rejects", "不符" in srv.call_tool("privaterecovery_check", {"code": "wrong-code"}))

# T3/T4: add_qa round-trip
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "What is my pet's name?", "answer": "Moonlight"})
check("T3 answer match confirms", "确认" in srv.call_tool("privaterecovery_check", {"answer": "Moonlight"}))
check("T4 answer mismatch rejects", "无匹配" in srv.call_tool("privaterecovery_check", {"answer": "Sunshine"}))

# T5-T7: no-plaintext-on-disk invariant
d = memory_server._load_recovery()
check("T5 answer plaintext NOT on disk", "Moonlight" not in json.dumps(d))
check("T6 answer hash on disk", d.get("qa", [{}])[0].get("a_sha") == sha64("Moonlight"))
check("T7 code hash on disk", d.get("recovery_code_sha") == sha64("MySuperCode123"))

# T8/T9: clear confirm guard
check("T8 clear without confirm refuses", "confirm" in srv.call_tool("privaterecovery_set", {"action": "clear"}))
srv.call_tool("privaterecovery_set", {"action": "clear", "confirm": True})
check("T9 clear wipes all", memory_server._load_recovery() == {})

# T10/T11: list shows question but NOT answer plaintext
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "Birth street?", "answer": "Elm"})
r = srv.call_tool("privaterecovery_list", {})
check("T10 list shows question", "Birth street?" in r)
check("T11 list does NOT leak answer", "Elm" not in r)

# T12-T15: agent tool-path HARD GATE (single source of truth = private_recovery.json
# "unlocked" flag). Re-establish a recovery gate (T9 cleared it) so the gate is meaningful,
# seed one private-flagged + one normal semantic row sharing a search word, then assert the
# LOCKED state hides only the private plaintext while the normal one still surfaces, and that
# a correct check flips ONLY the unlock state and lets the private plaintext through.
PWORD = "caldera9"
PRIVTEXT = "[sensitive] private entry " + PWORD
NORMTEXT = "normal entry " + PWORD
srv.call_tool("privaterecovery_set", {"action": "set_code", "code": "GateCode99"})
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "Pet?", "answer": "Luna"})
srv.semantic.add(PRIVTEXT, meta={"private": True, "source": "privgate"})
srv.semantic.add(NORMTEXT, meta={"source": "privgate"})
r_locked = srv.call_tool("recall", {"query": PWORD})
check("T12 locked: private plaintext HIDDEN from recall", PRIVTEXT not in r_locked)
check("T13 locked: normal plaintext still surfaces", NORMTEXT in r_locked)
srv.call_tool("privaterecovery_check", {"answer": "Luna"})  # correct -> persists unlocked
r_open = srv.call_tool("recall", {"query": PWORD})
check("T14 unlocked: private plaintext now surfaces", PRIVTEXT in r_open)
check("T15 unlock is load-bearing (only unlock changed)", (PRIVTEXT in r_open) and (PRIVTEXT not in r_locked))

# T16-T20: full-AND combo gate (role-bearing qas need >=1 anchor + ALL names,
# cumulative in-session). Fresh gate after clear so the combo set starts empty.
srv.call_tool("privaterecovery_set", {"action": "clear", "confirm": True})
srv.call_tool("privaterecovery_set", {"action": "set_code", "code": "ComboCode"})
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "Birth time?", "answer": "AnchAns", "role": "anchor"})
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "Father?", "answer": "NameOne", "role": "name"})
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "Grandpa?", "answer": "NameTwo", "role": "name"})
# T16: a single name answer alone does NOT unlock (need anchor + ALL names)
check("T16 single name alone does not unlock", "累计" in srv.call_tool("privaterecovery_check", {"answer": "NameOne"}))
check("T16b not unlocked yet", not memory_server._priv_unlocked())
# T17: second name, still missing the anchor -> not unlocked
check("T17 still missing anchor", "累计" in srv.call_tool("privaterecovery_check", {"answer": "NameTwo"}))
check("T17b still not unlocked", not memory_server._priv_unlocked())
# T18: answering the anchor completes anchor + both names -> unlock
check("T18 anchor completes the AND set", "凑齐" in srv.call_tool("privaterecovery_check", {"answer": "AnchAns"}))
check("T18b now unlocked", memory_server._priv_unlocked())
# T19 decoy: a wrong combo answer stays no-match
check("T19 wrong combo answer rejected", "无匹配" in srv.call_tool("privaterecovery_check", {"answer": "Bogus"}))
# T20: recovery code stays an INDEPENDENT OR escape even when combo not assembled
srv.call_tool("privaterecovery_set", {"action": "clear", "confirm": True})
srv.call_tool("privaterecovery_set", {"action": "set_code", "code": "EscapeCode"})
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "Birth2?", "answer": "Aa2", "role": "anchor"})
srv.call_tool("privaterecovery_set", {"action": "add_qa", "question": "F2?", "answer": "Nn2", "role": "name"})
check("T20 code OR-escape unlocks without assembling combo", "确认" in srv.call_tool("privaterecovery_check", {"code": "EscapeCode"}))

import shutil
shutil.rmtree(_tmp, ignore_errors=True)

print("\n" + (("RED count=%d" % len(FAILURES)) if FAILURES else "ALL GREEN"))
sys.exit(1 if FAILURES else 0)
