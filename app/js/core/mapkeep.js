// @ts-check
// The view (centre and zoom) a page leaves the lent map in, kept for when the page takes the map back (another tab, then this one again): the map
// comes back as it was left, unless what the page shows changed (its key: the flight, the target...), then the page fits it again.
export function mapKeep() {
  /** @type {{c: any, z: number, k: string} | null} */
  let v = null;
  /** @type {{c: any, z: number} | null} */
  let own = null;
  return {
    /** the page has just fitted the map to its plan: the view is the one of the page, not a choice of the pilot */
    fitted(map) {
      own = { c: map.getCenter(), z: map.getZoom() };
    },
    /** has the pilot moved or zoomed the map since the page fitted it (more than a few pixels: a view put back is rounded) */
    moved(map) {
      if (!own) return true;
      if (Math.abs(map.getZoom() - own.z) > 0.01) return true;
      const a = map.latLngToContainerPoint(own.c),
        b = map.latLngToContainerPoint(map.getCenter());
      return Math.hypot(a.x - b.x, a.y - b.y) > 6;
    },
    /** the view of the map as the page leaves it */
    save(map, k) {
      try {
        v = { c: map.getCenter(), z: map.getZoom(), k: String(k) };
      } catch (e) {
        v = null;
      }
    },
    /** the view put back when the key is the same: true, else false (the page fits the map) */
    restore(map, k) {
      if (!v || v.k !== String(k)) return false;
      try {
        map.invalidateSize();
        map.setView(v.c, v.z, { animate: false });
        return true;
      } catch (e) {
        return false;
      }
    },
  };
}
