"""Pilots with different versions in one squadron: the commander has this version, a second pilot too, the third one a real older release (from the git tags).
Usage: python3 tools/sqversion-test.py [old version, default v1.3.0] (several are allowed). Without the tag of a version its part is skipped."""
import asyncio, io, json, os, subprocess, sys, tarfile, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(HERE); sys.path.insert(0, HERE)
from playwright.sync_api import sync_playwright
from fixtures import need_module
import dialogs

need_module('websockets')
OLD = sys.argv[1:] or ['v1.3.0', 'v1.4.0']
PORT, OPORT, TPORT = 8741, 8742, 8745
NEW = os.environ.get('BMS_NEW', R)  # another copy of the program to test in the place of this one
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
                m = json.loads(raw); ih, pid = m.get('info_hash'), m.get('peer_id'); S = sw.setdefault(ih, {}); S[pid] = ws; mine.append((ih, pid))
                if m.get('to_peer_id'):
                    t = S.get(m['to_peer_id'])
                    if t: await t.send(json.dumps({'action': 'announce', 'info_hash': ih, 'peer_id': pid, 'offer_id': m['offer_id'], 'answer': m['answer']}))
                else:
                    others = [w for k, w in S.items() if k != pid]
                    for i, o in enumerate(m.get('offers') or []):
                        if others: await others[i % len(others)].send(json.dumps({'action': 'announce', 'info_hash': ih, 'peer_id': pid, 'offer_id': o['offer_id'], 'offer': o['offer']}))
                    await ws.send(json.dumps({'action': 'announce', 'info_hash': ih, 'interval': 120, 'complete': 0, 'incomplete': len(S)}))
        except Exception: pass
        finally:
            for ih, pid in mine: sw.get(ih, {}).pop(pid, None)
    async def main():
        async with websockets.serve(h, 'localhost', TPORT): await asyncio.Future()
    threading.Thread(target=lambda: asyncio.run(main()), daemon=True).start()
def serve(port, folder):
    return subprocess.Popen([sys.executable, R + '/tools/serve.py', str(port), '--directory', folder], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
class Pilot:
    """one computer: its storage stays when the program is closed (stop) and opened again (go)"""
    def __init__(self, br, port, cs):
        self.ctx = br.new_context(viewport={'width': 1500, 'height': 950}, reduced_motion='reduce'); self.port, self.cs, self.errs, self.pg = port, cs, [], None
    def go(self):
        pg = self.pg = self.ctx.new_page(); dialogs.install(pg); pg.on('pageerror', lambda e: self.errs.append(str(e)))
        pg.add_init_script('window.showOpenFilePicker=undefined;window.__swarmTest={trackers:["ws://localhost:%d"],interval:2000}' % TPORT)
        pg.goto('http://localhost:%d/app/index.html' % self.port); pg.wait_for_timeout(900); pg.click('[data-t=sq]'); pg.wait_for_timeout(500)
        pg.evaluate("cs=>{const d=__app.sq.db();if(d.cs!=cs){d.cs=cs;__app.sq.refresh()}}", self.cs); return self
    def stop(self):
        self.pg.evaluate("()=>__app.sq.flush()"); self.pg.wait_for_timeout(600); self.pg.close(); self.pg = None
    def ev(self, js, a=None): return self.pg.evaluate(js, a)
    def q(self, f): return self.ev("f=>{const d=__app.sq.db(),q=d.squads.find(x=>x.id==d.cur)||d.squads[0];return q?q[f]:null}", f)
    def rules(self): return sorted(self.ev("()=>__app.sq.roeRules?Object.keys(__app.sq.roeRules()):[]"))
    def online(self): return self.ev("()=>{const w=__app.sq.swarm();return w?w.online().length:0}")
    def meet(self, n=1, ms=20000):
        t = time.time()
        while time.time() - t < ms / 1000:
            if self.online() >= n: self.pg.wait_for_timeout(800); return True
            self.pg.wait_for_timeout(250)
        return False
    def tab(self, t): self.pg.click('#sqtabs [data-tab=%s]' % t); self.pg.wait_for_timeout(300)
    def rule(self, i='bda', k='night'):
        """a click on a cell of the rules of the squadron, as the commander does"""
        self.tab('roe'); B = '#sqroe '
        self.ev("async()=>{const s=await import('/app/js/app/state.js');s.ST.CFG.squadron={...(s.ST.CFG.squadron||{}),rulesEdit:true};(await import('/app/js/app/roepage.js')).roeRefreshPage()}"); self.pg.wait_for_timeout(200)
        self.pg.click(B + '[data-sub=rules]'); self.pg.wait_for_timeout(200); self.pg.click(B + '.rltool [data-src=sq]'); self.pg.wait_for_timeout(200)
        self.pg.click(B + '.rlc[data-id=%s][data-k=%s]' % (i, k)); self.pg.wait_for_timeout(400)
    def norules(self):
        self.tab('roe'); self.pg.click('#sqroe [data-sub=rules]') if self.pg.locator('#sqroe [data-sub=rules]').count() else None; self.pg.wait_for_timeout(200)
        self.pg.click('#sqroe [data-a=rreset]'); self.pg.wait_for_timeout(150); self.pg.click('.rsmodal [data-m=ok]'); self.pg.wait_for_timeout(400)
    def rename(self, n):
        self.tab('members'); self.pg.click('#sqrename'); self.pg.fill('#sqname', n); self.pg.click('#sqeditok'); self.pg.wait_for_timeout(500)
srvs = [serve(PORT, NEW)]
tracker(); time.sleep(1)
try:
    with sync_playwright() as p:
        br = p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
        for i, tag in enumerate(OLD):
            r = subprocess.run(['git', '-C', R, 'archive', tag, 'app'], capture_output=True)
            if r.returncode: print('SKIP  %s: no such tag in this copy of the repository' % tag); continue
            d = tempfile.mkdtemp(); tarfile.open(fileobj=io.BytesIO(r.stdout)).extractall(d, filter='data')
            srvs.append(serve(OPORT + i, d)); time.sleep(1); print('---', tag)
            A, B, C = Pilot(br, PORT, 'Boss').go(), Pilot(br, PORT, 'Wing').go(), Pilot(br, OPORT + i, 'Oldie').go()
            A.pg.fill('#sqnewm', 'Red Devils'); A.pg.click('#sqcreatem'); A.pg.wait_for_timeout(400)
            A.tab('settings'); A.pg.wait_for_timeout(300); code = A.pg.input_value('#sqinvs textarea, #sqinvs input') if A.pg.locator('#sqinvs textarea, #sqinvs input').count() else ''
            if not code.startswith('BCS.'):
                code = A.ev("async()=>{const m=await import('/app/js/core/squadron.js');const d=__app.sq.db();return m.squadInvite(d.squads[0])}")
            for z in (B, C): z.tab('members'); z.pg.fill('#sqinvinm', code); z.pg.click('#sqjoinsqm')
            check('the three pilots are linked', A.meet(2) and B.meet(2) and C.meet(2))
            A.rule(); A.pg.wait_for_timeout(800)
            check('the rule of the commander arrives to the pilot with this version', A.rules() == ['bda'] and B.rules() == ['bda'])
            for z in (A, B): z.tab('members')
            t = lambda z, cs: z.ev("cs=>{const q=__app.sq.db().squads[0],u=Object.values(q.roster).find(r=>r.callsign==cs).uid;return [...document.querySelectorAll('#sqros tr[data-uid=\"'+u+'\"] .ogtag.old, #sqlist [data-pick=\"'+u+'\"] .ogtag.old')].map(e=>e.textContent)}", cs)
            check('Members: the old program is marked, in the table and in the list %s' % t(A, 'Oldie'), t(A, 'Oldie') == ['older than 1.5'] * 2 and t(B, 'Oldie') == ['older than 1.5'] * 2)
            check('Members: the same version has no mark', t(A, 'Wing') == [] and t(A, 'Boss') == [] and t(B, 'Boss') == [])
            if i == 0 and os.environ.get('SHOT'): A.pg.screenshot(path=os.environ['SHOT'])
            # B misses a change; the news reach it only through the old program
            B.stop(); A.rename('Blue Devils'); check('the new name arrives to the old program', C.q('name') == 'Blue Devils'); A.stop(); C.pg.wait_for_timeout(1500)
            B.go(); B.tab('members'); B.meet()
            check('B gets the name from the old program and keeps the rule: %s %s' % (B.q('name'), B.rules()), B.q('name') == 'Blue Devils' and B.rules() == ['bda'])
            # a pilot that lost the rules before (an update from an older version) gets them from the commander, with the same date
            B.ev("()=>{const q=__app.sq.db().squads[0];q.roeRules={};delete q.roeTs}"); B.stop(); C.stop()
            A.go(); B.go(); B.meet()
            check('a pilot that lost the rules gets them back: %s' % B.rules(), B.rules() == ['bda'])
            # the commander takes the rule off while B is away: it must not come back
            B.stop(); A.norules(); check('the commander takes the rule off', A.rules() == [])
            B.go(); B.meet(); A.pg.wait_for_timeout(500)
            check('the rule taken off does not come back: %s %s' % (A.rules(), B.rules()), A.rules() == [] and B.rules() == [])
            check('no page error: %s' % (A.errs + B.errs + C.errs), not (A.errs + B.errs))
            for z in (A, B, C): z.ctx.close()
        br.close()
finally:
    for s in srvs: s.terminate()
print('ALL OK' if ok else 'FAILED'); sys.exit(0 if ok else 1)
