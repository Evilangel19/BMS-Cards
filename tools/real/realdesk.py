"""A whole Falcon BMS 4.38 install made of the real files of the user (setup.py puts them in the folder BMS_REAL, outside the repository), on the fake desktop
of the browser tests, and a session of the program on it. The terrain is a virtual HeightMap.raw made from terrmax (the highest ground of each km, interpolated).
  from realdesk import Session
  with Session('KoreaU2') as S:            # the campaign opened, its DTC too; S.pg is the page (Playwright), S.d the desktop
      S.pick('Cowboy 6'); S.mode('popup'); print(S.pg.evaluate('()=>...'))
python3 tools/real/realdesk.py --export DIR writes the install on the disk (2 GB: the terrain), for the real program (program/run.sh)."""
import base64, glob, json, os, socket, subprocess, sys, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.dirname(os.path.dirname(HERE))
REAL = os.environ.get('BMS_REAL') or os.path.join(os.path.dirname(R), 'bmsreal')
sys.path.insert(0, os.path.join(R, 'tools'))
from fakedesk import FakeDesk
import dialogs

BMS = 'C:\\Falcon BMS 4.38'
APP = 'D:\\BMS Cards'
CD = BMS + '\\Data\\Campaign'
# the attack flights of the comparisons between two versions: every kind of target, from the sea to 4,400 ft
ATTACK = {
    'EvilIron': ['Mohawk 3', 'Lancer 2', 'Cougar 5', 'Banshee 4', 'Claw 6'],
    'KoreaU2': ['Lynx 3', 'Weasel 2', 'Sawbuck 5', 'Cowboy 6', 'Nightmare 2'],
    'PSI BEAR TRAP 26': ['Lancer 4', 'Lightning 5', 'Magnet 7', 'Gamble 1', 'Jackal 6'],
    'PSIKorea': ['Hog 2', 'Viper 2', 'Hammer 1', 'Tiger 5', 'Hornet 4', 'Mohawk 7'],
}


class Real:
    """a file of the disk of this computer, read when asked"""
    def __init__(self, path): self.path = path
    def size(self): return os.path.getsize(self.path)
    def read(self, off=0, n=None):
        with open(self.path, 'rb') as f:
            f.seek(off); return f.read() if n is None else f.read(n)

class Heights:
    """HeightMap.raw: 32768 x 32768 int16 (feet), row 0 the north edge, from the grid of the highest ground of each km"""
    SIDE = 32768
    def __init__(self, path):
        b = open(path, 'rb').read(); nl = b.index(b'\n', 6); h = json.loads(b[6:nl]); k = h['k']
        self.key = h['key'].split('|'); v = np.frombuffer(b[nl + 1:], '<i2').reshape(k + 1, k + 1).astype(np.float32); v[v <= -32000] = 0
        self.v = v; self.k = k
        c = np.arange(self.SIDE) / (self.SIDE - 1) * k; self.c0 = np.minimum(c.astype(int), k - 1); self.cf = (c - self.c0).astype(np.float32); self.rows = {}
    def size(self): return self.SIDE * self.SIDE * 2
    def row(self, r):
        if r not in self.rows:
            if len(self.rows) > 600: self.rows.clear()
            y = (self.SIDE - 1 - r) / (self.SIDE - 1) * self.k; j = min(int(y), self.k - 1); f = y - j; a = self.v[j] * (1 - f) + self.v[j + 1] * f
            self.rows[r] = (a[self.c0] * (1 - self.cf) + a[self.c0 + 1] * self.cf).round().astype('<i2').tobytes()
        return self.rows[r]
    def read(self, off=0, n=None):
        n = self.size() - off if n is None else n; W = self.SIDE * 2; out = b''; r = off // W; o = off % W
        while len(out) < n and r < self.SIDE: q = self.row(r)[o:o + n - len(out)]; out += q; r += 1; o = 0
        return out

class RealDesk(FakeDesk):
    def __init__(self, app=APP):
        super().__init__(app); self.bms = BMS; self._ix = None; self._n = -1
        self.mk(app)
    def link(self, p, src):
        self.mk(self.up(p)); k = self.key(p); self.files[k] = src; self.names[k] = p; self.mtimes[k] = 1700000000000
    def mount(self, win, real, only=None):
        for d, ds, fs in os.walk(real, followlinks=True):
            rel = os.path.relpath(d, real); w = win if rel == '.' else win + '\\' + rel.replace('/', '\\'); self.mk(w)
            for f in fs:
                if only and not only(f): continue
                self.link(w + '\\' + f, Real(os.path.join(d, f)))
    def read(self, p):
        v = self.files[self.key(p)]
        return v if isinstance(v, bytes) else v.read()
    def piece(self, p, o, n):
        v = self.files[self.key(p)]
        return v[o:o + n] if isinstance(v, bytes) else v.read(o, n)
    def _size(self, p):
        v = self.files[self.key(p)]
        return len(v) if isinstance(v, bytes) else v.size()
    def _op_readDir(self, a):
        p = a['path']; self._need('fs:allow-read-dir', p, 'readDir')
        if not self.is_dir(p): self._missing(p)
        n = (len(self.files), len(self.dirs), len(self.writes), len(self.removed))
        if self._ix is None or self._n != n:
            ix = {}
            for m, isd in ((self.names, False), (self.dirs, True)):
                for x, nm in m.items():
                    i = x.rfind('/')
                    if i > 0: ix.setdefault(x[:i], []).append({'name': nm.replace('\\', '/').split('/')[-1], 'isDirectory': isd, 'isFile': not isd, 'isSymlink': False})
            self._ix = ix; self._n = n
        return self._ix.get(self.key(p), [])
    def _op_stat(self, a):
        p = a['path']; self._need('fs:allow-stat', p, 'stat')
        if self.is_file(p): return {'isFile': True, 'isDirectory': False, 'isSymlink': False, 'size': self._size(p), 'mtime': self.mtimes.get(self.key(p)), 'readonly': False}
        if self.is_dir(p): return {'isFile': False, 'isDirectory': True, 'isSymlink': False, 'size': 0, 'mtime': None, 'readonly': False}
        self._missing(p, 'file')
    def _op_read(self, a):
        p, pos = self.handles[a['h']]; v = self.files[self.key(p)]
        data = v[pos:pos + a['len']] if isinstance(v, bytes) else v.read(pos, a['len'])
        self.handles[a['h']][1] = pos + len(data)
        return base64.b64encode(data).decode() if data else None


# the text of the terrain folder that the program reads (the size of the theater and of the height map)
THEATER = 'Theater name=KTO\r\nTheater size in KM=1024\r\nMap size in pixels=32768\r\nCenter latitude=38.5\r\nCenter longitude=127.5\r\n'


def install(app=APP, ui=None, extra=None, hourly=True):
    """the install on a fake desktop; hourly: with the hourly weather maps of the campaign"""
    if not os.path.isdir(REAL + '/Campaign'): sys.exit('No real files in ' + REAL + ': run tools/real/setup.py first')
    d = RealDesk(app); T = BMS + '\\Data\\TerrData\\'
    d.put(BMS + '\\Data\\Theater.lst', 'TerrData\\TheaterDefinition\\Korea KTO.tdf\r\n')
    d.mount(T + 'TheaterDefinition', REAL + '/TheaterDefinition'); d.mount(T + 'Objects', REAL + '/Objects')
    d.mount(T + 'Objects\\ObjectiveRelatedData', REAL + '/ObjectiveRelatedData'); d.mk(T + 'Objects\\KoreaObj')
    d.mount(BMS + '\\Data\\Sim', REAL + '/Sim'); d.mount(CD, REAL + '/Campaign')
    if hourly: d.mount(CD + '\\WeatherMapsUpdates', REAL + '/WeatherMapsUpdates')
    d.link(T + 'Korea\\Weather\\MagVarMap_korea.csv', Real(REAL + '/MagVarMap_korea.CSV'))
    grid = REAL + '/terrmax_Korea_KTO.bin'; HM = T + 'Korea\\NewTerrain\\HeightMaps\\'; H = Heights(grid)
    d.link(HM + 'HeightMap.raw', H); d.mtimes[d.key(HM + 'HeightMap.raw')] = int(H.key[2]); d.put(HM + 'Theater.txt', THEATER)
    d.link(app + '\\cache\\terrmax_Korea_KTO.bin', Real(grid))
    d.mount(BMS + '\\User\\Config', REAL + '/Config')
    cfg = {'paths': {'bmsInstall': BMS, 'campaigns': CD, 'dtc': BMS + '\\User\\Config'}, 'ui': {'checkUpdates': False, 'osMotion': 'off', **(ui or {})}, **(extra or {})}
    d.put(app + '\\config.json', json.dumps(cfg))
    return d


LOADED = "async()=>{const m=await import('/app/js/app/gamedata.js');return !!(m.GAMEDATA.info&&m.GAMEDATA.info.aircraft)}"
CHANGE = "([q,v])=>{const s=document.querySelector(q);s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))}"
DTC = """async p=>{const D=await import('/app/js/app/dtcfile.js'),P=await import('/app/js/platform/desktop.js');const b=await P.readBytes(p);
 await D.openDtc({name:p.split('\\\\').pop(),path:p,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)})}"""


class Session:
    """The program open on the install. root: another copy of the program (setup.py --copy); rec: every text drawn on a card is recorded (rec.js)."""
    def __init__(self, camp=None, root=None, rec=False, hourly=True, dtc=True, before=None):
        self.camp, self.root, self.rec, self.hourly, self.dtc, self.before = camp, root or R, rec, hourly, dtc, before; self.errors = []

    def __enter__(self):
        from playwright.sync_api import sync_playwright
        with socket.socket() as s: s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
        self.srv = subprocess.Popen([sys.executable, self.root + '/tools/serve.py', str(port), '--directory', self.root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        self.pw = sync_playwright().start(); self.b = self.pw.chromium.launch()
        pg = self.pg = self.b.new_page(viewport={'width': 1700, 'height': 1200}, reduced_motion='reduce'); pg.set_default_timeout(120000); dialogs.install(pg)
        pg.on('pageerror', lambda e: self.errors.append((str(e) + (e.stack or ''))[:600])); pg.on('dialog', lambda d: d.accept())
        if self.rec: pg.add_init_script(path=HERE + '/rec.js')
        self.d = install(hourly=self.hourly); self.d.install(pg)
        if self.before: self.before(self)
        pg.goto('http://localhost:%d/app/index.html' % port); self.wait(LOADED)
        if self.camp: self.open(self.camp)
        return self

    def __exit__(self, *a): self.b.close(); self.pw.stop(); self.srv.kill()

    def wait(self, js, arg=None, sec=60):
        for _ in range(sec * 2):
            if self.pg.evaluate(js, arg): return True
            self.pg.wait_for_timeout(500)
        raise TimeoutError(js[:120])

    def open(self, camp):
        """a campaign (.cam) or a Tactical Engagement (.tac), with its DTC"""
        f = camp + ('.cam' if self.d.is_file(CD + '\\' + camp + '.cam') else '.tac'); self.camp = camp
        self.pg.evaluate(CHANGE, ['#csel' if f.endswith('.cam') else '#tesel', f])
        self.wait("n=>!!(__app.ST.C&&__app.CL.length&&__app.ST.CAMSEL==n)", f); self.pg.wait_for_timeout(1500)
        ini = CD + '\\' + camp + '.ini'
        if self.dtc and self.d.is_file(ini): self.pg.evaluate(DTC, ini); self.pg.wait_for_timeout(1000)

    def flights(self): return self.pg.evaluate("()=>[...document.querySelector('#fsel').options].map(o=>[o.value,o.textContent])")

    def pick(self, name, ms=1500):
        """chooses a flight -> its label (None: not in the campaign)"""
        m = [x for x in self.flights() if x[1].startswith(name + ' \u00b7')]
        if not m: return None
        self.pg.evaluate(CHANGE, ['#fsel', m[0][0]]); self.pg.wait_for_timeout(ms); return m[0][1]

    def mode(self, m, ms=1500):
        """A-G on one of its pages: popup, hadb, toss, tgt, harm, tasmo, int, cas -> False when it is not there"""
        self.pg.evaluate("()=>document.querySelector('[data-t=wp]').click()"); self.pg.wait_for_timeout(700)
        if not self.pg.locator('#wp [data-mode=%s]' % m).count(): return False
        self.pg.evaluate("m=>document.querySelector('#wp [data-mode='+m+']').click()", m); self.pg.wait_for_timeout(ms); return True

    def ground(self, n, e):
        """the ground (ft) at a point (BMS feet north, east), straight from the height map: for a second count, not with the code of the program"""
        size = 1024 * 1000 / 0.3048; hm = self.d.files[self.d.key(BMS + '\\Data\\TerrData\\Korea\\NewTerrain\\HeightMaps\\HeightMap.raw')]; S = Heights.SIDE - 1
        if not (0 <= n <= size and 0 <= e <= size): return None
        c, r = int(e / size * S), int((1 - n / size) * S)
        return max(0, int.from_bytes(hm.read((r * Heights.SIDE + c) * 2, 2), 'little', signed=True))


def export(to):
    """the install on the disk, for the real program: the small files copied, the terrain written row by row (2 GB)"""
    d = install()
    for k, v in d.files.items():
        p = d.names[k]
        if not p.startswith(BMS + '\\'): continue
        out = os.path.join(to, *p[len(BMS) + 1:].split('\\')); os.makedirs(os.path.dirname(out), exist_ok=True)
        if isinstance(v, Heights):
            if os.path.exists(out) and os.path.getsize(out) == v.size(): continue
            with open(out, 'wb') as f:
                for r in range(v.SIDE): f.write(v.row(r))
            os.utime(out, (int(v.key[2]) / 1000,) * 2)
        else:
            with open(out, 'wb') as f: f.write(v if isinstance(v, bytes) else v.read())
    print('the install is in', to)


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--export': export(sys.argv[2])
    else: print(__doc__)
