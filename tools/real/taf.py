"""The TAF of the target on the datacard, flight by flight, against a second count: the cell of the hourly map (or of the map moved to that hour), the ground from the
height map file, the rules of the METAR written again here.   python3 tools/real/taf.py CAMPAIGN [EVERY] [--root DIR]"""
import sys
from realdesk import Session

CELLS = """async()=>{const c=await import('/app/js/app/campaign.js'),B=[0,1,2,3,4,7,8],R=[],H=3600000;
 for(let i=0;i<__app.CL.length;i++){const f=__app.CL[i].f,a=f&&f.wps&&f.wps.find((p,j)=>j>0&&!B.includes(p.act));if(!a||!a.arr)continue;
  await c.wxLoadKeys(c.wxKeys(f));const t=Math.floor((a.arr-H)/H)*H,W=__app.WXS.get(__app.wxKey(t))||c.wxAt(t);if(!W)continue;const s=W.at(a.x,a.y);
  R.push({i,n:__app.CL[i].label,x:a.x,y:a.y,cond:s.cond,dens:s.dens,cu:s.cu,tcu:s.tcu,shower:s.shower,fogEnd:s.fogEnd,fogZ:s.fogZ,t:s.t})}
 return R}"""
PICK = """async([i,want])=>{const s=document.querySelector('#fsel'),t=performance.now();s.value=i;s.dispatchEvent(new Event('change',{bubbles:true}));let q='',a='';
 for(let n=0;n<60;n++){q=String(__app.F.__taf||'');a=String(__app.F.atis||'');if(n>1&&q.includes(want)&&a.includes(want))break;await new Promise(r=>setTimeout(r,50))}
 return [q,a,Math.round(performance.now()-t)]}"""


def words(c, g):
    """visibility, weather and cloud of a cell, over the ground g (ft)"""
    has = c['cond'] > 0 and c['dens'] > 0 and 0 < c['cu'] < 30000 and c['cu'] != 10000; d = max(9, c['dens']) if c['cond'] >= 2 else c['dens']
    h, t = max(0, int((c['cu'] - g) // 100)), round(c['t']); v = c['fogEnd'] if g < c['fogZ'] or not c['fogZ'] else 60; wx = ''
    if c['cond'] == 3: wx = ('TS' if c['shower'] else '') + ('SN' if t <= 0 else 'RASN' if t <= 2 else 'RA')
    elif v < 5: wx = 'FG' if v < 1 else 'BR'
    ty = 'CB' if wx.startswith('TS') else 'TCU' if c['tcu'] and has else ''; low = has and (h < 50 or ty)
    if v >= 10 and not wx and not low: return 'CAVOK'
    vis = '9999' if v >= 10 else '%04d' % (round(v * 10) * 100 if v < 5 else round(v) * 1000)
    return ' '.join(x for x in (vis, wx, '%s%03d%s' % ('FEW' if d <= 4 else 'SCT' if d <= 8 else 'BKN' if d <= 12 else 'OVC', h, ty) if low else 'NSC') if x)


root = sys.argv[sys.argv.index('--root') + 1] if '--root' in sys.argv else None; every = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 1
with Session(sys.argv[1], root=root) as S:
    good, B, ms = 0, [], []
    for z in S.pg.evaluate(CELLS)[::every]:
        g = S.ground(z['y'] * 3280.84, z['x'] * 3280.84); want = words(z, g); taf, atis, t = S.pg.evaluate(PICK, [z['i'], want])
        q = taf.split(' FM')[0].split(' ', 5); got = q[5] if len(q) > 5 else ''
        if got == want and atis.endswith(taf): good += 1; ms.append(t)
        else: B.append('%s: ground %d ft, counted "%s", on the datacard "%s"' % (z['n'], g, want, got))
    print(sys.argv[1] + ':', good + len(B), 'flights,', good, 'as counted,', len(B), 'different | ms to the forecast: median', sorted(ms)[len(ms) // 2] if ms else '-', 'max', max(ms or [0]), S.errors[:2] or '')
    for x in B[:10]: print('  ', x)
