"""The NAV OFFSETS of the DTC on the map (1.4.0-beta.53): rows written by the pages (A-G, AAR, DEAD, TASMO) are points of the steerpoint menu of the map.
Usage: python3 tools/mapoffs-test.py [screenshot_dir]"""
import base64, subprocess, sys, time, os, math
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fixtures import need

need('tests/fixtures/beartrap/Evil19_2_.ini')
need('tests/fixtures/beartrap/PSI_BEAR_TRAP_26.cam')
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FX = R + '/tests/fixtures/beartrap/'
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', '8781', '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
try:
    ini = open(FX + 'Evil19_2_.ini', encoding='latin1').read()
    cam = base64.b64encode(open(FX + 'PSI_BEAR_TRAP_26.cam', 'rb').read()).decode()
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(viewport={'width': 1500, 'height': 900}, reduced_motion='reduce')
        import dialogs; dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8781/app/index.html'); pg.wait_for_timeout(800)
        pg.evaluate("""async(b)=>{const f=(s,n)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],n);await __app.loadCam(f(b,'x.cam'))}""", cam); pg.wait_for_timeout(1500)
        pg.click('[data-t=dtc]'); pg.wait_for_timeout(300)
        pg.evaluate("t=>__app.parse(t)", ini); pg.wait_for_timeout(500)
        pg.click('[data-t=mp]'); pg.wait_for_timeout(1500)
        # a page writes OA1-3 (bearing 090, 12 152 ft = 2 NM) and a VIP 1 NM before STPT 3 on bearing 090 (the VIP to the steerpoint)
        put = lambda k, v: pg.evaluate("([k,v])=>{const l=__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k==k);l.v=v;__app.dtcChanged('NAV OFFSETS',k)}", [k, v])
        put('OA1-3', '90,12152,500'); put('VIP', '3,90,6076,0'); pg.wait_for_timeout(500)
        o = pg.evaluate("()=>__app.mapV.offsAll()[3]")
        check('the row OA1-3 of the DTC is a point of STPT 3 on the map %s' % (o and list(o['p'].keys())), o and 'oa1' in o['p'] and 'vip' in o['p'])
        if o:
            a, q, v = o['at'], o['p']['oa1'], o['p']['vip']
            check('OA1: 12 152 ft east of the steerpoint, 500 ft (%.0f, %.0f)' % (q['e'] - a['e'], q['n'] - a['n']), abs(q['e'] - a['e'] - 12152) < 2 and abs(q['n'] - a['n']) < 2 and q.get('alt') == 500)
            check('VIP: 6 076 ft west (the bearing goes from the VIP to the steerpoint) (%.0f)' % (v['e'] - a['e']), abs(v['e'] - a['e'] + 6076) < 2)
        # the menu of the steerpoint shows them (Delete offsets lit)
        pg.evaluate("()=>__app.mapV.openStpt&&__app.mapV.openStpt(3)")
        rows0 = pg.evaluate("()=>__app.lines.filter(l=>l.s=='NAV OFFSETS').map(l=>l.k+'='+l.v).join('|')")
        pg.wait_for_timeout(500)
        check('the DTC is not written again by the map', pg.evaluate("()=>__app.lines.filter(l=>l.s=='NAV OFFSETS').map(l=>l.k+'='+l.v).join('|')") == rows0)
        ln = lambda k: pg.evaluate("k=>(__app.lines.find(l=>l.s=='NAV OFFSETS'&&l.k==k)||{}).v", k)
        check('the rows stay as the page wrote them (%s, %s)' % (ln('OA1-3'), ln('VIP')), ln('OA1-3') == '90,12152,500' and ln('VIP') == '3,90,6076,0')
        check('no page errors %s' % errs[:2], not errs)
        br.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
