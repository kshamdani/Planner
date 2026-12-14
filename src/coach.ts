import { CAT_KEYS, CATS, Category, DAYS, Task } from "./types";
import { cover, hhmm, segs } from "./time";

const idx = (k: Category) => CAT_KEYS.indexOf(k) + 1;

function weeklyMinutes(cov: Uint8Array[]): number[] {
  const tot = new Array<number>(CAT_KEYS.length + 1).fill(0);
  for (const d of cov) for (let i = 0; i < 1440; i++) tot[d[i]]++;
  return tot; // tot[0] = unplanned
}
const h1 = (m: number) => (m / 60).toFixed(1);
const span = (d: number, s: number, e: number) => `${DAYS[d]} ${hhmm(s)}–${hhmm(e % 1440)}`;

/** Rule-based suggestions. Runs instantly, on-device, no AI needed. */
export function tips(tasks: Task[]): string[] {
  if (!tasks.length) return ["Add a few tasks and I’ll suggest improvements to your week."];
  const cov = cover(tasks);
  const tot = weeklyMinutes(cov);
  const out: string[] = [];

  const sleep = tot[idx("sleep")];
  if (!sleep) out.push("No sleep blocks yet. Add them so your free-time numbers are accurate.");
  else if (sleep / 7 < 420) out.push(`Sleep averages ${h1(sleep / 7)}h a night. Most adults do best with 7–9h, so consider moving a late task or an early start.`);
  else if (sleep / 7 > 540) out.push(`Sleep averages ${h1(sleep / 7)}h a night, which is on the long side. Check that the blocks are accurate.`);

  // long back-to-back focus runs
  const focus = [idx("study"), idx("work")];
  const runs: string[] = [];
  cov.forEach((d, day) => {
    let start = -1;
    for (let i = 0; i <= 1440; i++) {
      const on = i < 1440 && focus.includes(d[i]);
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        if (i - start > 180) runs.push(`${span(day, start, i)} is ${h1(i - start)}h of study/work with no break. Add a 10–15 minute break or split it.`);
        start = -1;
      }
    }
  });
  out.push(...runs.slice(0, 2));

  const gymDays = cov.filter((d) => d.includes(idx("gym"))).length;
  if (gymDays === 0) out.push("No workouts planned. Even two or three short sessions a week help energy and focus.");
  else if (gymDays < 3) out.push(`Only ${gymDays} gym day${gymDays > 1 ? "s" : ""} planned. Consider adding one more.`);

  const commute = tot[idx("commute")];
  if (commute > 480) out.push(`Commuting takes ${h1(commute)}h a week. Batch errands or use that time for something low-effort like reading.`);

  cov.forEach((d, day) => {
    let free = 0;
    for (let i = 0; i < 1440; i++) if (!d[i]) free++;
    if (free < 60) out.push(`${DAYS[day]} has almost no free time. Leave a buffer for delays and rest.`);
    else if (sleep && free > 600) out.push(`${DAYS[day]} has ${h1(free)}h unplanned. Room for study, exercise, or rest.`);
  });

  const late = cov.findIndex((d) => d.subarray(1380).some((v) => focus.includes(v)));
  if (late >= 0) out.push(`${DAYS[late]} has study/work after 23:00. Late sessions tend to cost more in sleep than they give back.`);

  if (tot[idx("prep")] < 300) out.push("Few getting-ready/eating blocks. Meals and morning routines are easy to squeeze out, so they’re worth scheduling.");

  let clashes = 0;
  for (let a = 0; a < tasks.length; a++)
    for (let b = a + 1; b < tasks.length; b++)
      if (segs(tasks[a]).some(([d1, s1, e1]) => segs(tasks[b]).some(([d2, s2, e2]) => d1 === d2 && s1 < e2 && s2 < e1))) clashes++;
  if (clashes) out.push(`${clashes} pair${clashes > 1 ? "s" : ""} of tasks overlap. Resolve them so your totals are reliable.`);

  return out.length ? out.slice(0, 8) : ["Your week looks balanced. Nothing stands out."];
}

/** Compact text summary of the week for the on-device AI. */
export function buildPrompt(tasks: Task[]): string {
  const cov = cover(tasks);
  const tot = weeklyMinutes(cov);
  const lines = [...tasks]
    .sort((a, b) => a.day - b.day || a.start - b.start)
    .slice(0, 120)
    .map((t) => `${span(t.day, t.start, t.end)} ${CATS[t.cat][0]}: ${t.name}`);
  return [
    "Weekly hours by category:",
    ...CAT_KEYS.map((k, i) => `- ${CATS[k][0]}: ${h1(tot[i + 1])}h`),
    `- Unplanned: ${h1(tot[0])}h`,
    "",
    "Schedule:",
    ...lines,
    "",
    "Issues already detected:",
    ...tips(tasks).map((t) => `- ${t}`),
    "",
    "Give 5 specific, practical suggestions to improve this week. Mention days and times.",
  ].join("\n");
}
