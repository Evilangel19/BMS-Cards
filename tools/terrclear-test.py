"""A-G > Pop-up / HADB / TOSS (1.5.0-beta.29): the warning when the attack planned passes under the ground. Made-up steerpoints and a made-up terrain
(a hill higher than the attack, a lower one, the limit of 100 ft, the terrain not known): Ingress alt. red, the line of the Checks card, the ground of
the Vertical envelope, the line on the three cards, one reading of the terrain when the slider rests. Then, when the BMS files are there
(tests/fixtures: the campaigns and terrain/terrmax_Korea_KTO.bin, the highest ground of each km that the program keeps for the MSA), five flights of the
user with that grid as the terrain: Cowboy 6, Jackal 6, Banshee 4 red, Lancer 2 and Gamble 1 (a target on the sea) not.
Usage: python3 tools/terrclear-test.py [shots folder]"""
import base64, json, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8972
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
FT = 3280.84
pt = lambda x, y: '%.6f, %.6f, 0.000000' % (y * FT, x * FT)
INI = '\r\n'.join(['[STPT]'] + ['target_%d=%s, 0' % (i, pt(500 + i * 10, 500 + i * 10)) for i in range(3)] +
                  ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(15)] + [''])
# the terrain: 500 ft, and a hill of window.__HH ft over it within window.__HR ft of window.__HC; every reading counted
HILL = """()=>__app.wpPage.setElev(async pts=>{window.__EC=(window.__EC||0)+1;return pts.map(p=>window.__HC&&Math.hypot(p.n-window.__HC.n,p.e-window.__HC.e)<=window.__HR?500+window.__HH:500)})"""
SET = "([f,v])=>{const e=document.querySelector('#wp input[data-sl='+f+']');e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}"
# the page: Ingress alt. red (its tip), the lines of the Checks card, the ground and the circle of the side view, the header of the side view
PAGE = """()=>{const i=document.querySelector('#wp input[data-sl=ingressAltitude]'),r=i&&i.closest('.slr'),c=[...document.querySelectorAll('#wpr .wcard')].find(e=>/^Checks/.test(e.textContent));
  return {red:!!(r&&r.classList.contains('bad')),tip:r?r.title:'',checks:c?[...c.querySelectorAll('.wbad')].map(e=>e.textContent):[],
  ground:!!document.querySelector('#wpr .wpv .wpgnd'),circle:!!document.querySelector('#wpr .wpv .wpgl'),
  hint:([...document.querySelectorAll('#wpr .wcard .wh')].find(e=>/Vertical envelope/.test(e.textContent))||{textContent:''}).textContent}}"""
# the cards of Add all cards: the texts of each card
CARDS = """async()=>{const o=CanvasRenderingContext2D.prototype.fillText,M=new Map();
  CanvasRenderingContext2D.prototype.fillText=function(t,...a){if(!M.has(this.canvas))M.set(this.canvas,[]);M.get(this.canvas).push(String(t).replace(/\\u2009/g,' '));return o.call(this,t,...a)};
  let L=[];try{L=await __app.wpPage.allCards()}finally{CanvasRenderingContext2D.prototype.fillText=o}
  return L.map(z=>[z.name,M.get(z.c)||[]])}"""
GEO = "()=>{const D=__app.wpPage.atkCards()[0];return D&&D.gp?{pup:D.gp.pup,T:D.gp.T,n:D.gp.P.length}:null}"
wait_rest = lambda pg, ms=700: pg.wait_for_timeout(ms)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate("()=>__app.wpPage._test({roeAg:()=>true,night:()=>false,wxBase:async()=>null})")
        pg.click('[data-t=wp]'); pg.wait_for_timeout(600); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(700)
        pg.select_option('#wp select[data-pick=tgt]', 'r:1'); pg.wait_for_timeout(500) # a target chosen: the cards are made
        g = pg.evaluate(GEO)
        check('the points of the path: %s' % (g and g['n']), g and g['n'] > 20)
        # a hill 900 ft over the target at the PUP: the attack (500 ft) passes 400 ft under its top
        pg.evaluate("g=>{window.__HC=g.pup;window.__HR=250;window.__HH=900}", g); pg.evaluate(HILL); wait_rest(pg)
        s = pg.evaluate(PAGE)
        line = 'Ingress 400 ft below the ground, at the PUP'
        check('a hill higher than the attack: Ingress alt. red, its tip the line %s' % [s['tip']], s['red'] and s['tip'] == line)
        check('...the Checks card: where, how much, what to change %s' % s['checks'], line + '. Keep 100 ft or more above the ground: raise Ingress alt. or change the Heading.' in s['checks'])
        check('...the side view: the ground and the point circled; the header gives the target %s' % [s['hint']], s['ground'] and s['circle'] and 'altitudes above the target (500 ft MSL)' in s['hint'])
        if SHOTS:
            os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=SHOTS + '/hill-page.png', full_page=True)
        C = pg.evaluate(CARDS)
        kinds = [n for n, t in C if any(line in x for x in t)]
        check('...the cards with the line: %s of %s' % (kinds, [n for n, t in C]), any(n.startswith('Attack') for n in kinds) and any(n.startswith('Smart · Attack') for n in kinds) and all(n in kinds for n, t in C if n.startswith('Smart · Mission')))
        # Ingress alt. raised in one movement: the terrain is read once, when the slider rests; then the slider is not red
        n0 = pg.evaluate("()=>window.__EC")
        for v in range(550, 1550, 50):
            pg.evaluate(SET, ['ingressAltitude', v]); pg.wait_for_timeout(15)
        n1 = pg.evaluate("()=>window.__EC"); wait_rest(pg, 800); n2 = pg.evaluate("()=>window.__EC")
        s = pg.evaluate(PAGE)
        check('raised to 1 500 ft in 20 steps: no reading while it moves (%d), one when it rests (%d)' % (n1 - n0, n2 - n1), n1 == n0 and n2 - n1 == 1)
        check('...not red, no line, no circle %s' % s, not s['red'] and not any('ground' in x for x in s['checks']) and not s['circle'])
        C = pg.evaluate(CARDS)
        check('...and no line on the cards', not any('the ground' in x for n, t in C for x in t))
        # the Heading moves the path off the hill (back at 500 ft): not red
        pg.evaluate(SET, ['ingressAltitude', 500]); wait_rest(pg)
        check('back at 500 ft: red again', pg.evaluate(PAGE)['red'])
        h0 = pg.evaluate("()=>__app.wpPage.state().inp.heading")
        pg.evaluate(SET, ['heading', (h0 + 40) % 360]); wait_rest(pg)
        check('the Heading turned by 40°: not red', not pg.evaluate(PAGE)['red'])
        pg.evaluate(SET, ['heading', h0]); wait_rest(pg)
        # a lower hill (300 ft): 200 ft under the path
        pg.evaluate("()=>{window.__HH=300}"); pg.evaluate(HILL); wait_rest(pg)
        s = pg.evaluate(PAGE)
        check('a lower hill: not red, no line %s' % s['checks'], not s['red'] and not s['checks'])
        # the limit: 100 ft over the ground is enough, 99 is not
        pg.evaluate("()=>{window.__HH=400}"); pg.evaluate(HILL); wait_rest(pg)
        s = pg.evaluate(PAGE)
        check('100 ft over the ground: not red', not s['red'])
        pg.evaluate("()=>{window.__HH=401}"); pg.evaluate(HILL); wait_rest(pg)
        s = pg.evaluate(PAGE)
        check('99 ft over the ground: red, "only 99 ft above" %s' % [s['tip']], s['red'] and s['tip'] == 'Ingress only 99 ft above the ground, at the PUP')
        # the terrain not known: no warning and no ground (nothing that says clear)
        pg.evaluate("()=>__app.wpPage.setElev(async pts=>pts.map(()=>null))"); wait_rest(pg)
        s = pg.evaluate(PAGE)
        check('the terrain not known: no red, no line, no ground, the plain header %s' % [s['hint']], not s['red'] and not s['checks'] and not s['ground'] and 'altitudes AGL' in s['hint'])
        C = pg.evaluate(CARDS)
        check('...no line on the cards', not any('the ground' in x for n, t in C for x in t))
        # one point not known (off the map): no answer
        pg.evaluate("()=>{window.__HH=900}")
        pg.evaluate("()=>__app.wpPage.setElev(async pts=>pts.map((p,i)=>i==7?null:Math.hypot(p.n-window.__HC.n,p.e-window.__HC.e)<=window.__HR?500+window.__HH:500))"); wait_rest(pg)
        s = pg.evaluate(PAGE)
        check('one point of the path not known: no red, no line', not s['red'] and not s['checks'])
        # HADB and TOSS: the same hill under their paths
        for md, sl in (('toss', 'ingressAltitude'), ('hadb', 'releaseAltitude')):
            pg.click('#wp [data-mode=%s]' % md); pg.wait_for_timeout(700)
            g = pg.evaluate("()=>{const D=__app.wpPage.atkCards()[0];const P=D.gp.P;return P[Math.floor(P.length/3)]}")
            pg.evaluate("g=>{window.__HC=g;window.__HR=400;window.__HH=g.alt+300}", g); pg.evaluate(HILL); wait_rest(pg)
            red = pg.evaluate("f=>{const r=document.querySelector('#wp input[data-sl='+f+']').closest('.slr');return [r.classList.contains('bad'),r.title]}", sl)
            check('%s: a hill 300 ft over its path: %s red %s' % (md, sl, red), red[0] and 'below the ground' in red[1])
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(500)
        check('no page errors %s' % errs, not errs)

        # ---- the flights of the user, with the highest ground of each km as the terrain
        GRID = R + '/tests/fixtures/terrain/terrmax_Korea_KTO.bin'
        CAM = {'KoreaU2': 'koreau2/KoreaU2.cam', 'PSI_BEAR_TRAP_26': 'beartrap/PSI_BEAR_TRAP_26.cam', 'EvilIron': 'eviliron/EvilIron.cam'}
        have = os.path.exists(GRID) and os.path.exists(R + '/app/js/data/local/index.js') and all(os.path.exists(R + '/tests/fixtures/' + f) for f in CAM.values())
        if not have:
            print('SKIP the flights of the user: tests/fixtures (the campaigns, terrain/terrmax_Korea_KTO.bin) or app/js/data/local not there')
        else:
            raw = open(GRID, 'rb').read(); nl = raw.index(10, 6); hdr = json.loads(raw[6:nl]); g64 = base64.b64encode(raw[nl + 1:]).decode()
            GRIDJS = """a=>{const u=Uint8Array.from(atob(a[0]),c=>c.charCodeAt(0));const G=new Int16Array(u.buffer),K=a[1];
              const c=(i,j)=>{if(i<0||j<0||i>K||j>K)return null;const v=G[j*(K+1)+i];return v===-32768?null:v};
              window.__H=p=>{const x=p.e/3280.84,y=p.n/3280.84,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,q=[c(i,j),c(i+1,j),c(i,j+1),c(i+1,j+1)];
                if(q.some(v=>v==null))return null;return q[0]*(1-fx)*(1-fy)+q[1]*fx*(1-fy)+q[2]*(1-fx)*fy+q[3]*fx*fy}}"""
            FIND = """async(n)=>{const {ATOL}=await import('./js/app/ato.js');const e=ATOL.find(z=>z.callsign==n);return e?__app.CL.findIndex(x=>x.f===e.f):-1}"""
            LOAD = "async(a)=>{await __app.loadCam(new File([Uint8Array.from(atob(a[0]),c=>c.charCodeAt(0))],a[1]))}"
            last = None
            # a new window: the page starts on the target of each flight (the steerpoint chosen above is kept in the session)
            pg = b.new_context(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce').new_page(); dialogs.install(pg)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            for cam, cs, stpt, red in (('KoreaU2', 'Cowboy 6', 4, True), ('PSI_BEAR_TRAP_26', 'Jackal 6', 5, True), ('PSI_BEAR_TRAP_26', 'Gamble 1', 7, False),
                                       ('EvilIron', 'Banshee 4', 7, True), ('EvilIron', 'Lancer 2', 7, False)):
                if cam != last:
                    pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(900)
                    pg.evaluate(LOAD, [base64.b64encode(open(R + '/tests/fixtures/' + CAM[cam], 'rb').read()).decode(), os.path.basename(CAM[cam])]); pg.wait_for_timeout(3000)
                    pg.evaluate(GRIDJS, [g64, hdr['k']]); last = cam
                i = pg.evaluate(FIND, cs)
                if i < 0:
                    check('%s: the flight is in the campaign' % cs, False); continue
                pg.evaluate("i=>{document.getElementById('fsel').value=i;__app.apply(i)}", i); pg.wait_for_timeout(1500)
                pg.click('[data-t=wp]'); pg.wait_for_timeout(600); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(900)
                pg.evaluate("()=>__app.wpPage.setElev(async pts=>pts.map(p=>window.__H(p)))"); wait_rest(pg, 1200)
                s = pg.evaluate(PAGE)
                lines = [x for x in s['checks'] if 'the ground' in x]
                C = pg.evaluate(CARDS)
                check('%s: the target of the flight, STPT %d %s' % (cs, stpt, [n for n, t in C][:1]), C and C[0][0].endswith('STPT %d' % stpt))
                pl = lines[0].split('. Keep')[0] if lines else ''
                on = [n for n, t in C if pl and any(pl in x for x in t)]
                if red:
                    check('%s: Ingress alt. red, the line %s' % (cs, [pl]), s['red'] and pl and s['tip'] == pl)
                    check('%s: ...the same line on every card %s' % (cs, on), len(on) == len(C) and len(C) >= 2)
                else:
                    check('%s: not red, no line on the page or the cards %s' % (cs, lines), not s['red'] and not lines and not any('the ground' in x for n, t in C for x in t))
                if SHOTS:
                    pg.screenshot(path=SHOTS + '/%s.png' % cs.replace(' ', ''), full_page=True)
            check('no page errors %s' % errs, not errs)
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
