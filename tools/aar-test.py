"""Performance > AAR (1.4.0-beta.23) in the browser on a made-up flight and tanker (1.4.0-beta.25: RV GOLF / ECHO / HEAD-ON): the tab and its Add card, the
tanker, the rendezvous, the fill, the ARIP distance, the checks, the tables, OA1 / OA2 in the DTC, the Smart AAR and classic cards, Display > AAR on the Map page. No BMS file.
Usage: python3 tools/aar-test.py [folder for the pictures]"""
import os, re, subprocess, sys, time, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8996
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
# a KC-135 on a track 50 NM north from 09:00 to 11:00; the flight pushes from STPT 2 at 09:00, its Refuel steerpoint 3 at 09:18 on the track
SETUP = r"""o => {
  const K = 1.852, H = 3600000, mk = (x, y, z, arr, dep, act) => ({ x, y, z, arr, dep, act });
  const tw = [mk(600, 300, 0, 8*H, 8*H, 1), mk(600, 400, 2200, 8.5*H, 0, 0), mk(600, 500, 2200, 9*H, 0, 24), mk(600, 500 + 50*K, 2200, 9.12*H, 11*H, 24), mk(600, 300, 0, 11.7*H, 0, 7)];
  const me = [mk(480, 300, 0, 8.6*H, 8.6*H, 1), mk(560, 420, 2000, 9.0*H, 0, 0), mk(600, 540, 2200, 9.3*H, 9.5*H, 4), mk(720, 700, 1500, 9.9*H, 0, 15), mk(480, 300, 0, 10.6*H, 0, 7)];
  const X = { ok: true, me: { key: '77', name: 'Goblin 3', n: 2, ac: o.ac || 'F-16CM-50', pkgNo: 1225, tag: 'GOBLIN 3 · PKG 1225' }, wps: me, k: 2,
    tankers: [{ name: 'Canteen1', type: o.tk || 'KC-135', tcn: '28Y', uhf: '348.625', win: '09:00 - 11:00', wps: tw }, { name: 'Camel1', type: 'KC-130H', tcn: '41Y', uhf: '251.300', win: '09:00 - 11:00', wps: tw }],
    sop: [{ id: 'rv', o: 'enr', txt: 'RV GOLF' }, { id: 'obs', o: 'right', txt: 'OBS RIGHT' }, { id: 'breakaway', o: 'std', txt: 'BREAKAWAY: DOWN AFT' }] };
  let min = [9800, 7400, 1000, 4600, 1500], burn = [0, 2400, 1400, 3100, 3100];
  if (o.late) {
    // as BMS writes it: the Refuel steerpoint 6 after the landing, with no time, and the alternate landing
    me.splice(0, me.length, mk(480, 300, 0, 8.6*H, 8.6*H, 1), mk(560, 420, 2000, 9.0*H, 0, 0), mk(720, 700, 1500, 9.6*H, 0, 15), mk(600, 450, 2000, 10.0*H, 0, 0), mk(480, 300, 0, 10.6*H, 0, 7), mk(600, 540, 2200, 0, 0, 4), mk(480, 300, 0, 0, 0, 7));
    X.k = o.noref ? -1 : 5;
    if (o.noref) { me.splice(5, 1); X.k = -1; }
    min = [9000, 7000, 4500, 2500, 1500, null, null]; burn = [0, 2000, 2500, 2000, 1000, 0, 0];
  }
  const plan = { rows: me.map((p, i) => ({ i, act: p.act, nm: i && min[i] != null ? Math.hypot(p.x - me[i-1].x, p.y - me[i-1].y) / K : 0, burn: burn[i], min: min[i], minExact: min[i] })), reserve: 1500 };
  // more tankers on station during the flight: a list
  // beta.67: the tanker of the package on station only later
  if (o.off) X.tankers[0].off = true;
  if (o.tks) for (let i = 2; i < 4; i++) X.tankers.push({ ...X.tankers[0], name: 'Shell' + i, type: 'KC-10A' });
  // the rendezvous chosen on the page goes on the SOP of the flight
  window.__sop = null;
  const sopSet = (id, v) => { window.__sop = [id, v]; const t = X.sop.find(t => t.id == id); if (t) t.o = v; return true; };
  __app.aarPage._test({ sopSet, ctx: () => X, fuel: () => ({ plan, need: k => 5300, loaded: o.fuel || 12000, joker: 1000, cap: o.cap }) });
}"""
INI = '\r\n'.join(['[MISSION]', 'title=x', '[STPT]'] + ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(15)] +
                  ['lineSTPT_%d=0.000000, 0.000000, 0.000000' % i for i in range(24)] + ['[NAV OFFSETS]'] + ['OA%d-%d=0,0,0' % (a, n) for n in range(1, 25) for a in (1, 2)] + ['[COMMS]', 'X=1', ''])
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1600, 'height': 1250}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(900)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {})
        plan = lambda: json.loads(pg.evaluate("()=>JSON.stringify(__app.aarPage.plan())"))
        pg.click('[data-t=pf]'); pg.wait_for_timeout(400)
        check('the AAR tab after Fuel plan; no Add card on the other tabs', pg.locator('#pf .wtabs [data-mode]').all_inner_texts()[-2:] == ['Fuel plan', 'AAR'] and (pg.locator('#pf [data-aarcard]').count() == 0 or pg.evaluate("()=>__app.pfPage.state().mode") == 'aar'))
        pg.click('#pf [data-mode=aar]'); pg.wait_for_timeout(1500)
        check('Add card in the bar of the tabs, on the right', pg.locator('#pf .wtabs [data-aarcard]').count() == 1)
        L = pg.inner_text('#aarl')
        check('the left card: BOOM, the two tankers, the type and the A-A TACAN', 'AAR · BOOM' in L and 'TANKER 1 · Canteen1' in L and 'TANKER 2 · Camel1' in L and 'KC-135 · boom' in L and '28Y · distance only' in L)
        check('a tanker on station during the flight: no note', pg.locator('#aarl .aroff').count() == 0 and pg.locator('#aarl .aroffb').count() == 0)
        pg.evaluate(SETUP, {'off': True}); pg.click('[data-arset=tk][data-v="0"]'); pg.wait_for_timeout(800)  # (a click draws the page again)
        if OUT: pg.locator('#aarl').screenshot(path=os.path.join(OUT, 'aar-off.png'))
        check('beta.67: the tanker of the package not on station during the flight: an orange note at the Tanker label, its button and ON STATION orange',
              'Not on station during the flight' in pg.inner_text('#aarl label') and pg.locator('#aarl [data-arset=tk][data-v="0"].aroffb').count() == 1 and pg.locator('#aarl [data-arset=tk][data-v="1"].aroffb').count() == 0 and pg.locator('#aarl .aroffk').count() == 1)
        check('1.4.0: ...no onload with a tanker not on station: the Onload tile "--", Fill datacard dim', re.search(r'onload\s*--', pg.inner_text('#pf .wpt'), re.I) and pg.evaluate("()=>__app.aarPage.onload()") is None and 'nil' in (pg.get_attribute('#pf [data-aarfill]', 'class') or ''))
        pg.click('[data-arset=tk][data-v="1"]'); pg.wait_for_timeout(500)
        check('...the other tanker chosen: no note, the button of the first stays orange', pg.locator('#aarl .aroff').count() == 0 and pg.locator('#aarl .aroffb').count() == 1)
        pg.evaluate(SETUP, {}); pg.click('[data-arset=tk][data-v="0"]'); pg.wait_for_timeout(800)
        check('the rendezvous by their ATP-56 names', pg.locator('#aarl [data-arset=mode]').all_inner_texts() == ['RV GOLF', 'RV ECHO', 'RV HEAD-ON'] and not pg.locator('[data-arset=mode][data-v=head]').is_disabled())
        P = plan()
        check('RV GOLF from the SOP: the ARCT at 09:18, the ARIP before it, no red check', P['S']['mode'] == 'golf' and abs(P['R']['arct'] - 9.3 * 3600000) < 1 and P['R']['tip'] < P['R']['arct'] and not any(w[1] for w in P['warn']))
        check('FULL: onload 12,000 - the fuel at the join', P['FU']['onload'] == round(12000 - P['FU']['fArct']))
        check('the four values on one line', len(set(round(b['y']) for b in pg.evaluate("()=>[...document.querySelectorAll('#aartl .tile')].map(t=>t.getBoundingClientRect().toJSON())"))) == 1)
        check('the tiles and the tables: ARCT 09:18, Times, Procedure BOOM with the right wing of the SOP', '09:18' in pg.inner_text('#aartl') and 'Push · STPT 2' in pg.inner_text('#pfr2 #aartt') and 'Procedure · BOOM'.upper() in pg.inner_text('#aartb').upper() and 'Right wing of the tanker' in pg.inner_text('#aartb') and 'AR door OPEN' in pg.inner_text('#aartb'))
        check('Map filters at the right of Fit view; the right column narrower than the map', pg.locator('#aarmc [data-arfit] + [data-arpf]').count() == 1 and pg.evaluate("()=>document.querySelector('#pfr2').getBoundingClientRect().width <= 380 && document.querySelector('#aarmap').getBoundingClientRect().width > 700"))
        pg.click('[data-arpf]'); pg.wait_for_timeout(300)
        check('...Map filters cycles (No filters)', pg.inner_text('[data-arpf]') == 'No filters')
        pg.click('[data-arpf]'); pg.click('[data-arpf]'); pg.click('[data-arpf]'); pg.wait_for_timeout(300)
        check('the map legend: the tanker before and after the call', 'BEFORE YOUR CALL' in pg.inner_text('#aarleg').upper() and 'AFTER YOUR CALL' in pg.inner_text('#aarleg').upper())
        check('RV GOLF: a note that the place and the time are an estimate, not red', any(not w[1] and w[0].startswith('RV GOLF: the place and the time') for w in P['warn']))
        check('the map: the lent map with the track, the ARIP and the join', pg.locator('#aarmap .leaflet-container, #aarmap.leaflet-container').count() >= 1 and 'ARIP · OA2' in pg.inner_text('#aarmap') and 'ARCT' in pg.inner_text('#aarmap'))
        check('no Smart card preview on the page (1.4.0-beta.69)', pg.locator('#pf .aarpv').count() == 0)
        check('the calls in a column at the right of the Procedure table', pg.evaluate("()=>{const t=document.querySelector('#aartb .arproc > .wtbl'),c=document.querySelector('#aartb .arcalls');if(!t||!c)return false;const a=t.getBoundingClientRect(),b=c.getBoundingClientRect();return b.left>=a.right-1&&/Request Air Flight Refueling/.test(c.innerText)&&/Vector to Tanker/.test(c.innerText)}"))
        check('the right column: the Times card, with a gap from the Checks above it', pg.evaluate("()=>{const r=[...document.querySelectorAll('#aartt > .wcard')];const t=document.querySelector('#aartt > #aartm');if(!t)return false;const i=r.indexOf(t);if(i==0)return true;const a=r[i-1].getBoundingClientRect(),b=t.getBoundingClientRect();return /Checks/i.test(r[i-1].innerText)&&b.top-a.bottom>=10}"))
        # the receiver gives the altitude and the speed of the tanker after the call (beta.120)
        pg.evaluate(SETUP, {'ac': 'A-10C'}); pg.evaluate("()=>__app.aarPage._test({refuel:async()=>({kcas:220,alt:15000})})"); pg.click('[data-arset=tk][data-v="0"]'); pg.wait_for_timeout(600)
        P = plan()
        check('beta.120: an A-10C: the tanker at 15,000 ft and 220 KCAS after the call, a note that it is an estimate, not red (%s)' % P['T']['ref'], P['T']['ref']['alt'] == 15000 and P['T']['kcas'] == 220 and any('an estimate for the A-10C' in w[0] and not w[1] for w in P['warn']) and '220 KCAS' in pg.inner_text('#aarmap') and '14,000' in pg.inner_text('#aartl') + pg.inner_text('#aartt'))
        for md in ('golf', 'echo', 'head'):
            pg.click('[data-arset=mode][data-v=%s]' % md); pg.wait_for_timeout(300)
            r0 = plan()['R']
            pg.evaluate("()=>__app.aarPage._test({topTas:()=>365})"); P = plan(); W = [w for w in P['warn'] if 'You are slow with this load' in w[0]]
            pg.click('[data-arset=mode][data-v=%s]' % md); pg.wait_for_timeout(300)
            check('beta.121: %s, a loaded A-10 (365 KTAS at MIL): a rendezvous at 345 KTAS, a note, not red (%s)' % (md, W), len(W) == 1 and not W[0][1] and P['V']['tas'] == 345 and P['V']['over'] == 90 and P['R']['tip'] != r0['tip'] and 'You are slow' in pg.inner_text('#pfr2 #aartt'))
            pg.evaluate("()=>__app.aarPage._test({topTas:()=>560})")
        pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.aarPage._test({refuel:async()=>({kcas:310,alt:22000})})"); pg.click('[data-arset=tk][data-v="0"]'); pg.wait_for_timeout(600)
        check('...the F-16: 22,000 ft, 310 KCAS, no note', plan()['T']['ref']['alt'] == 22000 and not any('after the call is an estimate' in w[0] for w in plan()['warn']))
        # the other tanker: a KC-130H has no boom
        pg.click('[data-arset=tk][data-v="1"]'); pg.wait_for_timeout(500)
        check('KC-130H for a boom receiver: red check', 'has no boom' in pg.inner_text('#pfr2 #aartt') and any(w[1] and 'no boom' in w[0] for w in plan()['warn']))
        pg.click('[data-arset=tk][data-v="0"]'); pg.wait_for_timeout(300)
        # RV ECHO, JOKER, the distance of the ARIP
        pg.click('[data-arset=mode][data-v=echo]'); pg.click('[data-arset=fill][data-v=joker]'); pg.wait_for_timeout(500)
        P = plan()
        ech = lambda P: ((P['R']['arcp']['x'] - P['R']['arip']['x']) ** 2 + (P['R']['arcp']['y'] - P['R']['arip']['y']) ** 2) ** 0.5 / 1.852
        e40 = ech(P)
        check('RV ECHO: along the leg of the tanker, no estimate note, when to leave the ARIP in the Procedure', P['S']['mode'] == 'echo' and P['R']['cue'] and ('maximum, about %.0f NM' if P['R']['cue']['max'] else 'Leave it when the tanker is at %.0f NM') % P['R']['cue']['nm'] in pg.inner_text('#aartb') and not any('estimate' in w[0] for w in P['warn']) and 'ARCP · OA1' in pg.inner_text('#aarmap'))
        check('JOKER: after the onload need + joker or more', P['FU']['after'] >= min(12000, 5300 + 1000) - 1)
        # the sliders in real time (input only, no change): the tiles and the times drawn again, the slider kept
        t0 = pg.inner_text('#aartl')
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=dist]');window.__a=e;e.value=20;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        check('the distance slider in real time: the plan drawn again while it moves, the same slider', pg.inner_text('#aartl') != t0 and pg.evaluate("()=>window.__a===document.querySelector('[data-arsl=dist]')"))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=dist]');e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(400)
        check('the ARIP 20 NM nearer', plan()['S']['dist'] == 20 and abs(e40 - ech(plan()) - 20) < 0.05)
        # RV HEAD-ON: the turn side, the turn point on the map and in the tables
        pg.click('[data-arset=mode][data-v=head]'); pg.wait_for_timeout(500)
        hd = [h.strip('°') for h in pg.evaluate("()=>{const t=[...document.querySelectorAll('#aartm table')].pop();return [...t.querySelectorAll('tr')].slice(1).map(r=>r.cells[1].textContent)}")]
        check('RV HEAD-ON headings: the parallel course to the turn, then the track, 180° apart (%s)' % hd, len(hd) == 2 and abs(int(hd[0]) - int(hd[1])) % 360 == 180 and 'ARIP → turn' in pg.inner_text('#aartm'))
        P = plan(); q = P['FU']['seq']
        check('the flight one after the other: #2 starts %d min after the lead is done and takes more fuel (he waits) (%s)' % (1, [(x['onload'], x['end']) for x in q]), 'Done · #2' in pg.inner_text('#aartm') and len(q) == 2 and abs(q[1]['end'] - q[0]['end'] - 60000 - q[1]['onload'] / 1000 * 60000) < 2 and q[1]['onload'] >= q[0]['onload'] and q[1]['end'] >= q[0]['end'] + 60000)
        check('RV HEAD-ON: a left turn by default, the turn point (map, Times, Procedure)', P['S']['mode'] == 'head' and P['S']['turn'] == 'L' and P['R']['turn'] and 'TURN · ' in pg.inner_text('#aarmap') and 'Turn left' in pg.inner_text('#aartt') and 'Head-on' in pg.inner_text('#aartb') and 'ARIP to the turn' in pg.inner_text('#aarl'))
        pg.click('[data-arset=turn][data-v=R]'); pg.wait_for_timeout(400)
        SM = pg.evaluate("()=>{const s=__app.aarPage.smart();return {d:s.plan.dots.map(d=>d.label),l:s.plan.labels.map(l=>l.t),g:s.legend}}")
        check('Smart card, head-on: the heading to the turn beside its range, not on the other leg; the distance to leave the ARIP under the drawing (%s)' % SM, any(re.match(r'TURN \d+NM · \d{3}°$', str(d)) for d in SM['d']) and len([t for t in SM['l'] if re.match(r'\d{3}°$', str(t))]) == 1 and re.search(r'LEAVE ARIP (MAX DME \d+NM|\d+NM (CLOSING|OPENING))$', SM['g']))
        check('...a right turn: offset to the other side', plan()['S']['turn'] == 'R' and plan()['R']['turn']['p']['x'] > 600)
        x0 = plan()['R']['arcp']['x']
        pg.click('[data-arset=side][data-v=R]'); pg.wait_for_timeout(400)
        check('Tanker turns RIGHT: its leg goes to the other side (%.1f NM)' % ((plan()['R']['arcp']['x'] - x0) / 1.852), plan()['S']['side'] == 'R' and abs(plan()['R']['arcp']['x'] - x0) / 1.852 > 3 and 'TURNS RIGHT' in pg.evaluate("()=>__app.aarPage.smart().legend"))
        pg.click('[data-arset=side][data-v=L]'); pg.wait_for_timeout(400)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'aar-head.png'))
        pg.click('[data-arset=mode][data-v=echo]'); pg.wait_for_timeout(300)
        pg.click('[data-arset=fill][data-v=amount]'); pg.wait_for_timeout(300)
        check('AMOUNT: its slider', pg.locator('[data-arsl=amount]').count() == 1)
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=amount]');e.value=16000;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(200)
        check('Onload above what the tanks take: the slider red, the max written', pg.locator('#aarl .slr.bad [data-arsl=amount]').count() == 1 and 'max' in pg.inner_text('#aarl .slr.bad label'))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=amount]');e.value=1000;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(300)
        check('...under it: not red', pg.locator('#aarl .slr.bad').count() == 0)
        check('1.4.0: the datacard AAR fuel stays empty until Fill datacard (%s)' % pg.evaluate("()=>__app.F.setf"), (pg.evaluate("()=>__app.F.setf") or '') == '' and 'nil' not in (pg.get_attribute('#pf [data-aarfill]', 'class') or 'nil'))
        pg.click('#pf [data-aarfill]'); pg.wait_for_timeout(300)
        check('...Fill datacard: the onload of AMOUNT 1,000 lb (%s), the button dims' % pg.evaluate("()=>__app.F.setf"), pg.evaluate("()=>__app.F.setf") == '1000' and 'nil' in (pg.get_attribute('#pf [data-aarfill]', 'class') or ''))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=amount]');e.value=16000;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(300)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'aar-amount.png'))
        pg.click('[data-arset=fill][data-v=full]'); pg.wait_for_timeout(300)
        check('...FULL: Fill datacard lit again, AAR fuel kept until it is pressed', pg.evaluate("()=>__app.F.setf") == '1000' and 'nil' not in (pg.get_attribute('#pf [data-aarfill]', 'class') or 'nil'))
        pg.click('#pf [data-aarfill]'); pg.wait_for_timeout(300)
        ol = pg.evaluate("()=>[__app.F.setf, String(__app.aarPage.onload())]")
        check('...Fill datacard: the AAR fuel is the FULL onload %s' % ol, ol[0] == ol[1] and int(ol[0]) > 1000)
        # OA1 / OA2 on STPT 3
        msgs = []
        pg.on('dialog', lambda d: (msgs.append(d.message), d.accept()))
        pg.click('[data-aroa]'); pg.wait_for_timeout(600)
        v1 = pg.evaluate("()=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k=='OA1-3')||{}).v")
        v2 = pg.evaluate("()=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k=='OA2-3')||{}).v")
        check('Write OA1 / OA2: asked, then both on STPT 3 at 21,000 ft (%s, %s)' % (v1, v2), msgs and 'STPT 3' in msgs[0] and v1 and v1.endswith(',21000') and v2 and v2.endswith(',21000') and v1 != v2)
        cl = lambda s: (pg.get_attribute(s, 'class') or '').split()
        check('beta.78: Write OA1 / OA2 dimmed once the DTC holds the two rows', 'nil' in cl('[data-aroa]'))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=dist]');e.value=+e.value+5;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(500)
        check('...and bright again when the plan moves the points', 'nil' not in cl('[data-aroa]'))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=dist]');e.value=+e.value-5;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(500)
        bw = pg.evaluate("()=>[...document.querySelectorAll('.aarbt > .btn')].map(b=>{const r=b.getBoundingClientRect();return [Math.round(r.top),Math.round(r.width)]})")
        check('beta.78: Write OA1 / OA2, PPT RVP, PPT TNK in one row, the same width %s' % bw, len(bw) == 3 and len(set(t for t, w in bw)) == 1 and max(w for t, w in bw) - min(w for t, w in bw) <= 1)
        # beta.68: PPT RVP on the ARIP and TNK on the anchor: Write, Move (the ARIP moves with the slider), Remove
        pg.evaluate("async()=>{const D=(await import('/app/js/data/index.js')).default;if(!D.ppt.some(x=>x[0]=='RVP'))D.ppt.push(['RVP',0.1,'Rendezvous Point']);if(!D.ppt.some(x=>x[0]=='TNK'))D.ppt.push(['TNK',0.1,'TANKER'])}")
        pg.click('[data-arset=tk][data-v="0"]'); pg.wait_for_timeout(500)
        ppt = lambda n: pg.evaluate("n=>__app.lines.filter(l=>l.s=='STPT'&&/^ppt_/.test(l.k)&&l.v.endsWith(n)).map(l=>l.v)", n)
        bt = lambda k: pg.inner_text('[data-arppt=%s]' % k).strip()
        check('beta.68: Write PPT RVP and Write PPT TNK beside Write OA1 / OA2', bt('rvp') == 'Write PPT RVP' and bt('tnk') == 'Write PPT TNK')
        pg.click('[data-arppt=rvp]'); pg.wait_for_timeout(400); pg.click('[data-arppt=tnk]'); pg.wait_for_timeout(400)
        r1, t1 = ppt('RVP'), ppt('TNK')
        P = plan()
        x = lambda v: [float(a) for a in v.split(',')[:2]]
        FTK = 3280.84
        okpos = r1 and t1 and abs(x(r1[0])[1] / FTK - P['R']['arip']['x']) < 0.05 and abs(x(r1[0])[0] / FTK - P['R']['arip']['y']) < 0.05 and abs(x(t1[0])[1] / FTK - P['R']['anchor']['x']) < 0.05
        check('...written: RVP at the ARIP, TNK at the anchor; the buttons Remove (%s %s)' % (r1, t1), okpos and bt('rvp') == 'Remove PPT RVP' and bt('tnk') == 'Remove PPT TNK')
        check('beta.78: Remove is red (classes %s)' % cl('[data-arppt=rvp]'), {'g', 'rd'} <= set(cl('[data-arppt=rvp]')))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=dist]');e.value=30;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(500)
        check('...ARIP 30 NM: Move PPT RVP, TNK stays Remove', bt('rvp') == 'Move PPT RVP' and bt('tnk') == 'Remove PPT TNK')
        pg.click('[data-arppt=rvp]'); pg.wait_for_timeout(400)
        r2 = ppt('RVP')
        check('...moved: one RVP at the new ARIP (%s)' % r2, len(r2) == 1 and r2 != r1 and bt('rvp') == 'Remove PPT RVP')
        pg.click('[data-arppt=rvp]'); pg.wait_for_timeout(400); pg.click('[data-arppt=tnk]'); pg.wait_for_timeout(400)
        check('...Remove: both go, the buttons Write again', not ppt('RVP') and not ppt('TNK') and bt('rvp') == 'Write PPT RVP')
        check('beta.78: Write is light green again, not dark (classes %s)' % cl('[data-arppt=rvp]'), not {'g', 'rd'} & set(cl('[data-arppt=rvp]')))
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=dist]');e.value=40;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(400)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'aar-ppt.png'))
        # beta.121: a flight chosen while Performance is not open: the fuel and the speed of its own aircraft, not of the flight before (made-up files)
        own = pg.evaluate('''async()=>{
          const { createPerfPage } = await import('/app/js/core/perfpage.js'), { parseAcPerf } = await import('/app/js/bmsdata/acperf.js');
          const tb = (a, b) => `{ x_axis { breakpoints: [0, 1] } y_axis { breakpoints: [0, 1] } data { values: [${a}, ${b}] } data { values: [${a}, ${b}] } }`;
          const mk = (n, fuel, thr) => parseAcPerf(`airframe { empty_weight_lbs: 20000 area_sqft: 300 internal_fuel_lbs: ${fuel} max_vcas_kts: 900 aoa_max_player_deg: 25 max_g: 9 } aero { mach_alpha_cl_table ${tb(0.3, 0.4)} mach_alpha_cd_table ${tb(0.05, 0.05)} } engine { alt_mach_thrust_idle_table ${tb(1, 1)} alt_mach_thrust_mil_table ${tb(thr, thr)} alt_mach_thrust_ab_table ${tb(thr, thr)} }`, n);
          const AC = { FAST: mk('FAST', 7000, 9000), SLOW: mk('SLOW', 11000, 3000) };
          const key = Object.entries({ ...sessionStorage });
          let L = { ac: 'FAST', gw: 27000, fuel: 7000, drag: 0, tank: 0 };
          const root = document.createElement('div'); document.body.append(root);
          const H = 3600000, wps = [{ x: 0, y: 0, z: 0, arr: 0, dep: H, act: 1 }, { x: 100, y: 0, z: 2000, arr: 1.2 * H, dep: 1.2 * H, act: 0 }, { x: 200, y: 0, z: 0, arr: 1.5 * H, dep: 0, act: 7 }];
          const p = createPerfPage({ esc: s => s, root, aircraft: { list: async () => ['FAST', 'SLOW'], get: async n => AC[n], peek: n => AC[n] || null }, loadout: () => L });
          const cap = () => { const f = p.fuelFor(wps); return f && f.cap; };
          const r = { before: cap() };
          p.render(); await new Promise(r => setTimeout(r, 300));
          r.fast = cap(); L = { ac: 'SLOW', gw: 33000, fuel: 11000, drag: 0, tank: 500 }; r.slow = cap();
          p.render(); await new Promise(r => setTimeout(r, 300)); r.open = cap();
          root.remove(); sessionStorage.clear(); key.forEach(([k, v]) => sessionStorage.setItem(k, v));
          return r;
        }''')
        check('beta.121: the fuel of the AAR page is that of the flight chosen, also while Performance is not open (%s)' % own, own == {'before': 7000, 'fast': 7000, 'slow': 11500, 'open': 11500})
        # the cards
        sm = pg.evaluate("()=>{const d=__app.aarPage.smart();return d&&{key:d.key.map(k=>k[0]),sop:d.sop}}")
        check('Smart AAR: the key box and the SOP Tanker lines (the RV first)', sm and sm['key'] == ['TANKER', 'TACAN', 'UHF', 'ALT', 'ARCT', 'TYPE', 'ONLOAD', 'BINGO'] and sm['sop'][0] == 'RV GOLF')
        for k in ('smart', 'map'):
            u = pg.evaluate("async k=>{const c=await __app.aarPage.cardCanvas(k);return c?c.width+'x'+c.height+'|'+c.toDataURL():''}", k)
            check('the %s card is drawn (1600 x 2400)' % k, u.startswith('1600x2400|data:image/png'))
            if OUT and u: open(os.path.join(OUT, 'aar-%s.png' % k), 'wb').write(base64.b64decode(u.split(',', 1)[1]))
        if OUT: pg.screenshot(path=os.path.join(OUT, 'aar-page.png'))
        # the probe: drogue
        pg.evaluate(SETUP, {'ac': 'F/A-18C'}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(500)
        check('a probe receiver: PROBE, the probe out, no AR door', 'AAR · PROBE' in pg.inner_text('#aarl') and 'probe OUT' in pg.inner_text('#aartb') and 'AR door' not in pg.inner_text('#aartb'))
        # the Refuel steerpoint after the landing with no time (as BMS writes it): the push steerpoint chosen, the fuel to the tanker
        pg.evaluate(SETUP, {'late': True}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(500)
        P = plan()
        check('Refuel STPT 6 with no time: the page plans, Join after any steerpoint with a time but the Refuel one (1-5), STPT 4 by default (nearest to the track)', P.get('R') and pg.evaluate("()=>[...document.querySelectorAll('#aarl [data-arpush] option')].map(o=>o.value).join()") == '1,2,3,4,5' and pg.evaluate("()=>document.querySelector('#aarl [data-arpush]').value") == '4' and '(default)' in pg.inner_text('#aarl [data-arpush]') and 'Push · STPT 4' in pg.inner_text('#aartt'))
        check('...the join after the push (10:00) at 420 kt or slower (%s), the fuel at the push from the plan (12,000 - 6,500)' % P['R']['gs'], P['R']['tip'] > 10 * 3600000 and 250 < P['R']['gs'] <= 421 and abs(P['FU']['fk1'] - 5500) < 1 and not any(w[1] for w in P['warn']))
        a0 = P['R']['arct']
        pg.select_option('#aarl [data-arpush]', '2'); pg.wait_for_timeout(400)
        P = plan()
        check('...Join after STPT 2: earlier, the fuel of STPT 2', P['R']['arct'] < a0 and abs(P['FU']['fk1'] - 10000) < 1 and 'Push · STPT 2' in pg.inner_text('#aartt'))
        n0 = len(msgs); pg.click('[data-aroa]'); pg.wait_for_timeout(600)
        v1 = pg.evaluate("()=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k=='OA1-2')||{}).v")
        check('...Write OA1 / OA2 goes on the Join after steerpoint, STPT 2, not on the Refuel one (%s)' % v1, len(msgs) > n0 and 'STPT 2 (Join after)' in msgs[-1] and v1 and v1.endswith(',21000') and v1 != '0,0,0')
        pg.select_option('#aarl [data-arpush]', '3'); pg.wait_for_timeout(400)
        check('...and follows Join after when it changes (the confirmation names STPT 3)', (pg.click('[data-aroa]'), pg.wait_for_timeout(600), 'STPT 3 (Join after)' in msgs[-1])[2])
        # the join time slider (the Refuel steerpoint with no time): the whole station, red when the refuelling does not work
        SL = "()=>{const e=document.querySelector('[data-arsl=at]');return e?{min:+e.min,max:+e.max,v:+e.value,off:e.disabled,bad:e.closest('.slr').classList.contains('bad'),why:document.querySelector('[data-arwhy]').hidden?'':document.querySelector('[data-arwhy]').textContent,em:document.querySelector('[data-are=at]').textContent}:null}"
        mv = lambda v: (pg.evaluate("v=>{const e=document.querySelector('[data-arsl=at]');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", v), pg.wait_for_timeout(300))
        sl = pg.evaluate(SL); P = plan(); a0, f0, t0, U, c0, r0 = P['R']['arct'], P['FU']['fArct'], pg.inner_text('#aartl'), P['PU'], P['R']['arcp'], P['R']['arip']
        check('Join time slider: the station of the tanker (to 11:00), at the earliest join by default, not red, the times that work written (%s)' % sl, sl and not sl['off'] and sl['max'] == 11 * 3600000 and abs(sl['v'] - U['lo']) <= 60000 and not sl['bad'] and not sl['why'] and U['hi'] > U['lo'] and 'Join times that work' in pg.inner_text('#aarl'))
        mv(sl['max']); s2 = pg.evaluate(SL)
        check('...at 11:00: red, too late (%s)' % s2['why'], s2['bad'] and s2['why'].startswith('Too late'))
        if sl['min'] < U['lo'] - 60000:
            mv(sl['min']); s2 = pg.evaluate(SL)
            check('...at the start: red, too early (%s)' % s2['why'], s2['bad'] and s2['why'].startswith('Too early'))
        mv(U['hi']); s2 = pg.evaluate(SL); P = plan()
        check('...at the latest time that works: not red, the ARCT later (on the slider), a hold at the ARIP, less fuel at the join, the tiles changed while it moves (%s min hold)' % round(P['R'].get('hold', 0) / 60000), not s2['bad'] and P['R']['arct'] > a0 + 60000 and s2['em'] == pg.evaluate("t=>{const m=Math.round(t/60000);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}", P['R']['arct']) and P['R'].get('hold', 0) > 0 and P['FU']['fArct'] < f0 and pg.inner_text('#aartl') != t0 and 'hold ' in pg.inner_text('#aartl'))
        check('...RV GOLF: the ARIP and the ARCP move with the tanker (%.1f NM)' % (((P['R']['arcp']['x'] - c0['x']) ** 2 + (P['R']['arcp']['y'] - c0['y']) ** 2) ** 0.5 / 1.852), ((P['R']['arcp']['x'] - c0['x']) ** 2 + (P['R']['arcp']['y'] - c0['y']) ** 2) ** 0.5 > 1 and P['R']['arip'] != r0)
        check('...the flight done before the tanker goes off station, and 1,000 lb or more at the join (%s, %s)' % (P['FU']['seq'][-1]['end'] / 3600000, P['FU']['fArct']), P['FU']['seq'][-1]['end'] <= 11 * 3600000 and P['FU']['fArct'] >= 999)
        pg.evaluate("()=>{const e=document.querySelector('[data-arsl=at]');e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(300)
        check('...kept after the change', abs(plan()['S']['at'] - U['hi']) < 1 and pg.evaluate("()=>+document.querySelector('[data-arsl=at]').value") == U['hi'])
        D = pg.evaluate("()=>{const s=__app.aarPage.smart();const b=s.blocks.find(b=>/^POINTS/.test(b[0]));return {h:b&&b[0],r:b&&b[1],n:s.plan.note,l:s.plan.labels.map(l=>l.t)}}")
        check('Smart card: POINTS with the OA steerpoint, ARIP / ARCP / anchor in lat / long; OA1 / OA2 and the headings in the plan (%s)' % D, D['h'] and 'OA ON STPT 3' in D['h'] and D['r'][0].startswith('ARIP N') and any(r.startswith('ANCH ') or r.startswith('ARCP/ANCH ') for r in D['r']) and not any(r.startswith('OA1 ') for r in D['r']) and D['n'][0].startswith('OA1 ') and D['n'][1].startswith('OA2 ') and D['n'][2] == 'OA STPT 3' and any(r.startswith('FLY HDG ') and ' TRK ' in r for r in D['n']) and any(t.endswith('°') for t in D['l']))
        T = pg.evaluate("()=>__app.aarPage.smart().blocks.find(b=>/^TIMES/.test(b[0]))[1].join('|')")
        DL = pg.evaluate("()=>__app.aarPage.smart().plan.dots.map(d=>d.label)")
        check('Smart card: the hold at the ARIP in the drawing, when to leave it in TIMES (%s, %s)' % (DL, T), any(re.match(r'ARIP \d\d:\d\d · HOLD \d+MIN$', str(d)) for d in DL) and 'LEAVE ARIP ≈' in T and 'HOLD' not in T)
        check('Smart card: DONE of the player and of the whole flight only (%s)' % T, 'DONE ' in T and ' · FLIGHT ' in T and '/' not in T)
        for md in ('golf', 'head'):
            pg.click('[data-arset=mode][data-v=%s]' % md); pg.wait_for_timeout(400)
            u = pg.evaluate("async()=>{const c=await __app.aarPage.cardCanvas('smart');return c?c.toDataURL():''}")
            if OUT and u: open(os.path.join(OUT, 'aar-smart-%s.png' % md), 'wb').write(base64.b64decode(u.split(',', 1)[1]))
        pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(400)
        check('the rendezvous chosen on the page goes on the SOP of the flight (Tanker > Rendezvous: golf = enr, head-on = pp)', pg.evaluate("()=>window.__sop") == ['rv', 'enr'] and (pg.click('[data-arset=mode][data-v=head]'), pg.wait_for_timeout(300), pg.evaluate("()=>window.__sop") == ['rv', 'pp'] and plan()['S']['mode'] == 'head')[2])
        pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {'late': True, 'tks': True}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(400)
        o = pg.evaluate("()=>[...document.querySelectorAll('#aarl [data-artk] option')].map(o=>o.textContent)")
        check('4 tankers on station: a list with all of them, TANKER 1 / 2 of the datacard first (%s)' % o, len(o) == 4 and o[0].startswith('TANKER 1 · ') and 'Shell3' in o[3])
        pg.select_option('#aarl [data-artk]', '3'); pg.wait_for_timeout(400); P = plan()
        check('...the 4th one chosen: a KC-10 gives 3,000 lb a minute (measured) (%s)' % P['T']['rate'], P['S']['tk'] == 3 and P['T']['rate'] == 3000 and abs(P['FU']['min'] - P['FU']['onload'] / 3000) < 1e-6)
        pg.evaluate(SETUP, {'late': True, 'noref': True}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(400)
        check('a flight with no Refuel steerpoint: the page plans from Join after', plan().get('R') and 'has no Refuel steerpoint' in pg.inner_text('#aarl') and pg.locator('#aarl [data-arpush]').count() == 1)
        pg.evaluate(SETUP, {'late': True, 'fuel': 7000}); pg.select_option('#aarl [data-arpush]', '4'); pg.wait_for_timeout(500)
        P = plan()
        check('7,000 lb at take-off: not enough fuel to reach the tanker, red, with the TANK Bingo', any(w[1] and 'Not enough fuel to reach the tanker' in w[0] and 'TANK Bingo' in w[0] for w in P['warn']) and 'Not enough fuel to reach the tanker' in pg.inner_text('#pfr2 #aartt'))
        pg.evaluate(SETUP, {'late': True, 'fuel': 9800}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(500)
        P = plan()
        check('9,800 lb: the tanker reached, but no way home without it (not red) (%s)' % [w[0][:40] for w in P['warn']], not any(w[1] for w in P['warn']) and any('No tanker, no way home' in w[0] for w in P['warn']) or P['FU']['fArct'] >= P['FU']['need'])
        pg.evaluate(SETUP, {'late': True, 'fuel': 9800, 'cap': 12000}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(500)
        P = plan()
        check('FULL to the tanks full (12,000 lb), not to the take-off fuel (9,800): the onload after the burn', abs(P['FU']['onload'] - round(12000 - P['FU']['fArct'])) <= 1)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'aar-late.png'))
        pg.evaluate(SETUP, {}); pg.click('[data-arset=mode][data-v=golf]'); pg.wait_for_timeout(300)
        # another tab gives the map back; Display > AAR on the Map page
        pg.click('#pf [data-mode=plan]'); pg.wait_for_timeout(300)
        check('Fuel plan: no Add card, no AAR map', pg.locator('#pf [data-aarcard]').count() == 0 and pg.locator('#aarmap').count() == 0)
        pg.click('[data-t=mp]'); pg.wait_for_timeout(1500)
        pg.evaluate("()=>{const e=document.querySelector('[data-fly=mpdsp]');e&&e.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true}));e&&e.click()}"); pg.wait_for_timeout(400)
        dsp = pg.evaluate("()=>{const e=document.getElementById('mpdsp');return e?e.innerText:''}")
        check('Map > Display: the sub-sections A-A, A-G, AAR and the Tanker row', all(s in dsp for s in ('A-A', 'A-G', 'AAR', 'Tanker and rendezvous')))
        check('Display > AAR draws (overlay)', pg.evaluate("()=>{const L=window.L,g=L.layerGroup();return __app.aarPage.overlay({L,map:{createPane:()=>({style:{}}),_arR:L.canvas()},WL:g})&&g.getLayers().length>5}"))
        check('no error on the page: %s' % errs[:3], not errs)
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
finally:
    srv.kill()
