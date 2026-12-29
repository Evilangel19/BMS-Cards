"""A-G > CAS (1.5.0-beta.3) in the browser on a made-up CAS flight: the tab after Interdiction, the layout, the AUTO keyhole (the letter near the way
in, the distance clear, the final attack heading along the FLOT, the floor over the AAA on the Echo), the letters and the radial, the sliders in real
time, the drags of E and of the IP on the map, the tags that do not cover each other, the DTC (the PPT and the FLOT of one size, the offsets of the PPT
ECH), the egress, the 9-line, the ROE, the cards (Smart CAS, CAS brief, Smart mission, classic), Display > CAS. No BMS file.
Usage: python3 tools/cas-test.py [folder for the pictures]"""
import os, subprocess, sys, time, json, base64
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8749
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
# a CAS flight in from the south-west (STPT 2), two CAS steerpoints (act 14), the target seen with an AAA on it, the JTAC and an armor battalion
# south-west of it, the enemy north-east, the FLOT 6 NM south-west; no variation grid (magnetic = true)
SETUP = r"""o => {
  const H = 3600000, M = 60000, D = 24 * H;
  const X = o.nocas ? { ok: false, mis: true, why: 'Lancer 1 flies BARCAP: CAS is planned for a CAS, On Call CAS or Pre-Plan CAS flight.' } : {
    ok: true, kind: o.kind || 'CAS', me: { key: '9', name: 'Jackal 6', n: 2, ac: 'F-16C-50', tag: 'JACKAL 6 · PKG 4021', pkg: '4021' },
    route: [{ n: 1, x: 500, y: 100, ft: 20000, act: 1, arr: D - 30 * M, dep: D - 30 * M }, { n: 2, x: 600, y: 120, ft: 20000, act: 0, arr: D - 8 * M, dep: D - 8 * M },
      { n: 3, x: 640, y: 165, ft: 15000, act: 14, arr: D, dep: D + 10 * M }, { n: 4, x: 650, y: 175, ft: 15000, act: 14, arr: D + 12 * M, dep: D + 20 * M },
      { n: 5, x: 560, y: 110, ft: 25000, act: 0, arr: D + 40 * M, dep: D + 40 * M }],
    cas: [2, 3], win: [D, D + 20 * M], now: D - 20 * M,
    tgt: o.notgt ? null : { name: '502nd Motor Rifle Battalion', cat: 'Motor Rifle', veh: 'BMP-2', x: 642, y: 168, spotted: !o.unseen, spot: D - 25 * M },
    jtac: o.nojtac ? null : { id: '7:1', name: '2nd Infantry Battalion', cat: 'Infantry', x: 625, y: 150 },
    friends: [{ id: '7:1', name: '2nd Infantry Battalion', cat: 'Infantry', x: 625, y: 150 }, { id: '8:1', name: '31st Armor Battalion', cat: 'Armor', x: 630, y: 158 }]
      .concat(o.axis ? [{ id: '9:1', name: '5th Infantry Battalion', cat: 'Infantry', x: 640, y: 170 }] : []),
    enemies: [{ name: '502nd Motor Rifle Battalion', cat: 'Motor Rifle', veh: 'BMP-2', x: 642, y: 168, spot: D - 25 * M },
      { name: '9th Tank Battalion', cat: 'Tank', veh: 'T-72', x: 655, y: 180, spot: D - 40 * M }],
    threats: [{ name: 'ZSU-23-4', x: 645, y: 170, rng: 4, kind: 'aaa' }].concat(o.sam ? [{ name: 'SA-6', x: o.sam[0], y: o.sam[1], rng: 25, kind: 'sam' }] : []),
    flot: [{ x: 600, y: 190 }, { x: 635, y: 160 }, { x: 680, y: 120 }],
    ag: ['6 × Mk-20 Rockeye II'], gun: '510 × 20MM', tgp: 'SNIPER', lgb: false };
  __app.casPage._test({ ctx: () => X, fuel: { '9': o.fuel || { extra: 3000, rate: 100 } }, elev: async () => (o.elev == null ? 820 : o.elev) });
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
        plan = lambda: json.loads(pg.evaluate("()=>JSON.stringify(__app.casPage.plan())"))
        reopen = lambda: (pg.click('#wp [data-mode=popup]'), pg.wait_for_timeout(300), pg.click('#wp [data-mode=cas]'), pg.wait_for_timeout(900))
        pg.click('[data-t=wp]'); pg.wait_for_timeout(500)
        tabs = pg.locator('#wp .wtabs [data-mode]').all_inner_texts()
        check('the CAS tab after Interdiction %s' % tabs, 'CAS' in tabs and tabs.index('CAS') == tabs.index('Interdiction') + 1)
        pg.click('#wp [data-mode=cas]'); pg.wait_for_timeout(1500)
        check('the page: three columns, the map 640 px, five cards on the left',
              pg.locator('#wpcas .wpg.cs .wpl').count() == 1 and pg.evaluate("()=>document.querySelector('#csmap').getBoundingClientRect().height") == 640
              and pg.locator('#wpcas .wpl > .wcard').count() == 5 and pg.locator('#wpcas .wpr #csvals > div').count() == 3)
        # beta.86: the target of the task for the Smart mission card of an attack; the place of a battalion not seen is not given
        T = pg.evaluate("()=>__app.casPage.target()")
        check('beta.86: the target of the CAS for the attack cards %s' % T, T and T['name'] == '502ND MOTOR RIFLE' and 'SEEN' in T['seen'] and 'BMP-2' in T['seen'] and T['at'] == {'x': 642, 'y': 168} and len(T['pts']) == 2)
        pg.evaluate(SETUP, {'unseen': 1}); T = pg.evaluate("()=>__app.casPage.target()")
        check('beta.86: not seen: no position', T and T['seen'] == 'NOT SEEN' and T['at'] is None)
        pg.evaluate(SETUP, {'notgt': 1}); T = pg.evaluate("()=>__app.casPage.target()")
        check('beta.86: no battalion: the card says it', T and T['name'] == '' and 'NO ENEMY BATTALION' in T['seen'])
        pg.evaluate(SETUP, {}); pg.evaluate("()=>__app.casPage.target()")
        P = plan()
        check('AUTO: the Echo on the target seen', P['echo'] == 'tgt' and abs(P['E']['x'] - 642) < 1e-9)
        check('AUTO: C, the letter nearest the way in (STPT 2 south-west), 8 NM (%s)' % P['call'], P['letter'] == 'C' and P['call'] == 'C8')
        check('the final attack heading along the FLOT, offset right (%s %s)' % (P['fah'], P['off']), P['fah'] == '295-325' and P['off'] == 'R')
        check('the AAA on the Echo: minimum altitude 17 500, block 18 000 (%s %s)' % (P['floor'], P['block']), P['floor'] == 17500 and P['block'] == 18000)
        check('no red check; the grey line of the AAA', not any(c[1] is True for c in P['checks']) and any('AAA seen near the Echo' in c[0] for c in P['checks']))
        check('the PPT: ECH, IP1, JTA, FRI', P['ppt'] == ['ech', 'ip1', 'jta', 'fri'])
        check('the playtime: the ATO window 20 min (the fuel 30)', abs(P['play'] - 20) < 1e-9)
        pg.wait_for_timeout(300)
        P = plan()
        nine = [l[2] for l in P['nine']]
        check('the 9-line: C8, 360 right, 8.0 NM, the elevation 820 FT, the target, the friendlies %s' % nine,
              nine[0] == 'C8' and nine[1] == '360 · RIGHT' and nine[2] == '8.0 NM' and nine[3] == '820 FT' and 'BMP-2' in nine[4] and nine[7].startswith('SW '))
        brief = pg.inner_text('#csbrief')
        check('the CAS brief under the map: the check-in, the 9-line, the remarks', 'MSN 4021 · 2 × F-16C-50' in brief and '510 × 20MM · 6 × MK-20 ROCKEYE II EACH' in brief
              and 'TGP SNIPER · LASER ____ · PLAYTIME 20' in brief and 'FAH 295-325' in brief)
        check('the ROE beside it', 'CLEARED HOT BEFORE RELEASE' in pg.inner_text('#csroe') and 'FAH 295-325 · ABOVE 17.5K' in pg.inner_text('#csroe'))
        # the DTC: the PPT and the FLOT side by side, one size, not the width of the card (user, 1.5.0-beta.3)
        bb = pg.evaluate("()=>{const c=document.querySelector('#csdtc').getBoundingClientRect();return [...document.querySelectorAll('#csdtc .indg .btn')].map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height,c.width,r.top]})}")
        check('the DTC: two buttons of one size side by side %s' % [[round(v) for v in x] for x in bb],
              len(bb) == 2 and abs(bb[0][0] - bb[1][0]) <= 1 and abs(bb[0][1] - bb[1][1]) <= 1 and bb[0][0] < 0.6 * bb[0][2] and abs(bb[0][3] - bb[1][3]) <= 1)
        oa = pg.inner_text('#csoa')
        check('the offsets of the PPT ECH: OA1 the IP, OA2 the end of the hold (%s)' % oa.replace('\n', ' | '), 'OA1 · IP' in oa and '180.0°' in oa and '8.0 NM' in oa and '18.0 NM' in oa and '18 000 FT' in oa)
        # the tags of the map do not cover each other
        def tagHits():
            return pg.evaluate("""()=>{const r=[...document.querySelectorAll('#csmap .cstag:not(.cslt):not(.cssm) span')].map(s=>s.getBoundingClientRect()).filter(b=>b.width);
              let n=0;for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i],b=r[j];if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)n++}return [r.length,n]}""")
        th = tagHits()
        check('the tags on the map: ECH, IP1, TGT, JTA, FRI, FAH, run-in, egress; none covers another %s' % th, th[0] >= 7 and th[1] == 0)
        check('the keyhole letters on the map', pg.locator('#csmap .cstag.cslt').count() == 4 and pg.locator('#csmap .cshdle').count() == 1 and pg.locator('#csmap .cshdlip').count() == 1)
        if OUT: pg.screenshot(path=os.path.join(OUT, 'cas-page.png'))
        # the letters and the radial
        pg.click('[data-csset=hold][data-v=B]'); pg.wait_for_timeout(400)
        P = plan()
        red = [c[0] for c in P['checks'] if c[1] is True]
        check('B: the IP east, near the enemy: a red line, the distance slider red (%s %s)' % (P['call'], red), P['call'].startswith('B') and P['radT'] == 90
              and 'The IP is nearer to the enemy units seen than to the friendly units.' in red and pg.locator('#cshold .slr.bad [data-cssl=dist]').count() == 1)
        check('...the hold seg: B on, the Radial slider dimmed', 'on' in (pg.get_attribute('[data-csset=hold][data-v=B]', 'class') or '') and pg.locator('[data-cssl=rad][disabled]').count() == 1)
        pg.click('[data-csset=hold][data-v=R]'); pg.wait_for_timeout(300)
        pg.evaluate("()=>{const e=document.querySelector('[data-cssl=rad]');e.value=200;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        P = plan()
        check('Radial 200: the 200 at %s (%s)' % (P['dist'], P['call']), P['call'].startswith('the 200 at ') and abs(P['radT'] - 200) < 1e-9 and pg.locator('[data-cssl=rad][disabled]').count() == 0)
        # a slider in real time: the same input, the values follow
        pg.evaluate("()=>{const e=document.querySelector('[data-cssl=dist]');window.__sl=e;e.value=20;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        P = plan()
        check('the distance slider in real time: 20 NM, the same slider, the call and OA1 follow', P['dist'] == 20 and P['call'] == 'the 200 at 20'
              and pg.evaluate("()=>window.__sl===document.querySelector('[data-cssl=dist]')") and 'the 200 at 20' in pg.inner_text('#csholdkv') and '20.0 NM' in pg.inner_text('#csoa'))
        pg.evaluate("()=>{const e=document.querySelector('[data-cssl=dist]');e.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(300)
        pg.click('[data-csset=hold][data-v=auto]'); pg.wait_for_timeout(400)
        check('AUTO again: C8', plan()['call'] == 'C8')
        # the attack: Own, the FAH slider, AUTO
        pg.evaluate("()=>{const e=document.querySelector('[data-cssl=fah]');e.value=330;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        P = plan()
        check('the FAH slider: 315-345, the Attack seg Own', P['fah'] == '315-345' and 'on' in (pg.get_attribute('[data-csset=atk][data-v=own]', 'class') or ''))
        pg.evaluate("()=>{const e=document.querySelector('[data-cssl=floor]');e.value=9000;e.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(300)
        P = plan()
        check('the floor under the AAA: a red line, the slider red', P['floor'] == 9000 and any('ZSU-23-4' in c[0] and c[1] is True for c in P['checks']) and pg.locator('#csatk .slr.bad [data-cssl=floor]').count() == 1)
        pg.click('[data-csset=atk][data-v=auto]'); pg.wait_for_timeout(400)
        P = plan()
        check('Attack AUTO: the FLOT heading and the floor again', P['fah'] == '295-325' and P['floor'] == 17500)
        # the egress to the next steerpoint
        pg.click('[data-csset=egTo][data-v=rt]'); pg.wait_for_timeout(300)
        check('the egress to STPT 5 (line 9)', 'to STPT 5' in pg.inner_text('#csegrkv') and 'TO STPT 5' in plan()['nine'][8][2])
        pg.click('[data-csset=egTo][data-v=ip]'); pg.wait_for_timeout(300)
        # the IP dragged on the map: a quarter turn clockwise = D; 30° = a radial
        def hc(k):
            r = pg.locator('#csmap .cshdl' + k).bounding_box()
            return (r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
        def drag(k, to):
            a = hc(k)
            pg.mouse.move(a[0], a[1]); pg.mouse.down()
            pg.mouse.move((a[0] * 3 + to[0]) / 4, (a[1] * 3 + to[1]) / 4, steps=3); pg.mouse.move(to[0], to[1], steps=8)
            pg.mouse.up(); pg.wait_for_timeout(600)
        import math
        def rot(deg):
            e, i = hc('e'), hc('ip'); dx, dy = i[0] - e[0], i[1] - e[1]; c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            return (e[0] + dx * c - dy * s, e[1] + dx * s + dy * c)
        drag('ip', rot(90))
        P = plan()
        check('the IP dragged a quarter turn: D (%s)' % P['call'], P['letter'] == 'D' and P['call'].startswith('D') and 7 <= P['dist'] <= 9)
        drag('ip', rot(-60))
        P = plan()
        check('the IP dragged 60° back: a radial (%s)' % P['call'], P['letter'] is None and P['call'].startswith('the 2') and P['S']['hold'] == 'R')
        th = tagHits()
        check('...the tags placed again, none covers another %s' % th, th[1] == 0)
        # the Echo dragged, then back on the steerpoint
        e = hc('e')
        drag('e', (e[0] + 70, e[1] - 30))
        P = plan()
        check('the Echo dragged: moved, a grey line, the IP moved with it', P['echo'] == 'drag' and abs(P['E']['x'] - 642) > 0.5 and any(c[1] is False and 'The Echo moved' in c[0] for c in P['checks']))
        pg.click('[data-csset=echo][data-v=stpt]'); pg.wait_for_timeout(400)
        P = plan()
        check('STPT 3: the Echo on the steerpoint again', P['echo'] == 'stpt' and P['E']['x'] == 640 and P['E']['y'] == 165)
        pg.click('[data-csset=hold][data-v=auto]'); pg.wait_for_timeout(300); pg.click('[data-csset=echo][data-v=tgt]'); pg.wait_for_timeout(300)
        # the PPT written into the DTC
        pg.click('[data-csppt]'); pg.wait_for_timeout(800)
        n = pg.evaluate("()=>__app.lines.filter(l=>/^ppt_\\d+$/.test(l.k)&&!/^0\\.000000, 0\\.000000/.test(l.v)).length")
        check('the PPT button: four PPT in the DTC (%d), the button now removes them' % n, n == 4 and 'Remove' in pg.inner_text('[data-csppt]'))
        pg.click('[data-csppt]'); pg.wait_for_timeout(800)
        n = pg.evaluate("()=>__app.lines.filter(l=>/^ppt_\\d+$/.test(l.k)&&!/^0\\.000000, 0\\.000000/.test(l.v)).length")
        check('...removed (%d)' % n, n == 0)
        pg.click('[data-csflot]'); pg.wait_for_timeout(1200)
        tx = pg.evaluate("()=>[...document.querySelectorAll('#apptoast,#mptoast')].map(e=>e.innerText).join(' | ')")
        check('FLOT · 1 LINE: AUTO > FLOT of the Map page (no campaign: no front) (%s)' % tx, 'front' in tx)
        # the friendly unit on the attack axis; a SAM on the way back
        pg.evaluate(SETUP, {'axis': True, 'sam': [690, 140]}); reopen()
        P = plan()
        red = [c[0] for c in P['checks'] if c[1] is True]
        check('a friendly unit on the attack axis: a red line, the FAH sliders red (%s)' % red, any('5th Infantry' in r and 'attack axis' in r for r in red) and pg.locator('#csatk .slr.bad').count() >= 1)
        # no target, no JTAC
        pg.evaluate(SETUP, {'notgt': True, 'nojtac': True}); reopen()
        P = plan()
        check('no target, no JTAC: the Echo on STPT 3, yellow lines, no JTA (%s)' % P['ppt'], P['echo'] == 'stpt' and P['ppt'] == ['ech', 'ip1', 'fri']
              and any(c[1] == 'y' and 'No JTAC' in c[0] for c in P['checks']) and pg.locator('[data-csset=echo][data-v=tgt][disabled]').count() == 1)
        # the page is for a Pre-Plan CAS flight without a JTAC (user, 1.5.0-beta.4): the other CAS flights orange, still usable
        tw = lambda: (pg.get_attribute('#wp [data-mode=cas]', 'title') or '', 'warn' in (pg.get_attribute('#wp [data-mode=cas]', 'class') or ''))
        check('CAS without JTAC: the tab orange %s' % (tw(),), tw()[1] and 'Echo point and the IP can change' in tw()[0])
        pg.evaluate(SETUP, {'kind': 'PRE-PLAN CAS', 'nojtac': True}); reopen()
        check('Pre-Plan CAS without JTAC: the tab not orange, no JTAC line %s' % (tw(),), not tw()[1] and not any('JTAC' in c[0] for c in plan()['checks']))
        pg.evaluate(SETUP, {'kind': 'PRE-PLAN CAS'}); reopen()
        check('Pre-Plan CAS with a JTAC: the tab orange, a yellow line %s' % (tw(),), tw()[1] and 'JTAC of BMS gives' in tw()[0]
              and any(c[1] == 'y' and 'can be different' in c[0] for c in plan()['checks']))
        pg.evaluate(SETUP, {'nocas': True}); reopen()
        check('not a CAS flight: the reason', 'CAS is planned for a CAS' in pg.inner_text('#wpcas'))
        pg.evaluate(SETUP, {}); reopen()
        if OUT: pg.screenshot(path=os.path.join(OUT, 'cas-page2.png'))
        # the cards
        for k in ('smart', 'brief', 'combo', 'map'):
            u = pg.evaluate("async k=>{const c=await __app.casPage.cardCanvas(k);return c?c.width+'x'+c.height+'|'+c.toDataURL():''}", k)
            check('the %s card is drawn (%s)' % (k, u[:9]), u.startswith('1600x2400|data:image/png'))
            if OUT and u: open(os.path.join(OUT, 'cas-%s.png' % k), 'wb').write(base64.b64decode(u.split(',', 1)[1]))
        sm = pg.evaluate("()=>{const d=__app.casPage.smart();return d&&{key:d.key.map(k=>k[0]),box:d.boxTitle,sop:d.sop,t:d.title,coast:d.plan.coast,route:d.plan.polys.length,tri:d.plan.dots.filter(x=>x.k=='tri').length}}")
        check('Smart CAS: the key, the ROE in the box, the coastlines and the flight plan %s' % sm, sm['key'][:3] == ['IP · HOLD', 'BLOCK', 'FAH'] and sm['box'] == 'THREATS · ROE'
              and sm['sop'][0] == 'CLEARED HOT BEFORE RELEASE' and sm['coast'] is True and sm['tri'] == 5)
        bd = pg.evaluate("()=>JSON.stringify(__app.casPage.brief())")
        check('the CAS brief card: the check-in, the 9-line, the JTAC on UHF 6', '"MSN 4021' in bd and '2ND INFANTRY · UHF 6' in bd and 'READBACK' in bd)
        # Display > CAS on the Map page
        pg.click('[data-t=mp]'); pg.wait_for_timeout(1200)
        dsp = pg.evaluate("()=>{const e=document.getElementById('mpdsp');return e?e.innerText:''}")
        check('Map > Display: CAS in A-G, after Interdiction', 'CAS' in dsp and dsp.index('CAS') > dsp.index('Interdiction'))
        check('Display > CAS draws (overlay)', pg.evaluate("()=>{const L=window.L,g=L.layerGroup();return __app.casPage.overlay({L,map:{createPane:()=>({style:{}}),_csR:L.canvas()},WL:g})&&g.getLayers().length>20}"))
        pg.wait_for_timeout(300)
        # the guns on a hill (1.5.0-beta.42): the terrain is read after the plan; the slider, the minimum altitude and the block written on the card follow
        pg.evaluate(SETUP, {}); pg.click('[data-t=wp]'); pg.wait_for_timeout(300); pg.click('#wp [data-mode=cas]'); pg.wait_for_timeout(600)
        r = pg.evaluate("""async()=>{const g=__app.casPage,w=[],wait=n=>new Promise(r=>setTimeout(r,n)),fl=()=>g.plan().floor;const f0=fl();let go;const pr=new Promise(r=>go=r);
          g._test({gunElev:async L=>{await pr;return L.map(()=>2300)},roeSet:b=>{w.push(b.floor);return true}});g.roeNow();await wait(50);const a=[fl(),w.slice()];go();await wait(200);
          const o=[f0,a,fl(),w,document.querySelector('#wp [data-cse=floor]').innerText];g._test({gunElev:null,roeSet:()=>false});return o}""")
        check('the guns on a hill of 2 300 ft: 17 500 ft, then 20 000 on the page and in the ROE block %s' % r, r[0] == 17500 and r[1] == [17500, [17500]] and r[2] == 20000 and r[3] == [17500, 20000] and r[4].startswith('20 000 ft'))
        check('no error on the page: %s' % errs[:3], not errs)
    print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
finally:
    srv.kill()
