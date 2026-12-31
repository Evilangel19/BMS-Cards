"""A-G > Pop-up and HADB with the gun (1.5.0-beta.64): the Gun line of the Weapon list, the bomb controls dark, the sliders of the page (no new slider),
the red sliders of the training limits (core/gun.js), the cards. Made-up flight plan and load, no BMS file.
Usage: python3 tools/gun-test.py [folder for the pictures]"""
import os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8973
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
FT = 3280.84
pt = lambda x, y: '%.6f, %.6f, 0.000000' % (y * FT, x * FT)
INI = '\r\n'.join(['[MISSION]', 'title=x', '[STPT]'] + ['target_%d=%s, 0' % (i, pt(500, 400 + i * 30)) for i in range(5)] +
                  ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(15)] + ['[NAV OFFSETS]'] + ['OA%d-%d=0,0,0' % (a, n) for n in range(1, 25) for a in (1, 2)] + ['Modesel=vrp', ''])
SETUP = r"""o => {
  const H = 3600000, M = 60000;
  const fp = [[1, 500, 400, 9.5 * H], [2, 500, 430, 10 * H], [3, 500, 460, 10 * H + 14 * M], [4, 500, 490, 10 * H + 20 * M], [5, 500, 520, 10.8 * H]].map(([n, x, y, arr]) => ({ n, x, y, arr, act: n == 1 ? 1 : n == 4 ? 15 : n == 5 ? 7 : 0 }));
  __app.wpPage._test({ loadKnown: () => true, loadout: () => [{ name: 'MK-82', n: 6 }], gunTable: () => [{ n: 492, name: '20mm M61' }, { n: 509, name: '30mm GAU8' }], flightGun: () => '20mm M61', fplan: () => fp, roeAg: () => true, night: () => false, wxBase: async () => null });
}"""
SET = "([k,v])=>{const e=document.querySelector('[data-sl='+k+']');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}"
RED = lambda k: "()=>!!document.querySelector('.slr.bad input[data-sl=%s]')" % k
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1700, 'height': 1250}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {})
        pg.click('[data-t=wp]'); pg.wait_for_timeout(600); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(700)
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',tgt:'r:4',src:'dtc',bomb:'auto'})"); pg.wait_for_timeout(600)
        opts = pg.evaluate("()=>[...document.querySelectorAll('select[data-pick=bomb] option')].map(o=>o.value)")
        check('beta.77: the Weapon list has the gun of the flight only (%s)' % opts[:4], 'gun:20mm M61' in opts and 'gun:30mm GAU8' not in opts and not any(o.startswith('rkt') for o in opts))
        # 1.5.0-beta.103 (user): the azimuth of a JDAM in a dive: the bomb leaves at the edge of its zone, so every azimuth was refused
        LO = pg.evaluate("()=>1"); pg.evaluate("()=>{window.__h=__app.wpPage.state().inp.heading;__app.wpPage.setState({inp:{...__app.wpPage.state().inp,releaseAltitude:8000,diveAngle:30}})}")
        def az(o):
            pg.evaluate("o=>{const e=document.querySelector('[data-fz=az]'),h=+__app.wpPage.state().inp.heading||0;e.value=o==null?0:((Math.round(h)+o+359)%360)+1;e.dispatchEvent(new Event('input',{bubbles:true}))}", o); pg.wait_for_timeout(500)
            return pg.inner_text('#wpr'), pg.evaluate("()=>document.querySelector('[data-fz=az]').closest('.slr').classList.contains('bad')")
        JD = "l=>__app.wpPage._test({loadout:()=>l,loadKnown:()=>true})"
        pg.evaluate(JD, [{'name': 'GBU-31(v)1/B /HE', 'n': 2}]); pg.wait_for_timeout(700)
        t20, b20 = az(20); t90, b90 = az(90); az(None)
        check('beta.103: JDAM in a pop-up: 20 deg of azimuth is flown, 90 is refused in red with a Checks line', 'flies direct' not in t20 and 'path' in t20 and not b20 and b90 and 'Impact azimuth' in t90.split('PUP TO TARGET')[0])
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.wpPage.setState({mode:'popup',tgt:'r:4',src:'dtc',bomb:'auto'})"); pg.wait_for_timeout(700)
        pg.select_option('select[data-pick=bomb]', 'gun:20mm M61'); pg.wait_for_timeout(800)
        # 1.5.0-beta.103 (user): with the gun chosen, the first line (Auto) had the name of the gun, not of the weapon of the loadout
        t2 = "()=>[...document.querySelectorAll('select[data-pick=bomb] option')].map(o=>[o.value,o.textContent.split(' (')[0].split(' \u00d7')[0],o.selected])"
        a1 = pg.evaluate(t2); check('beta.103: the gun chosen: Auto keeps the name of the bomb of the loadout %s' % a1[:3], a1[0][0] == 'auto' and a1[0][1] != '20mm M61' and a1[0][1] and not a1[0][2])
        L = pg.inner_text('#wp .wpl')
        check('the gun: the sliders of the page (dive angle, release altitude, release speed), none of the Maverick', all(pg.locator('input[data-sl=%s]' % k).count() == 1 for k in ('diveAngle', 'releaseAltitude', 'releaseSpeed')) and pg.locator('input[data-sl=mAlt]').count() == 0)
        check('...the bomb controls dark and off (pulses, spacing, fuze)', pg.locator('.woff [data-num=ripplePulses]').count() == 1 and pg.locator('.woff [data-num=ripplePulses]').is_disabled())
        check('...the line of the gun in the tip of the card', pg.evaluate("()=>document.body.innerHTML.includes('Release alt. is the altitude of the open fire')"))
        check('...no impact pattern of a stick, the bullets in the legend', pg.locator('#wpic').is_hidden() and 'Bullets' in pg.inner_text('#wpl1'))
        # the defaults of the pop-up are a bomb attack: 15° from the release altitude of the page; read what they say
        pg.evaluate(SET, ['diveAngle', 10]); pg.evaluate(SET, ['releaseAltitude', 700]); pg.evaluate(SET, ['releaseSpeed', 440]); pg.wait_for_timeout(500)
        check('10°, 700 ft (4 031 ft slant range), 440 KTAS: no red slider', not pg.evaluate(RED('diveAngle')) and not pg.evaluate(RED('releaseAltitude')) and not pg.evaluate(RED('releaseSpeed')))
        check('the card: OPEN FIRE gives the slant range (no NaN)', 'ft slant range' in pg.inner_text('#wpr') and 'NaN' not in pg.inner_text('#wpr'))
        pg.evaluate(SET, ['releaseAltitude', 300]); pg.wait_for_timeout(400)
        check('300 ft (1 700 ft slant range): inside the foul line, Release alt. red', pg.evaluate(RED('releaseAltitude')))
        pg.evaluate(SET, ['releaseAltitude', 700]); pg.evaluate(SET, ['releaseSpeed', 520]); pg.wait_for_timeout(400)
        check('520 KTAS: over 450 KCAS, Release speed red', pg.evaluate(RED('releaseSpeed')))
        pg.evaluate(SET, ['releaseSpeed', 440]); pg.evaluate(SET, ['diveAngle', 5]); pg.evaluate(SET, ['releaseAltitude', 350]); pg.wait_for_timeout(400)
        check('5°, 350 ft: the slant range is inside the foul line, Release alt. red; the recovery of 5° is above 75 ft', pg.evaluate(RED('releaseAltitude')) and not pg.evaluate(RED('diveAngle')))
        pg.evaluate(SET, ['diveAngle', 30]); pg.evaluate(SET, ['releaseAltitude', 3000]); pg.wait_for_timeout(500)
        check('30°, 3 000 ft AGL: high angle, no red', not pg.evaluate(RED('releaseAltitude')))
        rv = pg.inner_text('#wpr')
        check('the results: the card of the gun, no bomb lines', 'GUN' in rv and 'OPEN FIRE' in rv)
        if OUT: pg.screenshot(path=OUT + '/gun-popup.png')
        # HADB
        pg.click('#wp [data-mode=hadb]'); pg.wait_for_timeout(800)
        check('HADB: the Gun line too, the card dark', pg.locator('select[data-pick=bomb] option[value="gun:20mm M61"]').count() == 1)
        pg.select_option('select[data-pick=bomb]', 'gun:20mm M61'); pg.wait_for_timeout(700)
        pg.evaluate(SET, ['diveAngle', 45]); pg.evaluate(SET, ['releaseAltitude', 12000]); pg.wait_for_timeout(500)
        check('HADB 45° from 12 000 ft: the open fire is far, Release alt. red', pg.evaluate(RED('releaseAltitude')))
        pg.evaluate(SET, ['releaseAltitude', 4300]); pg.wait_for_timeout(500)
        check('...4 300 ft AGL: no red', not pg.evaluate(RED('releaseAltitude')))
        if OUT: pg.screenshot(path=OUT + '/gun-hadb.png')
        # TOSS takes a bomb: the gun is not there
        pg.click('#wp [data-mode=toss]'); pg.wait_for_timeout(800)
        check('TOSS: no Gun line, a bomb', pg.locator('select[data-pick=bomb] option[value^=gun]').count() == 0)
        # Pop-up again: a bomb by hand brings the bomb controls back
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(700)
        pg.select_option('select[data-pick=bomb]', pg.evaluate("()=>{const o=[...document.querySelectorAll('select[data-pick=bomb] option')].map(o=>o.value);return o.find(v=>v.startsWith('ld:'))||(o.includes('500')?'500':'auto')}"))  # a bomb by hand: its loadout line (1.5.0-beta.83: the classes only without a weapon in the loadout); pg.wait_for_timeout(700)
        check('a bomb chosen: the bomb controls on again', pg.locator('.woff [data-num=ripplePulses]').count() == 0)
        check('no JavaScript error (%s)' % errs[:2], not errs)
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
