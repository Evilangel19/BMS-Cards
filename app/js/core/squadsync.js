// What the pilots of a squadron tell each other when their programs have different versions (pure).
// The ROE / SOP of the squadron: three parts, each with the date of its last change (q.roeTs). Before 1.5 there was only the date of the squadron: a
// program that did not know a part (the rules before 1.4, the other two before 1.2) passed the squadron on with the same date and without the part,
// and the others lost it.
import { cleanSqPresets, cleanCustom, cleanRules } from './roesop.js';
import { APP_VERSION, parseVer, cmpVer } from './version.js';

const PARTS = { roe: cleanSqPresets, roeSec: cleanCustom, roeRules: cleanRules },
  isEmpty = v => !Object.keys(v).length,
  stampOf = (o, f) => (o && o.roeTs && +o.roeTs[f]) || 0;
// the parts for the message (the names the older programs read) and their dates (0: changed before there was one)
export function roeMeta(q) {
  const out = { roeTs: {} };
  for (const f in PARTS) {
    out[f] = PARTS[f](q[f]);
    out.roeTs[f] = stampOf(q, f);
  }
  return out;
}
// the commander changed a part: its date is the one of the squadron
export function roeStamp(q, f) {
  q.roeTs = { ...q.roeTs, [f]: q.ts };
}
// the squadron m of another pilot -> true when a part of q changed. To be called before q takes the date of m.
// - From a program with the dates: the newer part wins, also when it is empty (the commander took it off). With the same date a full part fills an
//   empty one, and between two full parts the squadron with the newer date wins.
// - From an older program: an empty part can be one it lost, so it never empties ours; a full one counts when its squadron is newer, or when we have
//   nothing and never saw it changed.
export function roeMerge(q, m) {
  const mts = +m.ts || 0,
    newer = mts > (+q.ts || 0);
  let changed = false;
  for (const f in PARTS) {
    const a = PARTS[f](q[f]),
      b = PARTS[f](m[f]),
      ta = stampOf(q, f),
      tb = stampOf(m, f);
    if (JSON.stringify(a) == JSON.stringify(b)) {
      if (tb > ta) {
        q.roeTs = { ...q.roeTs, [f]: tb };
        changed = true;
      }
      continue;
    }
    let take;
    if (m.roeTs) take = tb > ta || (tb == ta && !isEmpty(b) && (isEmpty(a) || newer));
    else take = !isEmpty(b) && (newer || (isEmpty(a) && !ta));
    if (!take) continue;
    q[f] = b;
    q.roeTs = { ...q.roeTs, [f]: m.roeTs ? tb : newer && ta ? mts : ta };
    changed = true;
  }
  return changed;
}

// ---- the version of the program of each pilot ----
// what came from a pilot: a version, or '' when his program does not tell it (all those before 1.5.0-beta.36)
export const verOf = v => (typeof v == 'string' && v.length < 40 && parseVer(v) ? v : '');
// the label of a program older than this one, else ''. undefined: this pilot was never linked, nothing is known
export function oldVersion(v, mine = APP_VERSION) {
  if (v === undefined || v === null) return '';
  const s = verOf(v);
  return !s ? 'older than 1.5' : cmpVer(s, mine) < 0 ? s : '';
}
