"""Checks the split of the flight on the Weapons page: Split / Rejoin per attack section, LEAD / ELEMENT shown, the element born as the mirror of the
lead, the white drawing of the other attack, the deconfliction card (spacing at the split point; amber when only the timing clears it, red when an attack
parameter can), the red sliders, Apply by the seat, the state, Edit points steady, the Attack cards (classic and Smart). Usage: python3 tools/wpgroups-test.py [dtc.ini]
(default: the Bear Trap DTC of tests/fixtures)."""
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fixtures import need
import dialogs

need('tests/fixtures/beartrap/Evil19_2_.ini')
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DTC = sys.argv[1] if len(sys.argv) > 1 else R + '/tests/fixtures/beartrap/Evil19_2_.ini'
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', '8784', '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
try:
    ini = open(DTC, encoding='latin1').read()
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(viewport={'width': 1500, 'height': 1000}, reduced_motion='reduce'); dialogs.install(pg)  # Apply asks before it writes
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto('http://localhost:8784/app/index.html'); pg.wait_for_timeout(800)
        pg.click('[data-t=wp]'); pg.evaluate("t=>__app.parse(t)", ini); pg.wait_for_timeout(1500)
        pg.click('[data-t=dtc]'); pg.click('[data-t=wp]'); pg.wait_for_timeout(800)
        # the target: STPT 5 of the route of the test DTC (tools/make-testdtc.mjs: the first action steerpoint of the flight, the targets around it)
        pg.select_option('select[data-pick=tgt]', 'r:5'); pg.wait_for_timeout(600)
        sb = lambda: pg.locator('[data-split]').inner_text()
        who = lambda: pg.locator('.wshow [data-who].on').get_attribute('data-who') if pg.locator('.wshow').count() else None
        dive = lambda: pg.locator('input[data-sl=diveAngle]').input_value()
        setdive = lambda v: pg.locator('input[data-sl=diveAngle]').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}", v)
        dc = lambda: pg.evaluate("()=>__app.wpPage._dc()")
        card = lambda: pg.locator('#wpr .wdc')
        check('one attack for the flight: Split, nothing to show, Apply has no group', sb() == 'Split' and who() is None and pg.inner_text('#wpapply').strip() == 'Apply to the DTC' and dc()['ghost'] is None)
        d0 = dive()
        # the page is drawn anew on Split: Edit points keeps its label (no On / Off flicker while the map goes home and back)
        pg.evaluate("()=>{window.EDL=[];new MutationObserver(l=>l.forEach(m=>{const e=document.querySelector('#wpmc [data-edit]');if(e)EDL.push(e.textContent)})).observe(document.body,{subtree:true,childList:true,characterData:true})}")
        pg.click('[data-split]'); pg.wait_for_timeout(500)
        check('Edit points does not flicker when the page is drawn anew', all(t == 'Edit points: Off' for t in pg.evaluate("()=>EDL")))
        check('Split: Rejoin, LEAD 1-2 shown with the attack of the flight, Apply names the lead', sb() == 'Rejoin' and who() == 'lead' and dive() == d0 and pg.inner_text('#wpapply').strip() == 'Apply to the DTC (lead)')
        check('the element is drawn white under the lead at once (the mirror)', dc()['ghost'] and [k for k, _ in dc()['ghost']][:2] == ['ingress', 'climb'])
        setdive('30'); pg.wait_for_timeout(300)
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(500)
        sd = pg.evaluate("()=>__app.wpPage._dc().sides")
        check('Type 2 mirror: the two leave the same VRP', sd and ((sd[0][0]['n'] - sd[1][0]['n']) ** 2 + (sd[0][0]['e'] - sd[1][0]['e']) ** 2) ** 0.5 < 300)
        check('ELEMENT 3-4: the mirror of the lead (its dive, the turn on the other side), Mirror on', who() == 'elem' and dive() == '30' and 'on' in pg.get_attribute('[data-mir]', 'class') and pg.locator('.wpl [data-set=side][data-v=left].on').count() == 1)
        pg.wait_for_timeout(900)
        g = dc()
        check('the mirror without fragments: flown together they meet over the target, a spacing keeps them apart: amber, no red sliders', g['dc']['met'] and not g['dc']['close'] and g['dc']['spacing'] > 0 and 'warn' in card().get_attribute('class') and pg.locator('.wpl .slr.dcl').count() == 0)
        # the element head on to the lead along its attack line: they would meet, a longer spacing keeps them apart (amber, no red sliders)
        pg.click('.wpl [data-set=side][data-v=right]'); pg.wait_for_timeout(300)
        check('a control of its own ends the mirror', 'on' not in pg.get_attribute('[data-mir]', 'class'))
        lh = pg.evaluate("()=>{const s=__app.wpPage.state();return s.fls.p.heading}")
        pg.locator('input[data-slnum=heading]').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change'))}", (lh + 180 - 1) % 360 + 1); pg.wait_for_timeout(1500)
        g = dc()
        check('head on: the timing keeps them apart (a spacing, amber, no red sliders)', g['dc']['met'] and not g['dc']['close'] and g['dc']['spacing'] > 0 and 'warn' in card().get_attribute('class') and pg.locator('.wpl .slr.dcl').count() == 0)
        # a bomb: the spacing keeps the two apart, the fragments are met whatever the attack: amber, no red sliders
        # (each attack has its own bomb: both get one)
        pg.select_option('select[data-pick=bomb]', '500'); pg.wait_for_timeout(300)
        pg.click('.wshow [data-who=lead]'); pg.wait_for_timeout(400)
        pg.select_option('select[data-pick=bomb]', '500'); pg.wait_for_timeout(300)
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(1300)
        g = dc()
        t = card().inner_text().upper()
        check('with the fragments: the spacing at the VRP and what sets it, amber, no red sliders', g['dc']['spacing'] > 0 and 'SET BY' in t and not g['dc']['close'] and 'warn' in card().get_attribute('class') and 'AT THE VRP' in t and pg.locator('.wpl .slr.dcl').count() == 0)
        # the egress: Split on (each its own); off, one egress for the flight: the element's egress controls locked, the card says the rejoin is visual
        check('Egress: the Split toggle, on', pg.locator('[data-egsplit].on').count() == 1)
        pg.click('[data-egsplit]'); pg.wait_for_timeout(700)
        lk = pg.evaluate("()=>[...document.querySelectorAll('[data-egcard] button,[data-egcard] input')].filter(e=>!e.closest('.wegsh')&&!e.closest('.nst')).every(e=>e.disabled)")
        t = card().inner_text().upper()
        check('Egress split off (joined): the element\'s egress controls are locked, the card says the rejoin is visual and 500 ft', lk and 'JOINED EGRESS' in t and '500 FT' in t and pg.locator('[data-egsplit].on').count() == 0)
        pg.click('.wshow [data-who=lead]'); pg.wait_for_timeout(400)
        pg.click('[data-set=oa2Mode][data-v=egress]'); pg.wait_for_timeout(400)
        lo = dc()['oa2']  # the OA2 of the lead along its flown egress (1.5.0-beta.98: the egress turns, its drawing goes past OA2)
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(500)
        g = dc()
        check('Joined egress: the element\'s OA2 is the lead\'s egress point %s %s' % (g['oa2'], lo), g['oa2'] and lo and abs(g['oa2'][0] - lo[0]) < 100 and abs(g['oa2'][1] - lo[1]) < 100)
        # the rows of the split do not fade in again at each drawing (Mirror pressed: the panel is drawn anew)
        pg.click('[data-mir]'); pg.wait_for_timeout(400)
        check('Show and Mirror do not fade in again when the panel is drawn anew', pg.locator('.wshow.wnew').count() == 0 and pg.locator('.wmir.wnew').count() == 0)
        pg.click('[data-egsplit]'); pg.wait_for_timeout(500)
        check('Egress split again: the controls are free', pg.evaluate("()=>[...document.querySelectorAll('[data-egcard] button')].filter(e=>!e.closest('.wegsh')).some(e=>!e.disabled)"))
        # the yellow lethal zone of the lead in the element's vertical envelope, the orange ring where the element enters it
        check('vertical envelope: the lead\'s lethal zone in yellow', pg.locator('.wpv path[stroke="#f0c040"]').count() > 0)
        # the element crossing the target late on another heading: inside the lead's fragments if flown together, a spacing set by a point of its own
        lh = pg.evaluate("()=>__app.wpPage.state().fls.p.heading")
        pg.locator('input[data-slnum=heading]').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change'))}", (lh + 90 - 1) % 360 + 1); pg.wait_for_timeout(300)
        pg.locator('input[data-sl=timeOnFinal]').evaluate("e=>{e.value=12;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(1300)
        g = dc(); t = card().inner_text()
        check('inside the lead\'s fragments if flown together: amber (the spacing clears it), the card says it and what sets the spacing, no red sliders', g['level'] == 'warn' and g['dc']['frag'] and "YOUR FLIGHT PATH IS INSIDE THE LEAD'S FRAGMENTS IF FLOWN TOGETHER" in t.upper() and 'SET BY' in t.upper() and pg.locator('.wpl .slr.dcl').count() == 0)
        check('vertical envelope: the orange part of the path inside the fragments, the ring with the spacing where it is set', pg.locator('.wpv path[stroke="#ff9f1c"]').count() > 0 and (pg.locator('.wpv circle[stroke="#ff9f1c"]').count() == 0 or ('+%d s' % g['dc']['spacing']) in pg.locator('.wpv').text_content()))
        pg.locator('input[data-sl=timeOnFinal]').evaluate("e=>{e.value=5;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(300)
        s = pg.evaluate("()=>{const s=__app.wpPage.state();return {split:s.grp.popup.split,who:s.grp.popup.who,inMode:s.inMode}}")
        check('the state keeps the split for the mission file', s == {'split': True, 'who': 'elem', 'inMode': 'popup'})
        # the Attack kneeboard cards: one per role with the split, the role shown kept
        ac = pg.evaluate("()=>__app.wpPage.atkCards().map(d=>({role:d.role,other:!!d.other,rows:d.rows.length}))")
        check('Attack cards: the Add card button, one card for the lead and one for the element %s' % ac, pg.locator('[data-tabcard]').count() == 1 and len(ac) == 2 and ac[0]['role'] != ac[1]['role'] and all(c['other'] and c['rows'] > 3 for c in ac) and who() == 'elem')
        sm = pg.evaluate("async()=>(await __app.wpPage.allCards()).filter(z=>z.name.startsWith('Smart · Attack')).map(z=>[z.name,z.c.width,z.c.height])")
        check('Smart Attack cards: one for the lead and one for the element, 1600 x 2400 %s' % sm, len(sm) == 2 and all(z[1:] == [1600, 2400] for z in sm))
        pg.click('[data-mode=hadb]'); pg.wait_for_timeout(500)
        check('HADB has its own split', sb() == 'Split')
        pg.click('[data-split]'); pg.wait_for_timeout(600)
        sd = pg.evaluate("()=>__app.wpPage._dc().sides")
        check('HADB mirror: the two leave the same line-up point', sd and ((sd[0][0]['n'] - sd[1][0]['n']) ** 2 + (sd[0][0]['e'] - sd[1][0]['e']) ** 2) ** 0.5 < 300)
        # HADB joined egress: the attack of the lead stays drawn (a point of the egress was not a number)
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(400)
        pg.click('[data-egsplit]'); pg.wait_for_timeout(400)
        pg.click('.wshow [data-who=lead]'); pg.wait_for_timeout(600)
        g = dc()
        check('HADB joined egress: the element is worked out and drawn, no error', g['ghost'] and g['dc'] is not None and all(all(abs(x) < 1e9 for x in q) for z in g['ghost'] for q in z[1]))
        pg.click('[data-split]'); pg.wait_for_timeout(400)
        pg.click('[data-mode=toss]'); pg.wait_for_timeout(500)
        check('TOSS without angle off: Split egress (the egress only)', not pg.is_disabled('[data-split]') and sb() == 'Split egress')
        pg.click('[data-egcard] [data-set=oa2Mode][data-v=egress]'); pg.wait_for_timeout(400)
        lb = pg.evaluate("()=>[...document.querySelectorAll('[data-egcard] .slr')].filter(e=>!e.closest('[hidden]')).map(e=>e.querySelector('label').textContent.trim())")
        check('TOSS egress: the turn, range, then Egress alt. %s' % lb, lb[-3:] == ['Turn angle', 'Egress range', 'Egress alt.'])
        pg.click('[data-split]'); pg.wait_for_timeout(400)
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(500)
        lk = pg.evaluate("()=>{const a=[...document.querySelectorAll('.wpl input[data-sl]')];return {att:a.filter(e=>!e.closest('[data-egcard]')).every(e=>e.disabled),eg:[...document.querySelectorAll('[data-egcard] button')].some(e=>!e.disabled)}}")
        check('TOSS in formation, element: the attack locked (the lead\'s), the egress free %s' % lk, lk['att'] and lk['eg'])
        check('TOSS in formation: the split at the release', 'AT THE RELEASE' in card().inner_text().upper())
        pg.click('[data-split]'); pg.wait_for_timeout(400)
        pg.click('[data-mode=popup]'); pg.wait_for_timeout(500)
        check('the pop-up comes back on the element', who() == 'elem')
        # the ground at the points of each attack (1.5.0-beta.30), with a terrain that answers late and has another height at each place: the card of the role not
        # shown had the heights of the role shown, and an Apply just after a slider those of the points before
        pg.evaluate("""()=>{window.__H=p=>Math.round(1500+900*Math.sin(p.n/2500)+500*Math.cos(p.e/1700));__app.wpPage.setElev(async P=>{await new Promise(r=>setTimeout(r,400));return P.map(window.__H)})}"""); pg.wait_for_timeout(1200)
        C = pg.evaluate("""async()=>(await __app.wpPage.atkSnap()).map(D=>[D.role,+((D.offsets.find(o=>/PUP/.test(o[0]))||[])[3]||'').replace(/\\D/g,''),window.__H(D.gp.pup)])""")
        check('the cards of the two roles: each has the ground at its own PUP %s' % C, len(C) == 2 and C[0][2] != C[1][2] and all(abs(c[1] - c[2]) <= 1 for c in C))
        pg.click('.wshow [data-who=lead]'); pg.wait_for_timeout(1200)
        A = pg.evaluate("""async()=>{const e=document.querySelector('#wp input[data-sl=heading]');e.value=(+e.value+40)%360;e.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
          await __app.wpPage.apply();const D=__app.wpPage.atkCards()[0],k=__app.wpPage.state().ref=='vip'?'VIPPUP':'VRPPUP';return [(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k==k)||{}).v||'',window.__H(D.gp.pup)]}""")
        check('Apply just after a slider: the elevation of the PUP is the one of its place now %s' % A, abs(float((A[0].split(',') + ['0'] * 4)[3]) - A[1]) <= 1)
        # the KCAS of the cards (1.5.0-beta.34): at the elevation of the target of the attack, also just after a change of target and for the role not shown
        pg.evaluate("""()=>{window.__T0=__app.wpPage.attack().t;window.__H=p=>Math.hypot(p.n-__T0.n,p.e-__T0.e)<3000?0:5000;__app.wpPage.setElev(async P=>{await new Promise(r=>setTimeout(r,700));return P.map(window.__H)})}"""); pg.wait_for_timeout(1800)
        KC = "D=>[...(D.rows.flat(3).join(' ')).matchAll(/(\\d+) KCAS/g)].map(m=>+m[1])"
        two = lambda: pg.evaluate("async()=>(await __app.wpPage.atkSnap()).map(%s)" % KC)
        rest = two()
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(1500)
        late = pg.evaluate("""async()=>{const e=document.querySelector('select[data-pick=tgt]');e.value='r:6';e.dispatchEvent(new Event('change',{bubbles:true}));return (await __app.wpPage.atkSnap()).map(%s)}""" % KC)
        pg.wait_for_timeout(1800); after = two()
        check('split flight, targets at 0 and 5 000 ft: each card has the KCAS of its own target, also just after the change %s %s %s' % (rest, late, after), late == after and after[0] == rest[0] and 20 < after[0][0] - after[1][0] < 45)
        pg.click('.wshow [data-who=lead]'); pg.wait_for_timeout(1500); check('the same with the other role shown %s' % two(), two() == after)
        ap = pg.evaluate("""async()=>{const e=document.querySelector('select[data-pick=tgt]');e.value='r:7';e.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));await __app.wpPage.apply();return __app.wpPage.card()}""")
        pg.wait_for_timeout(1800); rl = two()[0]
        check('Apply just after a change of target: the KCAS of the new one %s %s' % ([ap and ap.get('is'), ap and ap.get('rs')], rl), ap and [ap['is'], ap['rs']] == rl and rl == after[1])
        pg.click('.wshow [data-who=elem]'); pg.wait_for_timeout(600)
        pg.click('[data-split]'); pg.wait_for_timeout(500)
        check('Rejoin: one attack again, the lead\'s', sb() == 'Split' and who() is None and dive() == '30' and dc()['ghost'] is None and card().count() == 0)
        # 1.5.0-beta.99: a page saved before the egress turn (beta.98) has Turn angle 45, a value never used then: it takes the new one, also in the
        # attacks of the element and of the lead (grp, fls); a page of now keeps its own
        old = pg.evaluate("""()=>{const W=__app.wpPage,c=x=>JSON.parse(JSON.stringify(x)),keep=c(W.state()),s=c(keep),
          o=p=>{const q=c(p);delete q.egressSide;delete q.egressG;delete q.egressTo;q.egressAngle=45;q.egressTurn='set';return q};
          for(const k of ['inp','hadb','toss'])s[k]=o(s[k]);
          const sn=p=>({p:o(p),ref:s.ref,oa1:s.oa1,refPt:s.refPt,tgt:s.tgt,bomb:s.bomb,fz:c(s.fz)});
          s.grp={hadb:{split:true,who:'lead',elem:sn(s.hadb),mir:false,egr:'own'},popup:{split:true,who:'elem',elem:null,mir:false,egr:'own'}};
          s.mode='popup';s.inMode='popup';s.fls=sn(s.inp);W.setState(s);const r=c(W.state()),a=p=>[p.egressSide||null,p.egressAngle,p.egressG||null];
          const out=[r.inp,r.fls.p,r.hadb,r.toss,r.grp.hadb.elem.p].map(a);
          const n=c(keep);n.inp.egressAngle=45;n.inp.egressSide='right';n.grp={};n.fls=null;n.inMode=null;W.setState(n);out.push(a(W.state().inp));W.setState(keep);return out}""")
        check('A page saved before beta.98 takes the new egress turn, a page of now keeps its own %s' % old, [x[1] for x in old] == [60, 60, 60, 90, 60, 45])
        check('no page errors', not errs)
        if errs: print(errs)
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
