/**
 * Every player position on the floor right now, from any source.
 * x and y run 0..1 from the top-left corner of the picture.
 */
export class PointerField {
  constructor() {
    this.points = new Map();
    this.lastMove = performance.now();
  }

  set(id, x, y) {
    const now = performance.now();
    const point = this.points.get(id);
    if (!point || Math.hypot(point.x - x, point.y - y) > 0.004) this.lastMove = now;
    this.points.set(id, { id, x, y, seen: now });
  }

  remove(id) {
    this.points.delete(id);
  }

  /** Drop sensor points that have not been reported for a while. */
  expire(prefix, maxAge) {
    const now = performance.now();
    for (const [id, point] of this.points) {
      if (id.startsWith(prefix) && now - point.seen > maxAge) this.points.delete(id);
    }
  }

  list() {
    return [...this.points.values()];
  }
}
