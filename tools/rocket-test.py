"""A-G > Pop-up and HADB with the rockets: the Rockets line of the Weapon list, the bomb controls dark, the sliders of the page (no new slider),
the red sliders of the training limits (core/rocket.js), the card. Made-up flight plan and load, no BMS file.
Usage: python3 tools/rocket-test.py [folder for the pictures]"""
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
  __app.wpPage._test({ loadKnown: () => true, loadout: () => (window.__noBombs ? [] : [{ name: 'MK-82', n: 6 }]).concat([{ name: 'LAU-68/131 /HE', n: 14 }]), flightGun: () => '20mm M61', gunTable: () => [{ n: 492, name: '20mm M61' }], rocketTable: () => [{ n: 326, name: 'LAU-68/131 /HE' }, { n: 322, name: 'LAU-3/A /HE' }], fplan: () => fp, roeAg: () => true, night: () => false, wxBase: async () => null });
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
        check('beta.77: the Weapon list has the rockets of the loadout only and the gun of the flight (%s)' % opts[:5], 'rkt:LAU-68/131 /HE' in opts and 'rkt:LAU-3/A /HE' not in opts and 'gun:20mm M61' in opts)
        pg.evaluate("()=>{window.__noBombs=1;__app.wpPage.setState({bomb:'auto'})}"); pg.wait_for_timeout(700)
        check('beta.77: Auto with no bomb in the loadout: the rockets', 'LAU-68' in pg.evaluate("()=>document.querySelector('select[data-pick=bomb] option[value=auto]').textContent") and 'ROCKETS' in pg.inner_text('#wpr'))
        pg.evaluate("()=>{window.__noBombs=0;__app.wpPage.setState({bomb:'auto'})}"); pg.wait_for_timeout(700)
        pg.select_option('select[data-pick=bomb]', 'rkt:LAU-68/131 /HE'); pg.wait_for_timeout(800)
        check('the rockets: the sliders of the page, none of the Maverick', all(pg.locator('input[data-sl=%s]' % k).count() == 1 for k in ('diveAngle', 'releaseAltitude', 'releaseSpeed')) and pg.locator('input[data-sl=mAlt]').count() == 0)
        check('...the bomb controls dark and off', pg.locator('.woff [data-num=ripplePulses]').count() == 1 and pg.locator('.woff [data-num=ripplePulses]').is_disabled())
        check('...the line of the rockets in the tip of the card', pg.evaluate("()=>document.body.innerHTML.includes('all the rockets of the launcher at one release')"))
        check('...no impact pattern of a stick, the rockets in the legend', pg.locator('#wpic').is_hidden() and 'Rockets' in pg.inner_text('#wpl1'))
        pg.evaluate(SET, ['diveAngle', 20]); pg.evaluate(SET, ['releaseAltitude', 4000]); pg.evaluate(SET, ['releaseSpeed', 440]); pg.wait_for_timeout(500)
        check('20°, 4 000 ft, 440 KTAS: no red slider', not pg.evaluate(RED('diveAngle')) and not pg.evaluate(RED('releaseAltitude')))
        rv = pg.inner_text('#wpr')
        check('the results: the card of the rockets with the low profile', 'ROCKETS' in rv and 'PROFILE' in rv and 'Low altitude' in rv)
        if OUT: pg.screenshot(path=OUT + '/rocket-popup.png')
        # 1.5.0-beta.100: the cards of a rocket pass had the lines of a bomb (BOMB, AD1 SAFE, MRA)
        CARD = "()=>{const c=__app.wpPage.atkCards()[0];return JSON.stringify([c.sm.foot,c.sm.key||c.sm.keys||c.sm,c.safety])}"
        cj = pg.evaluate(CARD)
        check('Pop-up card: ROCKETS and RECOVER, no fuze and no MRA of a bomb', 'ROCKETS' in cj and 'RECOVER 1' in cj and 'Recovery not below 1' in cj and not any(q in cj for q in ('BOMB', 'AD1', 'MRA', 'undefined', 'NaN', 'RELEASE 0 ft')))
        pg.evaluate(SET, ['releaseAltitude', 1000]); pg.wait_for_timeout(400)
        check('1 000 ft: the pull-out ends under 1 000 ft AGL, Release alt. red', pg.evaluate(RED('releaseAltitude')))
        pg.evaluate(SET, ['releaseAltitude', 5200]); pg.wait_for_timeout(400)
        check('5 200 ft: the recovery over 4 000 ft: high profile, no red', not pg.evaluate(RED('releaseAltitude')) and 'High altitude' in pg.inner_text('#wpr'))
        pg.evaluate(SET, ['diveAngle', 40]); pg.evaluate(SET, ['releaseAltitude', 9000]); pg.wait_for_timeout(400)
        check('40°: over the 30° of the pass, Dive angle red', pg.evaluate(RED('diveAngle')))
        pg.evaluate(SET, ['diveAngle', 10]); pg.evaluate(SET, ['releaseAltitude', 4000]); pg.wait_for_timeout(400)
        check('10° / 4 000 ft: no red, the rocket arrives', not pg.evaluate(RED('releaseAltitude')))
        pg.click('#wp [data-mode=hadb]'); pg.wait_for_timeout(800)
        check('HADB: the Rockets line too', pg.locator('select[data-pick=bomb] option[value="rkt:LAU-68/131 /HE"]').count() == 1)
        pg.select_option('select[data-pick=bomb]', 'rkt:LAU-68/131 /HE'); pg.wait_for_timeout(700)
        cj = pg.evaluate(CARD)
        check('HADB card: the same', 'ROCKETS' in cj and 'RECOVER' in cj and not any(q in cj for q in ('BOMB', 'AD1', 'MRA', 'RELEASE 0 ft')))
        pg.evaluate(SET, ['diveAngle', 25]); pg.evaluate(SET, ['releaseAltitude', 6000]); pg.wait_for_timeout(500)
        check('HADB 25° / 6 000 ft: no red', not pg.evaluate(RED('releaseAltitude')) and not pg.evaluate(RED('diveAngle')))
        if OUT: pg.screenshot(path=OUT + '/rocket-hadb.png')
        pg.click('#wp [data-mode=toss]'); pg.wait_for_timeout(800)
        check('TOSS: no Rockets line, a bomb', pg.locator('select[data-pick^=rkt] option').count() == 0 and pg.locator('select[data-pick=bomb] option[value^=rkt]').count() == 0)
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(700)
        pg.select_option('select[data-pick=bomb]', pg.evaluate("()=>{const o=[...document.querySelectorAll('select[data-pick=bomb] option')].map(o=>o.value);return o.find(v=>v.startsWith('ld:'))||(o.includes('500')?'500':'auto')}"))  # a bomb by hand: its loadout line (1.5.0-beta.83: the classes only without a weapon in the loadout); pg.wait_for_timeout(700)
        check('a bomb chosen: the bomb controls on again', pg.locator('.woff [data-num=ripplePulses]').count() == 0)
        check('no JavaScript error (%s)' % errs[:2], not errs)
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
