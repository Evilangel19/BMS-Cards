"""Two folders of cards.py side by side: which kinds of card changed (texts, pixels), what the texts were and are, and the faults of the texts before and after.
  python3 tools/real/compare.py BEFORE AFTER [--all]      --all: the text changes of every flight (else the first of each kind of card)
faults: cut (it ends with ...), over (one on another), covered, contrast (under 3), small (under 19.5 px on a card of 1600), off (out of the card), value (NaN ...)"""
import collections, json, os, re, sys
import numpy as np
from PIL import Image

FAULTS = ['cut', 'over', 'covered', 'contrast', 'small', 'off', 'value']


def load(d):
    return {(r['camp'], r['flight'].split(' \u00b7 ')[0], r['k'], r['label']): r for r in json.load(open(os.path.join(d, 'log.json')))}


def cover(a, b):
    w, h = min(a[2], b[2]) - max(a[0], b[0]), min(a[3], b[3]) - max(a[1], b[1])
    return 0 if w <= 2 or h <= 3 else w * h / max(1, min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1])))


def faults(c):
    n = collections.Counter(); k = 1600 / c['w']
    for t in c['T']:
        n['cut'] += t['t'].rstrip().endswith('\u2026'); n['off'] += bool(t['off']); n['small'] += t['px'] * k < 19.5
        n['contrast'] += t['cr'] is not None and t['cr'] < 3 and not (t['seen'] is not None and t['seen'] < .3)
        n['covered'] += t['seen'] is not None and t['seen'] < .6; n['value'] += bool(re.search(r'NaN|undefined|Infinity|\[object|\bnull\b', t['t']))
    V = sorted((t for t in c['T'] if not t['rot'] and not (t['seen'] is not None and t['seen'] < .25)), key=lambda t: t['b'][1])
    for i, a in enumerate(V):
        for b in V[i + 1:]:
            if b['b'][1] > a['b'][3]: break
            same = a['t'] == b['t'] and abs(a['b'][0] - b['b'][0]) < 6 and abs(a['b'][1] - b['b'][1]) < 6  # a text drawn twice (its halo)
            if not same and cover(a['b'], b['b']) > .06: n['over'] += 1
    return n


def pixels(f, g):
    if open(f, 'rb').read() == open(g, 'rb').read(): return 0
    x, y = Image.open(f).convert('RGB'), Image.open(g).convert('RGB')
    return 100 if x.size != y.size else float((np.abs(np.asarray(x, np.int16) - np.asarray(y, np.int16)).max(2) > 24).mean() * 100)


A, B = sys.argv[1:3]; X, Y = load(A), load(B); both = [k for k in Y if k in X]; S = {}
for k in both:
    kind = k[2] + ' ' + re.sub(r' \u00b7 (FLIGHT|LEAD|ELEMENT|WINGMAN|STPT).*', '', k[3]); q = S.setdefault(kind, dict(n=0, text=0, pix=0, most=0, a=collections.Counter(), b=collections.Counter(), ch=[]))
    for l in ('light', 'dark'):
        a, b = X[k].get(l), Y[k].get(l)
        if not a or not b: continue
        q['n'] += 1; q['a'] += faults(a); q['b'] += faults(b); p = pixels(os.path.join(A, a['fn']), os.path.join(B, b['fn'])); q['pix'] += p > 0; q['most'] = max(q['most'], p)
        ta, tb = [t['t'] for t in a['T']], [t['t'] for t in b['T']]
        if ta != tb:
            q['text'] += 1
            if l == 'light': q['ch'].append((k[0], k[1], [t for t in ta if t not in tb], [t for t in tb if t not in ta]))
print('%-44s %5s %6s %7s %7s   ' % ('card', 'n', 'texts', 'pixels', 'most %') + ' '.join('%9s' % f for f in FAULTS))
for kind, q in sorted(S.items()): print('%-44s %5d %6d %7d %7.2f   ' % (kind[:44], q['n'], q['text'], q['pix'], q['most']) + ' '.join('%9s' % ('%d>%d' % (q['a'][f], q['b'][f]) if q['a'][f] or q['b'][f] else '.') for f in FAULTS))
dc = [f for f in sorted(os.listdir(B)) if '_datacard_' in f and os.path.exists(os.path.join(A, f))]; print('datacards different: %d of %d' % (sum(pixels(os.path.join(A, f), os.path.join(B, f)) > 0 for f in dc), len(dc)))
for kind, q in sorted(S.items()):
    for c, f, a, b in q['ch'][:None if '--all' in sys.argv else 1]: print('%s | %s %s\n   - %s\n   + %s' % (kind, c, f, a[:9], b[:9]))
only = sorted(set(X) ^ set(Y)); print(len(both), 'cards in both', '| only in one: %s' % only[:4] if only else '')
