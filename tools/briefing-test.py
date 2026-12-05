"""Squadron > Briefing between two browsers of the same squadron (a mock tracker, real WebRTC): the commander opens the room, a wingman joins, the drawings,
the cursor, the pen, the view of the briefer, the kneeboard card and the closing of the room reach the other side. No BMS files. Usage: python3 tools/briefing-test.py"""
import subprocess, sys, time, os, asyncio, threading, json
from playwright.sync_api import sync_playwright
from fixtures import need_module

need_module('websockets')
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE)
PORT, TPORT = 8951, 8955
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
def tracker():
    import websockets
    sw = {}
    async def h(ws):
        mine = []
        try:
            async for raw in ws:
                m = json.loads(raw); ih = m.get('info_hash'); pid = m.get('peer_id'); S = sw.setdefault(ih, {}); S[pid] = ws; mine.append((ih, pid))
                if m.get('to_peer_id'):
                    t = S.get(m['to_peer_id'])
                    if t: await t.send(json.dumps({'action': 'announce', 'info_hash': ih, 'peer_id': pid, 'offer_id': m['offer_id'], 'answer': m['answer']}))
                else:
                    others = [w for k, w in S.items() if k != pid]
                    for i, o in enumerate(m.get('offers') or []):
                        if others: await others[i % len(others)].send(json.dumps({'action': 'announce', 'info_hash': ih, 'peer_id': pid, 'offer_id': o['offer_id'], 'offer': o['offer']}))
                    await ws.send(json.dumps({'action': 'announce', 'info_hash': ih, 'interval': 120, 'complete': 0, 'incomplete': len(S)}))
        finally:
            for ih, pid in mine: sw.get(ih, {}).pop(pid, None)
    async def main():
        async with websockets.serve(h, 'localhost', TPORT): await asyncio.Future()
    threading.Thread(target=lambda: asyncio.run(main()), daemon=True).start()
tracker()

# a weather map made here (40 x 40 cells of 16 km): the condition, wind, temperature... change across it
FAKEWX = """async()=>{const {ST}=await import('/app/js/app/state.js');const X=40,Y=40,cs=16,ALT=[0,3000,6000,9000,12000,18000,24000,30000,40000,50000];
  const cell=(i,j,lv)=>({cond:(i+j)%4,spd:5+i+(lv||0)*3,hdg:(200+j*4)%360,t:20-j*0.6,p:1000+i*0.5,cu:i%3?3000:99999,dens:i%13,size:1,tcu:0,shower:0,fogEnd:5+j,fogZ:500});
  ST.WX={X,Y,cs,cell,at:(x,y)=>cell(Math.floor(x/cs),Math.floor(y/cs),0),wind:(x,y,a)=>({hdg:270,spd:30,alt:a}),profile:()=>ALT.map((a,lv)=>({alt:a,lv,hdg:270,spd:10+lv*5}))}}"""
def start(br, cs):
    ctx = br.new_context(viewport={'width': 1500, 'height': 950}); pg = ctx.new_page(); errs = []
    import dialogs; dialogs.install(pg)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.add_init_script('window.showOpenFilePicker=undefined;window.__swarmTest={trackers:["ws://localhost:%d"],interval:3000}' % TPORT)
    pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(900); pg.click('[data-t=sq]'); pg.wait_for_timeout(300)
    pg.click('#sqtabs [data-tab=me]'); pg.fill('#sqcs', cs); pg.dispatch_event('#sqcs', 'change'); pg.wait_for_timeout(100)
    return pg, errs
def all_panes(pg, on):
    pg.evaluate("on=>{let s=document.getElementById('brtest');if(on&&!s){s=document.createElement('style');s.id='brtest';s.textContent='.sqpane.hide{display:flex!important}';document.head.append(s)}if(!on&&s)s.remove()}", on)
def brief(pg):
    pg.click('#sqtabs [data-tab=brief]'); pg.wait_for_timeout(700)
def mapbox(pg):
    return pg.locator('.brw .brmapw').bounding_box()
def drag(pg, a, b, steps=8):
    m = mapbox(pg); pg.mouse.move(m['x'] + a[0], m['y'] + a[1]); pg.mouse.down(); pg.mouse.move(m['x'] + b[0], m['y'] + b[1], steps=steps); pg.mouse.up(); pg.wait_for_timeout(150)
def R_(pg, js):
    return pg.evaluate('()=>{const r=__app.sq.briefing()._r;return (' + js + ')}')
try:
    with sync_playwright() as p:
        br = p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
        A, ea = start(br, 'Evil'); B, eb = start(br, 'Wing2')
        check('the Squadron page has a Briefing tab between Organization and Missions (ROE / SOP after Members)', A.locator('#sqtabs button').all_text_contents()[:7] == ['Members', 'ROE / SOP', 'Organization', 'Briefing', 'Missions', 'Me', 'Settings'])  # then Add card (ROE / SOP)
        x0 = A.locator('#sqtabs button').first.bounding_box()['x']
        brief(A)
        check('the tabs of the Squadron page do not move when the Briefing widens the page (%.0f -> %.0f)' % (x0, A.locator('#sqtabs button').first.bounding_box()['x']), abs(A.locator('#sqtabs button').first.bounding_box()['x'] - x0) < 2)
        check('without a squadron the room says to join or create one first', 'squadron first' in A.inner_text('.brjoin'))
        check('the Briefing holds the map of the Map page (not editable)', A.locator('.brw .brmap #mpmap').count() == 1 and A.evaluate('()=>__app.mapV.isEdit()') is False)
        check('the page is wide while the Briefing is shown', A.evaluate("()=>document.querySelector('main').classList.contains('wide')"))
        A.click('[data-t=mp]'); A.wait_for_timeout(500)
        check('the Map page takes its map back', A.locator('#mpbody #mpmap').count() == 1 and A.locator('.brw #mpmap').count() == 0)  # (isEdit at home is the choice of the A-G pages: beta.16)
        A.evaluate("()=>__app.sq.briefing().hide()"); A.wait_for_timeout(100)
        check('the Briefing hidden again while the Map is on screen (a change of the squadron) leaves the Map wide', A.evaluate("()=>document.querySelector('main').classList.contains('wide')"))
        A.click('[data-t=sq]'); A.wait_for_timeout(300)
        # the squadron: A creates it, B joins with the invite code
        all_panes(A, True); all_panes(B, True)
        A.evaluate("()=>{document.getElementById('sqnew').value='Red Devils';document.getElementById('sqcreate').click()}"); A.wait_for_timeout(400)
        code = A.locator('#sqinvs .sqi', has_text='Red Devils').locator('[data-code]').input_value()
        B.evaluate("c=>{document.getElementById('sqinvin').value=c;document.getElementById('sqjoinsq').click()}", code); B.wait_for_timeout(600)
        all_panes(A, False); all_panes(B, False)
        for _ in range(40):
            A.wait_for_timeout(1000)
            if A.evaluate('()=>(__app.sq.swarm()?.online()||[]).length') and B.evaluate('()=>(__app.sq.swarm()?.online()||[]).length'): break
        check('the two pilots are connected (%ds)' % (_ + 1), A.evaluate('()=>__app.sq.swarm().online().length') == 1)
        brief(A); brief(B)
        check('the commander may open the room', 'Open the room' in A.inner_text('.brjoin') and 'Commander' in A.inner_text('.brjoin').title() or 'commander' in A.inner_text('.brjoin'))
        check('a wingman can only join it (a leader opens it)', 'Join the room' in B.inner_text('.brjoin') and 'leader' in B.inner_text('.brjoin'))
        A.click('.brjoin [data-a=join]'); A.wait_for_timeout(1800)
        check('the commander is the briefer, with the tools and the room buttons', R_(A, 'r.isBriefer()') and A.is_visible('.brw [data-a=close]') and A.is_visible('.brtools [data-t=clear]') and A.locator('.brw .brlist .bdg.brf').count() == 1)
        B.wait_for_timeout(2500)
        check('the other pilot sees who is briefing before he joins', 'Evil is briefing' in B.inner_text('.brjoin'))
        B.click('.brjoin [data-a=join]'); B.wait_for_timeout(1500)
        check('both are in the room, on both sides', R_(A, 'r.members.size') == 2 and R_(B, 'r.members.size') == 2 and 'Wing2' in A.inner_text('.brw .brlist') and 'Evil' in B.inner_text('.brw .brlist'))
        check('the wingman follows the view of the briefer and has no pen (drawing tools off, ruler for himself)', 'Following' in B.inner_text('.brhdr') and B.locator('.brtools [data-t=pen].dis').count() == 1 and B.locator('.brtools [data-t=ruler].solo').count() == 1 and B.locator('.brtools [data-t=clear].hide').count() == 1)
        # drawing: a pen stroke, a hostile radar track, a ruler
        A.click('.brtools .brcpk'); A.wait_for_timeout(200); A.evaluate("()=>{const w=document.querySelector('.cpop');const i=[...w.querySelectorAll('input')];[18,52,86].forEach((v,n)=>i[n].value=v);i[2].dispatchEvent(new Event('change'))}"); A.keyboard.press('Escape'); A.wait_for_timeout(200)
        A.click('.brtools .tz'); A.click('.brtools .tz')
        check('one Size button: medium, thick, thin', R_(A, 'r.wi') == 0)
        check('the colour picker of the tools adds a sixth swatch, chosen', A.is_visible('.brtools .ccol') and R_(A, 'r.col') == '#123456')
        A.click('.brtools [data-t=pen]'); drag(A, (300, 300), (500, 360), 12)
        A.wait_for_timeout(600)
        check('...the stroke goes to the wingman in that colour', R_(B, '[...r.objs.values()].some(o=>o.col=="#123456")'))
        A.click('.brtools .col[data-c="#f5c842"]')
        A.click('.brtools [data-t=sym]'); A.wait_for_timeout(200)
        check('the symbol palette: the four frames, the units of the map and the control measures', A.locator('.brpal [data-s]').count() == 4 and A.locator('.brpal [data-k]').count() == 24)
        A.click('.brpal [data-s=hostile]'); A.click('.brpal [data-k=trk]')
        drag(A, (600, 200), (660, 240), 5); A.wait_for_timeout(200); A.fill('.bred input[data-f=cs]', 'Bandit'); A.keyboard.press('Enter')
        A.click('.brtools [data-t=ruler]'); drag(A, (200, 500), (450, 420))
        B.wait_for_timeout(800)
        kinds = B.evaluate("()=>__app.sq.briefing().objects().map(o=>o.k).sort().join(',')")
        check('the drawings reach the other pilot (pen, track, ruler): ' + kinds, kinds == 'pen,ruler,trk')
        check('the board has its own canvas in its own pane (not the canvas of the map, whose dashes made the lines dotted)', A.evaluate("()=>{const r=__app.sq.briefing()._r.M.board._renderer;return r._container.parentNode.classList.contains('leaflet-brfP-pane')&&r!==__app.mapV.leaflet._renderer}"))
        check('the canvases of the map have no border in the briefing (a border shrank the picture: blurred letters)', A.evaluate("()=>[...document.querySelectorAll('.brw .brmap canvas')].every(c=>getComputedStyle(c).borderTopWidth=='0px')"))
        check('no bearing marked as true (BMS plans in true)', '°T' not in A.evaluate("()=>document.querySelector('.brw').innerText") and A.locator('.brw .brleg').count() == 0)
        check('the track keeps its name and heading', B.evaluate("()=>{const t=__app.sq.briefing().objects().find(o=>o.k=='trk');return t.cs=='Bandit'&&t.side=='hostile'&&t.hdg>90&&t.hdg<180}"))
        # the cursor of the briefer moves on the screen of the other
        m = mapbox(A); A.mouse.move(m['x'] + 400, m['y'] + 300); A.mouse.move(m['x'] + 420, m['y'] + 310, steps=4); B.wait_for_timeout(600)
        check('the cursor of the briefer is seen, with his name', B.locator('.brcur b', has_text='Evil').count() == 1 and B.locator('.brcur').first.evaluate('e=>e.style.opacity') == '1')
        B.click('.brtools [data-t=curs]'); B.wait_for_timeout(200)
        check('Cursors: pens keeps the cursor of who can draw', B.locator('.brcur').first.evaluate('e=>e.style.visibility') == 'visible')
        B.click('.brtools [data-t=curs]')
        # a pilot without the pen cannot draw (his messages are refused too)
        B.evaluate("()=>{const r=__app.sq.briefing()._r;r.send({t:'add',o:{id:'x1',k:'line',a:[37,127],b:[37.5,127.5],col:'#ffffff',w:3}})}"); A.wait_for_timeout(600)
        check('a drawing sent by a pilot without the pen is not kept', A.evaluate("()=>!__app.sq.briefing().objects().some(o=>o.id=='x1')"))
        # the pen
        A.locator('.brw .brlist .pil', has_text='Wing2').hover(); A.click('.brw .brlist [data-a=give]'); B.wait_for_timeout(900)
        check('the briefer gives the pen: the wingman can draw', R_(B, 'r.can()') and B.locator('.brtools [data-t=pen].dis').count() == 0 and B.locator('.brw .brlist .bdg.pen').count() == 1)
        B.click('.brtools [data-t=text]'); m = mapbox(B); B.mouse.click(m['x'] + 300, m['y'] + 550); B.wait_for_timeout(200); B.keyboard.type('Low ingress'); B.wait_for_timeout(300)
        check('the text being typed is seen live by the briefer', A.evaluate("()=>[...__app.sq.briefing()._r.drafts.values()].some(o=>o.k=='text'&&o.txt=='Low ingress')"))
        B.click('.brtools [data-t=pan]'); A.wait_for_timeout(600)
        check('the text is kept on the board of both', A.evaluate("()=>__app.sq.briefing().objects().some(o=>o.k=='text'&&o.txt=='Low ingress')") and B.evaluate("()=>__app.sq.briefing().objects().some(o=>o.k=='text')"))
        B.click('.brw [data-a=back]'); A.wait_for_timeout(900)
        check('the pen goes back to the briefer', not R_(B, 'r.can()') and R_(A, 'r.room.pens.length') == 0)
        # the view
        A.click('.brtools [data-t=pan]'); A.evaluate("()=>__app.mapV.leaflet.setView([38.6,127.4],9,{animate:false})"); B.wait_for_timeout(1200)
        check('the wingman sees the view of the briefer', abs(B.evaluate('()=>__app.mapV.leaflet.getCenter().lat') - 38.6) < 0.05 and B.evaluate('()=>__app.mapV.leaflet.getZoom()') == 9)
        m = mapbox(B); B.mouse.move(m['x'] + 300, m['y'] + 300); B.mouse.down(); B.mouse.move(m['x'] + 200, m['y'] + 250, steps=5); B.mouse.up(); B.wait_for_timeout(300)
        check('moving the map gives him a free view', 'Free view' in B.inner_text('.brhdr') and 'Back to' in B.inner_text('.brhdr'))
        # the eraser and undo
        A.click('.brtools [data-t=erase]'); n0 = len(A.evaluate("()=>__app.sq.briefing().objects()"))
        A.click('.brtools [data-t=undo]'); A.wait_for_timeout(500)
        check('Undo removes the last drawing of the briefer (the ruler) for both', A.evaluate("()=>!__app.sq.briefing().objects().some(o=>o.k=='ruler')") and B.evaluate("()=>!__app.sq.briefing().objects().some(o=>o.k=='ruler')"))
        # the weather: chosen by the briefer, drawn by everybody from his own weather map (here a map made by the test, the campaign map of both)
        for pg in (A, B): pg.evaluate(FAKEWX)
        check('only the briefer has the Weather button', A.locator('.brtools [data-t=wx]:not(.hide)').count() == 1 and B.locator('.brtools [data-t=wx].hide').count() == 1)
        A.click('.brtools [data-t=wx]'); A.wait_for_timeout(200)
        check('the weather panel: Off and the six filters of the Weather page', A.locator('.brwxp [data-wx]').count() == 7)
        check('the weather buttons all have the same size, Off is red', A.evaluate("()=>{const b=[...document.querySelectorAll('.brwxp [data-wx]')].map(e=>e.getBoundingClientRect());const o=getComputedStyle(document.querySelector('.brwxp [data-wx=off]')).backgroundColor;return b.every(r=>Math.abs(r.width-b[0].width)<1&&Math.abs(r.height-b[0].height)<1)&&o=='rgb(74, 29, 34)'}"))
        A.click('.brwxp [data-wx=wind]'); B.wait_for_timeout(1200)
        check('Wind for everybody: the cells and the barbs on the map of the other pilot, with its label', B.locator('.brw .leaflet-wxP-pane .wxcells').count() == 1 and B.locator('.brw .wxbb').count() > 5 and 'Wind' in B.inner_text('.brwxtag'))
        A.evaluate("()=>{const e=document.querySelector('.brwxop');e.value=40;e.dispatchEvent(new Event('input'))}"); B.wait_for_timeout(900)
        check('the opacity of the briefer reaches the other pilot', B.evaluate("()=>document.querySelector('.brw .leaflet-wxP-pane').style.opacity") == '0.4')
        A.click('.brwxp [data-wx=cond]'); B.wait_for_timeout(900)
        check('another filter: no barbs any more, the label follows', B.locator('.brw .wxbb').count() == 0 and B.locator('.brw .wxcells').count() == 1 and 'Weather' in B.inner_text('.brwxtag'))
        B.evaluate("()=>{const r=__app.sq.briefing()._r;r.send({t:'room',room:{...r.room,v:r.room.v+5,wx:{mode:'temp',op:100,lv:0,ms:null}}})}"); A.wait_for_timeout(800)
        check('a pilot who is not the briefer cannot change the weather', A.evaluate("()=>__app.sq.briefing().room().wx.mode") == 'cond')
        A.click('.brwxp [data-wx=off]'); B.wait_for_timeout(900)
        check('Off also closes the weather panel', A.locator('.brwxp').count() == 0)
        check('Off: the weather goes from both maps', B.locator('.brw .wxcells').count() == 0 and B.locator('.brwxtag').count() == 0 and A.locator('.brw .wxcells').count() == 0)
        # the kneeboard card: the frame of the map, in the briefing
        A.click('.brw [data-a=card]'); A.wait_for_timeout(400)
        check('Save a kneeboard card opens the frame of the map over the briefing map', A.is_visible('.brw #mpfr #mpcap') and A.locator('.brw .brmapw.shoting, .brw .brmap.shoting').count() >= 1)
        A.click('#mpcap')
        for _ in range(20):
            A.wait_for_timeout(500)
            if A.locator('.brw #mpfr #mpcap').count() == 0 or not A.is_visible('.brw #mpfr #mpcap'): break
        check('the card goes to the kneeboard: the frame closes and the briefing map says so', (A.locator('.brw #mpfr').count() == 0 or not A.is_visible('.brw #mpfr #mpcap')) and A.locator('.brw .brtoast', has_text='kneeboard').count() == 1)
        # the flight of the room (1.4.0-beta.59): the briefer's flight goes to every pilot; leaving the room brings one's own back (campaign EvilIron of the user)
        CAMF = R + '/tests/fixtures/eviliron/EvilIron.cam'
        if os.path.exists(CAMF):
            import base64
            cam = base64.b64encode(open(CAMF, 'rb').read()).decode()
            LD = "async(b)=>{const f=new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'EvilIron.cam');await __app.loadCam(f)}"
            SEL = "n=>{const i=__app.CL.findIndex(x=>x.label.startsWith(n));document.getElementById('fsel').value=i;__app.apply(i);return i}"
            CUR = "()=>(__app.CL[+document.getElementById('fsel').value]||{}).label||''"
            B.click('.brw [data-a=leave]'); B.wait_for_timeout(200); B.click('.brmodal [data-a=ok]'); B.wait_for_timeout(500)
            A.evaluate(LD, cam); B.evaluate(LD, cam); A.wait_for_timeout(2500)
            B.evaluate(SEL, 'Lancer 3'); B.evaluate("()=>{const c=document.createElement('canvas');c.width=c.height=8;c.dataset.t='mine';__app.ST.MAPSHOT=c}")
            A.evaluate(SEL, 'Hammer 5'); A.wait_for_timeout(600)
            B.click('.brjoin [data-a=join]'); B.wait_for_timeout(2500)
            SHOT = "()=>__app.ST.MAPSHOT&&__app.ST.MAPSHOT.dataset.t"
            SELLAB = "()=>{const d=[...document.querySelectorAll('.flb.clk:not(.m) b')].find(b=>b.offsetParent);return d?d.innerText:''}"
            # beta.62: the flight shown by the room; nothing is selected
            check('a pilot who joins keeps his flight and its datacard map picture (%s)' % B.evaluate(CUR)[:30], B.evaluate(CUR).startswith('Lancer 3') and B.evaluate(SHOT) == 'mine')
            LAB = lambda pg, cs: pg.locator('.brw .leaflet-marker-icon', has_text=cs).first.locator('div[data-lb]').first
            A.click('.brtools [data-t=sel]'); A.wait_for_timeout(200)
            LAB(A, 'SPADE6').click(); A.wait_for_timeout(1500)
            check('the briefer clicks a flight of the package: every map of the room draws it as the selected flight (%s / %s)' % (A.evaluate(SELLAB), B.evaluate(SELLAB)), A.evaluate(SELLAB) == 'SPADE6' and B.evaluate(SELLAB) == 'SPADE6')
            check('...nothing is selected: the briefer keeps Hammer 5, the pilot Lancer 3 with its picture', A.evaluate(CUR).startswith('Hammer 5') and B.evaluate(CUR).startswith('Lancer 3') and B.evaluate(SHOT) == 'mine')
            check('...the selected flight is drawn as a flight of the package', A.locator('.brw .flb.m', has_text='HAMMER5').count() == 1 and B.locator('.brw .flb.m', has_text='LANCER3').count() == 1)
            lb = LAB(B, 'RUMBLE4')
            if lb.count():
                lb.click(force=True); B.wait_for_timeout(900)  # the big label of the flight shown may lie over it: any label does nothing
                check('a pilot without the pen cannot show a flight (a click on a label does nothing)', A.evaluate(SELLAB) == 'SPADE6' and B.evaluate(SELLAB) == 'SPADE6' and B.evaluate(CUR).startswith('Lancer 3'))
            B.click('[data-t=mp]'); B.wait_for_timeout(800)
            check('...on the Map page the pilot has his map as it is (%s)' % B.evaluate(SELLAB), B.evaluate(SELLAB) == 'LANCER3')
            B.click('[data-t=sq]'); B.wait_for_timeout(1500)
            check('...back in the room the flight shown again (%s)' % B.evaluate(SELLAB), B.evaluate(SELLAB) == 'SPADE6')
            LAB(A, 'SPADE6').click(); A.wait_for_timeout(1500)
            check('a click on the flight shown: the selected flights again (%s / %s)' % (A.evaluate(SELLAB), B.evaluate(SELLAB)), A.evaluate(SELLAB) == 'HAMMER5' and B.evaluate(SELLAB) == 'LANCER3')
            LAB(A, 'RUMBLE4').dispatch_event('click'); A.wait_for_timeout(1200)  # (labels may overlap; the real click is checked above)
            check('...another flight shown (%s / %s)' % (A.evaluate(SELLAB), B.evaluate(SELLAB)), A.evaluate(SELLAB) == 'RUMBLE4' and B.evaluate(SELLAB) == 'RUMBLE4')
            A.evaluate(SEL, 'Lancer 3'); A.wait_for_timeout(1500)
            check('the briefer selects another flight in the ATO: the flight shown goes off (%s / %s)' % (A.evaluate(SELLAB), B.evaluate(SELLAB)), A.evaluate(SELLAB) == 'LANCER3' and B.evaluate(SELLAB) == 'LANCER3')
            # the colours of the briefer's flights reach the room, not the other pages
            KEY = "n=>{const x=__app.CL.find(z=>z.label.startsWith(n));return x.f.id.n+':'+x.f.id.c}"
            ks = A.evaluate(KEY, 'Spade 6')
            A.evaluate("k=>{const s=__app.mapV.style();s.col[k]='FF00AA';__app.mapV.setStyle(s);window.dispatchEvent(new Event('bms:mapstyle'))}", ks); B.wait_for_timeout(1500)
            COLB = "()=>{const d=[...document.querySelectorAll('.flb.m div[data-k]')].find(x=>x.innerText.includes('SPADE6')&&x.offsetParent);return d?d.getAttribute('style'):''}"
            check('the briefer gives a flight a colour: the pilots in the room see it (%s)' % B.evaluate(COLB), 'FF00AA' in B.evaluate(COLB).upper() and 'FF00AA' not in json.dumps(B.evaluate("()=>__app.mapV.colours()")))
            # a pilot with the pen asks the briefer: the flight shown and the colours
            A.locator('.brw .brlist .pil', has_text='Wing2').hover(); A.click('.brw .brlist [data-a=give]'); B.wait_for_timeout(900)
            LAB(B, 'SPADE6').dispatch_event('click'); B.wait_for_timeout(1500)
            check('a pilot with the pen clicks a flight: the briefer shows it to the room (%s / %s)' % (A.evaluate(SELLAB), B.evaluate(SELLAB)), A.evaluate(SELLAB) == 'SPADE6' and B.evaluate(SELLAB) == 'SPADE6')
            B.evaluate("k=>__app.sq.briefing()._r.toBriefer({t:'pcol',id:k,h:'00FF00'})", ks); B.wait_for_timeout(1500)
            check('...he changes a colour: it goes to the briefer and to the room', A.evaluate("k=>__app.mapV.colours()[k]", ks) == '00FF00')
            LAB(B, 'SPADE6').dispatch_event('click'); B.wait_for_timeout(1500)
            check('...he clicks the flight shown: the selected flights again (%s / %s)' % (A.evaluate(SELLAB), B.evaluate(SELLAB)), A.evaluate(SELLAB) == 'LANCER3' and B.evaluate(SELLAB) == 'LANCER3')
            B.click('.brw [data-a=back]'); A.wait_for_timeout(900)
            B.click('.brw [data-a=legend]'); B.wait_for_timeout(600)
            lt = B.evaluate("()=>__app.mapV.legendText()")
            check('Legend in the room: the legend on the map, with the flight of the room %r' % lt[:60], 'SELECTED FLIGHT' in lt.upper() and B.locator('.brw #mpleg.lent').count() == 1)
            check('...out of the pictures of the map (ignored by the shots)', B.evaluate("()=>getComputedStyle(document.getElementById('mpleg')).bottom") == '10px')
            B.click('.brw [data-a=leave]'); B.wait_for_timeout(200); B.click('.brmodal [data-a=ok]'); B.wait_for_timeout(800)
            check('leaving the room: his flight, its picture and his own colours (%s)' % B.evaluate(CUR)[:30], B.evaluate(CUR).startswith('Lancer 3') and B.evaluate(SHOT) == 'mine' and 'FF00AA' not in B.evaluate(COLB).upper())
            check('...and the legend goes off', B.evaluate("()=>__app.mapV.legendText()") == '')
            # a received mission: only its own flight can be selected; the flight shown is drawn all the same
            B.evaluate(SEL, 'Lancer 3'); B.evaluate("k=>{__app.ST.MSFLOCK={C:__app.ST.C,key:k}}", A.evaluate(KEY, 'Lancer 3'))
            B.click('.brjoin [data-a=join]'); B.wait_for_timeout(1500)
            A.click('.brtools [data-t=sel]'); A.wait_for_timeout(200)
            LAB(A, 'SPADE6').click(); B.wait_for_timeout(1500)
            check('a received mission shows the flight shown too, without an error (%s)' % B.evaluate(SELLAB), B.evaluate(SELLAB) == 'SPADE6' and B.evaluate(CUR).startswith('Lancer 3'))
            NOTE = "()=>{const n=document.querySelector('.brw .brnt');return n?n.className+' | '+n.innerText:''}"
            check('...a flight of its package: no note (%s)' % B.evaluate(NOTE), B.evaluate(NOTE) == '')
            LAB(A, 'SPADE6').click(); B.wait_for_timeout(1200)
            # beta.63: notes of a received mission (its package and support; the flights near its route came only with it)
            out = A.evaluate("()=>{const p=__app.CL.find(z=>z.label.startsWith('Lancer 3')).f.pkg;const x=__app.CL.find(z=>z.f.pkg&&(z.f.pkg.n!==p.n||z.f.pkg.c!==p.c)&&z.f.wps&&z.f.wps.length>1);return x.label.split(' · ')[0]}")
            A.evaluate(SEL, out); A.wait_for_timeout(1500)
            check('the briefer selects a flight outside the mission in the ATO: a red note for the pilot (%s)' % B.evaluate(NOTE), ' r' in B.evaluate(NOTE).split('|')[0] and 'outside your mission' in B.evaluate(NOTE))
            A.evaluate(SEL, 'Lancer 3'); A.wait_for_timeout(1500)
            check('...back on a flight of the mission: no note', B.evaluate(NOTE) == '')
            A.evaluate("([k,cs])=>__app.sq.briefing()._r.setRoom({view:{k,cs}})", [A.evaluate(KEY, out), out]); B.wait_for_timeout(1500)
            check('the briefer shows a flight outside the mission (it came with it): a yellow note, the flight drawn (%s)' % B.evaluate(NOTE), ' y' in B.evaluate(NOTE).split('|')[0] and B.evaluate(SELLAB) != 'LANCER3')
            A.evaluate("()=>__app.sq.briefing()._r.setRoom({view:null})"); B.wait_for_timeout(1200)
            B.evaluate("()=>{__app.ST.MSFLOCK=null}")
            # beta.63: the filters of the briefer, with "Everyone follows my view" on, only in the room
            FL = "()=>__app.mapV.filters().rc"
            b0 = B.evaluate(FL)
            A.evaluate("()=>{const c=[...document.querySelectorAll('input[data-k=rc]')][0];c.click()}"); B.wait_for_timeout(1500)
            check('the briefer changes a filter on the Map page: the pilots in the room get it (%s -> %s)' % (b0, B.evaluate(FL)), B.evaluate(FL) == A.evaluate(FL) and B.evaluate(FL) != b0)
            B.click('[data-t=mp]'); B.wait_for_timeout(800)
            check('...on the Map page the pilot has his own filters', B.evaluate(FL) == b0)
            B.click('[data-t=sq]'); B.wait_for_timeout(1500)
            check('...back in the room the filters of the briefer', B.evaluate(FL) == A.evaluate(FL))
            A.evaluate("()=>{const c=[...document.querySelectorAll('input[data-k=rc]')][0];c.click()}"); B.wait_for_timeout(1200)
            # beta.63: the colour of the selected flight with Select (the window takes the clicks, a click outside closes it)
            A.click('.brtools [data-t=sel]'); A.wait_for_timeout(200)
            LAB(A, 'LANCER3').click(); A.wait_for_timeout(600)
            ok1 = A.locator('.brw .leaflet-popup .dtp').count() == 1
            if ok1:
                A.locator('.brw .leaflet-popup [data-a=col]').click(); A.wait_for_timeout(300)
            check('Select: a click on the label of the selected flight opens its colour, and the window takes the clicks', ok1 and A.locator('.brw .leaflet-popup [data-a=colpk]:not([hidden])').count() == 1)
            m = mapbox(A); A.mouse.click(m['x'] + 40, m['y'] + m['height'] - 60); A.wait_for_timeout(500)
            check('...a click outside closes it', A.locator('.brw .leaflet-popup').count() == 0)
        # clear (with its question) and closing
        A.click('.brtools [data-t=clear]'); A.wait_for_timeout(200)
        check('Clear the board asks first', A.is_visible('.brmodal') and 'Clear the board for everyone' in A.inner_text('.brmodal'))
        A.click('.brmodal [data-a=ok]'); B.wait_for_timeout(700)
        check('the board is empty for both', A.evaluate("()=>__app.sq.briefing().objects().length") == 0 and B.evaluate("()=>__app.sq.briefing().objects().length") == 0)
        B.click('.brw [data-a=leave]'); B.wait_for_timeout(200)
        check('Leave the room asks first', 'Leave the room?' in B.inner_text('.brmodal')); B.click('.brmodal [data-a=no]')
        A.click('.brw [data-a=close]'); A.wait_for_timeout(200)
        check('Close the room asks first and says how many pilots leave', 'All the 2 pilots' in A.inner_text('.brmodal'))
        A.click('.brmodal [data-a=ok]'); B.wait_for_timeout(1000)
        check('the room is closed for the other pilot, who is told by whom', not R_(B, '!!r.me') and 'Evil closed the room' in B.inner_text('.brjoin'))
        B.click('[data-t=mp]'); B.wait_for_timeout(400)
        check('leaving the page gives the map back to the Map page', B.locator('#mpbody #mpmap').count() == 1)
        B.evaluate(FAKEWX); B.click('[data-t=wx]'); B.wait_for_timeout(1200)
        check('the Weather page still draws its map with the shared drawing (wxlayer.js)', B.locator('#wxbox .wxcells').count() == 1 and B.locator('#wxleg').count() == 1)
        check('no page errors %s %s' % (ea[:3], eb[:3]), not ea and not eb)
        br.close()
finally:
    srv.terminate()
sys.exit(0 if ok else 1)
