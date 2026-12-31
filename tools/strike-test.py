"""A-G > Strike (1.5.0-beta.63) in the browser: the aim list (runway sections first, then the taxiways), the automatic weapon settings shared with
Pop-up, HADB and TOSS, the direct hits of each section, the checks, the orange tab of another mission, the page for a loadout with no high drag bomb,
Apply to the DTC (the bomb profile only). Made-up steerpoints and a made-up airbase, no BMS file.
Usage: python3 tools/strike-test.py [screenshot_dir]"""
import os, re, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8985
shots = sys.argv[1] if len(sys.argv) > 1 else None
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
FT = 3280.84
pt = lambda x, y: '%.6f, %.6f, 0.000000' % (y * FT, x * FT)
AGB = ['Profile1_C1_AD1=400', 'Profile1_C1_AD2=600', 'Profile1_C2_AD=150', 'Profile1_C2_BA=500', 'Profile1_Fuze=0', 'Profile1_Submode=8',
       'Profile1_Release_Pulse=0', 'Profile1_Release_Spacing=0', 'Profile1_SGL/PAIR=0']
# an SA-6 (PPT 56, ring 2 NM) 2 NM west of the airbase, under the run-in from 09
SAM = 'ppt_0=%.6f, %.6f, 0.000000, %.6f, sa6' % (500 * FT, (500 - 3.7) * FT, 2 * 6076.12)
NAV = ['Modesel=vip', 'VRP=1,0,0,0', 'VRPPUP=1,90,5000,0', 'VIP=1,0,0,0', 'VIPPUP=0,0,0,0', 'OA1-1=0,0,0', 'OA2-1=0,0,0']
INI = '\r\n'.join(['[STPT]'] + ['target_%d=%s, 0' % (i, pt(500 + i * 10, 500 + i * 10)) for i in range(3)] + [SAM] +
                  ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(1, 15)] + ['[FCC_AGB]'] + AGB + ['[NAV OFFSETS]'] + NAV + [''])
# a made-up airbase at the steerpoint (x, y km): a runway 8 200 x 150 ft east-west in 4 sections (THR 09, Section, Section, THR 27), a taxiway
# parallel 600 ft north whose feature takes no damage (as "Taxiways" in BMS 4.38)
AIR = """async (x, y) => {
  const K = 3280.84, k = f => f / K, DAM = {1: 50, 2: 30, 3: 200};
  const sec = (name, e) => ({name, hp: 500, dam: DAM, x: x + k(e), y, h: 0, st: 0, value: 25});
  return {
    name: 'Test AB', id: 4242, c: [x, y],
    air: {
      rwy: [{c: [[x + k(-4100), y + k(-75)], [x + k(4100), y + k(-75)], [x + k(4100), y + k(75)], [x + k(-4100), y + k(75)]],
             ends: [{n: 9, dir: 90}, {n: 27, dir: 270}]}],
      taxi: [[[x + k(-3000), y + k(600)], [x, y + k(600)], [x + k(3000), y + k(600)]]],
      park: [],
    },
    feats: [sec('Runway THR 09', -3075), sec('Runway Section', -1025), sec('Runway Section', 1025), sec('Runway THR 27', 3075),
            {name: 'Taxiways', hp: 300, dam: {1: 0, 2: 0, 3: 0}, x, y: y + k(600), h: 0, st: 0, value: 0},
            {name: 'Control Tower', hp: 300, dam: DAM, x: x + k(500), y: y + k(1500), h: 0, st: 0, value: 10}],
    around: [], wood: [],
  };
}"""
TABLE = "()=>[{name:'BLU-107/B',str:434,dt:3},{name:'Mk-82 SE',str:333,dt:2},{name:'Mk-84',str:465,dt:2}]"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce'); errs = []
        dialogs.install(pg); pg.on('dialog', lambda d: d.accept())
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.click('[data-t=wp]'); pg.wait_for_timeout(300)
        pg.evaluate("([air, tab])=>__app.wpPage._test({loadout:()=>[{name:'BLU-107/B',n:12}],loadKnown:()=>true,misFit:()=>true,bombTable:eval(tab),rwyAt:eval('('+air+')')})", [AIR, TABLE])
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',tgt:'r:1',strike:{aim:1,angle:0,fromB:false,releaseAltitude:500,releaseSpeed:520,akey:''}})"); pg.wait_for_timeout(900)
        sk = lambda: pg.evaluate("()=>__app.wpPage._sk()")
        tabs = pg.locator('#wp [data-mode]').evaluate_all("l=>l.map(b=>b.dataset.mode)")
        check('the Strike tab comes before Target', 'strike' in tabs and tabs.index('strike') == tabs.index('tgt') - 1)
        s = sk()
        check('aim list: the runway sections first, then the taxiway', s.get('aims') == ['THR 09', 'Section 1', 'Section 2', 'THR 27', 'Taxiway 1'])
        check('the aim is Section 1, the run along the runway from 09 (090)', s['aim'] == 'Section 1' and abs(s['hdg'] - 90) < 0.01)
        AD = round(min(0.8, max(0.1, round(s['fallT'] * 0.1 / 0.05) * 0.05)), 2)
        check('automatic weapon settings: 12 pulses, 170 ft (2 050 / 12), AD 10 %% of the fall (%.2f s)' % AD, s['st']['ripplePulses'] == 12 and s['st']['stickSpacing'] == 170 and abs(s['fz']['ad1'] - AD) < 1e-9 and abs(s['fz']['ad2'] - AD) < 1e-9)
        check('looking changes nothing: the settings are shown, not kept, Pop-up keeps its stick', not s['kept'] and s['pop']['sp'] != 170)
        pg.click('[data-skrun="0"]'); pg.wait_for_timeout(500)
        s = sk()
        check('after an action of the pilot they are kept, and the same stick goes to Pop-up and TOSS', s['kept'] and s['pop']['p'] == 12 and s['pop']['sp'] == 170 and s['pop']['toss'] == 170)
        check('the Weapon settings card shows them', pg.input_value('input[data-num=ripplePulses]') == '12' and pg.input_value('input[data-sl=stickSpacing]') == '170' and '%.2f s' % AD in pg.inner_text('[data-fzem=c1ad1]'))
        check('12 bombs on Section 1, 1 needed (BLU-107: 434 x 200 %)', s['hits'] == [{'k': 1, 'label': 'Section 1', 'n': 12, 'need': 1, 'immune': False}] and s['off'] == 0)
        txt = pg.inner_text('#wpr')
        check('results: the section, its hits, the DTC lines', 'Section 1' in txt and '12 bombs (1 needed)' in txt and '12 pulses · single' in txt and 'Impact spacing' in txt)
        check('the BLU-107 inside the TO: no red line, no Estimated line (beta.77)', not any(c[1] for c in s['checks']) and not any('Estimated' in c[0] for c in s['checks']))
        pg.wait_for_timeout(800)
        check('the map is on the page with the legend of the path', pg.locator('#wp #wph .leaflet-container').count() == 1 and 'run-in and release' in pg.inner_text('#wp [data-skleg]'))
        s = sk()
        check('beta.64: the SA-6 ring on the run-in at 500 ft, under its floor (550 ft): amber', any('sa6' in c[0] and 'ingress' in c[0] and 'lowest' in c[0] and not c[1] for c in s['checks']))
        check('beta.79: the target 1 025 ft from STPT 1: no line (user)', not any('from STPT 1' in c[0] for c in s['checks']))
        check('beta.64: NAV OFFSETS of the attack: VRP, OA1, OA2', all(k in pg.inner_text('#wpr') for k in ('TGT → VRP', 'OA1 · STPT 1', 'OA2 · STPT 1')))
        # beta.69: the map head of Pop-up, the centre column in view, the run-in and egress on the runway pattern, the units, the drags
        check('beta.69: the map has the controls of the Horizontal envelope', all(pg.locator('#wp #wpmc ' + q).count() == 1 for q in ('[data-edit]', '[data-fit]', '[data-planonly]', 'input[data-mop]')) and pg.locator('#wp #wpmc [data-set=mapon]').count() == 2 and pg.locator('#wp #wpmc [data-set=objon]').count() == 2)
        check('beta.69: the centre column stays in view (sticky)', pg.locator('#wp .wpc.wstick').count() == 1 and pg.evaluate("()=>getComputedStyle(document.querySelector('#wp .wpc.wstick')).position") == 'sticky')
        check('beta.69: run-in and egress in the key of the runway pattern', all(k in pg.inner_text('#wp [data-skleg2]') for k in ('run-in', 'egress')))
        check('beta.69: arrows for the run-in and the egress on the map', pg.locator('#wp #wph .skarw').count() >= 2)
        pg.evaluate("()=>__app.wpPage._test({threats:()=>({sams:[],units:[{name:'12th Inf Bn',glyph:'inf',x:500.3,y:499.8},{name:'Far Bn',glyph:'inf',x:520,y:520}]})})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike'})"); pg.wait_for_timeout(500)
        check('beta.69: the enemy unit near the runway is on the runway pattern, the far one is not', sk()['units'] == ['12th Inf Bn'] and 'enemy unit' in pg.inner_text('#wp [data-skleg2]'))
        # the Aim slider across runway and taxiway: the same element all the way (the panel is not built again under the pointer)
        pg.locator('input[data-sk=aim]').evaluate("e=>{e.__keep=1}")
        for v in (2, 4, 1):
            pg.locator('input[data-sk=aim]').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}", v); pg.wait_for_timeout(300)
        check('beta.69: the Aim slider stays the same element from the runway to the taxiway and back', pg.locator('input[data-sk=aim]').evaluate("e=>e.__keep===1") and sk()['aim'] == 'Section 1')
        pg.locator('input[data-sk=aim]').evaluate("(e)=>{e.value=4;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(300)
        check('beta.69: on the taxiway, Run from shows End A and End B', pg.inner_text('#wp [data-skrun="0"]') == 'End A')
        pg.locator('input[data-sk=aim]').evaluate("(e)=>{e.value=1;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(300)
        check('beta.69: back on the runway, Run from shows RWY 09', pg.inner_text('#wp [data-skrun="0"]') == 'RWY 09')
        # Edit points: the VRP and OA2 can be dragged; dropped, the run and the egress follow
        pg.click('#wp [data-edit]'); pg.wait_for_timeout(400)
        check('beta.69: Edit points on: the VRP and OA2 are draggable on the map', pg.locator('#wp #wph .leaflet-marker-draggable').count() >= 2)
        pg.click('#wp [data-edit]'); pg.wait_for_timeout(300)
        X, Y = 500 * FT, 500 * FT
        pg.evaluate("q=>__app.wpPage._skDrag('vrp',q)", {'n': Y - 30000, 'e': X - 30000}); pg.wait_for_timeout(500)
        s = sk()
        check('beta.69: the VRP dropped to the south-west: heading 045 (Run from 09, -45°), run-in about 6.5 nm', abs(s['hdg'] - 45) < 2 and -46 <= s['st']['angle'] <= -44 and not s['st']['fromB'] and 6 <= s['runIn'] / 6076.12 <= 7)
        pg.evaluate("q=>__app.wpPage._skDrag('oa2',q)", {'n': Y + 60000, 'e': X + 5000}); pg.wait_for_timeout(500)
        s = sk()
        check('beta.69: OA2 dropped to the north: egress heading set, range about 10 nm', s['eg']['turn'] == 'set' and (s['eg']['hdg'] < 20 or s['eg']['hdg'] > 340) and 8 <= s['eg']['range'] / 6076.12 <= 11)
        if shots: pg.screenshot(path=shots + '/strike-b69.png', full_page=True)
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',ref:'vrp',strike:{aim:1,angle:0,fromB:false,releaseAltitude:500,releaseSpeed:520,egressTurn:'auto',egressRange:18000,runIn:30380,akey:''}})"); pg.wait_for_timeout(600)
        check('the runway pattern is drawn (the Target picture under it)', pg.locator('#wp canvas.skcv').count() == 1 and pg.evaluate("()=>{const c=document.querySelector('#wp canvas.skcv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4000)if(d[i]!=11||d[i+1]!=16)n++;return n>200}"))
        if shots: pg.screenshot(path=shots + '/strike-blu107.png', full_page=True)
        # a hand change of the spacing stays; a move of the profile makes it again
        pg.locator('input[data-sl=stickSpacing]').evaluate("e=>{e.value=300;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(400)
        check('a spacing set by hand stays', sk()['st']['stickSpacing'] == 300)
        pg.locator('input[data-sk=angle]').evaluate("e=>{e.value=30;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        s = sk()
        check('the Attack angle sets the spacing again: 30° inside the width (the rack floor, 60 ft)', s['st']['angle'] == 30 and s['st']['stickSpacing'] == 60 and pg.input_value('input[data-sl=stickSpacing]') == '60')
        check('beta.78: at 30° no line about the stick (user): the hits per section say it', not any('does not cover' in c[0] for c in s['checks']))
        # the taxiway: no damage in BMS
        pg.locator('input[data-sk=angle]').evaluate("e=>{e.value=0;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(300)
        pg.locator('input[data-sk=aim]').evaluate("e=>{e.value=4;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        s = sk()
        check('the aim slider snaps to the taxiway', s['aim'] == 'Taxiway 1' and pg.inner_text('[data-skem=aim]') == 'Taxiway 1')
        check('the taxiway takes no damage: an amber line and the results say so', any('no damage' in c[0] for c in s['checks']) and 'no damage in BMS' in pg.inner_text('#wpr'))
        pg.click('[data-skrun="1"]'); pg.wait_for_timeout(400)
        check('Run from the other end: heading 270', abs(sk()['hdg'] - 270) < 0.01)
        # a Snakeye: 6 hits a section, the fragments of the 500 lb class
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'Mk-82 SE',n:6}]})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',bomb:'auto',strike:{aim:2,angle:0,fromB:false,releaseAltitude:500,releaseSpeed:520,akey:''}})"); pg.wait_for_timeout(800)
        s = sk()
        check('Mk-82 SE: 6 on Section 2, 6 direct hits needed (333 x 30 %)', s['hits'] and s['hits'][0]['label'] == 'Section 2' and s['hits'][0]['n'] == 6 and s['hits'][0]['need'] == 6)
        check('Mk-82 SE: the fragments of the 500 lb class are checked', s['fragMra'] is not None and 'fragments clear' in pg.inner_text('#wpr').lower())
        pg.locator('input[data-sl=releaseAltitude]').evaluate("e=>{e.value=1000;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        check('at 1 000 ft the SA-6 ring on the run-in is red', any('sa6' in c[0] and c[1] for c in sk()['checks']))
        pg.locator('input[data-sl=releaseAltitude]').evaluate("e=>{e.value=200;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        s = sk()
        check('Mk-82 SE at 200 ft: the fragments line is red when it is under the class altitude', (s['fragMra'] or 0) <= 200 or any('fragments' in c[0] and c[1] for c in s['checks']))
        if shots: pg.screenshot(path=shots + '/strike-mk82se.png', full_page=True)
        # another mission: the tab and the card orange
        pg.evaluate("()=>__app.wpPage._test({misFit:k=>k!='strike'})"); pg.wait_for_timeout(500)
        tw = pg.evaluate("()=>{const b=document.querySelector('#wp [data-mode=strike]');return [b.classList.contains('warn'),b.title]}")
        check('another mission: the Strike tab is orange with its reason', tw[0] and tw[1] == 'The flight is not a Strike flight.')
        # no high drag bomb: the page points to the attack pages
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'Mk-84',n:2}],misFit:()=>true})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',bomb:'auto'})"); pg.wait_for_timeout(600)
        check('no high drag bomb: the orange page points to Pop-up, HADB and TOSS', sk().get('none') and pg.locator('#wp .wcard.wlow').count() == 1 and 'Use Pop-up, HADB or TOSS' in pg.inner_text('#wp .wcard.wlow') and pg.locator('#wp .wpl').count() == 0)
        tw = pg.evaluate("()=>{const b=document.querySelector('#wp [data-mode=strike]');return [b.classList.contains('warn'),b.title]}")
        check('no high drag bomb: the Strike tab is orange', tw[0] and tw[1] == 'No high drag bomb in the loadout.')
        if shots: pg.screenshot(path=shots + '/strike-nohd.png')
        # no runway at the steerpoint: the orange page keeps the Target STPT list
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'BLU-107/B',n:12}],rwyAt:async()=>({name:'Kuum-Ni Airbase',id:77,c:[0,0],air:{rwy:[],taxi:[],park:[]},feats:[],around:[],wood:[]})})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',tgt:'r:2'})"); pg.wait_for_timeout(800)
        check('no runway: the orange page says so and keeps the Target STPT list', 'Kuum-Ni Airbase has no runway' in pg.inner_text('#wp .wcard.wlow') and pg.locator('#wp .wcard.wlow select[data-pick=tgt]').count() == 1)
        pg.evaluate("([air])=>__app.wpPage._test({rwyAt:eval('('+air+')')})", [AIR])
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',tgt:'r:1'})"); pg.wait_for_timeout(800)
        # Apply: the bomb profile, no NAV OFFSETS
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'BLU-107/B',n:12}]})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',bomb:'auto',ref:'vrp',strike:{aim:1,angle:0,fromB:false,releaseAltitude:500,releaseSpeed:520,akey:''}})"); pg.wait_for_timeout(800)
        check('Apply is on while the DTC does not hold the stick', 'nil' not in (pg.get_attribute('#wpapply', 'class') or '').split())
        pg.click('#wpapply'); pg.wait_for_timeout(800)
        ln = lambda k: pg.evaluate("k=>{const l=__app.lines.find(l=>l.k==k);return l?l.v:null}", k)
        a100 = str(round(AD * 100))
        check('Apply writes the bomb profile: 12 pulses (11), 170 ft, the arming delays', ln('Profile1_Release_Pulse') == '11' and ln('Profile1_Release_Spacing') == '170' and ln('Profile1_C1_AD1') == a100 and ln('Profile1_C1_AD2') == a100)
        vrp, oa1, oa2 = ln('VRP').split(','), ln('OA1-1').split(','), ln('OA2-1').split(',')
        check('Apply writes the VRP of STPT 1 (run-in to the west, 270), OA1 and OA2, VRP mode, the PUP row at zero', vrp[0] == '1' and abs(float(vrp[1]) - 270) < 2 and float(vrp[2]) > 30000 and float(oa1[1]) > 1000 and float(oa2[1]) > 10000 and ln('Modesel') == 'vrp' and ln('VRPPUP') == '0,0,0,0')
        check('after Apply the button is dimmed', 'nil' in (pg.get_attribute('#wpapply', 'class') or '').split())
        # a VIP: the line from the VIP to the aim sets the run
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',ref:'vip',refPt:'r:2',strike:{aim:1,angle:0,fromB:false,releaseAltitude:500,releaseSpeed:520,akey:''}})"); pg.wait_for_timeout(800)
        s = sk()
        check('VIP to the north-east: the run comes from the VIP (heading about 225); beta.81: angle and Run from free', abs(s['hdg'] - 225) < 10 and not pg.locator('input[data-sk=angle]').is_disabled() and not pg.locator('[data-skrun]').first.is_disabled())
        a0 = sk()['st']['angle']
        pg.locator('input[data-sk=angle]').evaluate("e=>{e.value=+e.value+20;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(700)
        s2 = sk()
        check('beta.81: VIP and the angle moved: the run turns onto the attack line (VIP, turn point, release), the Run-in row shows', abs(((s2['hdg'] - s['hdg'] + 540) % 360) - 180) > 10 and pg.locator('.wsri:not([hidden])').count() == 1)
        pg.select_option('#wp select[data-pick=refpt]', index=pg.evaluate("()=>document.querySelector('#wp select[data-pick=refpt]').selectedIndex")); pg.wait_for_timeout(300)
        if shots: pg.screenshot(path=shots + '/strike-vip.png', full_page=True)
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup'})"); pg.wait_for_timeout(500)
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(600)
        check('Pop-up opens with the stick of Strike', pg.locator('#wp [data-set=rangeModel]').count() == 2 and pg.input_value('input[data-num=ripplePulses]') == '12')
        rm = pg.evaluate("()=>{const b=document.querySelector('#wp [data-set=rangeModel].on, #wp [data-set=rangeModel][class~=on]');const r=b&&b.closest('.wrow');return [b?b.dataset.v:null, r?r.classList.contains('woff'):false, r?r.title:'']}")
        check('beta.73: on Pop-up the Range model follows the bomb of the loadout (BLU-107: high drag, set by the bomb)', rm[0] == 'high_drag' and rm[1] and 'Set by the bomb' in rm[2])
        tw = pg.evaluate("()=>['popup','hadb','toss'].map(m=>{const b=document.querySelector('#wp [data-mode='+m+']');return [b.classList.contains('warn'),b.title]})")
        check('beta.75: BLU-107 in Pop-up and HADB: orange, released level, use Strike; TOSS also orange (high drag)', tw[0][0] and 'released level at low altitude' in tw[0][1] and 'Use Strike' in tw[0][1] and tw[1][0] and tw[2][0] and 'not tossed' in tw[2][1])
        check('beta.75: the page says it too (the Weapon settings card)', 'released level at low altitude' in pg.inner_text('#wp'))
        # beta.65: the split flight
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'Mk-82 SE',n:6}]})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'strike',bomb:'auto',ref:'vrp',strike:{aim:1,angle:0,fromB:false,releaseAltitude:500,releaseSpeed:520,akey:''},strikeM:{on:false,n:4,who:0,form:'trail',gap:5,m:[]}})"); pg.wait_for_timeout(700)
        pg.click('[data-sksplit]'); pg.wait_for_timeout(500)
        check('beta.69: the split rows fade in when they appear (class sknew, CSS animation appear)', pg.locator('#wp .wgrp.sknew').count() == 3 and pg.evaluate("()=>[...document.styleSheets].some(ss=>{try{return [...ss.cssRules].some(r=>r.selectorText&&r.selectorText.includes('.sknew')&&r.style.animationName=='appear')}catch(e){return false}})"))
        pg.click('[data-skm=n][data-v="4"]'); pg.wait_for_timeout(600)
        check('beta.69: drawn again, the split rows do not fade in again', pg.locator('#wp .wgrp.sknew').count() == 0)
        s = sk()
        check('split in trail: four members, one section each, the same heading', [m['aim'] for m in s['members']] == ['Section 1', 'Section 2', 'THR 27', 'THR 09'] and all(abs(m['hdg'] - 90) < 0.01 for m in s['members']))
        pg.locator('[data-skgap]').evaluate("e=>{e.value=5;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        s = sk()
        check('trail 5 s with Mk-82 SE: members in the fragments of the ones before, and too close in time (red)', any('flies into the fragments of #1' in t[0] and t[1] for t in s['flight']) and any('pass the same place' in t[0] and t[1] for t in s['flight']))
        pg.locator('[data-skgap]').evaluate("e=>{e.value=40;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        check('trail 40 s: no member in the fragments of another', not any('fragments' in t[0] for t in sk()['flight']))
        check('the flight table: the members, their aims and TOTs', 'flight' in pg.inner_text('#wpr').lower() and '+120 s' in pg.inner_text('#wpr'))
        pg.click('[data-skm=form][data-v="cross"]'); pg.wait_for_timeout(600)
        s = sk()
        # beta.76: together to the PUP, #1-#3 straight from it, the last member extends and crosses at 45° to the run-in
        check('beta.76 cross: #2-#3 straight from the PUP, #4 extends (two points) and runs 45° off the run-in', [m['via'] for m in s['members']] == [1, 1, 1, 2] and min(abs(s['members'][3]['hdg'] - 45), abs(s['members'][3]['hdg'] - 135)) < 1)
        # beta.77: one egress for the flight (all to the OA2 of #1) with a turn; Split gives each its own; the member that extends is set by the pilot
        check('beta.77: one egress for the flight: the egress of #1 from each release (one heading for all), the member that extends turns to it', len({m['egh'] for m in s['members']}) == 1 and max(m['esc'] for m in s['members']) > 2)
        pg.click('[data-skegsplit]'); pg.wait_for_timeout(600)
        check('beta.77: Egress Split on: each member its own egress (straight on from its own run)', all(abs(m['egh'] - round(m['hdg'])) <= 1 for m in sk()['members']) and pg.locator('[data-skegsplit].on').count() == 1)
        pg.click('[data-skegsplit]'); pg.wait_for_timeout(600)
        check('beta.77: Cross off and Cross leg sliders with a cross', pg.locator('input[data-skx=off]').count() == 1 and pg.locator('input[data-skx=dist]').count() == 1)
        pg.click('[data-skm=who][data-v="3"]'); pg.wait_for_timeout(500)
        check('beta.77: the member that extends: Attack angle and Run from free', not pg.locator('input[data-sk=angle]').is_disabled() and not pg.locator('[data-skrun="1"]').is_disabled())
        h0 = sk()['members'][3]['hdg']
        pg.locator('input[data-sk=angle]').evaluate("e=>{e.value=e.value-10;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        h1 = sk()['members'][3]['hdg']
        check('beta.77: its angle moves its heading, from the same end', 5 < abs(((h1 - h0 + 540) % 360) - 180) < 15)
        pg.locator('input[data-skx=dist]').evaluate("e=>{e.value=5;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        check('beta.77: Cross leg set: the leg after the PUP has its own turn point', sk()['members'][3]['via'] == 3)
        pg.click('[data-skm=who][data-v="0"]'); pg.wait_for_timeout(500)
        pg.click('[data-skm=form][data-v="trail"]'); pg.wait_for_timeout(500); pg.click('[data-skm=form][data-v="cross"]'); pg.wait_for_timeout(600)
        s = sk()
        if shots: pg.screenshot(path=shots + '/strike-cross.png', full_page=True)
        # beta.71: abreast with a negative Attack angle: the members on the same side, no crossing
        pg.locator('input[data-sk=angle]').evaluate("e=>{e.value=-20;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(400)
        pg.click('[data-skm=form][data-v="abreast"]'); pg.wait_for_timeout(600)
        s = sk()
        check('beta.76 abreast at -20°: all from the PUP at the same TOT, side by side on the run-in is not a fault', [m['via'] for m in s['members']] == [1, 1, 1, 1] and all(m['tot'] == 0 for m in s['members']) and not any('same place' in t[0] for t in s['flight']))
        # beta.76: the Split point: near the aim the final runs are too short (red row and line), far it is clear
        pg.locator('[data-sksplitd]').evaluate("e=>{e.value=2;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        s = sk()
        check('beta.76: Split point 2 NM: a final run under 2 NM, red line and red slider', any('final run after the split' in t[0] and t[1] for t in s['checks'] + s['flight']) or pg.locator('[data-sksplitrow].bad').count() == 1)
        pg.locator('[data-sksplitd]').evaluate("e=>{e.value=4.5;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        check('beta.76: Split point 4.5 NM: the slider is not red', pg.locator('[data-sksplitrow].bad').count() == 0 and min(m['final'] for m in sk()['members'][1:]) > 2 * 6076)
        pg.locator('[data-sksplitd]').evaluate("e=>{e.value=8;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        check('beta.76: Split point past the VRP (run-in 5 NM): red, the PUP stays at the VRP', pg.locator('[data-sksplitrow].bad').count() == 1 and any('split point is at the VRP' in t[0] for t in sk()['flight']))
        pg.locator('[data-sksplitd]').evaluate("e=>{e.value=4;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        pg.locator('[data-sksplitd]').evaluate("e=>{e.value=8;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        check('beta.76: Split point past the VRP (run-in 5 NM): red, the PUP stays at the VRP', pg.locator('[data-sksplitrow].bad').count() == 1 and any('split point is at the VRP' in t[0] for t in sk()['flight']))
        pg.locator('[data-sksplitd]').evaluate("e=>{e.value=4;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        pg.locator('input[data-sk=angle]').evaluate("e=>{e.value=0;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(400)
        pg.click('[data-skm=form][data-v="cross"]'); pg.wait_for_timeout(600)
        s = sk()
        # beta.73: a split flight from the VIP (the fan): #1 runs from the VIP, the others leave it to a turn point and converge
        pg.evaluate("()=>__app.wpPage.setState({ref:'vip',refPt:'r:2'})"); pg.click('[data-skm=form][data-v="abreast"]'); pg.wait_for_timeout(800)
        s = sk()
        hs = [m['hdg'] for m in s['members']]
        check('beta.76: VIP abreast: all together from the VIP to the PUP, then straight to their sections', [m['via'] for m in s['members']] == [1, 1, 1, 1] and not any('same place' in t[0] for t in s['flight']))
        if shots: pg.screenshot(path=shots + '/strike-vipfan.png', full_page=True)
        pg.click('[data-skm=form][data-v="cross"]'); pg.wait_for_timeout(800)
        s = sk()
        check('beta.76: VIP cross: the last member extends', [m['via'] for m in s['members']] == [1, 1, 1, 2])
        pg.click('[data-skm=form][data-v="trail"]'); pg.wait_for_timeout(800)
        s = sk()
        check('beta.76: VIP trail: all by the PUP, one after the other', [m['via'] for m in s['members']] == [1, 1, 1, 1] and len({m['tot'] for m in s['members']}) == 4)
        pg.evaluate("()=>__app.wpPage.setState({ref:'vrp'})"); pg.click('[data-skm=form][data-v="cross"]'); pg.wait_for_timeout(800)
        s = sk()
        pg.click('[data-skm=who][data-v="2"]'); pg.wait_for_timeout(500)
        check('Show #3: its profile on the page', sk()['who'] == 2 and pg.inner_text('[data-skem=aim]') == s['members'][2]['aim'])
        check('beta.76: #3 takes its heading from the split point (Attack angle and Run from off)', pg.locator('input[data-sk=angle]').is_disabled() and pg.locator('[data-skrun="1"]').is_disabled())
        pg.locator('input[data-sl=releaseAltitude]').evaluate("e=>{e.value=800;e.dispatchEvent(new Event('input'))}"); pg.wait_for_timeout(500)
        s2 = sk()
        check('a change of #3 does not change #1', s2['st']['releaseAltitude'] == 800 and abs(s2['members'][0]['hdg'] - s['members'][0]['hdg']) < 0.01)
        pg.evaluate("()=>__app.wpPage._test({seat:()=>({n:1,size:4})})"); pg.wait_for_timeout(300)
        check('Apply names the member of the seat (#2)', '(#2)' in pg.inner_text('#wpapply'))
        pg.click('#wpapply'); pg.wait_for_timeout(900)
        check('Apply shows #2 and writes its OA1', sk()['who'] == 1 and ln('OA1-1') and float(ln('OA1-1').split(',')[1]) > 1000)
        check('beta.76: Apply writes the PUP of the split (TGT to PUP, not zero)', ln('VRPPUP') and ln('VRPPUP') != '0,0,0,0' and float(ln('VRPPUP').split(',')[2]) > 10000)
        # beta.66: the cards of each seat
        cards = pg.evaluate("async()=>(await __app.wpPage._skCards()).map(c=>({role:c.role,kind:c.kind,png:c.png}))")
        check('cards: a classic and a Smart Strike card for each of the 4 members', len([c for c in cards if c['kind'] == 'std']) == 4 and len([c for c in cards if c['kind'] == 'smart']) == 4)
        if shots:
            import base64
            for c in cards[:1] + [c for c in cards if c['kind'] == 'smart'][:2] + [c for c in cards if c['kind'] == 'combo'][:1]:
                open(shots + '/card-%s-%s.png' % (c['kind'], ''.join(ch for ch in c['role'] if ch.isalnum())[:20]), 'wb').write(base64.b64decode(c['png'].split(',')[1]))
        check('beta.70: a Smart mission card for each member too', len([c for c in cards if c['kind'] == 'combo']) == 4)
        check('the Add card button is on for Strike', not pg.locator('#wp [data-tabcard]').is_disabled())
        # beta.85: the elevation of the target is read on Strike too: the one of the target shown, also when Strike is the first page and after a change
        # of target (it stayed the one of the attack page seen before, or 0 ft); the NAV OFFSETS and the cards have it
        ELV = "(h)=>{__app.wpPage.setElev(async P=>P.map(()=>h))}"
        oa1 = lambda: [t for t in pg.inner_text('#wpr').split('\n') if t.startswith('OA1')][:1]
        n17 = lambda t: int(re.sub(r'[^0-9]', '', t.split('\t')[-1])) if t else -1
        rel = pg.evaluate("()=>__app.wpPage._sk().st.releaseAltitude")
        got = []; frag = []
        FR = "()=>{const m=/([\\d\\u2009 ]+)AGL\\s*·\\s*([\\d\\u2009 ]+)MSL/.exec((document.querySelector('#wpr').innerText.split(/fragments clear/i)[1]||'').slice(0,60));return m&&[m[1],m[2]].map(t=>+t.replace(/\\D/g,''))}"
        for h in (300, 1900):
            pg.evaluate(ELV, h); pg.wait_for_timeout(1200); o = oa1(); got.append(n17(o[0]) - h if o else None); f = pg.evaluate(FR); frag.append(f and f[1] - f[0] - h)
        check('beta.101: Fragments clear is over the elevation of the target of Strike %s' % frag, all(x is not None and abs(x) <= 1 for x in frag) or frag == [None, None] and 'n/a' in pg.inner_text('#wpr'))
        check('beta.85: Strike reads the elevation of its target (OA1 = target + release altitude) %s' % got, got == [rel, rel])
        pg.evaluate("()=>{window.scrollTo(0,0);setTimeout(()=>document.querySelector('#wpapply').click(),0)}"); pg.wait_for_timeout(1500)
        check('beta.85: Apply writes it %s' % ln('OA1-1'), ln('OA1-1') and int(ln('OA1-1').split(',')[2]) > 1900)
        TXT = """async()=>{const r=[],P=CanvasRenderingContext2D.prototype,o=P.fillText;P.fillText=function(t){r.push(String(t));return o.apply(this,arguments)};
          try{await __app.wpPage.strikeAllCards()}finally{P.fillText=o}return r}"""
        tx = [t.replace('\u2009', ' ') for t in pg.evaluate(TXT)]
        check('beta.85: the classic card says the release AGL and MSL', any('ft AGL (' in t and 'MSL)' in t for t in tx))
        check('beta.85: the column of the offsets says MSL', 'Elev. MSL' in tx and 'Elev. ft' not in tx)
        # 1.5.0-beta.103 (user): the Strike tab was orange until it was pressed (the airbase was read only by its page, the target of another tab was not known)
        W = "()=>[document.querySelector('#wp [data-mode=strike]').classList.contains('warn'),document.querySelector('#wp [data-mode=strike]').title]"
        pg.click('#wp [data-mode=harm]'); pg.wait_for_timeout(500)
        pg.evaluate("([air, tab])=>__app.wpPage._test({loadout:()=>[{name:'Mk-82 SE',n:12}],loadKnown:()=>true,misFit:()=>true,bombTable:eval(tab),rwyAt:async()=>null})", [AIR, TABLE]); pg.click('#wp [data-mode=tasmo]'); pg.wait_for_timeout(700)
        w0 = pg.evaluate(W)
        pg.evaluate("a=>__app.wpPage._test({rwyAt:eval('('+a+')')})", AIR); pg.click('#wp [data-mode=harm]'); pg.wait_for_timeout(700); w1 = pg.evaluate(W)
        check('beta.103: the Strike tab from another page: orange with no runway, not orange on an airbase %s %s' % (w0, w1), w0[0] and 'runway' in w0[1] and not w1[0])
        check('no page errors', not errs)
        if errs: print(errs[:3])
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
