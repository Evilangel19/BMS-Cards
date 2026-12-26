"""Beta 48 on a real flight: the fragment area of a JDAM, the WCMD in C2 (zone, footprint of the Bombdata file of the weapon), the EGEA of the JSOW-A, the impact azimuth (row, path, warnings).
python3 tools/real/azimuth.py [OUT_DIR]   (needs the real install: tools/real/setup.py)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(HERE))
from realdesk import Session

out = sys.argv[1] if len(sys.argv) > 1 else None
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
SET = "([k,v])=>{const i=document.querySelector('#wp input[data-fz='+k+']');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}"

def load(pg, name):
    pg.evaluate("n=>__app.wpPage._test({loadout:()=>[{name:n,n:2}],loadKnown:()=>true})", name); pg.wait_for_timeout(700)

with Session('KoreaU2') as S:
    pg = S.pg; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    S.pick('Weasel 2')            # GBU-31
    S.mode('popup'); pg.wait_for_timeout(500)
    check('JDAM GBU-31: the lethal zone is calculated (a legend entry)', 'Lethal zone' in pg.inner_text('#wp'))
    check('azimuth slider with a JDAM', pg.locator('#wp .wazb:not([hidden]) input[data-fz=az]').count() == 1)
    check('no EGEA slider with a JDAM', pg.locator('#wp .wegea:not([hidden])').count() == 0)
    check('azimuth Direct = no row', 'AZIMUTH' not in pg.inner_text('#wpr'))
    pg.evaluate(SET, ['az', 30]); pg.wait_for_timeout(600)
    t = pg.inner_text('#wp')
    check('azimuth 030: a row with the path and no warning', 'AZIMUTH' in t and '030° magnetic' in t and 'more than 60' not in t)
    if out: pg.screenshot(path=out + '/az-popup-30.png', full_page=True)
    pg.evaluate(SET, ['az', 150]); pg.wait_for_timeout(600)
    t = pg.inner_text('#wp')
    check('azimuth far from the bearing: the warning (or direct)', 'more than 60' in t or 'flies direct' in t)
    if out: pg.screenshot(path=out + '/az-popup-150.png', full_page=True)
    S.mode('toss'); pg.wait_for_timeout(500)
    pg.evaluate(SET, ['az', 20]); pg.wait_for_timeout(600)
    check('TOSS: the azimuth row', 'AZIMUTH' in pg.inner_text('#wp'))
    check('no error (JDAM)', not errs)

with Session('KoreaU2') as S:
    pg = S.pg; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    S.pick('Weasel 2')
    load(pg, 'CBU-105/B')
    S.mode('toss'); pg.wait_for_timeout(500)
    pg.click('[data-set=fzmode][data-v=c2]'); pg.wait_for_timeout(700)
    check('WCMD in C2: the zone slider stays', pg.locator('#wp input[data-sl=zonePos]').count() == 1)
    check('WCMD in C2: the footprint of the CBU-97 file', 'CBU-97: full effect' in pg.inner_text('#wp'))
    check('WCMD in C2: azimuth slider', pg.locator('#wp .wazb:not([hidden]) input[data-fz=az]').count() == 1)
    load(pg, 'CBU-103/B')
    check('CBU-103 uses the CBU-87 file', 'CBU-87: full effect' in pg.inner_text('#wp'))
    pg.evaluate(SET, ['az', 40]); pg.wait_for_timeout(600)
    check('WCMD azimuth row', 'AZIMUTH' in pg.inner_text('#wp'))
    check('no error (WCMD)', not errs)

with Session('KoreaU2') as S:
    pg = S.pg; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    S.pick('Weasel 2')
    load(pg, 'AGM-154A JSOW-A')
    S.mode('popup'); pg.wait_for_timeout(600)
    check('JSOW-A: the EGEA slider and the azimuth slider', pg.locator('#wp .wegea:not([hidden])').count() == 1 and pg.locator('#wp .wazb:not([hidden])').count() == 1)
    check('JSOW-A: EGEA row and footprint', 'EGEA' in pg.inner_text('#wp') and 'FOOTPRINT' in pg.inner_text('#wp'))
    pg.evaluate(SET, ['egea', 2500]); pg.wait_for_timeout(500)
    check('EGEA 2500 ft: the footprint grows', '2 500 ft AGL' in pg.inner_text('#wp'))
    if out: pg.screenshot(path=out + '/jsow-egea.png', full_page=True)
    load(pg, 'GBU-39/B SDB /HE')
    check('SDB: azimuth slider, no EGEA', pg.locator('#wp .wazb:not([hidden])').count() == 1 and pg.locator('#wp .wegea:not([hidden])').count() == 0)
    check('no error (JSOW, SDB)', not errs)
# beta.50: ROB (JSOW, SDB), impact option and spacing (JSOW, WCMD)
SEG = "v=>document.querySelector('#wp [data-set=fzimp][data-v='+v+']').click()"
with Session('KoreaU2') as S:
    pg = S.pg; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    S.pick('Weasel 2')
    load(pg, 'AGM-154C JSOW-C')
    S.mode('popup'); pg.wait_for_timeout(600)
    check('JSOW-C: ROB slider, default 2.5 nm, no EGEA', pg.locator('#wp .wrob:not([hidden])').count() == 1 and '2.5 nm' in pg.inner_text('#wp .wrob') and pg.locator('#wp .wegea:not([hidden])').count() == 0)
    check('JSOW-C: impact option', pg.locator('#wp .wimp:not([hidden])').count() == 1 and pg.locator('#wp .wsp:not([hidden])').count() == 0)
    pg.evaluate(SEG, 'side'); pg.wait_for_timeout(700)
    check('side by side: the spacing slider and the IMPACT row', pg.locator('#wp .wsp:not([hidden])').count() == 1 and 'side by side' in pg.inner_text('#wp'))
    if out: pg.screenshot(path=out + '/jsow-side.png', full_page=True)
    pg.evaluate(SEG, 'tandem'); pg.wait_for_timeout(600)
    check('tandem row', 'tandem' in pg.inner_text('#wp'))
    load(pg, 'AGM-154A JSOW-A')
    check('JSOW-A: ROB default 4.0 nm', '4.0 nm' in pg.inner_text('#wp .wrob'))
    load(pg, 'GBU-39/B SDB /HE')
    check('SDB: ROB yes, impact option no', pg.locator('#wp .wrob:not([hidden])').count() == 1 and pg.locator('#wp .wimp:not([hidden])').count() == 0)
    load(pg, 'CBU-105/B')
    check('WCMD: impact option, no ROB', pg.locator('#wp .wimp:not([hidden])').count() == 1 and pg.locator('#wp .wrob:not([hidden])').count() == 0)
    load(pg, 'GBU-31(v)1/B /HE')
    check('JDAM: no ROB and no impact option', pg.locator('#wp .wrob:not([hidden])').count() == 0 and pg.locator('#wp .wimp:not([hidden])').count() == 0)
    check('no error (beta 50)', not errs)
print('READY' if ok else 'FAILED'); sys.exit(0 if ok else 1)
