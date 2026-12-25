// Pilots with different versions in one squadron: the parts of the ROE / SOP and their dates, the label of an old program (core/squadsync.js)
import { roeMeta, roeMerge, roeStamp, oldVersion, verOf } from '../app/js/core/squadsync.js';
let ok = true;
const ck = (n, c) => {
  ok &&= !!c;
  console.log(c ? 'ok  ' : 'FAIL', n);
};
const R = { bda: { tier: 'A', fx: false, c: { night: 'in' } } },
  R2 = { bda: { tier: 'B', fx: true, c: {} } },
  S = o => ({ ts: 10, roe: [], roeSec: [], roeRules: {}, ...o }),
  msg = q => JSON.parse(JSON.stringify({ ts: q.ts, ...roeMeta(q) })),
  has = q => Object.keys(q.roeRules).length == 1,
  // the message of an older release: no dates; before 1.4 no rules at all
  old = (q, rules) => {
    const m = msg(q);
    delete m.roeTs;
    if (!rules) delete m.roeRules;
    return m;
  };
let q = S({ roeRules: R });
ck('1.3 with a newer squadron: the rules stay', !roeMerge(q, old(S({ ts: 20 }), false)) && has(q));
ck('1.4 that lost the rules (an empty part): the rules stay', !roeMerge(q, old(S({ ts: 20 }), true)) && has(q));
q = S({ ts: 20 });
ck(
  'lost before the update, same date: filled by a pilot who has them',
  roeMerge(q, msg(S({ ts: 20, roeRules: R }))) && has(q)
);
q = S({ ts: 20 });
ck('... also by a 1.4 that has them', roeMerge(q, old(S({ ts: 20, roeRules: R }), true)) && has(q));
ck('the same again changes nothing', !roeMerge(q, old(S({ ts: 20, roeRules: R }), true)));
// the commander takes the rules off
const boss = S({ ts: 30, roeRules: {} });
roeStamp(boss, 'roeRules');
q = S({ ts: 20, roeRules: R });
ck('taken off by the commander: taken off here too', roeMerge(q, msg(boss)) && !has(q) && q.roeTs.roeRules == 30);
ck(
  '... and a pilot left behind does not bring them back',
  !roeMerge(boss, msg(S({ ts: 20, roeRules: R }))) && !has(boss)
);
ck('... nor a 1.4 left behind', !roeMerge(boss, old(S({ ts: 20, roeRules: R }), true)) && !has(boss));
// the name of the squadron travels faster than its rules: B has the date 40 from a 1.3, the rules of date 35 arrive later
const b35 = S({ ts: 35, roeRules: R2 });
roeStamp(b35, 'roeRules');
q = S({ ts: 40, roeRules: R });
ck(
  'a part with a newer date wins on a squadron with a newer date',
  roeMerge(q, msg(b35)) && q.roeRules.bda.tier == 'B' && q.ts == 40
);
q = S({ ts: 20, roeRules: R });
ck(
  'a commander with 1.4 changes the rules: they arrive',
  roeMerge(q, old(S({ ts: 50, roeRules: R2 }), true)) && q.roeRules.bda.tier == 'B'
);
q = S({ ts: 35, roeRules: R2, roeTs: { roeRules: 35 } });
ck(
  '... on rules with a date too, and take the date of the squadron',
  roeMerge(q, old(S({ ts: 50, roeRules: R }), true)) && q.roeTs.roeRules == 50
);
ck('the parts are independent', !roeMerge(S({ ts: 5, roeRules: R }), { ts: 5, roeTs: {} }));
ck('the version of a pilot', verOf('1.5.0-beta.36') && !verOf('<b>') && !verOf(7) && !verOf(undefined));
ck(
  'the label: old, silent, the same, newer, never linked',
  oldVersion('1.5.0-beta.36', '1.5.0') == '1.5.0-beta.36' &&
    oldVersion('', '1.5.0') == 'older than 1.5' &&
    !oldVersion('1.5.0', '1.5.0') &&
    !oldVersion('1.6.0', '1.5.0') &&
    !oldVersion(undefined, '1.5.0')
);
process.exit(ok ? 0 : 1);
