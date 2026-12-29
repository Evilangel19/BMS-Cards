"""A-G (1.3.0-beta.78) in the browser: the checks of the manuals (a pop-up under 350 KCAS, a ripple under the 60 ms of the racks, a cloud base under
2 000 ft AGL over the target), the toss angle up to 45°, the A-G block sent to the ROE, Edit in A-G back to the page. Made-up steerpoints, no BMS file.
Usage: python3 tools/agrules-test.py [screenshot_dir]"""
import os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE)
sys.path.insert(0, HERE); import dialogs
from playwright.sync_api import sync_playwright
PORT = 8971
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', str(PORT), '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
FT = 3280.84
pt = lambda x, y: '%.6f, %.6f, 0.000000' % (y * FT, x * FT)
INI = '\r\n'.join(['[STPT]'] + ['target_%d=%s, 0' % (i, pt(500 + i * 10, 500 + i * 10)) for i in range(3)] +
                  ['ppt_%d=0.000000, 0.000000, 0.000000, 0.000000,' % i for i in range(15)] + [''])
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1600, 'height': 1100}, reduced_motion='reduce'); errs = []
        dialogs.install(pg)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:%d/app/index.html' % PORT); pg.wait_for_timeout(1200)
        pg.evaluate("t=>__app.parse(t)", INI); pg.wait_for_timeout(300)
        pg.evaluate("()=>{window.__AG=[];__app.wpPage._test({roeAg:b=>(window.__AG.push(b),true),night:()=>true,wxBase:async()=>null})}")
        pg.click('[data-t=wp]'); pg.wait_for_timeout(600); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(700)
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',inp:{releaseSpeed:520}})"); pg.wait_for_timeout(500)
        check('pop-up at 520 kt: no Checks card', 'Checks' not in pg.inner_text('#wpr'))
        # guided bombs (user, 2026-12-24): Auto takes the bomb of the loadout; JDAM glide and the limits of its cue, JSOW and SDB orange
        # beta.86: the attack card of a CAS flight names the target of the CAS page, not the objective at the steerpoint; another target stays as it is
        CASC = """async([x,y])=>{const r=[],P=CanvasRenderingContext2D.prototype,o=P.fillText,W=__app.wpPage;
          const key=[['TARGET','ROK ARMY 2ND'],['ELEV','582'],['DMPI','--'],['ATK HDG','008°'],['LAT',"N35°51.741'"],['LONG',"E128°39.114'"],['STATUS','--']];
          const T={title:'',key,cx:0,cy:0,feats:[],around:[],rows:[],refs:[],groups:[],dmpis:[],ing:[],egr:[],sams:[],units:[]};
          const pts=[{x,y}];
          W._test({combo:async()=>({tgt:T,wx:null,roe:null,cas:{name:'113TH ROCKET',seen:'SEEN 23:04 · BM-24',at:{x:x+2,y},pts,lines:['FRIENDLIES SE 9 400 M']}})});
          P.fillText=function(t){r.push(String(t));return o.apply(this,arguments)};
          try{await W.allCards()}finally{P.fillText=o}return r}"""
        pg.evaluate("()=>__app.wpPage.setState({tgt:'r:1'})"); pg.wait_for_timeout(500)
        tg = pg.evaluate("()=>{const t=__app.wpPage.attack().t;return [t.e/3280.84,t.n/3280.84]}")
        tx = pg.evaluate(CASC, tg); far = pg.evaluate(CASC, [tg[0] + 40, tg[1]])
        check('beta.86: the attack card of a CAS flight has the target of the CAS page', '113TH ROCKET' in tx and not any('ROK ARMY' in t for t in tx) and any('SEEN 23:04' in t for t in tx) and any("N35°51.741'" in t for t in tx))
        check('beta.86: ...and how far the unit is from the aim point', any('UNIT 1.1 NM' in t for t in tx))
        check('beta.86: an attack away from the CAS steerpoints keeps its own target', any('ROK ARMY' in t for t in far) and '113TH ROCKET' not in far)
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'GBU-31(v)1/B /HE',n:2}],loadKnown:()=>true})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',inp:{releaseSpeed:220}})"); pg.wait_for_timeout(600)
        check('JDAM at 220 kt (under Mach 0.5): the DLZ blanked line of the Checks card', 'DLZ blanked' in pg.inner_text('#wpr') and 'Mach 0.5-1.5' in pg.inner_text('#wpr'))
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',inp:{releaseSpeed:520,diveAngle:30}})"); pg.wait_for_timeout(600)
        check('JDAM at 520 kt, dive 30: no blanked line, no orange tab', 'blanked' not in pg.inner_text('#wpr') and not pg.evaluate("()=>document.querySelector('#wp .wtabs [data-mode=toss]').classList.contains('warn')"))
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'AGM-154A JSOW-A',n:2}],loadKnown:()=>true})"); pg.wait_for_timeout(600)
        pg.click('#wp [data-mode=hadb]'); pg.wait_for_timeout(400); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(600)
        tt = lambda m: pg.evaluate("m=>{const b=document.querySelector('#wp .wtabs [data-mode='+m+']');return [b.classList.contains('warn'),b.title]}", m)
        if len(sys.argv) > 1: pg.click('#wp [data-mode=toss]'); pg.wait_for_timeout(500); pg.screenshot(path=sys.argv[1] + '/jsow-toss.png'); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(300)
        # beta.83 (user): Pop-up and HADB orange only above 30 deg of dive; TOSS always
        pg.evaluate("()=>__app.wpPage.setState({hadb:{diveAngle:45}})"); pg.wait_for_timeout(500)
        check('JSOW in the loadout: TOSS and HADB at 45 deg orange, Pop-up at 30 deg not %s' % [tt(m) for m in ('popup', 'hadb', 'toss')], tt('toss')[0] and tt('hadb')[0] and not tt('popup')[0] and 'loft' in tt('toss')[1] and 'dive over 30' in tt('hadb')[1])
        # more than one bomb in the loadout (user, 2026-12-24): a line "NAME" for each, the first line the heaviest, or the Maverick when there is one
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'Mk-82',n:4},{name:'GBU-39/B SDB /HE',n:4}],loadKnown:()=>true})"); pg.wait_for_timeout(500)
        pg.click('#wp [data-mode=hadb]'); pg.wait_for_timeout(300); pg.click('#wp [data-mode=toss]'); pg.wait_for_timeout(600)
        opts = lambda: pg.evaluate("()=>[...document.querySelectorAll('select[data-pick=bomb] option')].map(o=>[o.value,o.textContent])")
        check('two bombs: a line "NAME" for each (no "Auto ·", beta.82)', [o[0] for o in opts() if o[0].startswith('ld:')] == ['ld:Mk-82', 'ld:GBU-39/B SDB /HE'] and 'Mk-82 (500 lb) × 4' in [o[1] for o in opts()])
        check('two bombs: Auto is the heaviest (the Mk-82), the TOSS tab is not orange', opts()[0][1].startswith('Mk-82') and not pg.evaluate("()=>document.querySelector('#wp .wtabs [data-mode=toss]').classList.contains('warn')"))
        pg.select_option('select[data-pick=bomb]', 'ld:GBU-39/B SDB /HE'); pg.wait_for_timeout(600)
        check('the SDB line chosen: the TOSS tab is orange', pg.evaluate("()=>document.querySelector('#wp .wtabs [data-mode=toss]').classList.contains('warn')") and 'GBU-39' in pg.inner_text('#wpr'))
        # the kit of the CBU-105 (user, 2026-12-24): a smooth law, the Checks line outside what was measured
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'CBU-105/B',n:2}],loadKnown:()=>true})")
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',bomb:'auto',inp:{releaseSpeed:220}})"); pg.wait_for_timeout(600)
        check('CBU-105: only the name in the Weapon list (beta.82), the Checks line says the glide is an estimate', 'with a kit' not in pg.inner_text('#wp select[data-pick=bomb]') and 'CBU-105' in pg.inner_text('#wp select[data-pick=bomb]') and 'kit glide is an estimate' in pg.inner_text('#wpr'))
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',inp:{releaseSpeed:450,diveAngle:0}})"); pg.wait_for_timeout(600)
        check('CBU-105: no orange tab (the weapon is calculated)', not pg.evaluate("()=>document.querySelector('#wp .wtabs [data-mode=toss]').classList.contains('warn')"))
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'Mk-82',n:4},{name:'AGM-65D',n:2}],loadKnown:()=>true})"); pg.wait_for_timeout(300)
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',bomb:'auto'})"); pg.wait_for_timeout(600)
        check('a Maverick and a bomb: Auto is the Maverick on Pop-up', 'AGM-65D' in opts()[0][1])
        pg.evaluate("()=>__app.wpPage.setState({mode:'toss',bomb:'auto'})"); pg.wait_for_timeout(600)
        check('...and on the TOSS tab (no Maverick there) the bomb', 'Mk-82' in opts()[0][1])
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',bomb:'auto'})"); pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(500)
        pg.evaluate("()=>__app.wpPage._test({loadout:()=>[{name:'Mk-82',n:4}],loadKnown:()=>true})"); pg.wait_for_timeout(500)
        check('1.4.0: the page computes but sends no A-G block by itself (%d)' % pg.evaluate("()=>window.__AG.length"), pg.evaluate("()=>window.__AG.length") == 0)
        pg.click('#wp [data-roefill]'); pg.wait_for_timeout(300)
        last = pg.evaluate("()=>window.__AG[window.__AG.length-1]")
        check('Fill datacard sends the A-G block: POP-UP, abort 350, night, ceiling 2 000 %s' % last, last and last['kind'] == 'POP-UP' and last['abort'] == 350 and last['night'] and last['ceil'] == 2000)
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',inp:{releaseSpeed:320}})"); pg.wait_for_timeout(500)
        check('pop-up at 320 kt: the red line of the Checks card', '350 KCAS' in pg.inner_text('#wpr .wcard'))
        pg.evaluate("()=>__app.wpPage.setState({mode:'popup',inp:{releaseSpeed:520}})")
        pg.evaluate("()=>__app.wpPage._test({wxBase:async()=>800})"); pg.wait_for_timeout(800)
        check('a cloud base of 800 ft over the target: the ceiling line', 'Cloud base' in pg.inner_text('#wpr'))
        pg.evaluate("()=>__app.wpPage._test({wxBase:async()=>null})"); pg.wait_for_timeout(500)
        pg.click('#wp [data-mode=toss]'); pg.wait_for_timeout(600)
        check('toss: the release angle ends at 45°', pg.get_attribute('input[data-sl=releaseAngle]', 'max') == '45')
        pg.evaluate("()=>__app.wpPage.setState({mode:'toss',toss:{releaseAngle:60}})"); pg.wait_for_timeout(400)
        a = pg.evaluate("()=>__app.wpPage.state().toss.releaseAngle")
        check('toss: an angle of 60 (a page saved by an older version) taken as 45 [%s]' % a, a == 45)
        pg.click('#wp [data-mode=popup]'); pg.wait_for_timeout(400)
        pg.evaluate("()=>__app.ST.agGo({kind:'TOSS'})"); pg.wait_for_timeout(800)
        check('Edit in A-G: the A-G tab on TOSS', pg.locator('#wp').is_visible() and pg.locator('#wp [data-mode=toss].on').count() == 1)
        check('no page errors %s' % errs, not errs)
        b.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'SOME FAILED'); sys.exit(0 if ok else 1)
