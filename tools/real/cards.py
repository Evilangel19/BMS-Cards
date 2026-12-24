"""The cards of real flights, light and dark, with a record of every text drawn (its place, its contrast, how much of it is covered).
  python3 tools/real/cards.py OUT attack                                          the 21 attack flights of the comparisons (about 6 minutes)
  python3 tools/real/cards.py OUT '{"EvilIron": ["Lancer 2"], "KoreaU2": 1}'      flights by name, or so many of each kind of mission
options: --src atk,tgt (the pages: sead dead tasmo int cas atk faor oca aar wx tgt roe; default atk,tgt)   --modes (Pop-up, HADB and TOSS, the Smart cards)
         --root DIR (another version: setup.py --copy)
OUT holds CAMPAIGN_FLIGHT_page_n_light.jpg ... and log.json; compare.py puts two of these folders side by side."""
import argparse, base64, collections, json, os, time
from realdesk import ATTACK, Session

CARDS = """async([src])=>{const K=await import('/app/js/app/kneeboard.js'),out=[],X=K.KBX;if(X.begin)X.begin();
 for(const k of src){let got=[];try{got=X.src[k]?(await X.src[k]())||[]:[]}catch(e){out.push({k,err:String(e&&e.stack||e).slice(0,600)})}
  for(const c of got){const o={k,name:c.name,label:c.label,dark:!!c.dark};try{o.a=__rec.look(c.c);o.pa=__rec.pic(c.c);if(c.alt){o.b=__rec.look(c.alt);o.pb=__rec.pic(c.alt)}}catch(e){o.err=String(e)}out.push(o)}}
 if(X.end)await X.end();return out}"""
MODE = """async()=>{const out=[];for(const c of await __app.wpPage.allCards()){if(!/Smart/.test(c.label))continue;const o={k:'atk',name:c.name,label:c.label,dark:!!c.dark,a:__rec.look(c.c),pa:__rec.pic(c.c)};
 if(c.alt){o.b=__rec.look(c.alt);o.pb=__rec.pic(c.alt)}out.push(o)}return out}"""
DC = """async()=>{const K=await import('/app/js/app/kneeboard.js'),D=K.KBDC,o={};for(const d of [false,true]){D.dark=d;o[d?'dark':'light']=__rec.pic(K.kbDcPages(),1600)}D.dark=false;return o}"""
SKIP = {'AIR REFUEL', 'AEW/ABCCC', 'AIRLIFT', 'JSTAR', 'ECM', 'AIRBORNE FAC', 'BDA', 'RECON', 'AIR MOBILE', 'ASW', 'TRANSPORT', 'TRAINING', 'ELINT', 'FAC'}


def some(L, n):
    """n flights of each kind of mission"""
    cnt = collections.Counter(); out = []
    for _, t in L:
        q = t.split(' \u00b7 ')
        if len(q) >= 4 and cnt[q[2]] < n and q[2] not in SKIP: cnt[q[2]] += 1; out.append(q[0])
    return out


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('out'); a.add_argument('flights'); a.add_argument('--src', default='atk,tgt'); a.add_argument('--modes', action='store_true'); a.add_argument('--root'); a = a.parse_args()
    os.makedirs(a.out, exist_ok=True); PICK = ATTACK if a.flights == 'attack' else json.loads(a.flights); log = []
    def save(u, fn): open(os.path.join(a.out, fn), 'wb').write(base64.b64decode(u.split(',')[1]))
    with Session(root=a.root, rec=True) as S:
        for camp, fl in PICK.items():
            S.open(camp); fl = some(S.flights(), fl) if isinstance(fl, int) else fl
            for f in fl:
                t = time.time(); e0 = len(S.errors); label = S.pick(f, 1800); base = (camp + '_' + f).replace(' ', '')
                if not label: print('not in', camp + ':', f); continue
                if a.modes:
                    got = []; S.mode('tgt')
                    for m in ('popup', 'hadb', 'toss'):
                        if S.mode(m, 1800): got += [dict(c, k=m) for c in S.pg.evaluate(MODE)]
                else:
                    got = S.pg.evaluate(CARDS, [a.src.split(',')]); dc = S.pg.evaluate(DC)
                    for l in ('light', 'dark'): save(dc[l], '%s_datacard_%s.jpg' % (base, l))
                for j, c in enumerate(got):
                    if c.get('err'): print('  ERROR', f, c['k'], c['err'][:300]); continue
                    r = dict(camp=camp, flight=label, k=c['k'], name=c['name'], label=c['label'])
                    for q in 'ab':
                        if q in c: l = 'dark' if c['dark'] == (q == 'a') else 'light'; fn = '%s_%s_%d_%s.jpg' % (base, c['k'], j, l); save(c['p' + q], fn); r[l] = dict(fn=fn, **c[q])
                    log.append(r)
                print('  %s: %d cards, %.0f s %s' % (label, len(got), time.time() - t, S.errors[e0:] or ''), flush=True)
                json.dump(log, open(os.path.join(a.out, 'log.json'), 'w'), ensure_ascii=False)
