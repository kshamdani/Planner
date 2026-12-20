import { CAT_KEYS, Task } from "./types";

export function toMin(s: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  if (!m) return NaN;
  const h = +m[1], min = +m[2];
  return h > 23 || min > 59 ? NaN : h * 60 + min;
}

export function hhmm(m: number): string {
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
}

export type Segment = [day: number, start: number, end: number];

/** Splits a task into per-day pieces. A task past midnight continues on the next day. */
export function segs(t: Task): Segment[] {
  if (t.end > t.start) return [[t.day, t.start, t.end]];
  const out: Segment[] = [[t.day, t.start, 1440]];
  if (t.end > 0) out.push([(t.day + 1) % 7, 0, t.end]);
  return out;
}

/** One array of 1440 minutes per day; each value is the category index + 1 (0 = unplanned). */
export function cover(tasks: Task[], skipId?: string | null): Uint8Array[] {
  const days = Array.from({ length: 7 }, () => new Uint8Array(1440));
  for (const t of tasks) {
    if (t.id === skipId) continue;
    const c = CAT_KEYS.indexOf(t.cat) + 1;
    for (const [d, s, e] of segs(t)) days[d].fill(c, s, e);
  }
  return days;
}
