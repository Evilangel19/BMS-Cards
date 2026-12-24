"""Checks the reading of the terrain in the desktop program with a mocked file plugin: the heights file is opened a few times (not once for every piece), the pieces are read side by side,
the rows are kept for the next question, and a read error closes every handle. Usage: python3 tools/terrain-test.py"""
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, R + '/tools/serve.py', '8831', '--directory', R], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = True
def check(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
# a fake file plugin: the "file" gives the sample (x, y) = (y * 7 + x) % 3000 - 500 feet at the offset of that sample; the handles are counted
INIT = """
window.__io={opens:0,closes:0,seeks:0,reads:0,live:0,maxLive:0,busy:0,maxBusy:0,fail:0,log:[]};
const side=1024, byteAt=o=>{const s=o>>1, x=s%side, y=Math.floor(s/side), v=(y*7+x)%3000-500; return (o&1)?((v>>8)&255):(v&255)};
window.__TAURI__={core:{invoke:async()=>null},dialog:{},fs:{SeekMode:{Start:0},
 open:async p=>{const io=window.__io;io.opens++;io.live++;io.maxLive=Math.max(io.maxLive,io.live);let pos=0;
  return {seek:async(o)=>{io.seeks++;pos=o;await new Promise(r=>setTimeout(r,2))},
   read:async b=>{io.reads++;io.busy++;io.maxBusy=Math.max(io.maxBusy,io.busy);await new Promise(r=>setTimeout(r,3));io.busy--;
     if(io.fail&&io.reads>io.fail)throw new Error('disk error');
     for(let i=0;i<b.length;i++)b[i]=byteAt(pos+i);io.log.push([pos,b.length]);return b.length},
   close:async()=>{io.closes++;io.live--}}}}};
"""
try:
    with sync_playwright() as p:
        br = p.chromium.launch(); errs = []
        pg = br.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script(INIT)
        pg.goto('http://localhost:8831/app/index.html'); pg.wait_for_timeout(700)
        R1 = pg.evaluate("""async()=>{const d=await import('/app/js/platform/desktop.js');const io=window.__io;
          const spans=[];for(let k=0;k<20;k++)spans.push([k*4096+10,64]);
          const out=await d.readRanges('/x/HeightMap.raw',spans);
          let same=true;out.forEach((b,k)=>{for(let i=0;i<64;i++){const o=spans[k][0]+i,s=o>>1,x=s%1024,y=Math.floor(s/1024),v=(y*7+x)%3000-500,e=(o&1)?((v>>8)&255):(v&255);if(b[i]!==e)same=false}});
          return {opens:io.opens,closes:io.closes,reads:io.reads,maxLive:io.maxLive,maxBusy:io.maxBusy,same,n:out.length}}""")
        check('20 pieces: the file is opened 4 times, not 20', R1['opens'] == 4 and R1['closes'] == 4 and R1['reads'] == 20)
        check('the pieces are read side by side (at least 2 at a time)', R1['maxBusy'] >= 2 and R1['maxLive'] == 4)
        check('every piece comes back in the order asked, with the right bytes', R1['same'] and R1['n'] == 20)
        R2 = pg.evaluate("""async()=>{const d=await import('/app/js/platform/desktop.js');const io=window.__io;const a=io.opens;
          const one=await d.readRanges('/x/HeightMap.raw',[[100,2]]);const none=await d.readRanges('/x/HeightMap.raw',[]);
          return {opens:io.opens-a,one:one.length,len:one[0].length,none:none.length}}""")
        check('one piece opens the file once, no pieces open nothing', R2['opens'] == 1 and R2['one'] == 1 and R2['len'] == 2 and R2['none'] == 0)
        # heightsOf: whole rows, kept
        R3 = pg.evaluate("""async()=>{const g=await import('/app/js/app/gamefiles.js'),h=await import('/app/js/bmsdata/heightmap.js'),io=window.__io;
          const spec={side:1024,sizeFt:1024000/0.3048}, t={path:'/x/HeightMap.raw',spec,rows:h.createRowCache()};
          const S=spec.sizeFt, pts=[];for(let j=0;j<30;j++)for(let i=0;i<400;i++)pts.push({n:S*(0.2+j*0.01),e:S*(0.3+i*0.0005)});  // a long question: more than SHORT points
          const want=[];{const dv=pts.map(p=>h.heightOffset(spec,p.n,p.e));dv.forEach(o=>{const s=o>>1,x=s%1024,y=Math.floor(s/1024);want.push((y*7+x)%3000-500)})}
          io.opens=0;io.reads=0;io.log.length=0;
          const a=await g.heightsOf(t,pts);const r1=io.reads,o1=io.opens;
          const b=await g.heightsOf(t,pts.slice(5,100));
          const rowsRead=new Set(io.log.map(x=>Math.floor(x[0]/2048)));
          return {same:JSON.stringify(a)==JSON.stringify(want),same2:JSON.stringify(b)==JSON.stringify(want.slice(5,100)),r1,o1,r2:io.reads-r1,whole:io.log.every(x=>x[1]==2048),rows:rowsRead.size,kept:t.rows.size}}""")
        check('heightsOf: the right heights', R3['same'] and R3['same2'])
        check('heightsOf: one read per row, each row whole (2 KB here), the file opened 4 times', R3['r1'] == R3['rows'] and R3['whole'] and R3['o1'] == 4)
        check('heightsOf: the same rows asked again are not read again', R3['r2'] == 0 and R3['kept'] == R3['rows'])
        # a short question (a path, the ground of a card): only the pieces with its points, those of a path kept
        R6 = pg.evaluate("""async()=>{const g=await import('/app/js/app/gamefiles.js'),h=await import('/app/js/bmsdata/heightmap.js'),io=window.__io;
          const spec={side:1024,sizeFt:1024000/0.3048}, t={path:'/x/HeightMap.raw',spec,rows:h.createRowCache(),samples:new Map()};
          const S=spec.sizeFt, pts=[];for(let j=0;j<60;j++)pts.push({n:S*(0.2+j*0.002),e:S*(0.3+j*0.003)},{n:S*(0.2+j*0.002),e:S*(0.3015+j*0.003)});
          const want=pts.map(p=>{const s=h.heightOffset(spec,p.n,p.e)>>1;return (Math.floor(s/1024)*7+s%1024)%3000-500});
          io.log.length=0;io.reads=0;const a=await g.heightsOf(t,pts),r1=io.reads,by=io.log.reduce((s,x)=>s+x[1],0),b=await g.heightsOf(t,pts);
          return {same:JSON.stringify(a)==JSON.stringify(want)&&JSON.stringify(b)==JSON.stringify(want),by,r1,r2:io.reads-r1,rows:t.rows.size}}""")
        check('a short question: the right heights, %d bytes read (no whole row of 2 KB), nothing read the second time' % R6['by'], R6['same'] and R6['by'] < 2000 and R6['r2'] == 0 and R6['rows'] == 0 and R6['r1'] > 0)
        R4 = pg.evaluate("""async()=>{const d=await import('/app/js/platform/desktop.js');const io=window.__io;io.fail=io.reads+3;const a=io.opens,c=io.closes;let msg='';
          try{await d.readRanges('/x/HeightMap.raw',Array.from({length:12},(_,k)=>[k*100,10]))}catch(e){msg=e.message}
          io.fail=0;return {msg,opened:io.opens-a,closed:io.closes-c,live:io.live}}""")
        check('a read error is passed on and every handle is closed', R4['msg'] == 'disk error' and R4['opened'] == R4['closed'] and R4['live'] == 0)
        # the program with the command read_ranges (src-tauri, 1.5.0-beta.30): the pieces of a .raw file in one exchange, a long list in a few, the file plugin not used
        R5 = pg.evaluate("""async()=>{const io=window.__io;window.__inv=[];window.__TAURI__.core.invoke=async(c,a)=>{if(c!='read_ranges')return null;
            const n=a.spans.length,tot=a.spans.reduce((s,x)=>s+x[1],0);window.__inv.push([n,tot]);if(window.__bad)throw 'The process cannot access the file';
            const size=2*1024*1024,len=a.spans.map(([o,l])=>Math.max(0,Math.min(l,size-o))),b=new Uint8Array(4*n+len.reduce((s,x)=>s+x,0)),dv=new DataView(b.buffer);let at=4*n;
            a.spans.forEach(([o],k)=>{dv.setUint32(4*k,len[k],true);for(let i=0;i<len[k];i++){const p=o+i,s=p>>1,v=(Math.floor(s/1024)*7+s%1024)%3000-500;b[at++]=(p&1)?((v>>8)&255):(v&255)}});return b.buffer};
          const m=await import('/app/js/platform/desktop.js?new');  // a fresh copy: the first one found no command above
          const val=o=>{const s=o>>1;return (Math.floor(s/1024)*7+s%1024)%3000-500},i16=b=>new DataView(b.buffer,b.byteOffset,2).getInt16(0,true);
          io.opens=0;const sp=[];for(let k=0;k<300;k++)sp.push([k*2048+100,2]);sp.push([2*1024*1024-2,8],[3*1024*1024,2]);
          const r=await m.readRanges('/x/HeightMap.raw',sp),one=window.__inv.length;
          window.__inv.length=0;const long=[];for(let k=0;k<200;k++)long.push([k*2048,65536]);const L=await m.readRanges('/x/HeightMap.raw',long);const inv=window.__inv.slice();
          const opens=io.opens;window.__inv.length=0;await m.readRanges('/x/other.bin',[[0,2]]);const other=window.__inv.length,opens2=io.opens;
          window.__bad=1;const q=await m.readRanges('/x/HeightMap.raw',[[100,2],[4196,2]]);window.__bad=0;const opens3=io.opens;const again=await m.readRanges('/x/HeightMap.raw',[[100,2]]);
          return {same:r.slice(0,300).every((b,k)=>b.length===2&&i16(b)===val(sp[k][0])),end:r[300]&&r[300].length,past:r[301],one,inv,long:L.length===200&&L.every((b,k)=>b.length===(k*2048+65536>2*1024*1024?2*1024*1024-k*2048:65536)&&i16(b)===val(long[k][0])),
            opens,other,opens2,q:q.map(i16),want:[val(100),val(4196)],opens3,opens4:io.opens,n:window.__inv.length}}""")
        check('302 pieces of the height map: one exchange, the file plugin not used', R5['one'] == 1 and R5['opens'] == 0)
        check('...the right bytes, in the order asked; the end of the file short, past it nothing', R5['same'] and R5['end'] == 2 and R5['past'] is None)
        check('12.5 MB of rows: two exchanges of 8 MB at most %s' % R5['inv'], R5['long'] and len(R5['inv']) == 2 and all(x[1] <= 8388608 for x in R5['inv']))
        check('another file: through the file plugin', R5['other'] == 0 and R5['opens2'] == 1)
        check('an error of the command: this reading goes through the file plugin, the next one tries the command again', R5['q'] == R5['want'] and R5['opens3'] > R5['opens2'] and R5['opens4'] == R5['opens3'])
        check('no page errors', not errs)
        br.close()
finally:
    srv.terminate()
print('ALL OK' if ok else 'FAILED'); sys.exit(0 if ok else 1)
