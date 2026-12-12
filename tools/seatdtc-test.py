"""The DTC follows the flight and the seat (1.4.0-beta.55): Link 16 file A (callsign, number, flight lead, STN), IFF, Link 16 channels and radio presets are written when another flight
is chosen on the ATO and when another seat is taken, also with no seat chosen (the leader's values, as the card and the MDC show). A mission of another pilot with its DTC applied keeps that
DTC until a seat is chosen or another flight is opened. The flights are found in the campaign (F-16 flights with 2 aircraft or more), not named. Usage: python3 tools/seatdtc-test.py"""
import subprocess, sys, time, os, base64
from playwright.sync_api import sync_playwright
from fixtures import need

need('tests/fixtures/beartrap/Evil19_2_.ini')
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, R + '/tools')
import dialogs
FX = R + '/tests/fixtures/beartrap/'
PORT = '8846'; URL = 'http://localhost:%s/app/index.html' % PORT
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', PORT, '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
b64 = lambda n: base64.b64encode(open(FX + n, 'rb').read()).decode()
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
SQ = """([uid,cs])=>{const d=__app.sq.db();d.uid=uid;d.cs=cs;d.squads.push({id:'t1',name:'Test',roster:{a:{uid:'a',name:'Chris',callsign:'Evil19',stats:{rk:3}}},owner:'a',leader:'a'});d.cur='t1'}"""
LOAD = "async(a)=>{const f=(s,n)=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],n);await __app[a[0]](f(a[1],a[2]))}"
# the DTC lines that follow the flight and the seat, and what the card shows for the seat
D = """()=>{const g=(s,k)=>(__app.lines.find(l=>l.s==s&&l.k==k)||{}).v;return {cs:g('LINK16','FILE_A_CALLSIGN'),num:g('LINK16','FILE_A_CALLSIGN_NUMBER'),lead:g('LINK16','FILE_A_FLIGHT_LEAD'),
 stn1:g('LINK16','FILE_A_FLIGHT_1_STN'),stn2:g('LINK16','FILE_A_FLIGHT_2_STN'),mc:g('LINK16','FILE_A_MISSION_CHANNEL'),u6:g('Radio','UHF_6'),m3:g('IFF','Mode3A Code'),mdcStn:__app.F.dl0_fl,name:__app.F.cs,seat:{...__app.ST.SEAT}}}"""
try:
    ini = open(FX + 'Evil19_2_.ini', encoding='latin1').read()
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(viewport={'width': 1500, 'height': 1000}); dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate(SQ, ['a', 'Evil19'])
        pg.evaluate("t=>__app.parse(t)", ini); pg.wait_for_timeout(300)
        pg.evaluate(LOAD, ['loadCam', b64('PSI_BEAR_TRAP_26.cam'), 'x.cam']); pg.wait_for_timeout(1500)
        pg.evaluate(LOAD, ['loadL16', b64('PSI_BEAR_TRAP_26.l16.txtpb'), 'x.txtpb']); pg.wait_for_timeout(400)
        pg.evaluate(LOAD, ['loadIFF', b64('PSI_BEAR_TRAP_26.iff'), 'x.iff']); pg.wait_for_timeout(400)
        d0 = pg.evaluate(D)
        # two F-16 flights with 2 aircraft or more, not the flight of the DTC
        idx = pg.evaluate("cs=>{const a=[];__app.CL.forEach((x,i)=>{if(x.f&&x.f.wps&&/F-16.* x[2-4]/.test(x.label)&&x.label.split(' · ')[0]!==cs)a.push(i)});return a}", d0['name'])
        check('two other F-16 flights to choose (%d)' % len(idx), len(idx) >= 2)
        def fl(i):
            pg.evaluate("i=>{document.getElementById('fsel').value=i;__app.apply(i)}", i); pg.wait_for_timeout(900)
            return pg.evaluate(D)
        num = lambda d, s: d['num'][:-1] + str(s)

        # the flight of the DTC, no seat chosen: file A is already its leader, so it stays as it is (a donor set in BMS is kept)
        me = pg.evaluate("cs=>__app.CL.findIndex(x=>x.label.split(' · ')[0]===cs)", d0['name'])
        pg.evaluate("()=>{const l=__app.lines.find(l=>l.s=='LINK16'&&l.k=='FILE_A_DONOR_1_STN');l.v='12345'}")
        d1 = fl(me); donor = pg.evaluate("()=>(__app.lines.find(l=>l.s=='LINK16'&&l.k=='FILE_A_DONOR_1_STN')||{}).v")
        check('the flight of the DTC with no seat chosen: file A stays as BMS made it (donor 1 %s kept, %s %s)' % (donor, d1['cs'], d1['num']), donor == '12345' and (d1['cs'], d1['num']) == (d0['cs'], d0['num']))
        a = fl(idx[0])
        check('no seat chosen, another flight: Link 16 file A is the leader of %s (callsign %s %s, lead %s, STN %s = MDC %s; it was %s %s)' % (a['name'], a['cs'], a['num'], a['lead'], a['stn1'], a['mdcStn'], d0['cs'], d0['num']),
              not a['seat']['set'] and a['lead'] == '1' and a['num'].endswith('1') and a['stn1'] == a['mdcStn'] and (a['cs'], a['stn1']) != (d0['cs'], d0['stn1']))
        check('the radio presets follow the flight (UHF 6 %s -> %s)' % (d0['u6'], a['u6']), a['u6'] and a['u6'] != d0['u6'])
        pg.evaluate("__app.seat.pick(1)"); pg.wait_for_timeout(600); a2 = pg.evaluate(D)
        check('seat 2 taken: number %s, not the lead, the MDC shows the STN of slot 2 (%s = %s)' % (a2['num'], a2['stn2'], a2['mdcStn']), a2['num'] == num(a, 2) and a2['lead'] == '0' and a2['stn2'] == a2['mdcStn'])
        b = fl(idx[1])
        check('another flight with seat 2 kept: Link 16 of %s seat 2 (%s %s, STN %s = MDC %s)' % (b['name'], b['cs'], b['num'], b['stn2'], b['mdcStn']), b['num'].endswith('2') and b['lead'] == '0' and b['stn2'] == b['mdcStn'] and (b['cs'], b['stn1']) != (a2['cs'], a2['stn1']))
        pg.evaluate("__app.seat.pick(1)"); pg.wait_for_timeout(600); b1 = pg.evaluate(D)
        check('seat given up: the leader again (%s, lead %s)' % (b1['num'], b1['lead']), b1['seat']['n'] == -1 and b1['num'] == num(b, 1) and b1['lead'] == '1' and b1['stn1'] == b1['mdcStn'])
        info = pg.evaluate("()=>document.getElementById('seatinfo').textContent")
        check('the line under the card says the DTC uses the leader\'s values', info.startswith('No seat chosen'))

        # a mission of another pilot with its DTC applied, no seat chosen: the DTC stays his until a seat is taken or another flight is opened
        pg.evaluate("i=>{document.getElementById('fsel').value=i;__app.apply(i)}", idx[0]); pg.wait_for_timeout(900)
        pg.evaluate("async()=>{const s=await import('./js/app/seat.js');__app.ST.SEAT.n=-1;__app.ST.SEAT.set=false;[0,1,2,3].forEach(q=>{if(__app.F['fl'+q+'_0'])__app.F['fl'+q+'_0']='Lt. Other'});"
                    "for(const k of ['FILE_A_CALLSIGN_NUMBER','FILE_A_FLIGHT_LEAD']){const l=__app.lines.find(l=>l.s=='LINK16'&&l.k==k);l.v=k=='FILE_A_FLIGHT_LEAD'?'0':l.v.slice(0,-1)+'3'}"
                    "s.seatResolve({}, false, true)}"); pg.wait_for_timeout(500)
        k = pg.evaluate(D)
        check('a mission of another pilot with his DTC: no seat, his Link 16 stays (%s, lead %s)' % (k['num'], k['lead']), k['seat']['ask'] and k['num'].endswith('3') and k['lead'] == '0')
        pg.evaluate("__app.seat.pick(0)"); pg.wait_for_timeout(600); k1 = pg.evaluate(D)
        check('a seat chosen: the DTC is made for it (%s, lead %s)' % (k1['num'], k1['lead']), k1['num'].endswith('1') and k1['lead'] == '1')
        check('no page errors %s' % errs, not errs)
        br.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'FAILURES'); sys.exit(0 if ok else 1)
