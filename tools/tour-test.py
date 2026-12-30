"""Looking at the pages changes nothing (1.4.0, user: after a Save, a walk through the pages made the kneeboard and the mission "not saved"). A flight of the
user's EvilIron (tests/fixtures/eviliron, see tests/FIXTURES.md), the datacard on the kneeboard: every tab and every sub-page is opened, twice; what the
kneeboard would write (kbNowSig) and what the mission would save (msfSig) stay the same. Then Fill datacard of A-G > Pop-up writes the A-G block of the
ROE and dims. Usage: python3 tools/tour-test.py"""
import subprocess, sys, time, os, base64
from playwright.sync_api import sync_playwright
from fixtures import need

need('tests/fixtures/eviliron/EvilIron.cam')
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, R + '/tools')
import dialogs
FX = R + '/tests/fixtures/eviliron/'
PORT = '8848'; URL = 'http://localhost:%s/app/index.html' % PORT
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', PORT, '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
b64 = lambda n: base64.b64encode(open(FX + n, 'rb').read()).decode()
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
LOAD = "async(a)=>{const f=(s,n)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],n);await __app[a[0]](f(a[1],a[2]))}"
SIG = """async()=>{const K=await import('./js/app/kneeboard.js'),M=await import('./js/app/mission.js');
  return {kb:K.kbNowSig(),ms:M.msfSig(),roe:__app.F.roe||'',setf:__app.F.setf||''}}"""
AG = "()=>{try{return (JSON.parse(__app.F.roesel||'null')||{}).ag||null}catch(e){return null}}"
try:
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(viewport={'width': 1600, 'height': 1000}); dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate(LOAD, ['loadCam', b64('EvilIron.cam'), 'EvilIron.cam']); pg.wait_for_timeout(2500)
        for k, n in (('loadFmap', 'EvilIron.fmap'), ('loadTwx', 'EvilIron.twx')):
            try: pg.evaluate(LOAD, [k, b64(n), n]); pg.wait_for_timeout(500)
            except Exception: pass
        # an attack flight of the campaign (a STRIKE, INTERDICT... flight with 3 steerpoints or more), not named
        L = pg.evaluate("()=>__app.CL.map((x,i)=>({i,label:x.label,n:x.f&&x.f.wps?x.f.wps.length:0}))")
        pick = [x for x in L if x['n'] >= 3 and any(m in x['label'] for m in ('STRIKE', 'CAS', 'BAI', 'SCAR', ' AI ', 'INTERDICT', 'DEAD'))]
        check('an attack flight in the campaign (%s)' % (pick[0]['label'] if pick else None), bool(pick))
        if pick:
            i = pick[0]['i']
            pg.evaluate("i=>{document.getElementById('fsel').value=i;__app.apply(i)}", i); pg.wait_for_timeout(1500)
            pg.click('.tab[data-t=kn]'); pg.wait_for_timeout(2500)
            steps = []
            for t in ['kn', 'dc', 'mp', 'wp', 'ms', 'pf', 'wx', 'sq']:
                pg.click('.tab[data-t=%s]' % t); pg.wait_for_timeout(1500)
                steps.append(('.tab[data-t=%s]' % t, t))
                for m in dict.fromkeys(pg.evaluate("t=>[...document.querySelectorAll('#'+t+' .wtabs [data-mode]')].map(b=>b.dataset.mode)", t)):
                    steps.append(('#%s .wtabs [data-mode=%s]' % (t, m), t + ':' + m))
                if t == 'wp': steps += [('#wp [data-atk]', 'wp:attack')] + [('#wp .atksub [data-mode=%s]' % m, 'wp:' + m) for m in ('popup', 'hadb', 'toss')]
            steps.append(('.tab[data-t=kn]', 'kn'))
            def tour():
                for sel, _ in steps:
                    loc = pg.locator(sel).first
                    if loc.is_visible(): loc.click(); pg.wait_for_timeout(900)
                pg.wait_for_timeout(1500)
            tour()  # the pages opened once (what a page writes when the flight is chosen is already there)
            a = pg.evaluate(SIG)
            tour(); tour()
            b = pg.evaluate(SIG)
            check('%d pages and sub-pages opened twice: the kneeboard has nothing new to write' % len(steps), a['kb'] == b['kb'])
            check('...the mission has nothing new to save', a['ms'] == b['ms'])
            check('...the ROE and AAR fuel of the datacard are the same (AAR fuel only with Fill datacard: "%s")' % b['setf'], a['roe'] == b['roe'] and b['setf'] == '')
            # Fill datacard of the attack page
            pg.click('.tab[data-t=wp]'); pg.wait_for_timeout(800)
            pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(1500)
            f = pg.locator('#wp [data-roefill]')
            check('A-G > Pop-up: Fill datacard beside Add card', f.count() == 1 and pg.locator('#wp [data-roefill] + [data-tabcard]').count() == 1)
            ag0 = pg.evaluate(AG)
            pg.click('#wp [data-mode=toss]'); pg.wait_for_timeout(1500)
            check('...TOSS looked at: the A-G block of the ROE does not change', pg.evaluate(AG) == ag0)
            pg.click('#wp [data-roefill]'); pg.wait_for_timeout(800)
            ag1 = pg.evaluate(AG)
            check('...Fill datacard on TOSS writes the TOSS block (%s) and dims' % (ag1 and ag1.get('kind')), ag1 and ag1.get('kind') == 'TOSS' and 'nil' in (pg.get_attribute('#wp [data-roefill]', 'class') or ''))
            pg.click('.tab[data-t=pf]'); pg.wait_for_timeout(800)
            if pg.locator('#pf .wtabs [data-mode=aar]').count():
                pg.click('#pf .wtabs [data-mode=aar]'); pg.wait_for_timeout(2000)
                check('Performance > AAR: Fill datacard beside Add card', pg.locator('#pf [data-aarfill] + [data-aarcard]').count() == 1)
        check('no page error %s' % errs[:2], not errs)
finally:
    srv.kill()
print('ALL OK' if ok else 'SOME FAILED')
sys.exit(0 if ok else 1)
