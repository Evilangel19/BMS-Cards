"""Checks the loading bar of the slow loads (core/busy.js). Since 1.5.0-beta.32 (user: "at the bottom centre", "not too sensitive"): one bar for the whole program,
at the bottom centre; it comes when the work is not over after a second, stays long enough to be read, and does not come at each movement of the map.
Usage: python3 tools/busy-test.py [picture of the bar]"""
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', '8791', '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
try:
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(viewport={'width': 1300, 'height': 800}, reduced_motion='reduce')
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8791/app/index.html'); pg.wait_for_timeout(800)
        on = lambda: pg.evaluate("()=>{const b=document.getElementById('busybar');return !!b&&b.classList.contains('on')}")
        txt = lambda: pg.evaluate("()=>document.querySelector('#busybar span').textContent")
        w = lambda: pg.evaluate("()=>document.querySelector('#busybar .ldb i').style.width")
        pg.evaluate("async()=>{const m=await import('/app/js/core/busy.js');window.B=m;window.q=m.busyStart('Fast load')}")
        pg.evaluate("()=>B.busyEnd(q)"); pg.wait_for_timeout(600)
        check('a quick load never shows the bar', not on())
        pg.evaluate("()=>{window.q=B.busyStart('Loading theater Balkans…')}"); pg.wait_for_timeout(700)
        check('a load of 0.7 s: no bar yet', not on())
        pg.wait_for_timeout(700)
        check('a load of more than a second shows the bar with its label', on() and 'Balkans' in txt())
        bb = pg.locator('#busybar').bounding_box()
        check('the bar is at the bottom centre of the window %s' % bb, abs(bb['x'] + bb['width'] / 2 - 650) < 2 and 6 <= 800 - (bb['y'] + bb['height']) <= 24)
        if len(sys.argv) > 1: pg.screenshot(path=sys.argv[1])
        # a message of the program at the same place moves over the bar
        pg.evaluate("async()=>(await import('/app/js/app/base.js')).appToast('Saved.')"); pg.wait_for_timeout(300)
        tb = pg.locator('#apptoast').bounding_box()
        check('a message of the program is over the bar, not on it', tb['y'] + tb['height'] <= bb['y'])
        check('without a percent the bar moves back and forth', pg.evaluate("()=>document.querySelector('#busybar .ldb').classList.contains('ind')"))
        pg.evaluate("()=>B.busySet(q, 40, 'Reading the tables…')"); pg.wait_for_timeout(200)
        check('a percent and a new label are shown', 'tables' in txt() and 40 <= float(w().rstrip('%')) < 45)
        pg.wait_for_timeout(1500)
        check('the bar creeps on while a step is long, never past the next 12 points', 40 < float(w().rstrip('%')) <= 52)
        pg.evaluate("()=>B.busySet(q, 5, 'The next step…')"); pg.wait_for_timeout(200)
        check('a new step starts its own percent', float(w().rstrip('%')) < 15)
        pg.evaluate("()=>{window.q2=B.busyStart('Second task')}"); pg.wait_for_timeout(150)
        pg.evaluate("()=>B.busyEnd(q2)"); pg.wait_for_timeout(100)
        check('two tasks: the bar stays until the last one ends', on())
        pg.evaluate("()=>B.busyEnd(q)"); pg.wait_for_timeout(700)
        check('the bar goes away when the last task is over', not on())
        pg.evaluate("()=>{window.q=B.busyStart('Just over a second')}"); pg.wait_for_function("()=>document.getElementById('busybar').classList.contains('on')"); pg.evaluate("()=>B.busyEnd(q)"); pg.wait_for_timeout(350)
        check('a load that ends just after the bar came: the bar does not flash, it stays a moment', on())
        pg.wait_for_timeout(900)
        check('...then it goes away', not on())
        pg.evaluate("()=>{window.q=B.busyStart('Writing…', true)}"); pg.wait_for_timeout(100)
        check('a long work that was asked for (now) shows the bar at once', on())
        pg.evaluate("()=>B.busyEnd(q)"); pg.wait_for_timeout(1200)
        check('the bar does not take the mouse', pg.evaluate("()=>getComputedStyle(document.getElementById('busybar')).pointerEvents")=='none')
        # the start-up window takes the tasks while it is there
        pg.evaluate("()=>{window.S=[];B.busySink((l,p)=>S.push([l,p]));window.q=B.busyStart('Reading the tables…');B.busySet(q,50)}")
        check('with a sink the tasks go to the start-up bar, not to the small one', pg.evaluate("()=>S.length>=2&&S[S.length-1][1]==50")  and not on())
        pg.evaluate("()=>{B.busyEnd(q);B.busySink(null)}")
        # the map: every time the bar comes up is counted
        pg.evaluate("()=>{window.N=[];new MutationObserver(()=>{const b=document.getElementById('busybar'),o=b.classList.contains('on');if(o&&!window.O)N.push(b.querySelector('span').textContent);window.O=o}).observe(document.getElementById('busybar'),{attributes:true,attributeFilter:['class']})}")
        n = lambda: pg.evaluate("()=>N.splice(0)")
        # the picture of the BMS folder: read slowly the first time, then in tiles
        pg.evaluate("""()=>{window.__localMapInfo=async()=>({name:'t.png',size:Math.random(),read:async()=>{await new Promise(r=>setTimeout(r,1900));const c=document.createElement('canvas');c.width=c.height=600;const x=c.getContext('2d');x.fillStyle='#cde';x.fillRect(0,0,600,600);return new Promise(r=>c.toBlob(r))}})}""")
        pg.click('[data-t=mp]'); pg.wait_for_timeout(2000); n()
        pg.click('#mpbaseb'); pg.wait_for_timeout(200); pg.check('#mpbase input[value=sky]'); pg.wait_for_timeout(1500)
        check('the picture of the map read slowly: the same bar, no second one over the map', on() and 'picture' in txt() and pg.locator('#mpnote .ldb').count() == 0 and not pg.is_visible('#mpnote'))
        pg.wait_for_timeout(2500); check('...it goes away when the picture is there', not on() and pg.evaluate("()=>!!__app.mapV.overlay()")); n()
        if pg.is_visible('#mpbase'): pg.click('#mpbaseb')
        bx = pg.locator('#mpmap').bounding_box(); X, Y = bx['x'] + 500, bx['y'] + 350; pg.mouse.move(X, Y)
        for k in range(6): pg.mouse.wheel(0, -120 if k < 3 else 120); pg.wait_for_timeout(500)
        for k in range(3): pg.mouse.move(X, Y); pg.mouse.down(); pg.mouse.move(X + 150, Y + 60, steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
        got = n(); check('the BMS map moved 9 times, drawn in time: the bar never comes %s' % got[:3], not got)
        pg.evaluate("()=>__app.mapV.overlay().fire('loading')"); pg.wait_for_timeout(600); a = on(); pg.wait_for_timeout(700)
        check('its tiles not there after a second: the bar', not a and on() and 'map' in txt())
        pg.evaluate("()=>__app.mapV.overlay().fire('load')"); pg.wait_for_timeout(1300); check('...it goes away with the last tile', not on()); n()
        # a map that froze the window for a second the last time it was moved: no timer runs in a freeze, so the bar is there before
        pg.evaluate("()=>__app.mapV.heavy(true)"); pg.mouse.move(X, Y); pg.mouse.wheel(0, -120); pg.wait_for_timeout(150)
        check('a map that freezes the window: the bar at the first movement', on() and 'map' in txt())
        pg.wait_for_timeout(2300); check('...and it goes away when the drawing is over', not on())
        pg.evaluate("()=>__app.mapV.heavy(false)")
        check('no script errors', not errs)
        br.close()
finally:
    srv.kill()
sys.exit(0 if ok else 1)
