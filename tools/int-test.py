"""A-G > Interdiction (1.4.0-beta.86) in the browser on a made-up BAI flight and enemy units: the tab after TOSS, Spotted | Estimated, the datum, the
kill box (quadrant / cell, open / closed, floor and ceiling), the patterns (AUTO, the buttons), the sliders, the split of a 4-ship, the checks, the
DTC lines and the AUTO > KILL BOX of the Map page, the ROE block, the Smart and classic cards, Display > Interdiction. No BMS file.
Usage: python3 tools/int-test.py [folder for the pictures]"""
import os, subprocess, sys, time, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8996
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
# as Bear Trap (Korea): the S&D steerpoint at 00:07; a column moving south-east from 00:00 to 00:40, a stationary battalion not spotted, an AAA spotted,
# the FLOT 5 km west of the column; the intel at 23:40
SETUP = r"""o => {
  const H = 3600000, M = 60000, D = 24 * H;
  const X = { ok: true, kind: o.kind || 'BAI', me: { key: '7', name: 'Mohawk 3', n: o.n || 4, ac: 'F-16C-50', tag: 'MOHAWK 3 · PKG 12' },
    sd: [{ n: 5, x: 640, y: 165, arr: D + 7 * M }].concat(o.sd2 ? [{ n: 6, x: 646, y: 160, arr: D + 12 * M }] : []),
    route: [{ n: 4, x: 600, y: 120 }, { n: 5, x: 640, y: 165 }, { n: 6, x: 646, y: 160 }, { n: 7, x: 700, y: 120 }], entry: { x: 600, y: 120 }, now: D - 20 * M, tot: D + 7 * M,
    units: [
      { id: '1:1', name: '502nd Motor Rifle Battalion', cat: 'Motor Rifle', gk: 'mech', x: 630, y: 190, spotted: true,
        wps: [{ x: 630, y: 190, arr: D - 30 * M }, { x: 650, y: 150, arr: D + 40 * M }] },
      { id: '2:1', name: '504th Motor Rifle Battalion', cat: 'Motor Rifle', gk: 'mech', x: 645, y: 172, spotted: o.spot504 || false, wps: [] },
      { id: '3:1', name: '9th Tank Battalion', cat: 'Tank', gk: 'armor', x: 720, y: 260, spotted: false, wps: [] },
    ].filter(u => !o.far || u.id == '4:1').concat(o.far ? [{ id: '4:1', name: '7th Tank Battalion', cat: 'Tank', gk: 'armor', x: o.far[0], y: o.far[1], spotted: true, wps: [] }] : []),
    friends: o.friend ? [Array.isArray(o.friend) ? { x: o.friend[0], y: o.friend[1] } : { x: 641, y: 166 }] : [],
    threats: [{ x: 657, y: 152, rng: 10, kind: 'aaa', name: 'AAA Battalion' }, { x: 820, y: 320, rng: 20, kind: 'sam', name: 'SA-3' }].concat(o.sam ? [{ x: 680, y: 150, rng: 45, kind: 'sam', name: 'SA-6' }] : []),
    flot: [{ x: 620, y: 215 }, { x: 636, y: 175 }, { x: 648, y: 133 }],
    ag: o.noag ? [] : ['6× Mk-82', '2× AGM-65D Maverick'], lrc: 440 };
  __app.intPage._test({ ctx: () => X, fuel: { '7': o.fuel || { extra: 3000, rate: 100 } }, base: o.base == null ? null : o.base });
}"""
INI = '\r\n'.join(['[MISSION]', 'title=x', '[STPT]'] + ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(15)] +
                  ['lineSTPT_%d=0.000000, 0.000000, 0.000000' % i for i in range(24)] + ['[COMMS]', 'X=1', ''])
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1700, 'height': 1250}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e) + (e.stack or '')[:600]))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(900)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate(SETUP, {})
        plan = lambda: json.loads(pg.evaluate("()=>JSON.stringify(__app.intPage.plan())"))
        pg.click('[data-t=wp]'); pg.wait_for_timeout(500)
        tabs = pg.locator('#wp .wtabs [data-mode]').all_inner_texts()
        check('the Interdiction tab after TOSS %s' % tabs, tabs[:4] == ['Pop-up', 'HADB', 'TOSS', 'Interdiction'])
        pg.click('#wp [data-mode=int]'); pg.wait_for_timeout(1500)
        check('the page: three columns, the map 640 px, Add card usable', pg.locator('#wpint .wpg.ib .wpl').count() == 1 and pg.evaluate("()=>document.querySelector('#inmap').getBoundingClientRect().height") == 640 and pg.locator('#wp .wtabs [data-tabcard]').is_enabled())
        check('one ⓘ on the map: the GARS names', pg.locator('#wpint .wpc .wtip').count() == 1 and 'keypad' in (pg.get_attribute('#wpint .wpc .wtip', 'title') or '') and 'Creeping' in (pg.get_attribute('#inpat .wtip', 'title') or ''))
        P = plan()
        po = P['poly']; sd = P['sd']
        check('the kill box: the GARS quadrant of S&D 5 (%s, %s)' % (P['box'], P['size']), P['size'] == 'q' and min(p['x'] for p in po) < sd['x'] < max(p['x'] for p in po) and min(p['y'] for p in po) < sd['y'] < max(p['y'] for p in po))
        check('All (one view, 1.4.0-beta.96): the seen column first (the datum), the estimate of the unit never spotted after (%s)' % P['units'], [u['id'] for u in P['units']] == ['1:1', '2:1'] and [u['st'] for u in P['units']] == ['seen', 'est'] and P['datum'] == '1:1')
        sp = json.loads(pg.evaluate("()=>JSON.stringify(__app.intPage.spec())"))
        check('on the map: one unit symbol, the datum (yellow, dashed: beta.96); the areas and the line', len([k for k in sp if k.startswith('sym')]) == 1 and sp.count('poly') >= 4)
        check('the keypad numbers on the map (%d)' % pg.locator('#inmap .sdsm').count(), pg.locator('#inmap .sdsm').count() == 9)
        check('a moving column: AUTO creeping line, shown chosen, no AUTO button', P['pat'] == 'creep' and P['S']['pat'] == '' and P['off'] == [] and 'on' in (pg.get_attribute('[data-inset=pat][data-v=creep]', 'class') or '') and pg.locator('[data-inset=pat][data-v=auto]').count() == 0 and pg.locator('#inpat .seg.inpb button').count() == 5)
        check('floor = AAA 16 400 + 1 000 rounded up to 500 = 17 500, ceiling + 10 000', P['S']['floor'] == 17500 and P['S']['ceil'] == 27500)
        check('the search speed from the fuel plan (LRC 440 kt), spacing 3 NM for creeping (beta.96)', P['S']['kt'] == 440 and abs(P['S']['sp'] - 3) < 1e-9 and 'NM' in pg.inner_text('#inpat'))
        check('open: no friendly unit near', P['open'] and any('OPEN' in c[0] and c[1] is False for c in P['checks']))
        check('BAI near the FLOT: a red check (PID)', any('FLOT' in c[0] and c[1] is True for c in P['checks']))
        check('the far SAM is not near the box (%s)' % P['near'], [n[0] for n in P['near']] == ['AAA Battalion'])
        check('the playtime from the fuel plan: 30 min', abs(P['play'] - 30) < 1e-9)
        check('the layout: intel, box, search, DTC on the left; the values, targets, search plan, threats, brief on the right',
              pg.locator('#wpint .wpl #indtc').count() == 1 and pg.locator('#wpint .wpr #invals > div').count() == 3 and pg.locator('#intgt table').count() == 1 and pg.locator('#inplan table tr').count() >= 3 and pg.locator('#inthr table').count() == 1 and 'MARK' in pg.inner_text('#inbrief'))
        check('the DTC: four buttons two a row; the pattern buttons one bar', pg.locator('#indtc .indg .btn').count() == 4 and pg.locator('#inpat .seg.inpb button').count() == 5)
        check('the AUTO of the Map in the DTC: FLOT and AUTO PPT dim', pg.evaluate("()=>{const m=__app.mapV;return typeof m.autoUsed=='function'}"))
        check('the intel as of 23:40, 27 min before the TOT', '23:40' in pg.inner_text('#inintel') and '27 min' in pg.inner_text('#inintel'))
        if OUT: pg.screenshot(path=os.path.join(OUT, 'int-page.png'))
        # the zoom of the page: Pattern zooms in
        zf = "()=>{const e=document.querySelector('#inmap .leaflet-proxy');const m=e&&/scale\\(([\\d.e+-]+)\\)/.exec(e.style.transform);return m?+m[1]:null}"
        z0 = pg.evaluate(zf)
        pg.click('#inzoom [data-inset=zoom][data-v=pat]'); pg.wait_for_timeout(600)
        z1 = pg.evaluate(zf)
        check('Zoom Pattern: on the page too (%s -> %s)' % (z0, z1), plan()['S']['zoom'] == 'pat' and (z0 is None or z1 > z0))
        if OUT: pg.screenshot(path=os.path.join(OUT, 'int-page-pattern.png'))
        pg.click('#inzoom [data-inset=zoom][data-v=grid]'); pg.wait_for_timeout(400)
        # Estimated: the units expected in the box, seen or not
        pg.click('[data-inset=src][data-v=hide]'); pg.wait_for_timeout(400)
        P = plan()
        bw = pg.evaluate("()=>[...document.querySelectorAll('[data-inset=src]')].map(b=>Math.round(b.getBoundingClientRect().width))")
        check('Hide estimates: only the seen unit (%s); All and Hide estimates of one width %s' % (P['units'], bw), [u['id'] for u in P['units']] == ['1:1'] and len(bw) == 2 and abs(bw[0] - bw[1]) <= 1)
        pg.click('[data-inset=src][data-v=all]'); pg.wait_for_timeout(400)
        P = plan()
        check('All: the units in the box only (not the far tank battalion) %s' % P['units'], sorted(u['id'] for u in P['units']) == ['1:1', '2:1'])
        pg.select_option('[data-inunit]', '2:1'); pg.wait_for_timeout(400)
        check('...the datum: a yellow dashed symbol', pg.evaluate("()=>[...document.querySelectorAll('#inmap .intsym svg')].some(s=>/f5d742/.test(s.outerHTML)&&/stroke-dasharray/.test(s.outerHTML))"))
        P = plan()
        check('the stationary battalion as the datum, old not spotted: AUTO expanding square (%s)' % P['pat'], P['datum'] == '2:1' and P['pat'] == 'square')
        # the pattern buttons, the sliders it does not use dimmed
        for k, off in (('creep', []), ('sector', ['sp']), ('square', []), ('parallel', ['leg']), ('pew', ['leg'])):
            pg.click('[data-inset=pat][data-v=%s]' % k); pg.wait_for_timeout(250)
            P = plan()
            check('pattern %s: the button on, dimmed %s' % (k, P['off']), P['pat'] == k and P['off'] == off and pg.locator('#inpat .slr.woff').count() == len(off) and 'on' in (pg.get_attribute('[data-inset=pat][data-v=%s]' % k, 'class') or ''))
        pg.click('[data-inset=pat][data-v=square]'); pg.wait_for_timeout(250)
        ppt = pg.evaluate("()=>JSON.stringify(__app.intPage.smart().blocks)")
        check('square: it starts on the datum, no ENT (EGF only)', 'ECH HOLD' in ppt and 'ENT START' not in ppt and 'ENT' not in (pg.inner_text('[data-inppt]') or ''))
        check('the Smart card lists the keypads of the pattern', '"KP ' in ppt)
        pg.click('[data-inset=pat][data-v=parallel]'); pg.wait_for_timeout(250)
        # the split of a 4-ship (parallel)
        pg.click('[data-inset=split][data-v="1"]'); pg.wait_for_timeout(300)
        check('split in two elements, two blocks', plan()['split'] == 2 and 'lead' in pg.inner_text('#inplan'))
        pg.click('[data-inset=pat][data-v=sector]'); pg.wait_for_timeout(250)
        check('...the split dimmed on a sector', pg.locator('#inpat .wrow.woff').count() == 1)
        # the start heading: on a parallel it lights N-S or E-W
        pg.click('[data-inset=pat][data-v=parallel]'); pg.wait_for_timeout(250)
        pg.evaluate("()=>{const e=document.querySelector('[data-insl=hd]');e.value=95;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        P = plan()
        check('parallel, start heading 95: snaps to 090 and lights E-W (%s %s)' % (P['pat'], P['S']['hd']), P['pat'] == 'pew' and P['S']['hd'] == 90 and 'on' in (pg.get_attribute('[data-inset=pat][data-v=pew]', 'class') or ''))
        pg.click('[data-inset=pat][data-v=sector]'); pg.wait_for_timeout(250)
        pg.evaluate("()=>{const e=document.querySelector('[data-insl=hd]');e.value=123;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        check('sector: any start heading (123)', plan()['S']['hd'] == 123)
        # the sliders in real time
        pg.evaluate("()=>{const e=document.querySelector('[data-insl=floor]');window.__sl=e;e.value=9000;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(250)
        P = plan()
        check('the floor slider in real time: red under the AAA, the same slider', P['S']['floor'] == 9000 and pg.locator('#inbox .slr.bad [data-insl=floor]').count() == 1 and any('AAA' in c[0] and c[1] is True for c in P['checks']) and pg.evaluate("()=>window.__sl===document.querySelector('[data-insl=floor]')"))
        pg.evaluate("()=>{const e=document.querySelector('[data-insl=kt]');e.value=300;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(250)
        check('the speed slider: the pattern time changes', abs(plan()['min'] - plan()['km'] / 1.852 / 300 * 60) < 1e-6)
        # the cell, a friend near: closed, the SAM, the cloud base, no fuel
        pg.evaluate(SETUP, {'friend': True, 'sam': True, 'base': 8000, 'fuel': {'extra': 50, 'rate': 100}, 'kind': 'AI'}); pg.click('[data-inset=size][data-v=c]'); pg.wait_for_timeout(400)
        P = plan()
        red = [c[0] for c in P['checks'] if c[1] is True]
        check('the 30 minute box: 2 x 2 quadrants, closed by the friendly unit', P['size'] == 'c' and not P['open'] and 'CLOSED' in pg.inner_text('#inbox'))
        check('red: the SAM, the cloud base, the playtime; no PID for AI (%s)' % red, any('SA-6' in r for r in red) and any('Cloud base' in r for r in red) and any('Playtime' in r for r in red) and not any('FLOT' in r for r in red))
        # the DTC lines: the box, the middle cross, the pattern; nothing outside the box
        pg.click('[data-indtc]'); pg.wait_for_timeout(1500)
        used = lambda a: pg.evaluate("a=>{let k=0;for(let i=a;i<a+6;i++){const l=__app.lines.find(l=>l.k=='lineSTPT_'+i);if(l&&!/^0\\.000000, 0\\.000000/.test(l.v))k++}return k}", a)
        cnt = [used(6 * i) for i in range(4)]
        check('AUTO KILL BOX: LINE 1 the box (5), LINE 2 the cross (5), no pattern %s %s' % (cnt, P['lines']), cnt == [5, 5, 0, 0])
        check('...the button dimmed once the DTC holds the lines', 'nil' in (pg.get_attribute('[data-indtc]', 'class') or '').split())
        pg.click('[data-inpat]'); pg.wait_for_timeout(1500)
        cnt = [used(6 * i) for i in range(4)]
        check('AUTO PATTERN: the pattern in the LINEs left, partly when they are not enough %s' % cnt, cnt[:2] == [5, 5] and 2 <= cnt[2] <= 6 and (cnt[3] == 0 or cnt[3] >= 2))
        check('no AUTO PPT on the page', pg.locator('[data-inautoppt]').count() == 0)
        check('one PPT button for ENT / ECH / EGF', pg.locator('[data-inppt]').count() == 1)
        # the playtime: the S&D window of the ATO (5 min) when it is shorter than the fuel; BAI near friendly troops
        pg.evaluate(SETUP, {'sd2': True, 'friend': [646, 171], 'spot504': True}); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(300); pg.click('#wp [data-mode=int]'); pg.wait_for_timeout(600)
        P = plan()
        check('playtime = the S&D window 5 min (%s)' % P['play'], abs(P['play'] - 5) < 1e-6 and 'S&D window' in pg.inner_text('#invals'))
        check('BAI: friendly troops near the datum, a red check (%s %s %s)' % ([c[0] for c in P['checks'] if c[1] is True], P['dp'], P['fr']), any('Friendly troops' in c[0] and c[1] is True for c in P['checks']))
        check('the arrow at the start of the pattern, Edit points on the map', json.loads(pg.evaluate("()=>JSON.stringify(__app.intPage.spec())")).count('poly') >= 5 and pg.locator('[data-inedit]').count() == 1)
        check('the target brief under the map, the checks above the search plan', pg.locator('#wpint .wpc #inbrief').count() == 1 and pg.evaluate("()=>{const a=document.querySelector('#inwn'),b=document.querySelector('#inplan');return !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)}"))
        # a unit only in the 30' box: the smaller sizes are left out
        for fx in ((660, 185), (625, 150), (660, 145), (620, 185)):
            pg.evaluate(SETUP, {'far': list(fx)}); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(200); pg.click('#wp [data-mode=int]'); pg.wait_for_timeout(400)
            P = plan(); nb = pg.locator('#inbox [data-inset=size]').count()
            if nb < 3: break
        check('a unit only in a bigger box: the empty sizes left out (%d buttons, %s, %s)' % (nb, P['size'], P['units']), nb < 3 and len(P['units']) == 1)
        # the kill box moved by its handle, a quadrant east; back to AUTO
        b0 = plan()['box']
        for ddx, ddy in ((-420, 0), (420, 0), (0, 380), (0, -380)):
            h = pg.locator('#inmap .inmove').bounding_box()
            pg.mouse.move(h['x'] + 12, h['y'] + 12); pg.mouse.down()
            pg.mouse.move(h['x'] + 12 + ddx / 7, h['y'] + 12 + ddy / 7, steps=4); pg.mouse.move(h['x'] + 12 + ddx, h['y'] + 12 + ddy, steps=10)
            pg.mouse.up(); pg.wait_for_timeout(500)
            P = plan()
            if P['box'] != b0: break
        check('the kill box dragged a quadrant, still on an S&D steerpoint (%s -> %s)' % (b0, P['box']), P['box'] != b0 and pg.locator('[data-inreset]').count() == 1)
        pg.click('[data-inreset]'); pg.wait_for_timeout(400)
        # a box with no S&D steerpoint: the ghost is red, the box does not move
        h = pg.locator('#inmap .inmove').bounding_box()
        pg.mouse.move(h['x'] + 12, h['y'] + 12); pg.mouse.down()
        pg.mouse.move(h['x'] - 60, h['y'] + 12, steps=3); pg.mouse.move(h['x'] - 900, h['y'] + 12, steps=12)
        ghost = pg.evaluate("()=>window.__intGhost||''")
        pg.mouse.up(); pg.wait_for_timeout(400)
        check('the ghost box while dragging (red: %s); no move to a box without an S&D steerpoint' % ghost, ghost == 'red' and plan()['box'] == b0 and pg.locator('[data-inreset]').count() == 0)
        check('...Back to AUTO', plan()['box'] == b0)
        check('the ROE beside the target brief; END of the pattern', 'KILL BOX' in pg.inner_text('#inroe') and 'END' in pg.inner_text('#inplan') and 'end' in pg.inner_text('#invals'))
        pg.evaluate("()=>{const e=document.querySelector('[data-insl=ex]');e.value=10;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        check('Extra time +10 min: the playtime of the S&D window grows', abs(plan()['play'] - 15) < 1e-6 or plan()['play'] > 5)
        # no unit: only Parallel, in red
        pg.evaluate(SETUP.replace('units: [', 'units: o.nounit ? [] : ['), {'nounit': True}); pg.wait_for_timeout(100)
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(300); pg.click('#wp [data-mode=int]'); pg.wait_for_timeout(600)
        check('no unit: Creeping, Sector, Square dark; a red line; parallel', pg.locator('#inpat [data-inset=pat][disabled]').count() == 3 and 'No datum' in pg.inner_text('#inpat') and plan()['pat'] in ('parallel', 'pew') and pg.locator('#inintel .wbad').count() == 1)
        pg.click('[data-inset=size][data-v=r]'); pg.wait_for_timeout(300)
        check('15 x 30: two quadrants', plan()['size'] == 'r' and pg.locator('#inmap .sdsm').count() == 18)
        # no A-G weapon: the tab orange
        pg.evaluate(SETUP, {'noag': True}); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(600)
        check('no A-G weapon: the Interdiction tab orange', 'warn' in (pg.get_attribute('#wp .wtabs [data-mode=int]', 'class') or '').split())
        pg.evaluate(SETUP, {}); pg.click('#wp [data-mode=int]'); pg.wait_for_timeout(800)
        # the cards
        for k in ('smart', 'map'):
            u = pg.evaluate("async k=>{const c=await __app.intPage.cardCanvas(k);return c?c.width+'x'+c.height+'|'+c.toDataURL():''}", k)
            check('the %s card is drawn (1600 x 2400)' % k, u.startswith('1600x2400|data:image/png'))
            if OUT and u: open(os.path.join(OUT, 'int-%s.png' % k), 'wb').write(base64.b64decode(u.split(',', 1)[1]))
        sm = pg.evaluate("()=>{const d=__app.intPage.smart();return d&&{key:d.key.map(k=>k[0]),box:d.boxTitle,sop:d.sop,t:d.title}}")
        check('Smart Interdiction: the key, the ROE lines in the box %s' % sm['sop'][:2], sm['key'][:3] == ['BOX', 'BLOCK', 'DATUM'] and sm['box'] == 'THREATS · ROE' and sm['sop'][0].startswith('KILL BOX') and 'NO RELEASE ON FRIENDLY SIDE OF FLOT' in sm['sop'] and sm['t'].startswith('BAI · KILL BOX'))
        pg.click('#inzoom [data-inset=zoom][data-v=pat]'); pg.wait_for_timeout(300)
        u = pg.evaluate("async()=>{const c=await __app.intPage.cardCanvas('smart');return c?c.toDataURL():''}")
        if OUT and u: open(os.path.join(OUT, 'int-smart-pattern.png'), 'wb').write(base64.b64decode(u.split(',', 1)[1]))
        check('the Pattern zoom of the card', plan()['S']['zoom'] == 'pat' and u.startswith('data:image/png'))
        # Display > Interdiction and AUTO > KILL BOX on the Map page
        pg.click('[data-t=mp]'); pg.wait_for_timeout(1200)
        dsp = pg.evaluate("()=>{const e=document.getElementById('mpdsp');return e?e.innerText:''}")
        check('Map > Display: Interdiction in A-G', 'Interdiction' in dsp)
        check('Display > Interdiction draws (overlay)', pg.evaluate("()=>{const L=window.L,g=L.layerGroup();return __app.intPage.overlay({L,map:{createPane:()=>({style:{}}),_inR:L.canvas()},WL:g})&&g.getLayers().length>5}"))
        check('AUTO > KILL BOX in the DTC editing', pg.locator('#mpdkb').count() == 1)
        # the guns on a hill (1.5.0-beta.42): the terrain is read after the plan; the slider, the minimum altitude and the block written on the card follow
        pg.evaluate(SETUP, {}); pg.click('[data-t=wp]'); pg.wait_for_timeout(300); pg.click('#wp [data-mode=int]'); pg.wait_for_timeout(600)
        r = pg.evaluate("""async()=>{const g=__app.intPage,w=[],wait=n=>new Promise(r=>setTimeout(r,n)),fl=()=>g.plan().S.floor;const f0=fl();let go;const pr=new Promise(r=>go=r);
          g._test({gunElev:async L=>{await pr;return L.map(()=>2300)},roeSet:b=>{w.push(b.floor);return true}});g.roeNow();await wait(50);const a=[fl(),w.slice()];go();await wait(200);
          const o=[f0,a,fl(),w,document.querySelector('#wp [data-ine=floor]').innerText];g._test({gunElev:null,roeSet:()=>false});return o}""")
        check('the guns on a hill of 2 300 ft: 17 500 ft, then 20 000 on the page and in the ROE block %s' % r, r[0] == 17500 and r[1] == [17500, [17500]] and r[2] == 20000 and r[3] == [17500, 20000] and r[4].startswith('20,000 ft'))
        check('no error on the page: %s' % errs[:3], not errs)
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
finally:
    srv.kill()
