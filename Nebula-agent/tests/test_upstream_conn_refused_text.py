# -*- coding: utf-8 -*-
"""Contract lock for http_server._upstream_conn_refused_text.

Context: a `WinError 10061 / ConnectionRefusedError` raised while the gateway forwards to the
upstream inference engine means the engine's port has NO listener yet (instance not started /
still loading), NOT that the engine crashed. Surfacing the raw string misleads users into
blaming the 8080 engine. This test locks the rewrite + the two NON-refused passthrough cases.

We carve ONLY the helper's source from http_server.py (loading the whole gateway would drag in
parallel_probe and many top-level side effects). This keeps the lock fast and dependency-free,
and it is load-bearing: a wrong errno gate, a missing passthrough, or removing the call-site all
turn it red. ASCII assertions only (the Chinese wording is display, not matched).
"""
import sys, io, os, re
if hasattr(sys.stdout, 'buffer'):
    try:
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    except Exception:
        pass
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HS = os.path.join(ROOT, 'runtime', 'http_server.py')

FAILS = []
def ck(cond, label):
    print(('PASS' if cond else 'FAIL'), label)
    if not cond:
        FAILS.append(label)

def load_helper():
    txt = open(HS, 'rb').read().replace(b'\r\n', b'\n').decode('utf-8')
    i = txt.index('def _upstream_conn_refused_text(')
    j = txt.index('\ndef ', i + 10)
    src = txt[i:j]
    g = {'urllib': __import__('urllib', fromlist=['error'])}
    exec(src, g)
    return g['_upstream_conn_refused_text'], txt

f, txt = load_helper()
ck(callable(f), 'H1 helper is importable and callable')

# Chinese marker present in the rewritten message (display-only; we match on the stable token
# the gateway prepends plus the preserved original substring).
def rewritten(exc, raw):
    got = f(exc, raw)
    return isinstance(got, str) and got.startswith('upstream error:') and raw in got

# --- rewrite branches ---
class _R:
    errno = 10061

cases_rewrite = [
    ('URLError(reason=ConnectionRefusedError)',
     urllib.error.URLError(ConnectionRefusedError(10061, 'refused')),
     str(urllib.error.URLError(ConnectionRefusedError(10061, 'refused')))),
    ('ConnectionRefusedError direct',
     ConnectionRefusedError(10061, 'refused'),
     '[Errno 10061] refused'),
    ('URLError reason.errno==10061',
     urllib.error.URLError(_R()), '<urlopen error'),
    ('raw str has 10061 token',
     Exception('urlopen error [WinError 10061] target computer actively refused'),
     'urlopen error [WinError 10061] target computer actively refused'),
]
for name, exc, raw in cases_rewrite:
    ck(rewritten(exc, raw), 'RW %-36s -> human text keeping the raw substring' % name)

# --- passthrough branches (must return None so caller keeps `upstream error: <str>`) ---
ck(f(ValueError('totally different 500 failure'), 'x') is None,
   'PT non-refused ValueError -> None (passthrough preserved)')
# load-bearing negative: HTTPError IS a URLError subclass, but a 400 means the engine IS
# reachable, so it must NOT be rewritten as a connection-refused notice.
_http = urllib.error.HTTPError('http://upstream/v1', 400, 'Bad Request', {}, None)
ck(f(_http, str(_http)) is None,
   'PT HTTPError 400 (URLError subclass, engine reachable) -> None, not misread as conn-refused')

# --- source lock: the line-4081 emit site must consult the helper and keep the raw fallback ---
ck(txt.count('_refused = _upstream_conn_refused_text(e, msg)') == 1,
   'SRC emit site wires the helper exactly once')
ck(txt.count('_refused or f"upstream error: {e}"') == 1,
   'SRC emit keeps raw-string fallback so non-refused errors are unchanged')

print('\nTOTAL FAILS:', len(FAILS))
sys.exit(0 if not FAILS else 1)
