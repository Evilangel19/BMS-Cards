// The loading bar for what takes a while (changing the theater, opening a campaign, the pictures of the map): one small bar for the whole program, at the bottom centre of
// the window, that says what is going on (1.5.0-beta.32, user: at the bottom, and less sensitive).
// It comes only when the work is not over after WAIT, and then it stays MIN at least, so it never flashes; it goes away by itself when the last task is over.
// busyStart(label) -> id; busySet(id, percent 0-100, label?); busyEnd(id); busyRun(label, async id => ...). Without a percent the bar moves back and forth.
// WAIT: up to one second a person keeps the thread and needs no sign that the program works (J. Nielsen, Usability Engineering, 1993, "Response times: the three important limits").
export const WAIT = 1000;
const TASKS = new Map(),
  MIN = 700, // ms: the time to read the label
  LAST = 250; // ms at 100% before it goes away
let seq = 0,
  sink = null,
  box = null,
  timer = 0,
  shown = 0,
  since = 0, // when the bar came up
  bye = 0;
const isOn = () => !!box && box.classList.contains('on'),
  due = () => [...TASKS.values()].some(t => Date.now() - t.t0 >= WAIT);
function hide() {
  clearTimeout(bye);
  bye = 0;
  if (box) box.classList.remove('on');
}
// While the program starts, the big bar of the start-up window shows the tasks instead of the small one: busySink((label, percent or -1) => ...), busySink(null) at the end
export function busySink(f) {
  sink = f || null;
  if (sink && TASKS.size) draw();
}
function draw() {
  if (sink) {
    const t = [...TASKS.values()].pop();
    if (t) sink(t.label, t.pct < 0 ? -1 : Math.min(97, Math.max(shown, t.pct)));
    hide();
    return;
  }
  if (!TASKS.size) {
    clearInterval(timer);
    timer = 0;
    hide();
    return;
  }
  if (!document.body) return;
  if (!box) {
    box = document.createElement('div');
    box.id = 'busybar';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = '<span></span><div class="ldb"><i></i></div>';
    document.body.append(box);
  }
  const t = [...TASKS.values()].pop(),
    bar = box.querySelector('.ldb'),
    i = bar.firstChild;
  box.firstChild.textContent = t.label;
  bar.classList.toggle('ind', t.pct < 0);
  if (t.pct >= 0) {
    // between two reports the bar creeps on slowly, so a long step does not look stuck
    shown = Math.max(shown, t.pct);
    i.style.width = Math.round(Math.min(97, shown)) + '%';
  }
  clearTimeout(bye);
  bye = 0;
  if (!isOn()) since = Date.now();
  box.classList.add('on');
}
function tick() {
  const t = [...TASKS.values()].pop();
  if (t && t.pct >= 0 && Date.now() - t.t0 >= WAIT) shown += Math.max(0, Math.min(97, t.pct + 12) - shown) * 0.06;
  draw();
}
export function busyStart(label, now) {
  const id = ++seq; // now: the bar is there at once (a long work asked with a button, or one that may freeze the window)
  if (!TASKS.size) shown = 0;
  TASKS.set(id, { label, pct: -1, t0: Date.now() - (now || sink ? WAIT : 0) });
  if (!timer)
    timer = setInterval(() => {
      if (due()) tick();
    }, 100);
  if (now || sink) draw();
  return id;
}
export function busySet(id, pct, label) {
  const t = TASKS.get(id);
  if (!t) return;
  t.pct = pct;
  if (label && label != t.label) {
    t.label = label;
    shown = 0; // another step: its own percent
  }
  if (pct >= 0) shown = Math.max(shown, pct);
  if (Date.now() - t.t0 >= WAIT) draw();
}
export function busyEnd(id) {
  TASKS.delete(id);
  if (!TASKS.size) {
    clearInterval(timer);
    timer = 0;
    if (isOn()) {
      // a moment at 100%, and not before the label could be read; a work that started meanwhile brings the bar back when it is due
      box.querySelector('.ldb').classList.remove('ind');
      box.querySelector('.ldb i').style.width = '100%';
      clearTimeout(bye);
      bye = setTimeout(() => !due() && hide(), Math.max(LAST, since + MIN - Date.now()));
      return;
    }
  }
  draw();
}
export async function busyRun(label, fn) {
  const id = busyStart(label);
  try {
    return await fn(id);
  } finally {
    busyEnd(id);
  }
}
// a promise that is already running: the bar is there until it is settled
export function busyWrap(label, promise) {
  const id = busyStart(label);
  const end = () => busyEnd(id);
  promise.then(end, end);
  return promise;
}
