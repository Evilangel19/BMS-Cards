import subprocess, sys, time, json, os, base64, re, struct
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, R + '/tools')
from fakedesk import FakeDesk
import dialogs
SH = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', '8734', '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok
    print(('OK   ' if c else 'FAIL ') + n)
    if not c: ok = False
FX = R + '/tests/fixtures/beartrap/'
b64 = lambda n: base64.b64encode(open(FX + n, 'rb').read()).decode()
try:
    with sync_playwright() as p:
        br = p.chromium.launch(); pg = br.new_page(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce'); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('framenavigated', lambda f: print('NAV', f.url))
        pg.goto('http://localhost:8734/app/index.html'); pg.wait_for_timeout(800)
        check('a Weather tab sits right after Performance', pg.evaluate("()=>{const t=[...document.querySelectorAll('header .tab')].map(x=>x.dataset.t);return t.indexOf('wx')==t.indexOf('pf')+1}"))
        pg.click('[data-t=wx]'); pg.wait_for_timeout(300)
        check('without a map the page says so', 'No weather map yet' in pg.inner_text('#wx'))
        pg.evaluate("""async(b)=>{const f=(s,n)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],n);await __app.loadCam(f(b,'x.cam'))}""", b64('PSI_BEAR_TRAP_26.cam')); pg.wait_for_timeout(800)
        pg.wait_for_timeout(700)  # the A-G or A-A block of the ROE comes from the page of the mission a moment after the flight is chosen
        check('the automatic ROE block is no hand change (loading the weather asks nothing)', not pg.evaluate("async()=>(await import('/app/js/app/selection.js')).hasMan()"))
        roe0 = pg.evaluate("()=>__app.F.roe")
        pg.evaluate("async(b)=>{await __app.loadFmap(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'x.fmap'))}", b64('PSI_BEAR_TRAP_26.fmap')); pg.wait_for_timeout(700)
        check('...and the card rebuilt by the weather map gets its ROE block again (%r)' % roe0, pg.evaluate("()=>__app.F.roe") == roe0)
        pg.click('[data-t=kb]'); pg.wait_for_timeout(500)
        # the hourly maps of the flight: the campaign map stands for each hour
        pg.evaluate("()=>{const i=+document.querySelector('#fsel').value||0;const f=__app.CL[i].f;__app.wxKeys(f).forEach(k=>__app.WXS.set(k,__app.WX))}")
        pg.click('[data-t=wx]'); pg.wait_for_timeout(700)
        pg.wait_for_timeout(1500)
        print(errs[:3]); t = pg.inner_text('#wx'); print('  ', t[:260].replace('\n', ' | '))
        check('the weather is drawn over the Leaflet map of the Map page (zoomable)', pg.evaluate("()=>{const b=document.querySelector('#wxbox');return !!b&&!!b.querySelector('.leaflet-container')&&!!b.querySelector('.leaflet-control-zoom')}"))
        check('the cells are an overlay of the map', pg.locator('#wxbox img.wxcells').count() == 1)
        check('no Map-page buttons on the weather map (only the Time & altitude one)', pg.evaluate("()=>{const b=document.querySelector('#wxbox');return !b.querySelector('#mpfilb')&&!!b.querySelector('#wxpb')}"))
        check('six map modes', pg.locator('#wx [data-mode]').count() == 6)
        check('legend with the four conditions', all(w in t for w in ('Sunny', 'Fair', 'Poor', 'Inclement')))
        check('no wind barbs outside the Wind tab', pg.locator('#wxbox .wxbb').count() == 0)
        check('the time & altitude panel is on the map', pg.locator('#wxpp #wxms').count() == 1 and pg.locator('#wxlvs').count() == 0 and pg.locator('.wxl #wxpp').count() == 1)
        lv0 = pg.evaluate("()=>__app.wxPage.state().lv")
        check('the altitude slider is only in the Wind tab (not in the conditions tab)', pg.locator('#wxlvs').count() == 0 and pg.locator('#wxpp [data-lv]').count() == 0)
        check('time slider with DEP and TOT marks', 'DEP' in pg.inner_text('#wxpp') and 'TOT' in pg.inner_text('#wxpp'))
        check('airbases with ATIS', pg.locator('#wx .wxb').count() >= 2 and 'KT' in t)
        check('route table with a wind per steerpoint', pg.locator('#wx .wtbl tr').count() > 3)
        check('winds aloft: ten rows', pg.locator('#wx .wxw').count() == 10)
        src = lambda: pg.evaluate("()=>document.querySelector('#wxbox img.wxcells').src.length+':'+document.querySelector('#wxbox img.wxcells').src.slice(-80)")
        for m in ('wind', 'temp', 'press', 'cloud', 'vis', 'cond'):
            b = src(); pg.click('#wx [data-mode=%s]' % m); pg.wait_for_timeout(250)
            check('mode %s changes the overlay' % m, src() != b and pg.locator('#wxbox img.wxcells').count() == 1)
        # the colour under the mouse is the cell of the hover text (the picture was stretched between two corners: up to 4 cells away)
        HOV = r"""async()=>{const img=document.querySelector('#wxbox img.wxcells');await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext('2d');x.drawImage(img,0,0);
          const r=img.getBoundingClientRect(),box=document.querySelector('#wxbox').getBoundingClientRect(),map=__app.wxPage.layer().map,info=document.querySelector('#wxinfo'),C=['Sunny','Fair','Poor','Inclement'];let n=0,bad=[];
          for(let k=0;k<60;k++){const px=box.left+30+((k*97)%Math.max(1,box.width-60)),py=box.top+30+((k*53)%Math.max(1,box.height-60));
            const q=Math.floor((px-r.left)/r.width*c.width),w=Math.floor((py-r.top)/r.height*c.height);if(q<1||w<1||q>=c.width-1||w>=c.height-1)continue;
            // away from the edges of the cells: the same colour around
            const d=[[0,0],[2,0],[-2,0],[0,2],[0,-2]].map(([a,b])=>[...x.getImageData(q+a,w+b,1,1).data].join());if(new Set(d).size>1)continue;
            const ll=map.containerPointToLatLng([px-box.left,py-box.top]);map.fire('mousemove',{latlng:ll,containerPoint:[px-box.left,py-box.top]});
            const cond=C.findIndex(t=>info.textContent.startsWith(t)),a=x.getImageData(q,w,1,1).data[3],rgb=[...x.getImageData(q,w,1,1).data].slice(0,3).join();
            const exp={1:[34,168,52], 2:[186,176,38], 3:[150,24,38]}[cond],got=rgb.split(',').map(Number);n++;if(cond==0?a!=0:(cond<0||exp.some((v,i)=>Math.abs(v-got[i])>3)))bad.push([cond,rgb,a])}
          return [n,bad.slice(0,4)]}"""
        h = pg.evaluate(HOV)
        check('the hover text is the cell under the mouse (%s points, wrong: %s)' % (h[0], h[1]), h[0] >= 10 and not h[1])
        pg.click('#wx [data-mode=wind]'); pg.wait_for_timeout(300)
        nb = pg.locator('#wxbox .wxbb').count(); print('  barbs', nb)
        check('the Wind tab draws wind barbs (not every cell)', 20 < nb < 400)
        pg.evaluate("()=>{const m=__app.wxPage.layer().map;m.setZoom(m.getZoom()+2)}"); pg.wait_for_timeout(500)
        nb2 = pg.locator('#wxbox .wxbb').count(); print('  barbs zoomed', nb2)
        check('zooming in changes how many barbs are drawn', nb2 != nb)
        # zoomed out: the barbs stay apart (with the old limit of 8 cells they ran into each other)
        pg.evaluate("()=>{const m=__app.wxPage.layer().map;m.setZoom(m.getMinZoom())}"); pg.wait_for_timeout(700)
        gap = pg.evaluate("()=>{const p=[...document.querySelectorAll('#wxbox .wxbb')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y]});let m=1e9;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)m=Math.min(m,Math.hypot(p[i][0]-p[j][0],p[i][1]-p[j][1]));return [p.length,m]}")
        check('zoomed out: the barbs at least 40 px apart (%s barbs, %.0f px)' % (gap[0], gap[1]), gap[0] >= 1 and gap[1] >= 40)
        pg.evaluate("()=>{const m=__app.wxPage.layer().map;m.setZoom(m.getZoom()+3)}"); pg.wait_for_timeout(500)
        # zoom in, then far out at once: the barbs hide during the zoom (they were moved over every cell before the redraw)
        z = pg.evaluate("()=>new Promise(r=>{const m=__app.wxPage.layer().map,p=m.getPane('wxA'),v=[];m.once('zoomstart',()=>setTimeout(()=>v.push(getComputedStyle(p).visibility),0));m.once('zoomend',()=>setTimeout(()=>{v.push(getComputedStyle(p).visibility);r(v)},50));m.setZoom(m.getMinZoom(),{animate:true})})")
        check('a zoom hides the barbs until they are drawn again (%s)' % z, z == ['hidden', 'visible'])
        pg.evaluate("()=>{const m=__app.wxPage.layer().map;m.setZoom(m.getZoom()+3)}"); pg.wait_for_timeout(500)
        check('Wind tab: the altitude is a slider with the 10 layers written over it, SFC to 50', pg.locator('#wxpp #wxlvs').count() == 1 and pg.locator('#wxlv .wxtk span').count() == 10 and 'SFC' in pg.inner_text('#wxlv') and '50' in pg.inner_text('#wxlv') and pg.locator('#wxpp [data-lv]').count() == 0)
        check('by default the layer follows the flight plan (auto)', lv0 is None and 'from the flight plan' in pg.inner_text('#wxpp').lower())
        a = pg.evaluate("()=>[...document.querySelectorAll('#wxbox .wxbb path')].slice(0,6).map(p=>p.getAttribute('d')).join('|')")
        pg.evaluate("()=>{const e=document.querySelector('#wxlvs');e.value=8;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}"); pg.wait_for_timeout(400)
        check('another layer: the barbs change and the choice is kept', pg.evaluate("()=>[...document.querySelectorAll('#wxbox .wxbb path')].slice(0,6).map(p=>p.getAttribute('d')).join('|')") != a and pg.evaluate("()=>__app.wxPage.state().lv") == 8 and 'from the flight plan' not in pg.inner_text('#wxpp').lower())
        check('the selected layer is lit in the winds aloft', pg.locator('#wx .wxw.on').count() == 1 and pg.evaluate("()=>document.querySelector('#wx .wxw.on').dataset.lv") == '8')
        pg.click('#wxpp [data-auto]'); pg.wait_for_timeout(300)
        check('the flight plan button goes back to auto', pg.evaluate("()=>__app.wxPage.state().lv") is None)
        pg.click('#wx [data-mode=cond]'); pg.wait_for_timeout(300)
        pg.evaluate("()=>{const m=__app.wxPage.layer().map;m.fire('mousemove',{latlng:m.getCenter()})}"); pg.wait_for_timeout(200)
        check('hover shows the data of the cell', 'mbar' in pg.inner_text('#wxinfo') and 'visibility' in pg.inner_text('#wxinfo'))
        op0 = pg.evaluate("()=>document.querySelector('.leaflet-wxP-pane, .leaflet-pane.wxP')?.style.opacity || getComputedStyle(__app.wxPage.layer().map.getPane('wxP')).opacity")
        pg.evaluate("()=>{const e=document.querySelector('#wxop');e.value=30;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}"); pg.wait_for_timeout(200)
        check('opacity slider: 30% dims the weather layer, the label and the state follow', pg.evaluate("()=>getComputedStyle(__app.wxPage.layer().map.getPane('wxP')).opacity") == '0.3' and '30%' in pg.inner_text('#wxpp') and pg.evaluate("()=>__app.wxPage.state().op") == 30 and float(op0) == 1.0)
        pg.click('#wx [data-mode=wind]'); pg.wait_for_timeout(300)
        pg.evaluate("()=>{const e=document.querySelector('#wxlvs');e.value=2;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}"); pg.wait_for_timeout(400)
        check('opacity is kept when the layer or the mode changes', pg.evaluate("()=>getComputedStyle(__app.wxPage.layer().map.getPane('wxP')).opacity") == '0.3' and pg.locator('#wxop').input_value() == '30' and 'Surface' not in pg.inner_text('#wxlvp'))
        pg.evaluate("()=>{const e=document.querySelector('#wxop');e.value=100;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}")
        pg.click('#wxpb'); pg.wait_for_timeout(300)
        check('the panel opens and closes', not pg.is_visible('#wxpp') and pg.evaluate("()=>__app.wxPage.state().open") is False)
        pg.click('#wxpb'); pg.wait_for_timeout(300)
        check('and opens again', pg.is_visible('#wxpp'))
        # the slider changes the hour shown
        mn = pg.evaluate("()=>+document.querySelector('#wxms').min")
        pg.evaluate("(v)=>{const s=document.querySelector('#wxms');s.value=v;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))}", mn)
        pg.wait_for_timeout(300)
        check('the time slider is kept', pg.evaluate("()=>__app.wxPage.state().ms") == mn)
        # Fill datacard: dimmed while the datacard holds the weather, lit when a field was typed, and it writes it back
        pg.click('[data-t=kb]'); pg.wait_for_timeout(300)
        pg.evaluate("()=>{__app.setField?__app.setField('atis','X'):0}")
        st = pg.evaluate("()=>{const b=document.querySelector('#wx [data-fill]');return b?b.className:null}"); print('  fill class', st)
        pg.click('[data-t=wx]'); pg.wait_for_timeout(500)
        check('Fill datacard button exists', pg.locator('#wx [data-fill]').count() == 1)
        cls = pg.evaluate("()=>document.querySelector('#wx [data-fill]').className")
        if 'nil' not in cls:
            pg.click('#wx [data-fill]'); pg.wait_for_timeout(500)
            check('after Fill the button is dimmed (the datacard holds the weather)', 'nil' in pg.evaluate("()=>document.querySelector('#wx [data-fill]').className"))
        else:
            check('the button is dimmed when the datacard already holds the weather', True)
        # Add card: a dialog with the four pictures (SIGWX, RADAR, WIND, Smart) to choose from, as on the Target page
        if pg.locator('#wx [data-wxcard]').count():
            check('one Add card button (no SIGWX/RADAR/WIND switch)', pg.locator('#wx [data-wxcard]').count() == 1 and pg.locator('#wx [data-cst]').count() == 0)
            pg.click('#wx [data-wxcard]'); pg.wait_for_timeout(1500)
            d = pg.evaluate("()=>{const d=document.querySelector('dialog.tgdlg[open]');return d?{n:d.querySelectorAll('.tgcard').length,t:d.textContent}:null}")
            check('the dialog shows the four cards (SIGWX, RADAR, WIND, Smart) %s' % (d and d['n']), d and d['n'] == 4 and all(k in d['t'] for k in ('SIGWX', 'RADAR', 'WIND', 'Smart')))
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            check('Escape closes it', pg.locator('dialog.tgdlg[open]').count() == 0)
        pg.screenshot(path=SH + '/weather.png', full_page=True)
        pg.click('[data-t=mp]'); pg.wait_for_timeout(800)
        check('leaving the page gives the map back to the Map page (no weather left on it)', pg.evaluate("()=>{const m=document.querySelector('#mpmap');return !!m&&m.parentElement.id=='mpbody'&&!document.querySelector('img.wxcells')}"))
        pg.click('[data-t=wx]'); pg.wait_for_timeout(1200)
        check('and the page takes it again', pg.locator('#wxbox .leaflet-container').count() == 1 and pg.locator('#wxbox img.wxcells').count() == 1)
        # TAF of the datacard: target (default) or landing airbase
        tx = lambda: pg.evaluate("()=>[...document.querySelectorAll('#wx .wxb')].map(b=>b.textContent).join('|')")
        check('TAF switch: TGT is the default, "TAF TGT" on the page', pg.locator('#wx [data-taf=TGT].on').count() == 1 and 'TAF TGT' in tx() and 'TARGET FORECAST' in tx())
        pg.click('#wx [data-taf=LDG]'); pg.wait_for_timeout(500)
        m = re.search(r'TAF (\w+) ', tx())
        check('LDG: landing forecast named with the ICAO of the airbase', pg.locator('#wx [data-taf=LDG].on').count() == 1 and 'LANDING FORECAST' in tx() and m and m.group(1) != 'TGT' and len(m.group(1)) >= 3)
        check('LDG is kept in the settings', pg.evaluate("()=>__app.ST.CFG.ui.wxTaf") == 'LDG')
        pg.click('#wx [data-fill]'); pg.wait_for_timeout(500)
        check('Fill datacard writes the landing TAF into the ATIS', pg.evaluate("()=>/TAF (?!TGT)\\w+ /.test(__app.F.atis||'')"))
        pg.click('#wx [data-taf=TGT]'); pg.wait_for_timeout(500)
        check('back to TGT', 'TAF TGT' in tx() and pg.evaluate("()=>__app.ST.CFG.ui.wxTaf") == 'TGT')
        # 1.4.0-beta.80: the Vertical profile under the map; the legends: lowest · bar · highest
        pg.click('#wxtabs [data-mode=temp]'); pg.wait_for_timeout(400)
        lg = pg.evaluate("()=>[...document.querySelector('#wxleg .wxlg').children].map(e=>e.tagName+':'+e.textContent)")
        check('the Temperature legend reads −20 · bar · 40 °C %s' % lg, len(lg) == 3 and lg[0] == 'SPAN:−20' and lg[1].startswith('I:') and lg[2].startswith('SPAN:40'))
        pg.click('#wxtabs [data-mode=wind]'); pg.wait_for_timeout(400)
        check('the Wind legend reads 0 · bar · 90 kt', pg.evaluate("()=>[...document.querySelector('#wxleg .wxlg').children].map(e=>e.tagName).join()") == 'SPAN,I,SPAN' and pg.inner_text('#wxleg .wxlg span').strip() == '0')
        pg.click('#wxtabs [data-mode=cond]'); pg.wait_for_timeout(400)
        check('the Vertical profile card under the map: the flight line, the steerpoints, the legend', pg.locator('#wxprof .wxpsvg .wxpfl').count() >= 1 and pg.locator('#wxprof .wxpstn').count() >= 4 and pg.locator('#wxprof .wxpleg span').count() >= 10 and pg.evaluate("()=>document.querySelector('#wxprof').getBoundingClientRect().top>document.querySelector('#wxbox').getBoundingClientRect().bottom"))
        dt = pg.inner_text('#wxprof .wxpday') if pg.locator('#wxprof .wxpday').count() else ''
        check('the day: sunrise, sunset, moonrise, moonset, the Moon %r' % dt, ('Civil dawn' in dt and 'Civil dusk' in dt and 'Moonset' in dt and '%' in dt and 'Sunrise' not in dt) or 'set the date of Day 1' in pg.inner_text('#wxprof'))
        pg.locator('#wxprof .wxpsvg').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        bb = pg.locator('#wxprof .wxpsvg').bounding_box(); pg.mouse.move(bb['x'] + bb['width'] * 0.5, bb['y'] + bb['height'] * 0.6); pg.wait_for_timeout(300)
        rd = pg.inner_text('#wxpread')
        check('the pointer on the profile: a line, the point of the flight, the readout %r' % rd[:90], pg.evaluate("()=>document.querySelector('#wxprof .wxpcur').style.display!='none'") and ' NM · ' in rd and 'Wind' in rd and '°C' in rd)
        check('...the Sun and the Moon where you are (when the date of Day 1 is set)', ('Sun ' in rd and pg.locator('#wxprof .wxpsun circle').count() == 1) or 'set the date of Day 1' in pg.inner_text('#wxprof'))
        check('beta.81: the route coloured by the weather, a triangle on the action points, no condition strip', pg.locator('#wxprof line.wxpfl').count() > 20 and pg.locator('#wxprof .wxptgt').count() >= 1 and 'Route in' not in pg.locator('#wxprof .wxpleg').inner_text())
        check('beta.82: one barb per steerpoint in the air, all the layers under the pointer, the legend in one row', pg.locator('#wxprof .wxpwb').count() >= 2 and pg.locator('#wxprof .wxpwnd path').count() >= 4 and pg.evaluate("()=>{const s=[...document.querySelectorAll('#wxprof .wxpleg span')];return new Set(s.map(e=>Math.round(e.getBoundingClientRect().top))).size==1}"))
        pg.locator('#wxprof').screenshot(path=SH + '/weather-profile.png')
        pg.mouse.move(5, 5); pg.wait_for_timeout(200)
        check('leaving the profile: the readout comes back', 'Move over the profile' in pg.inner_text('#wxpread') and pg.evaluate("()=>document.querySelector('#wxprof .wxpcur').style.display=='none'"))
        check('no page errors', not errs); print(errs[:3])
        check('no BMS folder: the page says that the clouds of the target are over the sea', 'cloud heights MSL' in tx())
        pg.close()
        # 1.5.0-beta.28: the clouds of the forecast of the target are over its ground (they were over the sea). A desktop in memory, a flat theater at 3 490 ft
        desk = FakeDesk('C:\\app'); TD = 'C:\\BMS\\Data\\TerrData\\Korea\\NewTerrain\\'
        desk.put('C:\\app\\config.json', json.dumps({'paths': {'bmsInstall': 'C:\\BMS'}}))
        desk.put(TD + 'Theater.txt', 'Theater name=KTO\r\nTheater size in KM=1024\r\nMap size in pixels=1025\r\nCenter latitude=38.5\r\nCenter longitude=127.5\r\n')
        desk.put(TD + 'HeightMaps\\HeightMap.raw', struct.pack('<h', 3490) * 1025 * 1025)
        pg = br.new_page(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce'); errs = []; dialogs.install(pg); desk.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('http://localhost:8734/app/index.html'); pg.wait_for_timeout(1500)
        pg.evaluate("async(b)=>{await __app.loadCam(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'x.cam'))}", b64('PSI_BEAR_TRAP_26.cam')); pg.wait_for_timeout(800)
        pg.evaluate("async(b)=>{await __app.loadFmap(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'x.fmap'))}", b64('PSI_BEAR_TRAP_26.fmap')); pg.wait_for_timeout(700)
        # the flights with a base over the target between 5 000 and 8 490 ft MSL: CAVOK from the sea, a cloud from the ground
        FL = pg.evaluate("""()=>{const B=[0,1,2,3,4,7,8],H=3600000;return __app.CL.map((x,i)=>{const a=((x.f&&x.f.wps)||[]).find((p,j)=>j>0&&!B.includes(p.act));if(!a||!a.arr)return null;
          const s=__app.wxAt(Math.floor((a.arr-H)/H)*H).at(a.x,a.y);return s.cond>0&&s.cond<3&&s.dens>0&&!s.tcu&&s.fogEnd>=10&&s.cu>5100&&s.cu<8400&&s.cu!==10000?[i,s.cu]:null}).filter(Boolean)}""")
        print('  flights', len(FL)); i, cu = FL[0]; want = '%03d' % ((cu - 3490) // 100)
        F = lambda k: pg.evaluate("k=>__app.F[k]||''", k)
        def pick(n): pg.evaluate("i=>{const s=document.querySelector('#fsel');s.value=i;s.dispatchEvent(new Event('change',{bubbles:true}))}", n); pg.wait_for_timeout(1200)
        ok1 = lambda t: re.search(r'TAF TGT \d{6}Z \d{4}/\d{4} \S+ 9999 (FEW|SCT|BKN|OVC)' + want + r'\b', t)
        pick(i); a1 = F('atis')
        check('the datacard: a base at %d ft MSL over a target at 3 490 ft is %s, not CAVOK (%s)' % (cu, want, a1.split('\n')[-1]), ok1(a1) and ok1(F('__taf')))
        check('...it is no change by hand', not pg.evaluate("async()=>(await import('/app/js/app/selection.js')).hasMan()"))
        D = pg.evaluate("async()=>{const D=await __app.wxPage._cardData();return D.reports.map(r=>r.lab+'|'+r.text)}")
        check('the weather cards say the same', any(x.startswith('TGT  TAF|') and ok1(x) for x in D))
        pg.click('[data-t=wx]'); pg.wait_for_timeout(1500); t = pg.evaluate("()=>[...document.querySelectorAll('#wx .wxb')].map(b=>b.textContent).join('|')")
        check('the Weather page too, with no note on the sea; Fill datacard is dimmed', ok1(t) and 'cloud heights MSL' not in t and pg.locator('#wx [data-fill].nil').count() == 1)
        # a card made at once after the choice of another flight waits for the ground of its target
        if len(FL) > 1:
            j, c2 = FL[-1]; D = pg.evaluate("async i=>{const s=document.querySelector('#fsel');s.value=i;s.dispatchEvent(new Event('change',{bubbles:true}));const D=await __app.wxPage._cardData();return D.reports.map(r=>r.lab+'|'+r.text).join('\\n')}", j)
            check('a card made at once has it already', re.search(r'TGT  TAF\|TAF TGT \S+ \S+ \S+ 9999 (FEW|SCT|BKN|OVC)%03d' % ((c2 - 3490) // 100), D))
        # the target of the Smart mission: its elevation is read there too (it was "--" until the Smart Target card was made)
        pick(i); E = pg.evaluate("async()=>{const t=__app.ST.tgPage;await t.render();const D=await t.smart();return D&&D.key.find(z=>z[0]=='ELEV')[1]}")
        check('the elevation of the target for the Smart mission: %s' % E, E == '3490')
        # each hour of the forecast has the map of that hour, not the one before (BMS goes from one to the other in the 15 min after the hour)
        pg.evaluate("""i=>{const B=[0,1,2,3,4,7,8],H=3600000,f=__app.CL[i].f,a=f.wps.find((p,j)=>j>0&&!B.includes(p.act)),t0=Math.floor((a.arr-H)/H)*H,old=Object.create(__app.WX);
          old.at=(x,y,l)=>({...__app.WX.at(x,y,l),cond:3,dens:13,cu:3600,shower:1});__app.WXS.set(__app.wxKey(t0-H),old);for(let t=t0;t<t0+5*H;t+=H)__app.WXS.set(__app.wxKey(t),__app.WX)}""", i)
        pick(i); check('the forecast starts with the map of its hour, not with the one before: %s' % F('__taf'), F('__taf').startswith('TAF TGT') and 'TS' not in F('__taf') and ' FM' not in F('__taf'))
        pg.evaluate("()=>__app.WXS.clear()"); pick(i)
        # the attack page (1.5.0-beta.30): the weather of the route and the ground under it were read at each step of a slider (300 exchanges with the desktop a
        # step). Now nothing while it moves, one exchange at most when it rests (none when the rows are kept already)
        pick(i); pg.click('[data-t=wp]'); pg.wait_for_timeout(600); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(1500)
        desk.ranges.clear(); n0 = len(desk.reads)
        pg.evaluate("""async()=>{for(let k=0;k<20;k++){const e=document.querySelector('#wp input[data-sl=heading]');e.value=(+e.value+3)%360;e.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))}window.__n=1}""")
        moving = len(desk.ranges); pg.wait_for_timeout(900)
        check('20 steps of a slider: %d exchanges for the ground while it moves, %d when it rests, %d through the file plugin' % (moving, len(desk.ranges) - moving, len(desk.reads) - n0), moving <= 1 and len(desk.ranges) <= 2 and len(desk.reads) == n0)
        check('...the ground is known: the elevation of the points in NAV OFFSETS', '3 490' in pg.evaluate("()=>document.querySelector('#wpr').textContent").replace('\u2009', ' '))
        # what the pilot typed stays
        pick(i); pg.evaluate("()=>__app.setField('atis','MY ATIS')"); pick(FL[-1][0]); pick(i)
        check('an ATIS typed by hand stays', F('atis') == 'MY ATIS')
        # a mission saved before: its card stays as saved, the page says the difference, Fill datacard writes it
        pg.evaluate("()=>{const x=__app.ST;x.OVR.clear();x.MANK.clear();x.CURK=null}"); pick(i)
        m = json.loads(pg.evaluate("async()=>JSON.stringify(await __app.msfBuild())")); old = a1.split('\n')[0] + '\nTAF TGT 010000Z 0100/0104 00000KT CAVOK'
        for q in ('final', 'auto'): m['datacard'][q]['atis'] = old; m['datacard'][q]['__taf'] = old.split('\n')[1]
        pg.evaluate("async t=>{await __app.msfLoad(t)}", json.dumps(m)); pg.wait_for_timeout(1500)
        check('a mission saved before: the card stays as saved', F('atis') == old)
        pick(0 if pg.evaluate("()=>__app.CL.length") == 1 else pg.evaluate("()=>+document.querySelector('#fsel').value"))
        check('...also when its flight is chosen again', F('atis') == old)
        pg.click('[data-t=wx]'); pg.wait_for_timeout(1200)
        check('...Fill datacard is lit on the Weather page', pg.locator('#wx [data-fill].bl').count() == 1)
        pg.click('#wx [data-fill]'); pg.wait_for_timeout(500)
        check('...and writes the new forecast', ok1(F('atis')))
        check('no page errors with the terrain %s' % errs[:2], not errs)
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
