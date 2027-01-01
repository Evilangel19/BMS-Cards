"""Docs > TacRef (1.5.0-beta.1/2): the tab, the categories and the list, an entry (picture, values, specifications, history), the RWR
(Nails, the scopes of the four receivers, the ALR-93 symbols of the radar files, the hat, the band, IR / optical / support entries), the
sound (Play / Stop, the launch tone, stop on a change and when the page goes away), the search, the receiver remembered, the animations and
the messages without the BMS folder.
The BMS files are those of tests/fixtures/tacref (gitignored), given to the page as a Windows file system that the page reads through
fetch. With the Content Security Policy of the program (CSP=1). Usage: python3 tools/tacref-test.py [SHOTS=<folder> for screenshots]"""
import base64, subprocess, sys, time, os, json
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, R + '/tools')
import dialogs
from fixtures import need
need('tests/fixtures/tacref/TacRefDB.xml', 'tests/fixtures/tacref/Falcon4_RCD.xml', 'tests/fixtures/tacref/F4SndTbl.textproto', 'tests/fixtures/tacref/Falcon4_WCD.xml', 'tests/fixtures/beartrap/PSI_BEAR_TRAP_26.cam')
FX = R + '/tests/fixtures/tacref'
PORT = 8746
LOG = '/tmp/csp-tacref.log'
open(LOG, 'w').close()
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                       env={**os.environ, 'CSP': '1', 'CSP_LOG': LOG}); time.sleep(1)
D = 'C:\\bms\\Data\\'
files = {D + 'TerrData\\TacRefDB.xml': 'TacRefDB.xml', D + 'Sounds\\F4SndTbl.textproto': 'F4SndTbl.textproto'}
for n in ['Falcon4_VCD.xml', 'Falcon4_RCD.xml', 'Falcon4_UCD.xml', 'Falcon4_WCD.xml']: files[D + 'TerrData\\Objects\\' + n] = n
for n in os.listdir(FX + '/Radar'): files[D + 'Sim\\Radar\\' + n] = 'Radar/' + n
for n in os.listdir(FX + '/TacRData'): files[D + 'Art\\TacRData\\' + n] = 'TacRData/' + n
for root, ds, fs in os.walk(FX + '/Twi'):
    for n in fs:
        rel = os.path.relpath(os.path.join(root, n), FX)
        files[D + 'Sounds\\' + rel.replace('/', '\\')] = rel
INIT = """(()=>{const F=new Map(Object.entries(%s));window.__READS=[];
const ls=p=>{p=p.replace(/\\\\+$/,'');const o=new Map();for(const k of F.keys()){if(!k.startsWith(p+'\\\\'))continue;const r=k.slice(p.length+1).split('\\\\');o.set(r[0],r.length>1)}return [...o].map(([name,d])=>({name,isDirectory:d,isFile:!d,isSymlink:false}))};
const rf=async p=>{if(!F.has(p))throw new Error('missing '+p);window.__READS.push(p);const r=await fetch('/tests/fixtures/tacref/'+F.get(p));return new Uint8Array(await r.arrayBuffer())};
window.__TAURI__={core:{invoke:async c=>c==='app_dir'?'C:\\\\app':null},dialog:{open:async()=>null,save:async()=>null},
 fs:{readDir:async p=>ls(p),readFile:rf,readTextFile:async p=>{throw new Error('none')},writeTextFile:async()=>{},writeFile:async()=>{},exists:async p=>F.has(p),mkdir:async()=>{}}};})();""" % json.dumps(files)
ok = True
SHOTS = os.environ.get('SHOTS')
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
try:
    with sync_playwright() as p:
        br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = br.new_page(viewport={'width': 1700, 'height': 1050}); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept()); pg.add_init_script(INIT)
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1000)
        pg.evaluate("()=>{try{localStorage.removeItem('bmstrrwr')}catch(e){}; __app.CFG.paths.bmsInstall='C:\\\\bms'}")
        pg.evaluate("()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
        pg.click('[data-t=dc]'); pg.wait_for_timeout(500)
        check('the Docs page has the tabs Charts, Manuals, TacRef', pg.locator('#dctabs button').all_inner_texts() == ['Charts', 'Manuals', 'TacRef'])
        t0 = time.time(); pg.click('#dctabs [data-tab=tacref]')
        pg.wait_for_selector('#trhero .dctb', timeout=20000); dt = time.time() - t0
        check('the TacRef opens: the charts list is hidden (%.1f s to read the files)' % dt, not pg.is_visible('.dcg2') and pg.is_visible('#dctr'))
        cats = pg.locator('#trcats button').all_inner_texts()
        check('six categories with their counts (%s)' % ' / '.join(c.replace('\n', ' ') for c in cats), len(cats) == 6 and cats[0].startswith('Aircraft'))
        w = pg.evaluate("()=>[...document.querySelectorAll('#trcats button')].map(b=>Math.round(b.getBoundingClientRect().width))")
        bar = pg.evaluate("()=>{const a=document.querySelector('#trcats').getBoundingClientRect(),b=document.querySelector('#trcats button:last-child').getBoundingClientRect();return Math.round(a.right-b.right)}")
        check('the category buttons are all as wide (%s) and the bar stops at the last one (%d px)' % (w, bar), max(w) - min(w) <= 1 and bar <= 2)
        check('the first entry: F-16CM Block 50, Aircraft > Multi-Role', 'F-16CM Block 50' in pg.inner_text('#trhero .dctb') and 'Multi-Role' in pg.inner_text('#trhero .dctb'))
        check('a symbol on each category; the NATO signs only on the sub-categories of the vehicles', pg.locator('#trcats .tri').count() == 6 and pg.locator('#trsubs svg').count() == 0)
        check('no campaign open: no Campaign label', pg.locator('#tritems .trcp').count() == 0)
        def rwr(v):
            if v == '56': return pg.click('#trtype button[data-r="56"]')
            pg.click('#trmore'); pg.click('#trmenu button[data-pick="%s"]' % v)
        # ---- F-4E: picture, values, RWR with Nails
        pg.click('#trsubs button >> text=Fighters'); pg.wait_for_timeout(200)
        pg.click('#tritems .dcf >> text="F-4E Phantom"'); pg.wait_for_timeout(800)
        check('F-4E: the picture of Art\\TacRData (TGA) is shown', pg.evaluate("()=>{const i=document.querySelector('#trpic img');return !!i&&i.naturalWidth>100}"))
        kv = pg.locator('#trhero .trkv > div').all_inner_texts()
        check('F-4E: the main values, then the BMS ones (no Ceiling twice): %s' % [k.replace('\n', '=') for k in kv][:6], any(k.startswith('Ceiling') for k in kv) and sum(k.startswith('Ceiling') for k in kv) == 1 and any('AN/APQ-120' in k for k in kv) and not any('BMS tables' in k for k in kv))
        check('F-4E: specifications in sections and the history', pg.locator('#trhero .trsec').count() >= 4 and 'HISTORY' in pg.inner_text('#trhero').upper())
        modes = pg.locator('#trmodes button').all_inner_texts()
        check('F-4E: modes Search, Tracking, Launch (%s)' % modes, modes == ['Search', 'Tracking', 'Launch'])
        check('F-4E Search: the brevity line says NAILS, 4', pg.inner_text('#trbrev') == "Brevity: Nails, F-4 Two o'clock")
        svg = pg.inner_html('#trscope')
        check('Nails: the 4 with its hat on the outer ring, no diamond', '>4</text>' in svg and '<polygon' not in svg)
        hat = pg.evaluate("()=>{const p=document.querySelector('#trscope path[d^=\"M\"]:not([stroke-width=\"1.6\"])');return p?p.getBBox().width:0}")
        pg.click('#trmodes button >> text=Tracking'); pg.wait_for_timeout(150)
        check('an aircraft that paints: the diamond', '<polygon' in pg.inner_html('#trscope'))
        check('the note under the scope names the radar', 'AN/APQ-120' in pg.inner_text('#trnote'))
        pg.click('#trsubs button >> text=Fighters'); pg.click('#tritems .dcf >> text="F-15A Eagle"'); pg.wait_for_timeout(400)
        hat2 = pg.evaluate("()=>{const p=document.querySelector('#trscope path[d^=\"M\"]:not([stroke-width=\"1.6\"])');return p?p.getBBox().width:0}")
        check('the hat is as wide with two digits (15) as with one (4): %.1f / %.1f' % (hat, hat2), hat > 0 and abs(hat - hat2) < 0.1)
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-f15.png')
        # ---- the receiver: remembered
        rwr('93'); pg.wait_for_timeout(150)
        check('ALR-93: dashed scope and the remembered choice', pg.evaluate("()=>localStorage.getItem('bmstrrwr')") == '93' and 'stroke="#e5e7eb"' in pg.inner_html('#trscope'))
        rwr('56')
        # ---- search: SA-6, its modes and its sound
        pg.fill('#trq', 'gainful'); pg.wait_for_timeout(300)
        check('the search finds the SA-6 in all the categories', 'SA-6 Gainful' in pg.inner_text('#tritems') and 'Results for' in pg.inner_text('#trsubs'))
        pg.click('#tritems .dcf >> text=SA-6 Gainful'); pg.wait_for_timeout(500)
        modes = pg.locator('#trmodes button').all_inner_texts()
        check('SA-6: Flat Face search, Straight Flush search, Acquisition, Tracking, Launch (%s)' % modes, len(modes) == 5 and modes[0].startswith('Search · Flat Face') and modes[-1] == 'Launch')
        check('SA-6: the buttons start with Search, then the radar (%s)' % modes[:2], modes[1] == 'Search · Straight Flush')
        rwr('93'); pg.click('#trmodes button >> text=Search · Straight Flush'); pg.wait_for_timeout(150)
        svg = pg.inner_html('#trscope')
        check('ALR-93: the Straight Flush in search shows its own 6 with the SAM sign', '>6</text>' in svg and 'l-3 1' in svg)
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-sa6-93.png')
        rwr('56'); pg.wait_for_timeout(100)
        pg.click('#trmodes button >> text=Launch'); pg.wait_for_timeout(150)
        check('SA-6 Launch: the brevity line says SINGER, 6 (%s)' % pg.inner_text('#trbrev'), pg.inner_text('#trbrev') == "Brevity: Singer, SA-6 Two o'clock")
        rwr('93'); pg.wait_for_timeout(150)
        pg.evaluate("()=>{__READS.length=0}"); pg.click('#trplay'); pg.wait_for_timeout(3000)
        rd = pg.evaluate("()=>__READS.filter(r=>/Sounds\\\\Twi/.test(r))")
        check('ALR-93: a launch reads its own tone only, and the button goes back to play (%s)' % [r.split('\\')[-1] for r in rd], all('alr93' in r.lower() for r in rd) and 'on' not in pg.get_attribute('#trplay', 'class'))
        rwr('CA'); pg.wait_for_timeout(150)
        check('Carapace: the SA-6 shows its 6, not an X', '>6</text>' in pg.inner_html('#trscope') and '>X</text>' not in pg.inner_html('#trscope'))
        pg.evaluate("()=>{__READS.length=0}"); pg.click('#trplay'); pg.wait_for_timeout(2600)
        rd = pg.evaluate("()=>__READS.filter(r=>/Sounds\\\\Twi/.test(r))")
        check('Carapace: a launch reads no tone of the radar or of another RWR (%s)' % [r.split('\\')[-1] for r in rd], all('carapace' in r.lower() for r in rd))
        if 'on' in pg.get_attribute('#trplay', 'class'): pg.click('#trplay')
        pg.click('#trmodes button >> text=Acquisition'); pg.wait_for_timeout(100)
        check('Carapace: no tone in acquisition, the play button is off', pg.is_disabled('#trplay'))
        pg.click('#trmodes button >> text=Search · Straight Flush'); pg.wait_for_timeout(100)
        check('Carapace: a SAM search shows the four dots of a new threat', pg.locator('#trscope circle[r="1.8"][fill="#4ade80"]').count() == 4)
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-sa6-ca.png')
        pg.click('#trmodes button >> text=Launch'); pg.wait_for_timeout(100)
        rwr('56'); pg.wait_for_timeout(150)
        check('Launch: the diamond and the flashing circle', '<polygon' in pg.inner_html('#trscope') and '<animate' in pg.inner_html('#trscope'))
        pg.click('#trplay'); pg.wait_for_timeout(1200)
        pl = pg.evaluate("()=>[...document.querySelectorAll('#trplay')].map(b=>b.className)[0]")
        reads = pg.evaluate("()=>__READS.filter(r=>/Sounds\\\\Twi/.test(r))")
        check('Play on Launch: the tracking tone and the ALR-56M launch tone are read (%s)' % [r.split('\\')[-1] for r in reads], 'on' in pl and any(r.endswith('Sa6.ogg') for r in reads) and any(r.endswith('ALR56_Launch.ogg') for r in reads))
        anim = pg.evaluate("()=>document.querySelector('#trplay').getAnimations().length")
        check('the button pulses while the sound plays', anim >= 1)
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-sa6.png', full_page=True)
        pg.click('#trplay'); pg.wait_for_timeout(200)
        check('a second click stops the sound', 'on' not in pg.get_attribute('#trplay', 'class'))
        pg.click('#trplay'); pg.wait_for_timeout(600); pg.click('#trmodes button >> text=Tracking'); pg.wait_for_timeout(200)
        check('another mode stops the sound', 'on' not in pg.get_attribute('#trplay', 'class'))
        pg.click('#trplay'); pg.wait_for_timeout(600); pg.click('[data-t=ms]'); pg.wait_for_timeout(300)
        stopped = pg.evaluate("()=>!document.querySelector('#trplay.on')")
        pg.click('[data-t=dc]'); pg.wait_for_timeout(500)
        check('another page of the program stops the sound; the TacRef comes back as it was', stopped and 'SA-6 Gainful' in pg.inner_text('#trhero .dctb'))
        # ---- entries without a scope
        def entry(q, name):
            pg.fill('#trq', q); pg.wait_for_timeout(250); pg.click('#tritems .dcf >> text="%s"' % name); pg.wait_for_timeout(300)
            return pg.inner_text('#trhero')
        # ---- ALR-93: the symbols of the radar files (1.5.0-beta.2)
        rwr('93'); entry('j-20', 'J-20 Mighty Dragon')
        check('ALR-93: the J-20 shows 20 (its radar file), with the hat', '>20</text>' in pg.inner_html('#trscope'))
        entry('fire can', 'Fire Can (Son-9)'); svg = pg.inner_html('#trscope')
        check('ALR-93: the Fire Can shows K in a box', '>K</text>' in svg and '<rect' in svg)
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-firecan-93.png')
        rwr('56'); pg.wait_for_timeout(100)
        check('ZU-23: optical tracking, nothing on the RWR', 'Optical tracking: nothing on the RWR.' in entry('zu-23', 'ZU-23'))
        check('AIM-9M: infrared, nothing on the RWR', 'Infrared guidance' in entry('aim-9m', 'AIM-9M Sidewinder'))
        check('AIM-7M: semi-active, the RWR shows the aircraft', 'Semi-active radar' in entry('aim-7m', 'AIM-7M Sparrow'))
        t = entry('m977', 'M977 HEMTT'); check('M977 HEMTT: no RWR card', pg.locator('#trhero .trrwr').count() == 0)
        entry('amraam', 'AIM-120C AMRAAM'); check('AIM-120C: Active and Tracking', pg.locator('#trmodes button').all_inner_texts() == ['Active', 'Tracking'])
        check('AIM-120C Active: no sound, the play button is off and dark', pg.is_disabled('#trplay') and pg.evaluate("()=>getComputedStyle(document.querySelector('#trplay')).color") == 'rgb(75, 85, 99)')
        entry('guideline', 'SA-2 Guideline (S-75)')
        check('SA-2: the Spoon Rest is band A, no symbol and the note says why', 'Band A' in pg.inner_text('#trnote') and '<text' not in pg.inner_html('#trscope'))
        # ---- the receivers: the ALR-56M, the other one, the list (1.5.0-beta.10)
        rwr('67')
        check('the list: the ALR-67 is chosen, its name is on the second button, the list is closed', pg.inner_text('#trtype .trrs') .strip() == 'ALR-67' and 'on' in pg.get_attribute('#trtype .trrs', 'class') and pg.is_hidden('#trmenu'))
        rwr('56'); pg.click('#trtype .trrs [data-r="67"]')
        check('ALR-56M, then the name: back to the ALR-67 with one click', 'on' in pg.get_attribute('#trtype .trrs', 'class') and pg.evaluate("()=>localStorage.getItem('bmstrrwr')") == '67')
        pg.click('#trmore'); pg.wait_for_timeout(250); n = pg.locator('#trmenu button').count()
        box = pg.evaluate("()=>{const c=document.querySelector('.trrwr').getBoundingClientRect(),t=document.querySelector('#trtype').getBoundingClientRect(),m=document.querySelector('#trmenu').getBoundingClientRect(),e=document.elementFromPoint(m.left+20,m.bottom-8);return [t.right-c.right,m.right-t.right,!!e.closest('#trmenu')]}")
        check('the list has the seven other receivers, on top, in the card (%s)' % box, n == 7 and -20 < box[0] < 0 and abs(box[1]) < 1 and box[2])
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-menu.png')
        pg.keyboard.press('Escape'); a1 = pg.is_hidden('#trmenu'); pg.click('#trmore'); pg.click('#trq'); a2 = pg.is_hidden('#trmenu')
        check('Esc and a click outside close the list', a1 and a2)
        rwr('56')
        # ---- 1.5.0-beta.5 (user, 2026-12-21)
        check('A-4E: the radar, no modes, no tone', 'The RWR has no tone' in entry('skyhawk', 'A-4E Skyhawk') and pg.locator('#trmodes').count() == 0)
        entry('b-52h', 'B-52H Stratofortress'); check('B-52H: the radar name only, no symbol so no call', pg.locator('#trmodes button').all_inner_texts() == ['AN/APQ-164'] and pg.inner_text('#trbrev') == '')
        check('SA-2 (V-750): no radar on the missile, the FCR of the battery', 'It uses the FCR of the battery' in entry('v-750', 'SA-2 (V-750)'))
        check('SA-9: the Dog Ear note', 'not on the TELAR' in entry('gaskin', 'SA-9 Gaskin (9K31)'))
        entry('kirov', 'TARKR Kirov class')
        check('Kirov: Search, Acquisition, Tracking and DIRT SHIP', pg.locator('#trmodes button').all_inner_texts() == ['Search', 'Acquisition', 'Tracking'] and pg.inner_text('#trbrev') == "Brevity: Dirt, Ship Two o'clock")
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-kirov.png')
        entry('grison', 'SA-19 Grison (2K6)'); check('SA-19: Search, Tracking, Launch', pg.locator('#trmodes button').all_inner_texts() == ['Search', 'Tracking', 'Launch'])
        entry('gopher', 'SA-13 Gopher (9K35)')
        check('SA-13: no Launch, the IR note', 'Launch' not in pg.locator('#trmodes button').all_inner_texts() and 'IR missiles: no launch warning' in pg.inner_text('#trhero'))
        # ---- category change and the list
        pg.fill('#trq', ''); pg.wait_for_timeout(200)
        pg.click('#trcats button[data-c="8400"]'); pg.wait_for_timeout(200)
        sw = pg.evaluate("()=>{const s=document.querySelector('#trsubs').getBoundingClientRect(),b=document.querySelector('#trsubs button:last-child').getBoundingClientRect();return Math.round(s.right-b.right)}")
        check('Missiles: its sub-categories, the bar stops at the last button', 'A-A IR' in pg.inner_text('#trsubs') and sw <= 2)
        # ---- animations: the entry fades in; off with Settings > Animations
        pg.click('#tritems .dcf >> nth=2'); a1 = pg.evaluate("()=>document.querySelector('#trhero .trbody').getAnimations().length")
        pg.evaluate("()=>document.body.classList.add('noanim')"); pg.click('#tritems .dcf >> nth=1'); pg.wait_for_timeout(100)
        a2 = pg.evaluate("()=>document.querySelector('#trhero .trbody').getAnimations().length")
        pg.evaluate("()=>document.body.classList.remove('noanim')")
        check('the entry fades in (%d), not with the animations off (%d)' % (a1, a2), a1 >= 1 and a2 == 0)
        # ---- the charts come back
        pg.click('#dctabs [data-tab=charts]'); pg.wait_for_timeout(300)
        check('Charts again: the list is shown, the TacRef is hidden', pg.is_visible('.dcg2') and not pg.is_visible('#dctr'))
        # ---- a campaign: the labels of the list and the button Details of the units on the map (1.5.0-beta.11)
        b = base64.b64encode(open(R + '/tests/fixtures/beartrap/PSI_BEAR_TRAP_26.cam', 'rb').read()).decode()
        pg.evaluate("async b=>{await __app.loadCam(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'x.cam'))}", b); pg.wait_for_timeout(500)
        pg.evaluate("()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
        pg.click('[data-t=dc]'); pg.click('#dctabs [data-tab=tacref]'); pg.wait_for_timeout(500)
        pg.click('#trcats button[data-c="8200"]'); pg.click('#trsubs button >> text=SAM'); pg.wait_for_timeout(200)
        check('a flag on each Campaign label', pg.evaluate("()=>[...document.querySelectorAll('#tritems .dcf')].every(b=>!!b.querySelector('.trcp')==!!b.querySelector('.flg'))"))
        check('the seven sub-categories of the vehicles have their sign', pg.locator('#trsubs .nts').count() == 7)
        if SHOTS: pg.locator('.trnav').screenshot(path=SHOTS + '/tacref-nav.png')
        lab = pg.evaluate("()=>[...document.querySelectorAll('#tritems .dcf')].filter(b=>b.querySelector('.trcp')).map(b=>b.querySelector('span').textContent)"); al = pg.locator('#tritems .dcf').count()
        check('Campaign labels on some SAMs of the list (%d of %d: %s)' % (len(lab), al, ', '.join(lab)), 0 < len(lab) < al and any(x.startswith('SA-6 ') for x in lab) and not any(x.startswith('SA-2 ') for x in lab))
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-campaign.png')
        pg.click('[data-t=mp]'); pg.wait_for_selector('#mpmap .leaflet-pane', state='attached', timeout=8000); pg.wait_for_timeout(900)
        PICK = '''(k)=>{const A=[...document.querySelectorAll('#mpmap .nsym')].filter(e=>k.some(x=>(e.querySelector('.nm')||{}).textContent.includes(x)));const m=document.querySelector('#mpmap').getBoundingClientRect();
          for(const e of A){const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x<m.left+150||x>m.right-150||y<m.top+260||y>m.bottom-60)continue;const t=document.elementFromPoint(x,y);if(t&&e.contains(t))return [x,y,e.querySelector('.nm').textContent]}return null}'''
        def unit(k):
            q = pg.evaluate(PICK, k)
            if not q: return ''
            pg.mouse.click(q[0], q[1]); pg.wait_for_timeout(350); return q[2]
        # the layers of the units: all on
        pg.evaluate("()=>document.querySelectorAll('#mpfilw input[type=checkbox]').forEach(i=>{if(/^(uf|ue|su)$/.test(i.dataset.k||'')&&!i.checked)i.click()})"); pg.wait_for_timeout(500)
        nm = unit(['Air Defense', 'Mech', 'Armor', 'Infantry']); det = pg.locator('.dtp [data-a=det]')
        check('a unit on the map: its popup has Details (%s)' % nm, nm and det.count() == 1 and det.is_enabled())
        det.click(); pg.wait_for_selector('.dtp .dtv button', timeout=8000)
        vs = pg.locator('.dtp .dtv button').all_inner_texts()
        check('Details: the vehicles of the battalion with how many are left (%s)' % ', '.join(vs).replace('\n', ' '), len(vs) > 1 and all('/' in v for v in vs))
        if SHOTS: pg.wait_for_timeout(250); pg.screenshot(path=SHOTS + '/map-details.png')
        pg.click('.dtp [data-a=bk]'); pg.wait_for_timeout(100); check('Back: the popup of the unit again, Details works again', det.count() == 1 and det.is_enabled())
        det.click(); pg.wait_for_selector('.dtp .dtv button', timeout=8000)
        en = pg.locator('.dtp .dtv button:enabled').first; want = en.locator('span').inner_text(); en.click(); pg.wait_for_timeout(600)
        check('a vehicle opens its entry in Docs > TacRef (%s)' % want, pg.is_visible('#dctr') and want in pg.inner_text('#trhero .dctb') and pg.locator('#tritems .dcf.on').count() == 1)
        if SHOTS: pg.screenshot(path=SHOTS + '/tacref-back.png')
        bk = pg.locator('#trback'); check('the button back to the unit, dark green, at the right end of the bar (%s)' % bk.inner_text(), nm in bk.inner_text() and pg.evaluate("()=>{const b=document.querySelector('#trback'),r=b.parentElement.getBoundingClientRect();return b.classList.contains('gn')&&r.right-b.getBoundingClientRect().right<24}"))
        bk.click(); pg.wait_for_timeout(700)
        check('it goes back to the map with the list of the battalion open', pg.is_visible('#mpmap') and pg.locator('.dtp .dtv button').count() == len(vs) and nm in pg.inner_text('.dtp'))
        pg.click('.dtp [data-a=bk]'); pg.wait_for_timeout(150); check('then Back shows the popup of the unit', pg.locator('.dtp [data-a=det]').count() == 1 and 'Vehicles' in pg.inner_text('.dtp'))
        pg.click('[data-t=dc]'); pg.wait_for_timeout(200); pg.click('#dctabs [data-tab=charts]'); pg.click('#dctabs [data-tab=tacref]'); pg.wait_for_timeout(200)
        check('no button back when the TacRef is opened from its tab', pg.locator('#trback').count() == 0)
        # a vehicle that is not in the TacRef says it; a brigade: the vehicles of all its battalions
        ALL = '''(t)=>{const U=__app.mapV.units().filter(m=>m.mk._map&&m.ally&&m.u.kind=='gnd'&&(t=='b'?m.subs&&m.subs.length>1:!m.subs&&/Infantry/.test(m.bn)));if(!U.length)return '';U[0].mk.openPopup();return U[0].bn+'|'+(U[0].subs||[]).length}'''
        pg.click('[data-t=mp]'); pg.wait_for_timeout(500)
        q = pg.evaluate(ALL, 'i'); pg.wait_for_timeout(300); pg.locator('.dtp [data-a=det]').last.click(); pg.wait_for_selector('.dtp .dtv button')
        pg.locator('.dtp .dtv .noe').first.click(); pg.wait_for_timeout(200)
        check('a vehicle with no entry: a message, the list stays (%s)' % pg.inner_text('#mptoast'), 'is not in the TacRef' in pg.inner_text('#mptoast') and pg.locator('.dtp .dtv button').count() > 0)
        if SHOTS: pg.screenshot(path=SHOTS + '/map-noentry.png')
        # 1.5.0-beta.106: Brigades next to Friendly units and Enemy units: the brigades in place of the battalions, never both (as BMS)
        CNT = '''a=>{const U=__app.mapV.units().filter(m=>m.u.kind=='gnd'&&!m.sam&&!!m.ally==a),v=m=>m.mk._map?1:0;return [U.filter(m=>m.subs).reduce((t,m)=>t+v(m),0),U.filter(m=>!m.subs).reduce((t,m)=>t+v(m),0)]}'''
        for a, k in ((True, 'bf'), (False, 'be')):
            c0 = pg.evaluate(CNT, a); ch = pg.is_checked('#mpfilw input[data-k=%s]' % ('uf' if a else 'ue'))
            pg.evaluate("k=>document.querySelector('#mpfilw [data-b='+k+']').click()", k); pg.wait_for_timeout(350); c1 = pg.evaluate(CNT, a)
            check('%s: battalions, then brigades (%s %s)' % (k, c0, c1), c0[0] == 0 and c0[1] > 0 and c1[1] == 0 and (c1[0] > 0 or not a))
            check('%s: lit, the layer does not change' % k, pg.evaluate("k=>document.querySelector('#mpfilw [data-b='+k+']').getAttribute('aria-pressed')", k) == 'true' and ch == pg.is_checked('#mpfilw input[data-k=%s]' % ('uf' if a else 'ue')))
        if SHOTS: pg.screenshot(path=SHOTS + '/map-brigades.png')
        q = pg.evaluate(ALL, 'b'); pg.wait_for_timeout(400); t = pg.locator('.dtp').last.inner_text()
        check('a brigade: its name, its battalions, their vehicles (%s: %s)' % (q, t.replace('\n', ' ')), 'Brigade' in t and 'Battalions' in t and '--' not in t)
        if SHOTS: pg.screenshot(path=SHOTS + '/map-brigade.png')
        pg.evaluate(ALL, 'b'); pg.wait_for_timeout(400)
        pg.locator('.dtp [data-a=det]').last.click(); pg.wait_for_timeout(400); check('and its list', pg.locator('.dtp .dtv button').count() > 0 or pg.is_visible('#trback'))
        for b in ('bf', 'be'): pg.evaluate("k=>document.querySelector('#mpfilw [data-b='+k+']').click()", b)
        pg.click('[data-t=dc]'); pg.wait_for_timeout(200)
        # a spotted enemy: its own popup (PPT or target) keeps its controls and has Details too
        pg.click('[data-t=mp]'); pg.wait_for_timeout(500)
        H = pg.evaluate('''()=>{const m=document.querySelector('#mpmap').getBoundingClientRect();return [...document.querySelectorAll('#mpmap .nsym')].map(e=>[e,e.getBoundingClientRect()]).map(([e,r])=>[e,r.left+r.width/2,r.top+r.height/2]).filter(([e,x,y])=>x>m.left+150&&x<m.right-150&&y>m.top+260&&y<m.bottom-60&&e.contains(document.elementFromPoint(x,y))).map(([e,x,y])=>[x,y])}''')
        en = None
        for x, y in H:
            pg.mouse.click(x, y); pg.wait_for_timeout(350)
            if pg.locator('.dtp').count() and pg.locator('.dtp [data-a=ppt]').count():
                en = pg.inner_text('.dtp b >> nth=0'); break
        check('a spotted enemy: Details in its popup (%s)' % en, en and pg.locator('.dtp [data-a=det]').count() == 1 and pg.locator('.dtp [data-a=det]').is_enabled())
        if SHOTS: pg.screenshot(path=SHOTS + '/map-enemy.png')
        pg.click('.dtp [data-a=det]'); pg.wait_for_timeout(500)
        check('its vehicles, or its entry when there is one type', pg.locator('.dtp .dtv button').count() > 1 or pg.is_visible('#dctr'))
        check('the types with none left are red and open too', pg.locator('.dtp .dtv .gone:enabled').count() > 0 and pg.locator('.dtp .dtv .gone b').first.inner_text().startswith('0/'))
        if SHOTS: pg.screenshot(path=SHOTS + '/map-enemy2.png')
        pg.click('[data-t=dc]'); pg.wait_for_timeout(200)
        # ---- without the BMS folder
        pg.evaluate("()=>{__app.CFG.paths.bmsInstall=''}"); pg.click('#dctabs [data-tab=tacref]'); pg.wait_for_timeout(300)
        check('without the BMS folder: the message says to set it', 'Set the Falcon BMS folder' in pg.inner_text('#dctr'))
        csp = open(LOG).read().strip()
        check('no page errors %s and no CSP violation' % errs[:2], not errs and not csp)
        br.close()
finally:
    srv.kill()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
