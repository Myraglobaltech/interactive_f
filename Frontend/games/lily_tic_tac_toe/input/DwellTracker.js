/**
 * Turns "someone is standing here" into "this pad is chosen".
 *
 * Targets are circles: { id, x, y, r, ms }. A pad locks after a point has
 * stayed in it for `ms`. Stepping off drains it quickly.
 */
export class DwellTracker {
  constructor({ graceMs }) {
    this.graceMs = graceMs;
    this.targets = [];
    this.progress = new Map(); // target id -> { value, away }
    this.stale = new Map(); // point id -> target it must leave first
    this.owners = new Map(); // point id -> player who last locked with it
    this.needsRearm = false;
  }

  /**
   * @param rearm true when a new screen or round appears: anyone already
   * standing on a pad has to step off it once, so nothing locks by surprise.
   */
  setTargets(targets, { rearm = false } = {}) {
    this.targets = targets;
    // Every turn starts from zero: time spent waiting is never carried over
    this.progress.clear();
    if (rearm) this.needsRearm = true;
  }

  valueOf(id) {
    return this.progress.get(id)?.value ?? 0;
  }

  targetAt(point) {
    return this.targets.find((t) => Math.hypot(point.x - t.x, point.y - t.y) <= t.r);
  }

  /** @returns id of the target that locked during this update, or null */
  update(points, dtMs, player = null) {
    const present = new Set(points.map((p) => p.id));
    for (const id of this.stale.keys()) if (!present.has(id)) this.stale.delete(id);
    for (const id of this.owners.keys()) if (!present.has(id)) this.owners.delete(id);

    // With tracked people on the floor, the opponent can wait on a free pad
    // without choosing it for you. A lone point always counts.
    const isRival = (p) => player && this.owners.has(p.id) && this.owners.get(p.id) !== player;
    const active = points.some((p) => !isRival(p)) ? points.filter((p) => !isRival(p)) : points;

    const occupied = new Map();
    for (const point of active) {
      const target = this.targetAt(point);
      if (this.needsRearm && target) this.stale.set(point.id, target.id);
      if (this.stale.has(point.id)) {
        if (target?.id === this.stale.get(point.id)) continue;
        this.stale.delete(point.id);
      }
      if (target) occupied.set(target.id, point.id);
    }
    this.needsRearm = false;

    let locked = null;
    for (const target of this.targets) {
      const entry = this.progress.get(target.id) ?? { value: 0, away: 0 };
      if (occupied.has(target.id)) {
        entry.away = 0;
        entry.value += dtMs / target.ms;
        if (entry.value >= 1 && locked === null) {
          locked = target.id;
          if (player) this.owners.set(occupied.get(target.id), player);
        }
      } else if (entry.value > 0) {
        entry.away += dtMs;
        if (entry.away > this.graceMs) entry.value = Math.max(0, entry.value - (dtMs / target.ms) * 6);
      }
      entry.value = Math.min(1, entry.value);
      this.progress.set(target.id, entry);
    }
    if (locked !== null) this.progress.delete(locked);
    return locked;
  }

  forgetOwners() {
    this.owners.clear();
  }
}
