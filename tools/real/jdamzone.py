"""The zone of a JDAM in the TOSS (1.5.0-beta.45, the dives 1.5.0-beta.46) on a real flight: the slider Release in zone is there only for a JDAM in a TOSS, it moves the release between the
shortest and the longest release, the impact angle follows, and the DLZ check turns red when the impact is too flat.
python3 tools/real/jdamzone.py [OUT_DIR]   (needs the real install: tools/real/setup.py)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
from realdesk import Session

out = sys.argv[1] if len(sys.argv) > 1 else None
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)

def em(pg):
    t = pg.locator('#wp em[data-em=zonePos]').inner_text().split('\n')
    return float(t[0].split()[0]), float(t[1].split('°')[0])

with Session('KoreaU2') as S:
    pg = S.pg; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    S.pick('Weasel 2')            # a flight with GBU-31
    S.mode('popup')
    check('no zone slider on the Pop-up (the release is on the dive line)', pg.locator('#wp input[data-sl=zonePos]').count() == 0)
    check('Pop-up: the fall of the JDAM is an estimate of the zone, the flat impact of the default 15 deg dive blanks the DLZ', 'The fall here is an estimate' in pg.inner_text('#wpr') and 'impact angle under 20' in pg.inner_text('#wp'))
    S.mode('hadb')
    check('HADB: the same zone, no error', 'The fall here is an estimate' in pg.inner_text('#wpr') and not errs)
    S.mode('toss')
    check('a zone slider on the TOSS with a JDAM', pg.locator('#wp input[data-sl=zonePos]').count() == 1)
    pos = lambda v: (pg.evaluate("v=>{const i=document.querySelector('#wp input[data-sl=zonePos]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}", v), pg.wait_for_timeout(700))
    pos(-100); lo = em(pg)
    pos(0); mid = em(pg)
    pos(100); hi = em(pg)
    if out: pg.screenshot(path=out + '/toss-jdam-zone.png', full_page=True)
    check('the release moves away from the target with the slider', lo[0] < mid[0] < hi[0])
    check('the impact is vertical at the shortest release and flatter with the range', lo[1] >= 89 and lo[1] > mid[1] > hi[1])
    check('the label says that the zone is an estimate', 'estimate' in pg.inner_text('#wpr'))
    pos(0)
    check('at the free fall point there is no DLZ warning', 'DLZ blanked' not in pg.inner_text('#wp'))
    pos(100)
    check('a release too flat blanks the DLZ with its reason', hi[1] >= 20 or 'impact angle under 20' in pg.inner_text('#wp'))
    check('no error in the page', not errs)
# the CBU-105 (kit) has the same zone (1.5.0-beta.47): the loadout of the page is replaced, the page is the same
with Session('KoreaU2') as S:
    pg = S.pg; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    S.pick('Weasel 2')
    pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'CBU-105/B',n:2}],loadKnown:()=>true})")
    S.mode('toss'); pg.wait_for_timeout(800)
    check('CBU-105: a zone slider on the TOSS', pg.locator('#wp input[data-sl=zonePos]').count() == 1)
    pg.evaluate("v=>{const i=document.querySelector('#wp input[data-sl=zonePos]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}", -100); pg.wait_for_timeout(600); a = em(pg)
    pg.evaluate("v=>{const i=document.querySelector('#wp input[data-sl=zonePos]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}", 100); pg.wait_for_timeout(600); b = em(pg)
    check('CBU-105: the release moves with the slider', a[0] < b[0])
    check('CBU-105: no error in the page', not errs)
print('READY' if ok else 'FAILED'); sys.exit(0 if ok else 1)
