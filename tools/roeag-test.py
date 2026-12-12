"""The A-G block of the ROE and the loadout (1.4.0-beta.58): a flight with an anti-radiation missile keeps its SEAD / DEAD block when an attack page (Pop-up)
is opened on it; a flight without one takes the block of the attack page, as before. The campaign: the user's EvilIron (tests/fixtures/eviliron, see tests/FIXTURES.md); the flights are found in it (an A-G flight with an AGM-88
and an A-G flight without), not named. Usage: python3 tools/roeag-test.py"""
import subprocess, sys, time, os, base64, json, re
from playwright.sync_api import sync_playwright
from fixtures import need

need('tests/fixtures/eviliron/EvilIron.cam')
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, R + '/tools')
import dialogs
FX = R + '/tests/fixtures/eviliron/'
PORT = '8847'; URL = 'http://localhost:%s/app/index.html' % PORT
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', PORT, '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
b64 = lambda n: base64.b64encode(open(FX + n, 'rb').read()).decode()
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
LOAD = "async(a)=>{const f=(s,n)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],n);await __app[a[0]](f(a[1],a[2]))}"
AG = "()=>{try{return (JSON.parse(__app.F.roesel||'null')||{}).ag||null}catch(e){return null}}"
try:
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(viewport={'width': 1600, 'height': 1000}); dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate(LOAD, ['loadCam', b64('EvilIron.cam'), 'EvilIron.cam']); pg.wait_for_timeout(2500)
        L = pg.evaluate("""async()=>{const {CAM}=await import('./js/core/cam-core.js'),D=__app.ST.C.D,rx=/AGM-88|\\bHARM\\b/i,out=[];
          __app.CL.forEach((x,i)=>{if(!x.f||!x.f.wps||x.f.wps.length<3)return;let arm=false;try{arm=CAM.loadGroups(x.f).some(g=>g.ids.some((id,k)=>(g.cn[k]||0)>0&&rx.test(D.wn[id]||'')))}catch(e){}
          out.push({i,label:x.label,arm})});return out}""")
        armF = [x for x in L if x['arm'] and re.search(r'\bSEAD\b|\bDEAD\b', x['label'])]
        atkF = [x for x in L if not x['arm'] and re.search(r'STRIKE|BAI|Interdiction|INTERDICTION|\bCAS\b|OCA STRIKE', x['label'])]
        check('an A-G flight with an AGM-88 (%d) and an attack flight without (%d) in the campaign' % (len(armF), len(atkF)), armF and atkF)
        def fl(i):
            pg.evaluate("i=>{document.getElementById('fsel').value=i;__app.apply(i)}", i); pg.wait_for_timeout(1200)
            return pg.evaluate(AG)
        def popup():
            pg.click('[data-t=wp]'); pg.wait_for_timeout(400); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(1500)
            return pg.evaluate(AG)
        a = fl(armF[0]['i'])
        check('%s (AGM-88): the SEAD / DEAD block when chosen (%s)' % (armF[0]['label'], a and a['kind']), a and a['kind'] in ('SEAD', 'DEAD'))
        a2 = popup()
        check('...Pop-up opened on it: the block stays %s (%s)' % (a and a['kind'], a2 and a2['kind']), a2 and a and a2['kind'] == a['kind'])
        pg.click('[data-t=dc]') if pg.locator('[data-t=dc]').count() else None
        b = fl(atkF[0]['i'])
        b2 = popup()
        check('%s (no ARM): Pop-up writes its block, as before (%s -> %s)' % (atkF[0]['label'], b and b['kind'], b2 and b2['kind']), b2 and b2['kind'] == 'POP-UP')
        # the mission of the flight against the tabs (1.4.0-beta.73): an attack flight on HARM / TASMO / DCA / OCA: the tabs orange, the card says why
        tw = lambda: pg.evaluate("()=>[...document.querySelectorAll('#wp .wtabs [data-mode].warn')].map(b=>b.dataset.mode)")
        check('%s (attack): HARM and TASMO tabs orange (%s)' % (atkF[0]['label'], tw()), 'harm' in tw() and 'tasmo' in tw() and 'popup' not in tw())
        pg.click('#wp [data-mode=tasmo]'); pg.wait_for_timeout(1200)
        check('...TASMO: the card that says why is orange', pg.locator('#wp .sdnone.wlow').count() >= 1 and 'TASMO' in pg.inner_text('#wp .sdnone.wlow'))
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(800)
        a3 = fl(armF[0]['i']); pg.click('[data-t=wp]'); pg.wait_for_timeout(800)
        check('%s (SEAD / DEAD): the HARM tab not orange (%s)' % (armF[0]['label'], tw()), 'harm' not in tw() and 'tasmo' in tw())
        pg.click('[data-t=ms]'); pg.wait_for_timeout(1200)
        aw = pg.evaluate("()=>[...document.querySelectorAll('#bvrtabs [data-bsub].warn')].map(b=>b.dataset.bsub)")
        check('A-A: DCA and OCA tabs orange for an A-G flight (%s)' % aw, 'faor' in aw and 'oca' in aw)
        check('...the DCA card that says why is orange', pg.locator('#ms .sdnone.wlow').count() >= 1)
        check('no page errors %s' % errs, not errs)
        br.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'FAILURES'); sys.exit(0 if ok else 1)
