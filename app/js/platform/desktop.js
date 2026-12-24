// Desktop integration (Tauri) with browser fallbacks: config file next to the exe, file dialogs, saving files.
import { DEFAULTS, mergeConfig } from '../config/config.js';
import { safeLoad, safeSave } from '../core/prefs.js';

const T = () => window.__TAURI__;
export const isDesktop = () => !!(T() && T().core && T().dialog && T().fs);
const sep = d => (d.includes('\\') ? '\\' : '/');
export const join = (d, f) => d.replace(/[\\/]+$/, '') + sep(d) + f;
const base = p => p.split(/[\\/]/).pop();

export async function detectBms() {
  try {
    return (await T().core.invoke('detect_bms')) || '';
  } catch (e) {
    return '';
  }
}
// OpenKneeboard: [its settings folder when it is installed, the Saved Games folder of the user] (only looked for, see src-tauri)
export async function findOkb() {
  try {
    return (await T().core.invoke('find_okb')) || [null, null];
  } catch (e) {
    return [null, null];
  }
}
// a piece of an .exe (the file plugin does not open executables, see src-tauri/capabilities): through a small command of the program
export async function readExeRange(path, offset, len) {
  const a = await T().core.invoke('read_exe_range', { path, offset, len });
  return new Uint8Array(a);
}
export async function appDir() {
  return T().core.invoke('app_dir');
}

// Files of the program that were replaced by an import (Settings > Import & backup): what the program holds in its memory is the old state of them, so it must not
// write them again until it is started anew. The names are lower case ("config.json", "mapprefs.json", "squadron.json" ...).
const frozen = new Set();
export const freezeFiles = names => names.forEach(n => frozen.add(String(n).toLowerCase()));

// ---- config ---------------------------------------------------------------
export async function loadConfig() {
  if (isDesktop()) {
    const dir = await appDir(),
      path = join(dir, 'config.json');
    let text;
    try {
      text = await T().fs.readTextFile(path);
    } catch (e) {
      // the file is there but cannot be read (in use by another program, no permission): the program starts with the defaults and does not write over it
      // unless the pilot says so (blocked: settings.js asks); only a missing file (the first start) is created
      let there = false;
      try {
        there = !!(await T().fs.exists(path));
      } catch (e3) {
        there = true; // not known: the file is left alone
      }
      if (there)
        return {
          ...mergeConfig(undefined),
          warnings: ['config.json could not be read (' + ((e && e.message) || e) + '): the default settings are used'],
          location: path,
          blocked: true,
        };
      try {
        await T().fs.writeTextFile(path, JSON.stringify(DEFAULTS, null, 2) + '\n');
      } catch (e2) {
        /* read-only folder */
      }
      return { config: mergeConfig(undefined).config, warnings: [], location: path };
    }
    let user;
    try {
      user = JSON.parse(text);
    } catch (e) {
      return {
        ...mergeConfig(undefined),
        warnings: ['config.json is not valid JSON: the default settings are used'],
        location: path,
        blocked: true,
        badText: text, // kept as config.json.bad when the pilot lets the program write the file again
      };
    }
    return { ...mergeConfig(user), location: path };
  }
  let user;
  try {
    user = JSON.parse(localStorage.getItem('bmscards.config'));
  } catch (e) {
    user = undefined;
  }
  return { ...mergeConfig(user === null ? undefined : user), location: 'browser storage' };
}

export async function saveConfig(cfg) {
  if (frozen.has('config.json')) return; // imported a moment ago: the program has to start again first (see freezeFiles)
  const text = JSON.stringify(cfg, null, 2) + '\n';
  if (isDesktop()) {
    await T().fs.writeTextFile(join(await appDir(), 'config.json'), text);
    return;
  }
  try {
    localStorage.setItem('bmscards.config', text);
  } catch (e) {
    /* ignore */
  }
}

// ---- dialogs --------------------------------------------------------------
export async function pickFile({ exts, startDir, title }) {
  if (isDesktop()) {
    const path = await T().dialog.open({
      title,
      defaultPath: startDir || undefined,
      multiple: false,
      directory: false,
      filters: [{ name: exts.join(', '), extensions: exts.map(e => e.replace(/^\./, '')) }],
    });
    if (!path) return null;
    const bytes = await T().fs.readFile(path);
    const f = new File([bytes], base(path));
    f.path = path;
    return f; // the location is kept so that a file can be written back
  }
  try {
    if (window.showOpenFilePicker) {
      const [h] = await showOpenFilePicker({
        types: [{ accept: { 'application/octet-stream': exts.map(e => '.' + e.replace(/^\./, '')) } }],
      });
      return await h.getFile();
    }
    return await new Promise(res => {
      const i = document.createElement('input');
      i.type = 'file';
      i.accept = exts.map(e => '.' + e.replace(/^\./, '')).join(',');
      i.onchange = () => res(i.files[0] || null);
      i.click();
    });
  } catch (e) {
    return null;
  }
}

// Several files at once (images, PDF...). Returns an array of File objects (empty if cancelled).
export async function pickFiles({ exts, startDir, title }) {
  if (isDesktop()) {
    const paths = await T().dialog.open({
      title,
      defaultPath: startDir || undefined,
      multiple: true,
      directory: false,
      filters: [{ name: exts.join(', '), extensions: exts.map(e => e.replace(/^\./, '')) }],
    });
    if (!paths) return [];
    return Promise.all(
      (Array.isArray(paths) ? paths : [paths]).map(async p => new File([await T().fs.readFile(p)], base(p)))
    );
  }
  return await new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file';
    i.multiple = true;
    i.accept = exts.map(e => '.' + e.replace(/^\./, '')).join(',');
    i.onchange = () => res([...i.files]);
    i.oncancel = () => res([]);
    i.click();
  });
}

export async function pickFolder({ startDir, title }) {
  if (!isDesktop()) return null;
  return (
    (await T().dialog.open({ title, defaultPath: startDir || undefined, directory: true, multiple: false })) || null
  );
}

// ---- saving ---------------------------------------------------------------
export async function saveBlob(blob, name, startDir) {
  if (isDesktop()) {
    try {
      const ext = (name.match(/\.([^.]+)$/) || [, ''])[1];
      const path = await T().dialog.save({
        defaultPath: startDir ? join(startDir, name) : name,
        filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : [],
      });
      if (!path) return;
      await T().fs.writeFile(path, new Uint8Array(await blob.arrayBuffer()));
    } catch (e) {
      alert('Could not save the file: ' + ((e && e.message) || e), 'bad');
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}

// Bytes saved where the pilot chooses (desktop: the file dialog, then the file is written; browser: a download). Returns the path ('' = the pilot cancelled, the name in the browser);
// an error (the folder cannot be written ...) is thrown.
export async function saveFileBytes(bytes, name, startDir) {
  if (isDesktop()) {
    const ext = (name.match(/\.([^.]+)$/) || [, ''])[1];
    const path = await T().dialog.save({
      defaultPath: startDir ? join(startDir, name) : name,
      filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : [],
    });
    if (!path) return '';
    await T().fs.writeFile(path, bytes);
    return path;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes]));
  a.download = name;
  a.click();
  return name;
}

// ---- game data lookup -------------------------------------------------------
// Breadth-first search under `root` for the given file names (case-insensitive). Returns { name: fullPath }.
// Folders that never hold the data tables (large media/asset folders); skipped to keep the search fast.
const SKIP_DIRS = new Set([
  'art',
  'sounds',
  'movies',
  'training',
  'textures',
  'tex',
  'misctex',
  'weather',
  'newterrain',
  'tiles',
  'screenshots',
  'logs',
  'backup',
]);

// Breadth-first search for the given file names under `root`. Folders of one level are read in parallel.
export async function findFiles(root, names, maxDepth = 6, maxEntries = 150000) {
  const want = new Map(names.map(n => [n.toLowerCase(), n])),
    found = {};
  if (!isDesktop() || !root) return found;
  let queue = [root],
    depth = 0,
    seen = 0;
  while (queue.length && depth <= maxDepth && Object.keys(found).length < want.size && seen < maxEntries) {
    const next = [];
    for (let i = 0; i < queue.length; i += 16) {
      const lists = await Promise.all(
        queue.slice(i, i + 16).map(async dir => {
          try {
            return { dir, entries: await T().fs.readDir(dir) };
          } catch (e) {
            return { dir, entries: [] };
          }
        })
      );
      for (const { dir, entries } of lists)
        for (const e of entries) {
          seen++;
          const key = e.name.toLowerCase();
          if (e.isDirectory) {
            if (!SKIP_DIRS.has(key)) next.push(join(dir, e.name));
          } else if (want.has(key) && !found[want.get(key)]) found[want.get(key)] = join(dir, e.name);
        }
    }
    queue = next;
    depth++;
  }
  return found;
}

export async function listDir(dir) {
  return isDesktop() && dir
    ? await T()
        .fs.readDir(dir)
        .catch(() => [])
    : [];
}

export async function readBytes(path) {
  return T().fs.readFile(path);
}

// `len` bytes of a (possibly huge) file from `offset`: the heights file of a theater is about 2 GB, so it is never read as a whole
export async function readRange(path, offset, len) {
  const f = await T().fs.open(path, { read: true });
  try {
    await f.seek(offset, T().fs.SeekMode ? T().fs.SeekMode.Start : 0);
    const buf = new Uint8Array(len),
      n = await f.read(buf);
    return n ? buf.subarray(0, n) : null;
  } finally {
    await f.close();
  }
}
// Several pieces of a (possibly huge) file, [[offset, length], ...], in the order asked; one that has nothing to read is null. The height map of a theater (a
// .raw file): all of them in one exchange with the program (src-tauri read_ranges; a long list in a few). Any other file, or a program without that command:
// the file is opened once for each of the `conc` readers that work side by side, not once for every piece (open, seek, read and close are four exchanges each).
const PIECES = 50000, // pieces and bytes of one exchange (less than the limits of src-tauri)
  PIECES_BYTES = 8388608;
let oneGo = true; // the program has the command
async function rangesOneGo(path, spans) {
  const out = [];
  for (let i = 0; i < spans.length;) {
    let j = i,
      sum = 0;
    while (j < spans.length && j - i < PIECES && (j === i || sum + spans[j][1] <= PIECES_BYTES)) sum += spans[j++][1];
    const n = j - i,
      r = await T().core.invoke('read_ranges', { path, spans: spans.slice(i, j) }),
      b = r instanceof ArrayBuffer ? new Uint8Array(r) : r && r.length ? Uint8Array.from(r) : null;
    if (!b || b.length < 4 * n) throw new Error('read_ranges: no answer');
    const dv = new DataView(b.buffer, b.byteOffset, 4 * n);
    for (let k = 0, at = 4 * n; k < n; k++) {
      const len = dv.getUint32(4 * k, true);
      out.push(len ? b.subarray(at, at + len) : null);
      at += len;
    }
    i = j;
  }
  return out;
}
export async function readRanges(path, spans, conc = 4) {
  if (oneGo && spans.length && /\.raw$/i.test(path))
    try {
      return await rangesOneGo(path, spans);
    } catch (e) {
      if (/not found|no answer/i.test(String((e && e.message) || e))) oneGo = false; // else an error of this reading: once more below
    }
  const out = new Array(spans.length).fill(null);
  if (!spans.length) return out;
  const fs = T().fs,
    start = fs.SeekMode ? fs.SeekMode.Start : 0,
    opened = await Promise.allSettled(
      Array.from({ length: Math.min(conc, spans.length) }, () => fs.open(path, { read: true }))
    ),
    files = opened.filter(r => r.status === 'fulfilled').map(r => r.value);
  let next = 0,
    err = opened.find(r => r.status === 'rejected');
  err = err && err.reason;
  try {
    await Promise.all(
      files.map(async f => {
        while (!err) {
          const q = next++;
          if (q >= spans.length) return;
          try {
            await f.seek(spans[q][0], start);
            const buf = new Uint8Array(spans[q][1]),
              n = await f.read(buf);
            out[q] = n ? buf.subarray(0, n) : null;
          } catch (e) {
            err = err || e;
          }
        }
      })
    );
  } finally {
    await Promise.all(files.map(f => f.close().catch(() => {})));
  }
  if (err) throw err;
  return out;
}
export async function fileSize(path) {
  return (await T().fs.stat(path)).size;
}
// size and date (ms) of a file; null when it is not there
export async function fileStat(path) {
  try {
    const s = await T().fs.stat(path);
    return { size: s.size, mtime: s.mtime ? +new Date(s.mtime) : 0 };
  } catch (e) {
    return null;
  }
}
// a (huge) file read from the start, piece after piece: read(buf) fills buf as far as it can and gives the bytes read; close() at the end
export async function openRead(path) {
  const f = await T().fs.open(path, { read: true });
  return {
    read: async buf => {
      let got = 0;
      while (got < buf.length) {
        const n = await f.read(buf.subarray(got));
        if (!n) break;
        got += n;
      }
      return got;
    },
    close: () => f.close(),
  };
}

export async function writeBytes(path, bytes) {
  await T().fs.writeFile(path, bytes);
}
export async function removeFile(path) {
  try {
    await T().fs.remove(path);
  } catch (e) {
    /* already gone */
  }
}
// a folder with what is in it (a saved mission); true when it is gone
export async function removeDir(path) {
  try {
    await T().fs.remove(path, { recursive: true });
  } catch (e) {
    try {
      for (const f of await T().fs.readDir(path)) await T().fs.remove(join(path, f.name), { recursive: true });
      await T().fs.remove(path);
    } catch (e2) {
      /* checked below */
    }
  }
  return !(await T()
    .fs.exists(path)
    .catch(() => false));
}
export async function fileExists(path) {
  try {
    return !!(await T().fs.exists(path));
  } catch (e) {
    return false;
  }
}
export async function makeDir(path) {
  try {
    await T().fs.mkdir(path, { recursive: true });
  } catch (e) {
    /* exists */
  }
}

// The file access of the data move (core/transferrun.js): the folders and files of the program, of another copy of it and of the backup files
export const dataIo = () => ({
  join,
  list: async dir => ((await T().fs.readDir(dir)) || []).map(e => ({ name: e.name, isDirectory: !!e.isDirectory })),
  read: path => T().fs.readFile(path),
  write: (path, bytes) => T().fs.writeFile(path, bytes),
  mkdir: path => makeDir(path),
  exists: path => fileExists(path),
  size: path => fileSize(path),
});

// Files dropped on the window. cb(files, {x, y}) on drop (x, y in CSS pixels); hover(true|false, {x, y}) while files are dragged over.
// Desktop: Tauri reports file paths (its own drop handling replaces the browser's); browser: normal drag and drop.
export async function onFilesDropped(cb, hover = () => {}) {
  const css = p => {
    const k = window.devicePixelRatio || 1;
    return p ? { x: p.x / k, y: p.y / k } : null;
  };
  if (isDesktop() && T().webview && T().webview.getCurrentWebview) {
    try {
      await T()
        .webview.getCurrentWebview()
        .onDragDropEvent(async ev => {
          const t = ev.payload.type,
            pos = css(ev.payload.position);
          if (t === 'enter' || t === 'over') hover(true, pos);
          else if (t === 'leave') hover(false, null);
          else if (t === 'drop') {
            hover(false, null);
            const files = [];
            for (const p of ev.payload.paths || []) {
              try {
                files.push(new File([await T().fs.readFile(p)], base(p)));
              } catch (e) {
                /* unreadable */
              }
            }
            if (files.length) cb(files, pos);
          }
        });
      return;
    } catch (e) {
      /* fall back to browser events */
    }
  }
  const at = e => ({ x: e.clientX, y: e.clientY });
  addEventListener('dragover', e => {
    if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) {
      e.preventDefault();
      hover(true, at(e));
    }
  });
  addEventListener('dragleave', e => {
    if (!e.relatedTarget) hover(false, null);
  });
  addEventListener('drop', e => {
    hover(false, null);
    if (e.dataTransfer && e.dataTransfer.files.length) {
      e.preventDefault();
      cb([...e.dataTransfer.files], at(e));
    }
  });
}

// A file of the program that could not be written (settings, squadron ...): the page that registered with onSaveFail(fn) tells the pilot (fn(name, error))
const failHooks = [];
export const onSaveFail = fn => failHooks.push(fn);
export function saveFailed(name, e) {
  for (const f of failHooks)
    try {
      f(name, e);
    } catch (x) {
      /* a hook that fails does not stop the others */
    }
}
// The program keeps its files next to the exe (portable): {ok, dir, why} after writing (and removing) a small file there. Always ok in the browser.
export async function canWriteAppDir() {
  if (!isDesktop()) return { ok: true, dir: '' };
  let dir = '';
  try {
    dir = await appDir();
    const p = join(dir, 'write-test.tmp');
    await T().fs.writeFile(p, new Uint8Array([111, 107]));
    await removeFile(p);
    return { ok: true, dir };
  } catch (e) {
    return { ok: false, dir, why: String((e && e.message) || e || '') };
  }
}

// Small settings files of a page (e.g. the map filters), kept next to config.json in the desktop app, in the browser storage otherwise.
export async function loadPrefs(name) {
  try {
    if (isDesktop()) return JSON.parse(await T().fs.readTextFile(join(await appDir(), name)));
    return JSON.parse(localStorage.getItem('bmscards.' + name) || 'null');
  } catch (e) {
    return null;
  }
}
const prefTimer = {};
const prefWait = {}; // what waits for its moment: file name -> the function that writes it (flushAll writes them at once)
function prefLater(name, write) {
  clearTimeout(prefTimer[name]);
  prefWait[name] = write;
  prefTimer[name] = setTimeout(() => {
    delete prefWait[name];
    write();
  }, 800);
}
export function savePrefs(name, obj) {
  // written a moment after the last change (the map view changes all the time)
  prefLater(name, async () => {
    if (frozen.has(name.toLowerCase())) return;
    try {
      const text = JSON.stringify(obj);
      if (isDesktop()) await T().fs.writeTextFile(join(await appDir(), name), text);
      else localStorage.setItem('bmscards.' + name, text);
    } catch (e) {
      saveFailed(name, e); // read-only folder, disk full ...
    }
  });
}
// For a file that must not be lost (the squadrons): two complete copies, see core/prefs.js
const prefIo = () => ({
  read: async n => {
    try {
      return isDesktop() ? await T().fs.readTextFile(join(await appDir(), n)) : localStorage.getItem('bmscards.' + n);
    } catch (e) {
      return null;
    }
  },
  write: async (n, t) => {
    if (isDesktop()) await T().fs.writeTextFile(join(await appDir(), n), t);
    else localStorage.setItem('bmscards.' + n, t);
  },
});
export const loadPrefsSafe = name => safeLoad(prefIo(), name);
const safeChain = {};
export function savePrefsSafe(name, obj) {
  prefLater(name, () => {
    // one write at a time: the next one waits for the one in progress
    safeChain[name] = (safeChain[name] || Promise.resolve()).then(async () => {
      if (frozen.has(name.toLowerCase())) return;
      try {
        await safeSave(prefIo(), name, JSON.stringify(obj));
      } catch (e) {
        saveFailed(name, e); // read-only folder, disk full ...
      }
    });
    return safeChain[name];
  });
}

// Closing the program must not lose the last change: a page that keeps a change waiting hands it over with beforeClose(fn),
// and flushAll() writes everything that still waits for its few hundred milliseconds.
const closeHooks = [];
export const beforeClose = fn => closeHooks.push(fn);
export async function flushAll() {
  for (const f of closeHooks) {
    try {
      await f();
    } catch (e) {
      /* a page that cannot hand over its change */
    }
  }
  const writes = Object.keys(prefWait).map(name => {
    clearTimeout(prefTimer[name]);
    const w = prefWait[name];
    delete prefWait[name];
    return w();
  });
  await Promise.all([...writes, ...Object.values(safeChain)]);
}

// Closing the program: ok() returns (a promise of) true to let it close, false to stay. Desktop: the window's close request; browser: the usual "leave this page?" question.
export async function onCloseGuard(ok, dirty = () => false) {
  if (isDesktop() && T().window && T().window.getCurrentWindow) {
    try {
      const w = T().window.getCurrentWindow();
      await w.onCloseRequested(async ev => {
        if (!(await ok())) {
          ev.preventDefault();
          return;
        }
        // the last changes are written before the window closes (a stuck disk does not keep it open)
        await Promise.race([flushAll(), new Promise(r => setTimeout(r, 3000))]);
      });
      return;
    } catch (e) {
      /* fall back */
    }
  }
  addEventListener('beforeunload', e => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  addEventListener('pagehide', () => {
    flushAll();
  });
}

// ---- window: opens maximized again when it was left maximized ------------------
export async function restoreWindow() {
  try {
    const w = T() && T().window && T().window.getCurrentWindow && T().window.getCurrentWindow();
    if (!w) return;
    let on = false;
    try {
      on = localStorage.getItem('bms.maximized') == '1';
    } catch (e) {}
    if (on) await w.maximize();
    let tm = 0;
    window.addEventListener('resize', () => {
      clearTimeout(tm);
      tm = setTimeout(async () => {
        try {
          localStorage.setItem('bms.maximized', (await w.isMaximized()) ? '1' : '0');
        } catch (e) {}
      }, 400);
    });
  } catch (e) {}
}
