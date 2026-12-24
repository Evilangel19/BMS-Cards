"""The warning of the ground (A-G > Pop-up, HADB, TOSS) on real flights: the red slider, the line in Checks and the line of the cards, against a second count of
the clearance from the height map file at the points of the attack.   python3 tools/real/ground.py attack | '{"KoreaU2": ["Cowboy 6"]}' [--root DIR]"""
import json, math, re, sys
from realdesk import ATTACK, Session

PAGE = """()=>{const q=[...document.querySelectorAll('#wpr .wcard')].find(e=>/^Checks/.test(e.textContent));
 return {red:[...document.querySelectorAll('#wp .slr.bad input[data-sl]')].map(e=>e.dataset.sl),checks:q?[...q.querySelectorAll('.wbad')].map(e=>e.textContent):[]}}"""
DATA = """async()=>(await __app.wpPage.atkSnap()).map(D=>({role:D.role,line:(D.safety||[]).map(x=>x[0]).find(x=>/the ground|ground level/.test(x))||'',
 warn:(D.sm&&D.sm.warn)||'',T:D.gp&&D.gp.T,P:D.gp?D.gp.P.map(p=>[p.n,p.e,p.alt,p.k]):[]}))"""

root = sys.argv[sys.argv.index('--root') + 1] if '--root' in sys.argv else None
PICK = ATTACK if sys.argv[1] == 'attack' else json.loads(sys.argv[1]); good = bad = 0
with Session(root=root) as S:
    for camp, fl in PICK.items():
        S.open(camp)
        for v, label in S.flights():
            f = label.split(' \u00b7 ')[0]
            if f not in fl: continue
            S.pg.evaluate("i=>{const s=document.querySelector('#fsel');s.value=i;s.dispatchEvent(new Event('change',{bubbles:true}))}", v); S.pg.wait_for_timeout(700)
            for m in ('popup', 'hadb', 'toss'):
                if not S.mode(m, 0): continue
                last, same = None, 0  # until the page is still for 0.7 s
                for _ in range(80):
                    S.pg.wait_for_timeout(100); z = json.dumps(S.pg.evaluate(PAGE)); same = same + 1 if z == last else 0; last = z
                    if same >= 7: break
                P = json.loads(last); D = S.pg.evaluate(DATA); x = D[0] if D else None
                if not x or not x['T']: print('%-12s %-6s no path' % (f, m)); continue
                el = S.ground(x['T']['n'], x['T']['e']); H = [S.ground(q[0], q[1]) for q in x['P']]
                if el is None or None in H: print('%-12s %-6s the ground is not known' % (f, m)); continue
                c, j = min((el + q[2] - h, j) for j, (q, h) in enumerate(zip(x['P'], H))); q = x['P'][j]; ln = x['line']; c = round(c)
                num = re.search(r'([\d\u2009 ,]+) ft (below|above)', ln); val = int(re.sub(r'\D', '', num.group(1))) * (-1 if num.group(2) == 'below' else 1) if num else 0 if ln else None
                page = next((t for t in P['checks'] if 'ground' in t and 'climb-out' not in t), '')
                ok = (c < 100) == bool(ln) and (not ln or val == c) and x['warn'] in (ln, '') and (page.startswith(ln) if ln else not page); good += ok; bad += not ok
                print('%-12s %-6s %-4s second count %6d ft (%s, %.1f NM from the target) | card: %s | page: %s | red %s' % (f, m, 'ok' if ok else 'DIFF', c, q[3], math.hypot(q[0] - x['T']['n'], q[1] - x['T']['e']) / 6076.12, ln or '-', 'the same' if page else '-', P['red']), flush=True)
    print(good, 'as counted,', bad, 'different', S.errors[:2] or '')
