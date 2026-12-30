"""The speed of the A-G attack page with the terrain of BMS: exchanges with the desktop, ms of a step of a slider, ms until the page rests, the cards.
  python3 tools/real/speed.py CAMPAIGN 'FLIGHT' [--root DIR]      one version after the other, with nothing else running (program/run.sh: the real program)"""
import sys
from realdesk import Session

# every call to the file plugin and to read_ranges is counted; the long tasks of the page too
COUNT = """()=>{const C=window.__N={n:0,bytes:0,last:0},fs=__TAURI__.fs,open=fs.open.bind(fs),co=__TAURI__.core,iv=co.invoke;window.__LT=[];
 const w=f=>async(...a)=>{C.n++;try{return await f(...a)}finally{C.last=performance.now()}};
 fs.open=async(...a)=>{C.n++;const h=await open(...a);C.last=performance.now();return {seek:w(h.seek.bind(h)),close:w(h.close.bind(h)),read:w(async b=>{const n=await h.read(b);C.bytes+=n||0;return n}),stat:h.stat&&h.stat.bind(h)}};
 co.invoke=(c,a)=>c=='read_ranges'?w(async()=>{const r=await iv(c,a);C.bytes+=r.byteLength||0;return r})():iv(c,a);
 for(const k of ['readFile','stat','readDir','readTextFile','exists'])if(fs[k])fs[k]=w(fs[k].bind(fs));
 new PerformanceObserver(l=>l.getEntries().forEach(e=>__LT.push(e.startTime+e.duration))).observe({entryTypes:['longtask']})}"""
REST = """async t0=>{let q=t0;for(;;){await new Promise(r=>setTimeout(r,50));q=Math.max(q,__N.last,...__LT);if(performance.now()-q>600)return Math.round(q-t0)}}"""
SLIDE = """async([f,a,b,n])=>{const T=[];for(let i=0;i<=n;i++){const e=document.querySelector('#wp input[data-sl='+f+']'),t=performance.now();e.value=a+(b-a)*i/n;e.dispatchEvent(new Event('input',{bubbles:true}));
 await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));T.push(performance.now()-t)}T.sort((x,y)=>x-y);return [T[T.length>>1],T[T.length-1],performance.now()]}"""

root = sys.argv[sys.argv.index('--root') + 1] if '--root' in sys.argv else None
with Session(sys.argv[1], root=root) as S:
    pg = S.pg; pg.evaluate(COUNT); print('%-34s %8s %10s %9s   %s' % ('', 'ms', 'exchanges', 'KB', 'a step: median, longest; ms after the last one'))
    def step(name, do):
        pg.evaluate("()=>{Object.assign(__N,{n:0,bytes:0,last:0});__LT.length=0}"); t0 = pg.evaluate("()=>performance.now()"); r = do(); ms = pg.evaluate(REST, t0); n = pg.evaluate("()=>[__N.n,__N.bytes]")
        print('%-34s %8d %10d %9.1f   %s' % (name, ms, n[0], n[1] / 1024, '%.0f, %.0f; %d' % (r[0], r[1], max(0, ms - (r[2] - t0))) if isinstance(r, list) else ''), flush=True)
    step('the flight', lambda: S.pick(sys.argv[2], 0)); step('A-G', lambda: pg.click('[data-t=wp]'))
    for m in ('popup', 'hadb', 'toss'):
        step(m, lambda: pg.evaluate('m=>__app.wpPage.go(m)', m))
        for f, a, b in (('ingressAltitude', 500, 1500), ('heading', 0, 60), ('releaseAltitude', 2000, 4000)):
            if pg.evaluate("f=>{const e=document.querySelector('#wp input[data-sl='+f+']');return !!e&&!e.disabled&&!e.closest('[hidden]')}", f): step('  %s, 31 steps' % f, lambda: pg.evaluate(SLIDE, [f, a, b, 30]))
    for t in ('the cards of the attack', '...again'): step(t, lambda: pg.evaluate("async()=>{await __app.wpPage.allCards()}"))
    print(S.errors[:2] or 'no page errors')
