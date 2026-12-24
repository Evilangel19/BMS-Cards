"""Map > Filters > Display on the light maps (1.5.0-beta.32; user: "with the light BMS colours some are not very readable"): for each filter but MSA and the radar coverage, on a
flight of the campaigns, every line can be read on a light chart (its own colour, or a dark edge under it), every name has a full dark box and a colour that can be read in it, the
small numbers are dark. On the dark maps nothing changes: no edge. The SIT lines of the F-15 too. Usage: python3 tools/lightmap-test.py [folder for the pictures]"""
import base64, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs, fixtures
CAMS = {'EvilIron': 'eviliron/EvilIron', 'Bear Trap': 'beartrap/PSI_BEAR_TRAP_26'}
fixtures.need(*['tests/fixtures/%s.%s' % (f, e) for f in CAMS.values() for e in ('cam', 'ini')])
from playwright.sync_api import sync_playwright
PORT = 8974
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
# name, campaign, flight, filter, A-G page that has to be computed first
CASES = [('DCA', 'EvilIron', 'Amber 5', 'fa', None), ('OCA', 'EvilIron', 'Gator 4', 'oc', None), ('TASMO', 'EvilIron', 'Harrier 3', 'ts', None), ('Interdiction', 'EvilIron', 'Claw 6', 'ib', None),
         ('Pop-up/HADB/TOSS', 'EvilIron', 'Lancer 2', 'da', 'popup'), ('Tanker and rendezvous', 'EvilIron', 'Lancer 2', 'ar', None), ('HARM (SEAD)', 'EvilIron', 'Spade 3', 'hm', None),
         ('HARM (DEAD)', 'EvilIron', 'Plasma 7', 'hm', None), ('CAS', 'Bear Trap', 'Jackal 6', 'cs', None)]
LOAD = """async([cam,ini])=>{const f=(s,n)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],n);await __app.loadCam(f(cam,'x.cam'));__app.parse(new TextDecoder('latin1').decode(Uint8Array.from(atob(ini),c=>c.charCodeAt(0))))}"""
PICK = """n=>{const s=document.querySelector('#fsel'),o=[...s.options].find(o=>o.textContent.startsWith(n+' \\u00b7'));if(!o)return false;s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));return true}"""
# the filters: the flight plan and the one asked
ONLY = """k=>{for(const i of document.querySelectorAll('#mpfilw input[data-k]')){const on=i.dataset.k==k||i.dataset.k=='fp';if(i.checked!=on)i.click()}}"""
IDS = "()=>{const o=[];__app.mapV.leaflet.eachLayer(l=>o.push(l._leaflet_id));window.__ids=new Set(o)}"
AUDIT = r"""()=>{
  const m=__app.mapV.leaflet,lin=v=>(v/=255)<=0.03928?v/12.92:((v+0.055)/1.055)**2.4,lum=c=>0.2126*lin(c[0])+0.7152*lin(c[1])+0.0722*lin(c[2]),
    con=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)},
    cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),
    rgb=c=>{cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=c;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return[d[0],d[1],d[2]]},
    LAND=[232,214,164],SEA=[166,204,228],read=c=>Math.min(con(c,LAND),con(c,SEA)); // the low ground and the sea of a light chart
  const P=[],key=l=>l.getRadius&&l.getLatLng?'c'+l.getLatLng()+'|'+Math.round(l.getRadius()):'p'+JSON.stringify([].concat(...[l.getLatLngs()].flat(2)).map(q=>[+q.lat.toFixed(5),+q.lng.toFixed(5)]));
  m.eachLayer(l=>{if(window.__ids.has(l._leaflet_id)||!(l instanceof L.Path)||l instanceof L.CircleMarker&&!(l instanceof L.Circle))return;const o=l.options;if(o.stroke===false||!o.weight||!o.opacity)return;P.push({c:o.color,w:o.weight,o:o.opacity,d:o.dashArray||'',k:key(l)})});
  const dark=p=>read(rgb(p.c))>=2.7,bad=P.filter(p=>!dark(p)&&!P.some(q=>q!==p&&q.k==p.k&&dark(q)&&q.w>=p.w+1.5&&q.o>=0.7&&q.d==p.d)).map(p=>p.c+' '+p.w+(p.d?' ['+p.d+']':''));
  const names=[],small=[];
  document.querySelectorAll('#mpmap .sdtag span').forEach(e=>{const s=getComputedStyle(e),t=e.textContent.trim(),h=e.parentElement;if(!t)return;
    const sm=h.classList.contains('sdsm')||h.classList.contains('cssm');
    if(sm||h.classList.contains('cslt')){const r=read(rgb(s.color)),st=parseFloat(s.webkitTextStrokeWidth)>=2&&dark({c:s.webkitTextStrokeColor});if(r<(sm?4.5:3)&&!st)small.push(t+' '+r.toFixed(1));return}
    const a=/rgba\(.*,\s*([\d.]+)\)/.exec(s.backgroundColor),al=a?+a[1]:1,k=con(rgb(s.color),rgb(s.backgroundColor));
    if(al<0.95||k<4.5)names.push(t+' '+k.toFixed(1)+(al<0.95?' see-through':''))});
  return{lines:P.length,edges:P.filter(p=>P.some(q=>q!==p&&q.k==p.k&&q.w<p.w)).length,bad:[...new Set(bad)],names,small,tags:document.querySelectorAll('#mpmap .sdtag span').length}}"""
# the lines of the DTC with the colours of the SIT (an F-15): the numbers and the names in their white boxes, the edge of a pale line
SIT = r"""()=>{
  const lin=v=>(v/=255)<=0.03928?v/12.92:((v+0.055)/1.055)**2.4,lum=c=>0.2126*lin(c[0])+0.7152*lin(c[1])+0.0722*lin(c[2]),con=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)},
    n=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number),T=[];
  document.querySelectorAll('#mpmap .dts.line b,#mpmap .dts.sit b,#mpmap .lnlab').forEach(e=>{const c=getComputedStyle(e);if(e.textContent.trim())T.push([e.textContent.trim(),con(n(c.color),n(c.backgroundColor))])});
  let pale=0,edged=0;const P=[];__app.mapV.leaflet.eachLayer(l=>{if(l instanceof L.Polyline&&!(l instanceof L.Polygon))P.push(l)});
  P.forEach(l=>{if(/^#(fff|ffff|ff[ef])/i.test(l.options.color)&&l.getTooltip&&l.getTooltip()){pale++;if(P.some(q=>q!==l&&q.options.weight>l.options.weight&&/^#0/.test(q.options.color)&&String(q.getLatLngs()[0])==String(l.getLatLngs()[0])))edged++}});
  return{texts:T.length,bad:T.filter(t=>t[1]<4.5).map(t=>t[0]+' '+t[1].toFixed(1)),pale,edged}}"""
def base(pg, light):
    if not pg.is_visible('#mpbase'): pg.click('#mpbaseb'); pg.wait_for_timeout(200)
    pg.check('#mpbase input[value=coast]'); pg.wait_for_timeout(200)
    if not pg.is_visible('#mpbase'): pg.click('#mpbaseb'); pg.wait_for_timeout(200)
    pg.set_checked('#mpcll', light); pg.wait_for_timeout(200)
    if pg.is_visible('#mpbase'): pg.click('#mpbaseb')
    pg.wait_for_timeout(500)
def show(pg, k):
    pg.evaluate(ONLY, ''); pg.wait_for_timeout(400); pg.evaluate(IDS); pg.evaluate(ONLY, k); pg.wait_for_timeout(1300); return pg.evaluate(AUDIT)
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce'); errs = []
        dialogs.install(pg); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        cam = None
        for name, c, fl, k, page in CASES:
            if c != cam:
                f = R + '/tests/fixtures/' + CAMS[c]; pg.evaluate(LOAD, [b64(f + '.cam'), b64(f + '.ini')]); pg.wait_for_timeout(1500); cam = c
            if not pg.evaluate(PICK, fl): check('%s: the flight %s is in the campaign' % (name, fl), False); continue
            pg.wait_for_timeout(700)
            if page: pg.click('[data-t=wp]'); pg.wait_for_timeout(500); pg.click('#wp [data-mode=%s]' % page); pg.wait_for_timeout(1200)
            pg.click('[data-t=mp]'); pg.wait_for_selector('#mpmap .leaflet-pane', state='attached', timeout=8000); pg.wait_for_timeout(600)
            base(pg, False); D = show(pg, k)
            base(pg, True); A = show(pg, k)
            if OUT: os.makedirs(OUT, exist_ok=True); pg.locator('#mpmap').screenshot(path=os.path.join(OUT, 'light_%s_%s.png' % (k, fl.replace(' ', ''))))
            check('%s: every line can be read on a light map (%d lines)%s' % (name, A['lines'], ': ' + ', '.join(A['bad'][:6]) if A['bad'] else ''), A['lines'] > 1 and not A['bad'])
            check('%s: every name has a full box and a colour that can be read (%d)%s' % (name, A['tags'], ': ' + ', '.join(A['names'][:5]) if A['names'] else ''), not A['names'])
            if k == 'da':
                pg.evaluate("()=>{for(const k of ['dl','ds']){const i=document.querySelector('#mpfilw input[data-k='+k+']');if(i&&!i.checked)i.click()}}"); pg.wait_for_timeout(700); S = pg.evaluate(SIT)
                check('the lines of the DTC with the SIT colours of the F-15: numbers and names can be read (%d), a pale line has its edge (%d of %d)%s' % (S['texts'], S['edged'], S['pale'], ': ' + ', '.join(S['bad'][:4]) if S['bad'] else ''),
                      S['texts'] > 5 and not S['bad'] and S['pale'] > 0 and S['edged'] == S['pale'])
            if k in ('ib', 'cs'): check('%s: the small numbers can be read%s' % (name, ': ' + ', '.join(A['small'][:4]) if A['small'] else ''), not A['small'])
            if k in ('fa', 'oc', 'ts', 'ib', 'ar'): check('%s: the dark map as before, no edge (%d lines)' % (name, D['lines']), D['lines'] > 1 and D['edges'] == 0)
        check('no page errors %s' % errs[:2], not errs)
        b.close()
finally: srv.kill()
print('RESULT: OK' if ok else 'RESULT: FAILED'); sys.exit(0 if ok else 1)
