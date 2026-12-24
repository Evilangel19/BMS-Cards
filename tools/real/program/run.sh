#!/bin/bash
# The real program (Tauri, built for Linux) on the real files, driven by drive.js: the exchanges and the times on the page of an attack -> OUT/NAME.json
#   tools/real/program/run.sh NAME [ROOT]      ROOT: another version (setup.py --copy); the numbers of two versions are compared, never with those of Windows
# Once: apt-get install -y build-essential pkg-config libwebkit2gtk-4.1-dev libsoup-3.0-dev xvfb, Rust (rustup), and about 6 GB of disk (the terrain is 2 GB).
# Run it twice and keep the second one: the first builds the program (4 minutes), makes the grid of the MSA (25 s inside "A-G open") and reads a cold disk.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../.." && pwd); NAME=$1; ROOT=$(cd "${2:-$REPO}" && pwd)
OUT=${BMS_PROGRAM:-$(dirname "$REPO")/bmsprogram}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
[ -f ~/.cargo/env ] && . ~/.cargo/env
[ -f "$OUT/bms/Data/TerrData/Korea/NewTerrain/HeightMaps/HeightMap.raw" ] || python3 "$HERE/../realdesk.py" --export "$OUT/bms"
W=$OUT/build; rm -rf "$W"; mkdir -p "$W"; cp -r "$ROOT/app" "$ROOT/src-tauri" "$W/"; rm -rf "$W/src-tauri/target"
sed "s#@OUT@#$OUT/drive.json#" "$HERE/drive.js" > "$W/app/js/drive.js"
sed -i 's#</body>#<script type="module" src="js/drive.js"></script></body>#' "$W/app/index.html"
# the readings of the height map in one exchange go through a counter (the objects of Tauri cannot be changed)
sed -i "s#await T().core.invoke('read_ranges', { path, spans: spans.slice(i, j) })#await (window.__rr || (f => f()))(() => T().core.invoke('read_ranges', { path, spans: spans.slice(i, j) }))#" "$W/app/js/platform/desktop.js"
export CARGO_TARGET_DIR=$OUT/target CARGO_PROFILE_RELEASE_LTO=off CARGO_PROFILE_RELEASE_CODEGEN_UNITS=16
(cd "$W/src-tauri" && cargo build --release --locked --features tauri/custom-protocol 2>&1 | tail -1)
RUN=$OUT/run; rm -rf "$RUN"; mkdir -p "$RUN/cache"; cp "$OUT/target/release/bms-cards" "$RUN/"; cp "$OUT"/terrmax_*.bin "$RUN/cache/" 2>/dev/null || true
echo "{\"paths\": {\"bmsInstall\": \"$OUT/bms\", \"campaigns\": \"$OUT/bms/Data/Campaign\", \"dtc\": \"$OUT/bms/User/Config\"}, \"ui\": {\"checkUpdates\": false}}" > "$RUN/config.json"
rm -f "$OUT/drive.json"; cd "$RUN"
WEBKIT_DISABLE_COMPOSITING_MODE=1 WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1700x1200x24" ./bms-cards > "$OUT/$NAME.log" 2>&1 & PID=$!
for _ in $(seq 1 500); do sleep 1; grep -q '"done"\|"err"' "$OUT/drive.json" 2>/dev/null && break; done
cp "$RUN"/cache/terrmax_*.bin "$OUT/" 2>/dev/null || true # the grid of the MSA, made in the first run (about 25 s): the next runs start with it
pkill -P $PID 2>/dev/null || true; kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true
cp "$OUT/drive.json" "$OUT/$NAME.json"; python3 - "$OUT/$NAME.json" <<'PY'
import json, sys
d = json.load(open(sys.argv[1])); print(d.get('flight'), d.get('err') or '')
print('start %s ms | A-G open %s ms, %s exchanges' % (d.get('start'), *(d.get('open') or ['-', '-'])))
for x in d.get('log', []): print('  %-16s a step %3.0f ms (longest %3.0f), at rest after %4d ms, %5d exchanges' % (x['slider'], x['step_med'], x['step_max'], x['after_ms'], x['exchanges']))
print('the warning of the ground after the slider rests (ms):', [r[2] for r in d.get('red', [])], '| the cards of the attack (n, ms, exchanges):', d.get('cards'), 'again (ms, exchanges):', d.get('again'))
PY
