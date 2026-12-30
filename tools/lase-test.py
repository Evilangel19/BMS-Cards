"""A-G > Pop-up, HADB and TOSS: buddy lasing of the laser bombs and of the AGM-65L (1.5.0-beta.89): the role of the element, the orbit (HADB) and the pass
(Pop-up, TOSS), the red and yellow checks, the code of the lead, the PPT, Apply (the codes only), the cards, back to Attack. Made-up plan, load and mask.
Usage: python3 tools/lase-test.py [folder for the pictures]"""
import os, subprocess, sys, time, json
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8993
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
FT = 3280.84
pt = lambda x, y: '%.6f, %.6f, 0.000000' % (y * FT, x * FT)
INI = '\r\n'.join(['[MISSION]', 'title=x', '[STPT]'] + ['target_%d=%s, 0' % (i, pt(500, 400 + i * 30)) for i in range(5)] +
                  ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(15)] + ['[NAV OFFSETS]'] + ['OA%d-%d=0,0,0' % (a, n) for n in range(1, 25) for a in (1, 2)] +
                  ['VRP-1=0,0,0,0', 'VRPPUP-1=0,0,0,0', 'VIP-1=0,0,0,0', 'VIPPUP-1=0,0,0,0', 'Modesel=vrp', '[Laser]', 'LaserTGP=1523', 'LaserLST=1523', 'LaserST=8', ''])
# STPT 4 the target at 10:20; a mask made up: free on the right, a wall on the left
SETUP = r"""o => {
  const H = 3600000, M = 60000;
  const fp = [[1, 500, 400, 9.5 * H], [2, 500, 430, 10 * H], [3, 500, 460, 10 * H + 14 * M], [4, 500, 490, 10 * H + 20 * M], [5, 500, 520, 10.8 * H]].map(([n, x, y, arr]) => ({ n, x, y, arr, act: n == 1 ? 1 : n == 4 ? 15 : n == 5 ? 7 : 0 }));
  __app.wpPage._test({ loadKnown: () => true, loadout: k => [{ name: o.name || 'GBU-12B/B /HE', n: 4 }, ...(o.noTgp === k ? [] : [{ name: o.pod || 'AN/AAQ-14 LANTIRN', n: 1 }])], flightGun: () => '20mm M61',
    bombTable: () => [{ name: 'GBU-12B/B /HE', guid: 8, lb: 500, wt: 610 }, { name: 'GBU-54/B /HE', guid: 0, lb: 500, wt: 560 }, { name: 'MK-82', guid: 0, lb: 500, wt: 500 }],
    fplan: () => fp, roeAg: () => true, night: () => false, wxBase: async () => o.base ?? null, seat: () => ({ n: o.seat ?? 2, size: 4 }), codeOf: k => ['1511', '1512', '1513', '1514'][k],
    acName: () => 'X' + (o.mask === false ? 0 : 1), tgpMask: async n => n == 'X0' ? null : ({ x: [-180, -80, -80, 0, 0, 150, 180], y: [-30, -12, 10, 10, 60, 40, -30] }), elev: o.hill ? async P => P.map((p, i) => i ? o.hill : 0) : async P => P.map(() => 0) });
}"""
def setv(pg, f, v):
    pg.evaluate("([f,v])=>{const e=document.querySelector('[data-bl='+f+']');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [f, v]); pg.wait_for_timeout(350)
LZ = lambda pg: pg.evaluate("()=>JSON.parse(JSON.stringify(__app.wpPage._lase()))")
ROW = lambda pg, f: pg.locator('.slr.bad input[data-bl=%s]' % f).count() == 1
def lase(pg, mode):
    pg.click('#wp [data-mode=%s]' % mode); pg.wait_for_timeout(600)
    pg.evaluate("m=>__app.wpPage.setState({mode:m,tgt:'r:4',src:'dtc',bomb:'auto'})", mode); pg.wait_for_timeout(500)
    pg.click('[data-split]'); pg.wait_for_timeout(500)
def cards(pg, name):
    if not OUT: return
    urls = pg.evaluate("async()=>{const a=await import('/app/js/core/atkcard.js'),s=await __app.wpPage.allCards();return s.filter(z=>/ELEMENT/.test(z.name)).map(z=>[z.name,z.c.toDataURL('image/png')])}")
    import base64
    for i, (n, u) in enumerate(urls): open(os.path.join(OUT, 'lase-card-%s-%d.png' % (name, i)), 'wb').write(base64.b64decode(u.split(',')[1]))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1700, 'height': 1250}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {})
        pg.click('[data-t=wp]'); pg.wait_for_timeout(600)
        # ---- HADB: the orbit
        lase(pg, 'hadb')
        check('GBU-12, split: the role of the element', pg.locator('[data-role=lase]').count() == 1)
        pg.click('[data-who=elem]'); pg.wait_for_timeout(500)
        e0 = pg.evaluate("()=>{const e=document.querySelector('[data-sl=diveAngle]');e.value=35;e.dispatchEvent(new Event('input',{bubbles:true}));return e.value}"); pg.wait_for_timeout(400)
        pg.click('[data-role=lase]'); pg.wait_for_timeout(700)
        z = LZ(pg); rv = pg.inner_text('#wpr')
        check('HADB: LASE while the element is shown: the orbit, no sliders of an attack', z and z['lasing'] and z['g']['bank'] > 15 and 'ORBIT' in rv and pg.locator('input[data-sl]').count() == 0 and pg.locator('input[data-bl]').count() == 4)
        check('...12 s before the impact, off 5 s after', abs(z['t']['on'] - (z['fall'] - 12)) < 1e-6 and abs(z['t']['hold'] - 17) < 1e-6)
        check('...nothing red', not z['ck']['red'] and pg.locator('.slr.bad,.wrow.bad').count() == 0)
        check('...the code of the lead (datacard), the seat #3', z['code'] == 1511 and pg.inner_text('[data-lasecode]') == '1511')
        check('...the clock: the impact at 10:20:00, the laser at 10:19:48', '10:19:48' in rv and '10:20:05' in rv)
        check('...the timeline in the place of the impact pattern', 'TIMELINE' in pg.inner_text('#wpic').upper() and 'laser 1511 by #3' in pg.inner_text('#wpic'))
        pg.wait_for_timeout(1500)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'lase-hadb.png'))
        cards(pg, 'hadb')
        pg.click('[data-bldir=L]'); pg.wait_for_timeout(400)
        check('target on the left: the turn hides it, red', LZ(pg)['g']['masked'] and pg.locator('.wrow.bad[data-blrow=dir]').count() == 1)
        pg.click('[data-bldir=R]'); pg.wait_for_timeout(300)
        setv(pg, 'rng', 16); check('16 NM with the AN/AAQ-14: Laser range red', ROW(pg, 'rng'))
        pg.evaluate(SETUP, {'pod': 'AN/AAQ-33 SNIPER'}); setv(pg, 'rng', 16.5); check('...not with the Sniper', not ROW(pg, 'rng'))
        pg.evaluate(SETUP, {}); setv(pg, 'rng', 6); setv(pg, 'alt', 28000); check('28 000 ft with the AN/AAQ-14: Laser alt. red', ROW(pg, 'alt'))
        setv(pg, 'alt', 15000)
        pg.evaluate(SETUP, {'noTgp': 2}); setv(pg, 'off', 25); check('no TGP on #3: red', any('No TGP on #3' in x for x in LZ(pg)['ck']['red']))
        pg.evaluate(SETUP, {'hill': 9000}); setv(pg, 'off', 30); pg.wait_for_timeout(900); check('a ridge between the TGP and the target: red', any('ground hides' in x for x in LZ(pg)['ck']['red']) and ROW(pg, 'alt'))
        pg.evaluate(SETUP, {'mask': False}); setv(pg, 'off', 25); pg.click('[data-bldir=L]'); pg.wait_for_timeout(300)
        check('no BMS folder: the mask is not checked, and it is written', not LZ(pg)['g']['masked'] and 'not checked' in pg.inner_text('#wpr'))
        pg.click('[data-bldir=R]'); pg.evaluate(SETUP, {}); setv(pg, 'off', 30)
        # Apply: the laser only
        n0 = pg.evaluate("()=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k=='OA1-4')||{}).v")
        check('Apply is ready', not pg.evaluate("()=>document.querySelector('#wpapply').classList.contains('nil')"))
        pg.click('#wpapply'); pg.wait_for_timeout(700)
        check('Apply for #3: the TGP code of the lead, 12 s, no offsets', pg.evaluate("()=>[(__app.lines.find(l=>l.s=='Laser'&&l.k=='LaserTGP')||{}).v,(__app.lines.find(l=>l.s=='Laser'&&l.k=='LaserST')||{}).v].map(String)") == ['1511', '12'] and pg.evaluate("()=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k=='OA1-4')||{}).v") == n0)
        check('...then Apply is dim', pg.evaluate("()=>document.querySelector('#wpapply').classList.contains('nil')"))
        # the PPT
        t0 = pg.inner_text('[data-lpppt]'); pg.click('[data-lpppt]'); pg.wait_for_timeout(400)
        t1 = pg.inner_text('[data-lpppt]'); setv(pg, 'off', 45); t2 = pg.inner_text('[data-lpppt]')
        check('the PPT: Write, Remove, and Move after a slider (%s | %s | %s)' % (t0, t1, t2), t0.startswith('Write') and t1.startswith('Remove') and t2.startswith('Move'))
        pg.click('[data-lpppt]'); pg.wait_for_timeout(300); pg.click('[data-lpppt]'); pg.wait_for_timeout(300)
        check('...moved, then removed', pg.inner_text('[data-lpppt]').startswith('Write'))
        # the lead
        pg.click('[data-who=lead]'); pg.wait_for_timeout(700); rv = pg.inner_text('#wpr')
        check('the lead: its attack, the laser by #3', pg.locator('input[data-sl=diveAngle]').count() == 1 and 'by #3 (buddy)' in rv and 'Lead and element' not in rv)
        c = pg.evaluate("()=>JSON.stringify(__app.wpPage.atkCards().map(c=>[c.role,c.sm.title,c.sm.foot]))")
        check('...its Smart card: LASER BY #3 · CODE 1511; the one of the element: LASE', 'LASER BY #3' in c and 'LASE (BUDDY)' in c)
        # back to Attack: the attack of the element as it was
        pg.click('[data-role=atk]'); pg.wait_for_timeout(300); pg.click('[data-who=elem]'); pg.wait_for_timeout(500)
        check('back to Attack: the attack of the element as it was (35°)', pg.input_value('input[data-sl=diveAngle]') == e0)
        pg.click('[data-role=lase]'); pg.wait_for_timeout(500)
        # another weapon while LASE is shown
        pg.evaluate(SETUP, {'name': 'MK-82'}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(700)
        check('a loadout with no laser weapon: no LASE, the attack of the element', LZ(pg) is None and pg.input_value('input[data-sl=diveAngle]') == e0)
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(600)
        # ---- Pop-up, TOSS: the pass
        for m in ('popup', 'toss'):
            lase(pg, m); pg.click('[data-role=lase]'); pg.wait_for_timeout(300); pg.click('[data-who=elem]'); pg.wait_for_timeout(700)
            z = LZ(pg); rv = pg.inner_text('#wpr')
            check('%s: one straight pass, wings level (%s)' % (m, z['ck']), z['g']['bank'] == 0 and 'PASS' in rv and [s[0] for s in z['segs']] == ['lasein', 'lase', 'laseout'] and not z['ck']['red'])
            pg.wait_for_timeout(1200)
            if OUT: pg.screenshot(path=os.path.join(OUT, 'lase-%s.png' % m))
            cards(pg, m)
        # ---- the lead and the element too near at the same time (1.5.0-beta.90): the lead of a HADB comes in across the orbit, the one of a Pop-up goes out
        # behind the pass
        found = {}
        for m, alts, offs, eg in (('hadb', range(14000, 21000, 1000), range(-120, 125, 10), None), ('popup', (1000, 2000), range(-60, 65, 5), 180)):
            pg.click('#wp [data-mode=%s]' % m); pg.wait_for_timeout(500)
            if pg.locator('[data-role]').count() == 0: pg.click('[data-split]'); pg.wait_for_timeout(300)
            if eg:
                pg.click('[data-who=lead]'); pg.wait_for_timeout(300)
                pg.evaluate("h=>{document.querySelector('[data-set=oa2Mode][data-v=egress]').click();const e=document.querySelector('[data-sl=egressHeading]');e.value=h;e.dispatchEvent(new Event('input',{bubbles:true}))}", eg); pg.wait_for_timeout(400)
            if not pg.locator('[data-role=lase].on').count(): pg.click('[data-role=lase]'); pg.wait_for_timeout(300)
            pg.click('[data-who=elem]'); pg.wait_for_timeout(400)
            check('%s: the start values: not too near' % m, LZ(pg)['near'] is None)
            hits, N = [], 0
            for al in alts:
                for of in offs:
                    pg.evaluate("([a,o])=>{const S=__app.wpPage.state(),k=S.mode;S.bl[k].alt=a;S.bl[k].off=o;__app.wpPage.setState(S)}", [al, of]); pg.wait_for_timeout(60); z = LZ(pg); N += 1
                    if z and z['near']: hits.append((al, of, z['near']))
            print('    %s: %d of %d too near' % (m, len(hits), N), [(a, o, round(n['nm'], 2), round(n['ft']), round(n['t'])) for a, o, n in hits][:6])
            # Pop-up: the lead goes out behind the element, that already leaves: no place is too near (seen with 50 places, 2026-12-30)
            check('%s: %s' % (m, 'some places too near, not all, all under the limits' if m == 'hadb' else 'the lead going out behind the element: not too near'), (0 < len(hits) < N if m == 'hadb' else not hits) and all(n['nm'] < .5 and n['ft'] < 500 for _, _, n in hits))
            if hits:
                pg.evaluate("([a,o])=>{const S=__app.wpPage.state(),k=S.mode;S.bl[k].alt=a;S.bl[k].off=o;__app.wpPage.setState(S)}", hits[0][:2]); pg.wait_for_timeout(400)
                check('...the yellow line on the page of the element', '#1 and #3 pass' in pg.inner_text('#wpr'))
                if OUT: pg.wait_for_timeout(900); pg.screenshot(path=os.path.join(OUT, 'lase-near-%s.png' % m))
                pg.click('[data-who=lead]'); pg.wait_for_timeout(500); check('...and on the page of the lead', '#1 and #3 pass' in pg.inner_text('#wpr')); pg.click('[data-who=elem]'); pg.wait_for_timeout(400)
        # ---- the tab Attack
        pg.click('#wp [data-mode=harm]'); pg.wait_for_timeout(500)
        check('the tabs: Attack and six others, no bar of the attacks on HARM', pg.locator('#wp .wtabs [role=tab]').count() == 7 and pg.locator('#wp .atksub').count() == 0)
        pg.click('#wp [data-atk]'); pg.wait_for_timeout(500)
        check('...Attack opens the attack used last (Pop-up), its bar', pg.evaluate("()=>__app.wpPage.mode()") == 'popup' and pg.locator('#wp .atksub [data-mode=popup].on').count() == 1 and pg.locator('#wp [data-atk].on').count() == 1)
        setv(pg, 'rng', 3); setv(pg, 'spd', 550); setv(pg, 'alt', 17000); check('a range too short for the altitude or the leg: red', ROW(pg, 'rng'))
        check('no page errors %s' % errs[:3], not errs)
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
