"""A-G > Attack > Level (1.5.0-beta.91): the page, the results, OA1 on the release point, the own laser (mask, range, top altitude), the ceiling, the kits
not orange, buddy lasing in an orbit, Apply, the cards. Made-up plan, load and mask.
Usage: python3 tools/level-test.py [folder for the pictures]"""
import base64, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8994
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
# STPT 4 the target; a mask made up: free on the right, a wall on the left
SETUP = r"""o => {
  const H = 3600000, M = 60000;
  const fp = [[1, 500, 400, 9.5 * H], [2, 500, 430, 10 * H], [3, 500, 460, 10 * H + 14 * M], [4, 500, 490, 10 * H + 20 * M], [5, 500, 520, 10.8 * H]].map(([n, x, y, arr]) => ({ n, x, y, arr, act: n == 1 ? 1 : n == 4 ? 15 : n == 5 ? (o.two ? 15 : 7) : 0 }));
  __app.wpPage._test({ loadKnown: () => true, loadout: k => [{ name: (k >= 2 && o.ename) || o.name || 'GBU-12B/B /HE', n: 4 }, ...(o.noTgp === k ? [] : [{ name: 'AN/AAQ-14 LANTIRN', n: 1 }])], flightGun: () => '20mm M61',
    bombTable: () => [{ name: 'GBU-12B/B /HE', guid: 8, lb: 500, wt: 610 }, { name: 'GBU-31(V)1/B', guid: 0, lb: 2000, wt: 2040 }, { name: 'MK-82', guid: 0, lb: 500, wt: 500 }],
    fplan: () => fp, roeAg: () => true, night: () => false, wxBase: async () => o.base ?? null, seat: () => ({ n: o.seat ?? 0, size: 4 }), codeOf: k => ['1511', '1512', '1513', '1514'][k],
    acName: () => 'X1', tgpMask: async n => ({ x: [-180, -80, -80, 0, 0, 150, 180], y: [-30, -12, 10, 10, 60, 40, -30] }), elev: async P => P.map(() => 0) });
}"""
def setsl(pg, f, v):
    pg.evaluate("([f,v])=>{const e=document.querySelector('input[data-sl='+f+']');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [f, v]); pg.wait_for_timeout(450)
RED = lambda pg: pg.inner_text('#wpr')
ROW = lambda pg, f: pg.locator('.slr.bad input[data-sl=%s]' % f).count() == 1
ln = lambda pg, k: pg.evaluate("k=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k==k)||{}).v", k)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1700, 'height': 1250}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {})
        pg.click('[data-t=wp]'); pg.wait_for_timeout(600)
        pg.click('#wp [data-atk]'); pg.wait_for_timeout(400)
        pg.click('#wp .atksub [data-mode=level]'); pg.wait_for_timeout(600)
        pg.evaluate("()=>__app.wpPage.setState({mode:'level',tgt:'r:4',src:'dtc',bomb:'auto',ref:'vrp'})"); pg.wait_for_timeout(900)
        rv = RED(pg)
        check('Level: the fourth page of Attack, open', pg.locator('#wp .atksub [data-mode]').all_inner_texts() == ['Pop-up', 'HADB', 'TOSS', 'Level'] and pg.locator('#wp .atksub [data-mode=level].on').count() == 1)
        check('...the sliders: Release alt., Release speed, Heading, Line-up, Turn angle, Egress range', all(pg.locator('input[data-sl=%s]' % f).count() == 1 for f in ('releaseAltitude', 'releaseSpeed', 'heading', 'lineUp', 'egressAngle', 'egressRange')))
        check('...defaults 20 000 ft AGL, 450 KTAS, 6.0 NM, 90°', pg.input_value('input[data-sl=releaseAltitude]') == '20000' and pg.input_value('input[data-sl=releaseSpeed]') == '450' and pg.input_value('input[data-sl=lineUp]') == '6' and pg.input_value('input[data-sl=egressAngle]') == '90')
        check('...no PUP; OA1 on the release point at the release altitude', 'PUP' not in pg.inner_text('#wpr .dt') and 'OA1 · STPT 4 · release' in pg.inner_text('#wpr .dt') and '20 000' in pg.inner_text('#wpr .dt'))
        check('...the results: LINE-UP, EGRESS, the own laser rows', all(x in rv for x in ('LINE-UP', 'EGRESS HDG', 'LASER', 'TGP RANGE', 'TGP MASK')))
        check('...the escape: wings level, then the turn', 'Wings level for 2 s after the release' in rv)
        check('...nothing red', pg.locator('.slr.bad,.wrow.bad').count() == 0)
        pg.wait_for_timeout(1200)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'level.png'), full_page=True)
        # the own laser
        setsl(pg, 'releaseAltitude', 8000); setsl(pg, 'egressAngle', 180)
        check('8 000 ft, a turn of 180° to the left: the target hidden from the TGP, Turn angle red', 'hides the target from the TGP' in RED(pg) and ROW(pg, 'egressAngle'))
        pg.click('[data-set=egressSide][data-v=right]'); pg.wait_for_timeout(500)
        check('...to the right: clear', 'hides the target' not in RED(pg))
        setsl(pg, 'egressAngle', 90); setsl(pg, 'releaseAltitude', 30000)
        check('30 000 ft AGL with the AN/AAQ-14: Release alt. red', 'does not fire above 25 000' in RED(pg) and ROW(pg, 'releaseAltitude'))
        setsl(pg, 'releaseAltitude', 20000)
        # the ceiling of a level delivery
        pg.evaluate(SETUP, {'base': 1200}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(900)
        check('cloud base 1 200 ft AGL: no level delivery', 'no level delivery under 1500' in RED(pg))
        pg.evaluate(SETUP, {'base': 9000}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(900)
        check('cloud base 9 000 ft AGL, a laser bomb at 20 000 ft: Release alt. red', 'the pod does not see the target' in RED(pg) and ROW(pg, 'releaseAltitude'))
        # a JDAM: Level is never orange (a dive over 30° is)
        pg.evaluate(SETUP, {'name': 'GBU-31(V)1/B'}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(700)
        check('a JDAM: the Level tab is not orange', pg.locator('#wp .atksub [data-mode=level].warn').count() == 0 and 'LASER' not in RED(pg))
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(700)
        # Apply
        check('Apply is ready', 'nil' not in (pg.get_attribute('#wpapply', 'class') or '').split())
        pg.click('#wpapply'); pg.wait_for_timeout(1200)
        o1 = (ln(pg, 'OA1-4') or '0,0,0').split(',')
        check('Apply: OA1-4 on the release point, 20 000 ft over the target (%s)' % ln(pg, 'OA1-4'), float(o1[1]) > 10000 and abs(float(o1[2]) - 20000) < 2 and ln(pg, 'OA2-4'))
        check('...the Laser section: the codes and 12 s', pg.evaluate("()=>(__app.lines.find(l=>l.s=='Laser'&&l.k=='LaserST')||{}).v") in ('12', 12))
        # the cards
        c = pg.evaluate("()=>JSON.stringify(__app.wpPage.atkCards().map(c=>[c.sm.title,c.sm.key,c.sm.foot]))")
        check('the Smart card: LEVEL, VRP, REL RNG, RUN-IN, EGRESS (%s)' % c[:160], 'LEVEL' in c and 'REL RNG' in c and 'RUN-IN' in c and 'EGRESS' in c)
        if OUT:
            import base64
            for i, (n, u) in enumerate(pg.evaluate("async()=>{const s=await __app.wpPage.allCards();return s.map(z=>[z.name,z.c.toDataURL('image/png')])}")):
                open(os.path.join(OUT, 'level-card-%d.png' % i), 'wb').write(base64.b64decode(u.split(',')[1])); print('    card', i, n)
        ro = pg.evaluate("()=>JSON.stringify(__app.wpPage._fill())")
        check('the ROE block: LEVEL (%s)' % ro, '"kind":"LEVEL"' in ro and '"ceil":1500' in ro)
        # buddy lasing: the orbit
        pg.evaluate(SETUP, {'seat': 2}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(500)
        pg.click('[data-split]'); pg.wait_for_timeout(500)
        pg.click('[data-who=elem]'); pg.wait_for_timeout(400)
        pg.click('[data-role=lase]'); pg.wait_for_timeout(800)
        z = pg.evaluate("()=>JSON.parse(JSON.stringify(__app.wpPage._lase()))")
        print(z and z['g']); check('split, LASE: the element in an orbit, as HADB', z and z['g'].get('ok') and z['lasing'] and z['g']['bank'] > 15 and 'ORBIT' in RED(pg))
        kd = pg.evaluate("()=>__app.wpPage.atkCards().map(c=>c.kind)")
        check('LASE: the classic card has the name of the page (%s)' % kd, 'LASE (buddy) · LEVEL' in kd)
        pg.wait_for_timeout(1200)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'level-lase.png'))
        # ---- 1.5.0-beta.92: the corrections of the check of beta.91
        if pg.locator('[data-split]').inner_text() == 'Rejoin': pg.click('[data-split]'); pg.wait_for_timeout(400)
        pg.evaluate("()=>__app.wpPage.setState({mode:'level',tgt:'r:4',src:'dtc',bomb:'auto',ref:'vrp',grp:{}})"); pg.wait_for_timeout(600)
        pg.click('[data-set=egressSide][data-v=left]'); pg.wait_for_timeout(500)  # the lead turns left (the checks above left it on the right)
        OA2 = "()=>{const e=__app.wpPage._dc().oa2;return e&&[(e[0]-490*3280.84)/6076,(e[1]-500*3280.84)/6076]}"
        pg.click('[data-split]'); pg.wait_for_timeout(500); a0 = pg.evaluate(OA2)
        pg.click('[data-who=elem]'); pg.wait_for_timeout(600); a1 = pg.evaluate(OA2)
        check('Mirror: the element turns to the other side (%s, %s)' % (a0, a1), abs(a0[1] + a1[1]) < .1 and abs(a0[1]) > 3 and pg.evaluate("()=>__app.wpPage.state().level.egressSide") == 'right')
        pg.click('[data-egsplit]'); pg.wait_for_timeout(600); a2 = pg.evaluate(OA2)
        check('one egress for the flight: the element goes out with the lead (%s)' % a2, abs(a0[1] - a2[1]) < .1 and abs(a0[0] - a2[0]) < .1)
        pg.click('[data-split]'); pg.wait_for_timeout(500)
        def elev(f): pg.evaluate("f=>__app.wpPage.setElev(eval(f))", f); pg.wait_for_timeout(1300)
        elev("async P=>P.map(p=>p.e<500*3280.84-3*6076?22000:0)"); r = RED(pg)
        check('a ridge under the egress: red, Release alt.', 'Egress' in r and 'below the ground' in r and ROW(pg, 'releaseAltitude'))
        elev("async P=>P.map(p=>{const d=Math.hypot(p.n-490*3280.84,p.e-500*3280.84);return d>4000&&d<9000?17000:0})"); r = RED(pg)
        check('a ridge between the aircraft and the target: red', 'ground hides the target from the TGP' in r and ROW(pg, 'releaseAltitude'))
        elev("async P=>P.map(()=>0)")
        check('flat ground: no line', 'ground' not in (pg.inner_text('#wpr .wcard') if 'CHECKS' in RED(pg) else ''))
        r = RED(pg)
        check('the own laser stops 2 s after the impact; its timeline', 'off 37 s after' in r and 'own laser' in pg.inner_text('#wpic'))
        check('no CLM in the legend', 'CLM' not in r)
        D = pg.evaluate("()=>{const c=__app.wpPage.atkCards()[0].sm;return {i:c.ingress,l:c.last}}")
        check('the Smart card: the wind at the release altitude, the last line with the egress (%s)' % D, D['i'] == 20000 and len(D['l']) < 75 and 'EGR' in D['l'])
        xs = pg.evaluate("()=>{const s=document.querySelector('#wpr svg'),t=[...s.querySelectorAll('text')];const f=q=>{const e=t.find(x=>x.textContent.startsWith(q));return e?+e.getAttribute('x'):null};return [f('OA1'),f('Release')]}")
        check('the side view: OA1 on the release point %s' % xs, xs[0] is not None and abs(xs[0] - xs[1]) < 40)
        pg.evaluate(SETUP, {'name': 'AGM-65D Maverick'}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(600)
        check('no bomb in the loadout: Level orange', pg.locator('#wp .atksub [data-mode=level].warn').count() == 1)
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(500)
        # 1.5.0-beta.95: the names of the bombs of the WCD, with the fuze C2 (CBU)
        for nm in ('BL-755', 'BLG-66', 'M-117', 'CBU-87B/B'):
            pg.evaluate(SETUP, {'name': nm}); pg.evaluate("()=>{const s=__app.wpPage.state();s.fz.mode='c2';__app.wpPage.setState(s)}"); pg.wait_for_timeout(500)
            check('%s with C2: it is a bomb of the loadout' % nm, pg.evaluate("()=>{const e=document.querySelector('[data-wload]');return __app.wpPage.state().fz.mode=='c2'&&(e.hidden||!/No bomb/.test(e.textContent))}"))
        pg.evaluate(SETUP, {}); pg.evaluate("()=>{const s=__app.wpPage.state();s.fz.mode='c1';__app.wpPage.setState(s)}"); pg.wait_for_timeout(500)
        # 1.5.0-beta.93: the classic card, the target of the side profile whole (the ground was the lower edge of the drawing)
        w = pg.evaluate("""async()=>{const c=(await __app.wpPage.allCards()).find(z=>/^Attack/.test(z.name)).c,x=c.getContext('2d'),d=x.getImageData(150,1395,1405,62).data;let best=0;
          for(let i=0;i<1405;i++){let n=0;for(let j=0;j<62;j++){const k=(j*1405+i)*4;if(d[k]>235&&d[k+1]>235&&d[k+2]>235)n++}best=Math.max(best,n)}return best}""")
        check('the classic card: the target of the side profile is not cut (%d px high)' % w, 14 <= w <= 22)
        # A-G > HARM > DEAD draws the Level attack on the target near the SAM; the page stays as it was
        d = pg.evaluate("()=>{const a=JSON.stringify(__app.wpPage.state()),r=__app.wpPage.planLines('level',500,490);return {k:r&&r.segs&&r.segs.map(z=>z.k),m:r&&r.marks&&r.marks.map(z=>z.l),e:r&&r.error,same:a==JSON.stringify(__app.wpPage.state()),n:r&&r.segs&&r.segs.every(z=>z.pts.every(q=>isFinite(q.x)&&isFinite(q.y)))}}")
        check('DEAD: the lines of the Level attack (%s)' % d, d['k'] and 'egress' in d['k'] and d['m'] and not d['e'] and d['same'] and d['n'])
        # ---- 1.5.0-beta.94: eyeball / deadeye
        DZ = lambda: pg.evaluate("()=>JSON.parse(JSON.stringify(__app.wpPage._dead()))")
        def dd(f, v): pg.evaluate("([f,v])=>{const e=document.querySelector('input[data-dd='+f+']');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [f, v]); pg.wait_for_timeout(700)
        DROW = lambda f: pg.locator('.slr.bad input[data-dd=%s]' % f).count() == 1
        pg.evaluate(SETUP, {'two': 1}); pg.evaluate("()=>__app.wpPage.setState({mode:'level',tgt:'r:4',src:'dtc',bomb:'auto',ref:'vrp',grp:{},dead:{}})"); pg.wait_for_timeout(700)
        pg.click('[data-split]'); pg.wait_for_timeout(500)
        check('Deadeye: a third choice for the element on Level', pg.locator('[data-role=dead]').count() == 1)
        pg.click('[data-role=dead]'); pg.wait_for_timeout(1200)
        z = DZ()
        check('the pair: codes 1511 and 1513, LASER 1 23-37 s, captured 57 s, Spacing 70 s (at least %s)' % (z and z['t']['min']), z and z['code1'] == 1511 and z['code2'] == 1513 and abs(z['t']['on1'] - 23) < 1.5 and abs(z['t']['cp'] - 57) < 1.5 and not z['t']['short'])
        check('...the orbit: radius 5.0 NM, nothing red (%s)' % (z and z['ck']), z and abs(z['r'] - 5.0) < 0.1 and not z['ck']['red'])
        check('the lead: the Deadeye card (Orbit range, Spacing, Capture time), OA2 Off / TGT, no Turn angle', all(pg.locator('input[data-dd=%s]' % f).count() == 1 for f in ('orbit', 'spacing', 'capture')) and pg.locator('[data-set=oa2Mode][data-v=egress]').count() == 0 and pg.locator('input[data-sl=egressAngle]').count() == 0)
        r = RED(pg)
        check('...the results and the timeline', all(x in r for x in ('LASER 1', 'CAPTURE', 'LASER 2', 'RELEASE #3', 'then orbit to the right')) and 'Deadeye' in pg.inner_text('#wpic') and 'captured' in pg.inner_text('#wpic'))
        check('...no NAV OFFSETS OA2 on the egress', 'OA2' not in pg.inner_text('#wpr .dt'))
        pg.wait_for_timeout(1200)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'level-dead-lead.png'), full_page=True)
        pg.click('[data-who=elem]'); pg.wait_for_timeout(900)
        st = pg.evaluate("()=>{const s=__app.wpPage.state();return [s.tgt,s.level.heading]}")
        check('the element: the second target STPT and the heading of the lead − 90° (%s)' % st, st == ['r:5', 270])
        check('...Spacing and Capture time, no Orbit range', pg.locator('input[data-dd=spacing]').count() == 1 and pg.locator('input[data-dd=orbit]').count() == 0)
        dd('spacing', 40)
        check('Spacing 40 s: red ("10 seconds" before "captured")', DROW('spacing') and '"10 seconds" call of #3 comes before it' in RED(pg))
        dd('spacing', 70)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'level-dead-elem.png'), full_page=True)
        C = pg.evaluate("()=>__app.wpPage.atkCards().map(c=>c.sm&&{t:c.sm.title,k:c.sm.key.map(x=>x[0]),l:c.sm.last})")
        check('the Smart cards: CODE 1 / CODE 2 for #1, LASER #1 for #3, the calls (%s)' % str(C)[:240], len(C) == 2 and 'CODE 2' in C[0]['k'] and 'LASER' in C[1]['k'] and 'CAPTURED' in C[0]['l'][0] and '15 SECONDS' in C[1]['l'][1])
        # 1.5.0-beta.95: every text drawn on the cards, to find a cut line and a value over its label
        SPY = """async()=>{const P=CanvasRenderingContext2D.prototype,f=P.fillText,T=[];P.fillText=function(t,x,y,...a){const w=this.measureText(t).width,l=this.textAlign=='right'?x-w:this.textAlign=='center'?x-w/2:x;T.push([String(t),l,y,l+w]);return f.call(this,t,x,y,...a)};
          try{await __app.wpPage.allCards()}finally{P.fillText=f}return T}"""
        def over(T, label): return [(v[0]) for a in T if a[0] == label for v in T if v[0] != label and v[2] == a[2] and v[1] < a[3] and v[3] > a[1]]
        T = pg.evaluate(SPY); tx = [t[0] for t in T]
        check('the cards of the deadeye: all the calls, not cut', sum('"BOMBS AWAY"' in t for t in tx) >= 4 and sum('"15 SECONDS"' in t for t in tx) >= 4 and not [t for t in tx if '\u2026' in t])
        check('the classic card: the Laser row is not over its label (%s)' % over(T, 'Laser'), 'Laser' in tx and not over(T, 'Laser'))
        if OUT:
            for i, (n, u) in enumerate(pg.evaluate("async()=>{const s=await __app.wpPage.allCards();return s.map(z=>[z.name,z.c.toDataURL('image/png')])}")):
                open(os.path.join(OUT, 'level-dead-card-%d.png' % i), 'wb').write(base64.b64decode(u.split(',')[1])); print('    card', i, n)
        pg.click('[data-who=lead]'); pg.wait_for_timeout(700)
        dd('orbit', 3)
        check('Orbit range 3 NM at 20 000 ft: red', DROW('orbit') and 'Orbit range is shorter than Release alt.' in RED(pg))
        dd('orbit', 6)
        # 1.5.0-beta.96: the turn onto the orbit, the capture seen by the TGP (a wall of the mask behind the wing)
        TGT5 = lambda alt, same: (pg.evaluate("([a,same])=>{const s=__app.wpPage.state();s.level.releaseAltitude=a;s.grp.level.elem.p.releaseAltitude=a;s.grp.level.elem.tgt=same?s.tgt:'r:5';__app.wpPage.setState(s)}", [alt, same]), pg.wait_for_timeout(1500))
        TGT5(20000, True)
        z = DZ(); r = RED(pg)
        check('the turn onto the orbit: right at 3 G, 35 s to 45 s (%s)' % z['turn'], abs(z['turn'][0] - 35.3) < 1 and abs(z['turn'][1] - 44.6) < 1 and 'TO THE ORBIT' in r and 'turn right 64° at 3 G' in r)
        check('...the capture clear: no line', z['cap'] is None and 'during the capture' not in r)
        if OUT: pg.wait_for_timeout(900); pg.screenshot(path=os.path.join(OUT, 'level-dead-turn.png'), full_page=True)
        pg.evaluate("()=>__app.wpPage._test({acName:()=>'X2',tgpMask:async()=>({x:[-180,0,158,158.001,180],y:[74,74,74,-20,-30]})})"); TGT5(10000, True)
        z = DZ(); r = RED(pg)
        check('10 000 ft, the target behind the wing on the leg: a yellow line, not red (%s)' % z['cap'], z['cap'] and 'from the TGP during the capture' in r and any('during the capture' in x for x in z['ck']['amb']) and 'hidden during the capture' in r)
        TGT5(20000, False)
        pg.evaluate(SETUP, {'two': 1, 'ename': 'MK-82'}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(1200)
        check('Mk-82 on #3: red', 'are not laser guided: the deadeye needs laser bombs' in RED(pg))
        pg.evaluate(SETUP, {'two': 1, 'noTgp': 0}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(1200)
        check('no TGP on #1: red', 'No TGP on #1' in RED(pg))
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.wpPage.refresh()"); pg.wait_for_timeout(500)
        pg.click('[data-split]'); pg.wait_for_timeout(400)
        pg.evaluate("()=>__app.wpPage.go('hadb')"); pg.wait_for_timeout(700)
        pg.click('[data-split]'); pg.wait_for_timeout(500)
        check('HADB: no Deadeye', pg.locator('[data-role=dead]').count() == 0)
        # 1.5.0-beta.104: a JDAM chosen on Level, then the other pages of Attack: the slider Release in zone of the old page stopped the new one
        pg.evaluate(SETUP, {'name': 'GBU-31(V)1/B'}); pg.evaluate("()=>__app.wpPage.go('level')"); pg.wait_for_timeout(600)
        for m in ('popup', 'level', 'hadb', 'toss', 'popup'):
            pg.click('.atksub [data-mode=%s]' % m); pg.wait_for_timeout(500)
            check('JDAM: the page %s opens' % m, pg.locator('.atksub [data-mode=%s].on' % m).count() == 1)
        check('no page errors %s' % errs[:3], not errs)
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
