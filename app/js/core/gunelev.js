// The elevation of the AAA and SHORAD seen: their ceiling is over the gun, the floor of a kill box and the minimum altitude of a CAS are over the sea
// (1.5.0-beta.42). The terrain is read later than the plan: apply() puts on the threats what is known (t.el, ft MSL), load() reads the rest once.
/** @param {() => ((pts: {x: number, y: number}[]) => Promise<(number|null)[]|null>) | null | undefined} get the reader of the terrain, now */
export function gunElev(get) {
  const M = new Map(), // place -> ft, or a promise while it is read
    key = t => t.x.toFixed(2) + ',' + t.y.toFixed(2),
    guns = T => T.filter(t => t.kind == 'aaa');
  return {
    apply(T) {
      guns(T).forEach(t => {
        const v = M.get(key(t));
        if (typeof v == 'number') t.el = v;
      });
    },
    /** true when an elevation that was not known is read now */
    async load(T) {
      const read = get(),
        L = read ? guns(T).filter(t => !M.has(key(t))) : [],
        wait = guns(T)
          .map(t => M.get(key(t)))
          .filter(v => v instanceof Promise);
      if (L.length) {
        const job = Promise.resolve(read(L.map(t => ({ x: t.x, y: t.y }))))
          .catch(() => null)
          .then(h => {
            L.forEach((t, i) => {
              const v = h && h[i];
              if (v != null && isFinite(v)) M.set(key(t), Math.max(0, Math.round(v)));
              else M.delete(key(t)); // no terrain: asked again the next time
            });
            return !!h;
          });
        L.forEach(t => M.set(key(t), job));
        wait.push(job);
      }
      return (await Promise.all(wait)).some(Boolean);
    },
  };
}
