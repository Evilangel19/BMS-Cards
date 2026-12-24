"""Prepares the files of the user for the tests and for the checks on the real flights (tools/real). Nothing of it goes into the repository.
  python3 tools/real/setup.py FOLDER [FOLDER ...]     the folders with the files of the project (as the Projects tool saved them: any text before the name)
  python3 tools/real/setup.py --copy REF DIR          another version of the program (a commit, a tag), ready to be compared: --root DIR of the other scripts
It makes: the folder of the real files (BMS_REAL, else bmsreal beside the repository), tests/fixtures, app/js/data/local, the DTC of the browser tests and, when
it is not there, tests/golden. Run it again when a file was missing: what is there is written again, nothing is removed."""
import glob, os, re, shutil, subprocess, sys, zipfile

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REAL = os.environ.get('BMS_REAL') or os.path.join(os.path.dirname(R), 'bmsreal')
FX = os.path.join(R, 'tests', 'fixtures')
# the files of the project: name -> where it is unpacked in REAL (a folder), or the name of the copy (a single file)
FILES = {
    'campaigns and files.zip': 'Campaign', 'EvilIron.zip': 'Campaign', 'EvilKorea.zip': 'Campaign', 'TE_BMS.zip': 'Campaign', 'TR_BMS.zip': 'Campaign',
    'te e tr.zip': 'Campaign', 'PROVACARDS.zip': 'Campaign', 'Giorno 1 ore 1-3.zip': 'WeatherMapsUpdates', 'objects.zip': 'Objects', 'Sim.zip': '.',
    'ATC.zip': 'Sim', 'ObjectiveRelatedData.zip': '.', 'TheaterDefinition.zip': '.', 'User.zip': 'Config', 'art.zip': 'Art', 'Twi.zip': 'Twi',
    'MagVarMap_korea.CSV': 'MagVarMap_korea.CSV', 'terrmax_Korea_KTO.bin': 'terrmax_Korea_KTO.bin', 'TacRefDB.xml': 'TacRefDB.xml',
    'F4SndTbl.textproto': 'F4SndTbl.textproto',
}
OPTIONAL = {'PROVACARDS.zip', 'art.zip', 'Twi.zip', 'TacRefDB.xml', 'F4SndTbl.textproto'}  # only for the TacRef tests, and a campaign of the user


def run(*a): return subprocess.run(a, cwd=R).returncode == 0


def find(name, dirs):
    """the file of the project in the folders: its own name, or after another text and a dash; a space can be a _"""
    want = name.lower().replace(' ', '_')
    for d in dirs:
        for f in sorted(os.listdir(d)):
            g = f.lower().replace(' ', '_')
            if g == want or g.endswith('-' + want): return os.path.join(d, f)
    return None


def unpack(dirs):
    miss = []
    for name, to in FILES.items():
        src = find(name, dirs); out = os.path.join(REAL, to)
        if not src: miss.append(name); continue
        if name.lower().endswith('.zip'):
            os.makedirs(out, exist_ok=True)
            with zipfile.ZipFile(src) as z:
                for i in z.infolist():
                    if not i.is_dir() and '..' not in i.filename.split('/'): z.extract(i, out)
        else: os.makedirs(os.path.dirname(out), exist_ok=True); shutil.copyfile(src, out)
    return miss


def put(src, *to):
    """a copy in tests/fixtures; False when the file is not there"""
    if not os.path.isfile(src): return False
    out = os.path.join(FX, *to); os.makedirs(os.path.dirname(out), exist_ok=True); shutil.copyfile(src, out); return True


def fixtures():
    C = os.path.join(REAL, 'Campaign'); W = os.path.join(REAL, 'WeatherMapsUpdates'); S = os.path.join(REAL, 'Sim')
    if os.path.isfile(C + '/10000.fmap'): os.makedirs(W, exist_ok=True); shutil.move(C + '/10000.fmap', W + '/10000.fmap')  # an hourly map
    for camp, to in (('PSI BEAR TRAP 26', 'beartrap'), ('EvilIron', 'eviliron'), ('EvilKorea', 'evilkorea'), ('KoreaU2', 'koreau2'), ('PSIKorea', 'psikorea')):
        for f in glob.glob(os.path.join(glob.escape(C), camp + '.*')): put(f, to, os.path.basename(f).replace(' ', '_'))
    for k in range(6): put('%s/Save%d.cam' % (C, k), 'saves', 'Save%d.cam' % k)
    for f in glob.glob(C + '/TE_BMS_*'): put(f, 'te', os.path.basename(f))
    put(C + '/TE_BMS_06_F-18C_QRA.ini', 'TE_BMS_06_F-18C_QRA.ini')
    for f in glob.glob(C + '/TR_BMS_*'): put(f, 'wx', os.path.basename(f))
    for f in glob.glob(W + '/*.fmap'): put(f, 'wx', os.path.basename(f)); put(f, 'eviliron', 'WeatherMapsUpdates', os.path.basename(f))
    put(C + '/EvilIron.twx', 'wx', 'EvilIron.twx'); put(REAL + '/MagVarMap_korea.CSV', 'wx', 'MagVarMap_korea.CSV')
    for d, _, fs in os.walk(S + '/Misdata'):
        for f in fs: put(os.path.join(d, f), 'misdata', os.path.relpath(os.path.join(d, f), S + '/Misdata'))
    for f in ('Evil19.lbk', 'PhoneBkn.ini'): put(REAL + '/Config/' + f, 'squadron', f)
    put(REAL + '/terrmax_Korea_KTO.bin', 'terrain', 'terrmax_Korea_KTO.bin')
    tacref()


def tacref():
    """Docs > TacRef: only when its files were given (tests/FIXTURES.md, tacref/)"""
    if not put(REAL + '/TacRefDB.xml', 'tacref', 'TacRefDB.xml'): return
    for k in ('VCD', 'RCD', 'UCD', 'WCD'): put('%s/Objects/Falcon4_%s.xml' % (REAL, k), 'tacref', 'Falcon4_%s.xml' % k)
    for f in glob.glob(REAL + '/Sim/Radar/*.dat'): put(f, 'tacref', 'Radar', os.path.basename(f))
    put(REAL + '/F4SndTbl.textproto', 'tacref', 'F4SndTbl.textproto')
    pics = {'f4e.tga', 'sa6.tga', 'aim120c.tga'}
    for d, _, fs in os.walk(REAL + '/Art'):
        for f in fs:
            if f.lower() in pics: put(os.path.join(d, f), 'tacref', 'TacRData', f)
    for d, _, fs in os.walk(REAL + '/Twi'):
        rel = os.path.relpath(d, REAL + '/Twi').replace('Twi/', '', 1)
        for f in fs:
            if rel in ('.', 'Twi') or rel.endswith('ALR56'): put(os.path.join(d, f), 'tacref', 'Twi', *(['ALR56'] if rel.endswith('ALR56') else []), f)


def tables():
    if not run('node', 'tools/make-local.mjs', '--objects', REAL + '/Objects', '--campaign', REAL + '/Campaign', '--sim', REAL + '/Sim'): return False
    ok = run('node', 'tools/make-testdtc.mjs', REAL + '/Config/Evil19.ini', 'tests/fixtures/beartrap/PSI_BEAR_TRAP_26.cam')
    if not os.path.isfile(R + '/tests/golden/golden.json'): os.makedirs(R + '/tests/golden', exist_ok=True); ok = run('npm', 'run', '-s', 'test:update') and ok
    return ok


def copy(ref, to):
    """a version of the program with the local tables, its tests linked to the same files"""
    to = os.path.abspath(to); os.makedirs(to, exist_ok=True)
    a = subprocess.Popen(['git', '-C', R, 'archive', ref], stdout=subprocess.PIPE); subprocess.check_call(['tar', '-x', '-C', to], stdin=a.stdout)
    if a.wait(): sys.exit('no such version: ' + ref)
    shutil.copytree(R + '/app/js/data/local', to + '/app/js/data/local', dirs_exist_ok=True)
    for n in ('fixtures', 'golden'):
        if not os.path.exists(to + '/tests/' + n) and os.path.isdir(R + '/tests/' + n): os.symlink(R + '/tests/' + n, to + '/tests/' + n)
    print(ref, 'is in', to)


if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == '--copy': copy(sys.argv[2], sys.argv[3]); sys.exit()
    dirs = [d for d in sys.argv[1:] if os.path.isdir(d)]
    if not dirs: sys.exit(__doc__)
    miss = unpack(dirs); fixtures(); ok = tables(); need = [m for m in miss if m not in OPTIONAL]
    print('real files:', REAL)
    print('missing:', ', '.join(need) or 'none', '| optional, missing:', ', '.join(m for m in miss if m in OPTIONAL) or 'none')
    print('READY' if ok and not need else 'NOT COMPLETE: the tests without their files are skipped'); sys.exit(0 if ok else 1)
