import "./style.css";
import { CATS, CAT_KEYS, DAYS, Task } from "./types";
import { cover, hhmm, segs, toMin } from "./time";
import * as store from "./store";
import { buildPrompt, tips } from "./coach";
import { aiSupported, runCoach } from "./ai";

const IDLE_MS = 5 * 60 * 1000; // auto-lock after 5 minutes (encrypted planners only)
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Child = string | HTMLElement | null;
function h(tag: string, props: Record<string, string | EventListener> = {}, ...kids: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "text") e.textContent = v as string;
    else if (k === "style") e.style.cssText = v as string; // CSSOM, allowed by the CSP
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v as EventListener);
    else e.setAttribute(k, v as string);
  }
  for (const c of kids) if (c !== null) e.append(c); // strings become text nodes, never HTML
  return e;
}
function say(id: string, text: string, err = false): void {
  const e = $(id);
  e.textContent = text;
  e.className = "msg" + (err ? " err" : "");
}
const endLabel = (t: Task) => hhmm(t.end === 1440 ? 0 : t.end);

let editId: string | null = null;
let idleTimer: number | undefined;
let eraseArmed = false;

/* ---------- lock / app switching ---------- */
function showLock(): void {
  store.lock();
  editId = null;
  $("app").hidden = true;
  $("lock").hidden = false;
  $<HTMLInputElement>("lockPass").value = "";
  clearTimeout(idleTimer);
  $("aiOut").textContent = ""; // never leave schedule-derived text on screen while locked
}
function showApp(): void {
  $("lock").hidden = true;
  $("app").hidden = false;
  $("lockNow").hidden = !store.state.key;
  $("rmPass").hidden = !store.state.key;
  render();
  arm();
}
function arm(): void {
  clearTimeout(idleTimer);
  if (store.state.key) idleTimer = window.setTimeout(showLock, IDLE_MS);
}
for (const ev of ["keydown", "pointerdown"]) document.addEventListener(ev, arm, true);

async function unlock(): Promise<void> {
  try {
    await store.unlock($<HTMLInputElement>("lockPass").value);
    say("lockMsg", "");
    showApp();
  } catch {
    say("lockMsg", "Wrong passphrase.", true);
  }
}

/* ---------- rendering ---------- */
function render(): void {
  const tasks = store.state.tasks;
  const cov = cover(tasks);

  const week = $("week");
  week.textContent = "";
  for (let d = 0; d < 7; d++) {
    const track = h("div", { class: "track" });
    for (const t of tasks) {
      for (const [day, s, e] of segs(t)) {
        if (day !== d) continue;
        const w = (e - s) / 14.4;
        track.append(h("button", {
          class: "bar",
          style: `left:${s / 14.4}%;width:${w}%;background:${CATS[t.cat][1]}`,
          title: `${t.name} · ${CATS[t.cat][0]} · ${hhmm(t.start)}–${endLabel(t)}`,
          text: w > 7 ? t.name : "",
          onclick: () => startEdit(t.id),
        }));
      }
    }
    let free = 0;
    for (let i = 0; i < 1440; i++) if (!cov[d][i]) free++;
    week.append(h("div", { class: "day" }, h("strong", { text: DAYS[d] }), track, h("div", { class: "free", text: `${(free / 60).toFixed(1)}h free` })));
  }

  const sc = $("scale");
  sc.textContent = "";
  for (const x of [0, 3, 6, 9, 12, 15, 18, 21, 24]) sc.append(h("span", { style: `left:${(x / 24) * 100}%`, text: String(x) }));

  const lg = $("legend");
  lg.textContent = "";
  for (const k of CAT_KEYS) lg.append(h("span", {}, h("i", { class: "sw", style: `background:${CATS[k][1]}` }), CATS[k][0]));

  // weekly totals (overlaps are counted once, by the newest category)
  const tot = new Array<number>(CAT_KEYS.length + 1).fill(0);
  for (const day of cov) for (let i = 0; i < 1440; i++) tot[day[i]]++;
  const sm = $("summary");
  sm.textContent = "";
  const row = (label: string, mins: number, colour: string) =>
    sm.append(h("div", { class: "sum" }, h("span", { text: label }),
      h("div", { class: "meter" }, h("i", { style: `width:${(mins / 10080) * 100}%;background:${colour}` })),
      h("span", { class: "num", text: `${(mins / 60).toFixed(1)}h` })));
  CAT_KEYS.forEach((k, i) => row(CATS[k][0], tot[i + 1], CATS[k][1]));
  row("Unplanned", tot[0], "var(--muted)");


  const ls = $("list");
  ls.textContent = "";
  const sorted = [...tasks].sort((a, b) => a.day - b.day || a.start - b.start);
  for (const t of sorted) {
    ls.append(h("tr", {},
      h("td", { text: DAYS[t.day] }),
      h("td", { text: `${hhmm(t.start)}–${endLabel(t)}` }),
      h("td", { text: t.name }),
      h("td", { text: CATS[t.cat][0] }),
      h("td", {}, h("button", { text: "Edit", onclick: () => startEdit(t.id) }), " ",
        h("button", { class: "danger", text: "Delete", onclick: () => void remove(t.id) }))));
  }
  if (!sorted.length) ls.append(h("tr", {}, h("td", { text: "No tasks yet." })));
  renderTips();
}

/* ---------- task actions ---------- */
function resetForm(): void {
  editId = null;
  $<HTMLInputElement>("fName").value = "";
  $("formTitle").textContent = "Add a task";
  $("fSave").textContent = "Add";
  $("fCancel").hidden = true;
}
function startEdit(id: string): void {
  const t = store.state.tasks.find((x) => x.id === id);
  if (!t) return;
  editId = id;
  $<HTMLInputElement>("fName").value = t.name;
  $<HTMLSelectElement>("fDay").value = String(t.day);
  $<HTMLInputElement>("fStart").value = hhmm(t.start);
  $<HTMLInputElement>("fEnd").value = endLabel(t);
  $<HTMLSelectElement>("fCat").value = t.cat;
  $("formTitle").textContent = "Edit task";
  $("fSave").textContent = "Save changes";
  $("fCancel").hidden = false;
  $("fName").focus();
}
async function save(): Promise<void> {
  const name = $<HTMLInputElement>("fName").value.trim();
  const s = toMin($<HTMLInputElement>("fStart").value);
  const e = toMin($<HTMLInputElement>("fEnd").value);
  if (!name) return say("fMsg", "Give the task a name.", true);
  if (Number.isNaN(s) || Number.isNaN(e)) return say("fMsg", "Enter a valid start and end time.", true);
  if (s === e) return say("fMsg", "Start and end can’t be the same.", true);

  const task: Task = {
    id: editId ?? crypto.randomUUID(),
    name, day: +$<HTMLSelectElement>("fDay").value, start: s, end: e,
    cat: $<HTMLSelectElement>("fCat").value as Task["cat"],
  };
  const cov = cover(store.state.tasks, editId);
  const clash = segs(task).some(([d, a, b]) => cov[d].subarray(a, b).some((v) => v));

  store.state.tasks = editId
    ? store.state.tasks.map((x) => (x.id === editId ? task : x))
    : [...store.state.tasks, task];
  resetForm();
  render();
  if (await store.persist()) say("fMsg", clash ? "Saved, but it overlaps another task. The newest category shows in totals." : "Saved.", clash);
  else say("fMsg", "Couldn’t save: browser storage is unavailable. Use Backup to keep your data.", true);
}
async function remove(id: string): Promise<void> {
  store.state.tasks = store.state.tasks.filter((t) => t.id !== id);
  if (editId === id) resetForm();
  render();
  await store.persist();
}

/* ---------- security and backup ---------- */
async function setPass(): Promise<void> {
  const input = $<HTMLInputElement>("newPass");
  if (input.value.length < 8) return say("secMsg", "Use at least 8 characters.", true);
  say("secMsg", "Encrypting…");
  const ok = await store.setPassphrase(input.value);
  input.value = "";
  $("lockNow").hidden = false;
  $("rmPass").hidden = false;
  arm();
  say("secMsg", ok ? "Encryption is on. Don’t lose the passphrase." : "Couldn’t save to browser storage.", !ok);
}
async function rmPass(): Promise<void> {
  await store.removePassphrase();
  clearTimeout(idleTimer);
  $("lockNow").hidden = true;
  $("rmPass").hidden = true;
  say("secMsg", "Encryption removed. Data is stored unencrypted.");
}
async function exportBackup(): Promise<void> {
  $<HTMLTextAreaElement>("bakText").value = JSON.stringify(await store.blob());
  say("bakMsg", store.state.key ? "Encrypted backup shown." : "Unencrypted backup shown. Keep it private.");
}
async function importBackup(): Promise<void> {
  try {
    const result = await store.importText($<HTMLTextAreaElement>("bakText").value);
    if (result === "locked") {
      showLock();
      say("lockMsg", "Backup restored. Enter its passphrase.");
    } else {
      showApp();
      say("bakMsg", `Restored ${store.state.tasks.length} tasks.`);
    }
  } catch {
    say("bakMsg", "That backup text isn’t valid.", true);
  }
}

/* ---------- coach ---------- */
function renderTips(): void {
  const ul = $("tips");
  ul.textContent = "";
  for (const t of tips(store.state.tasks)) ul.append(h("li", { text: t }));
}
let aiBusy = false;
async function runAi(): Promise<void> {
  if (aiBusy) return;
  if (!store.state.tasks.length) return say("aiMsg", "Add some tasks first.", true);
  if (!aiSupported()) return say("aiMsg", "This browser has no WebGPU, so the on-device AI can’t run here. The built-in tips above still work. Try a recent Chrome or Edge on a laptop or desktop.", true);
  aiBusy = true;
  const btn = $<HTMLButtonElement>("aiRun");
  const out = $("aiOut");
  btn.disabled = true;
  out.textContent = "";
  try {
    await runCoach(buildPrompt(store.state.tasks), (t) => say("aiMsg", t), (t) => { out.textContent += t; });
    say("aiMsg", "Done. AI suggestions can be wrong, so treat them as ideas.");
  } catch {
    say("aiMsg", "The AI couldn’t start (download blocked, not enough memory, or no GPU). The built-in tips still work.", true);
  } finally {
    aiBusy = false;
    btn.disabled = false;
  }
}

/* ---------- wiring ---------- */
for (const k of CAT_KEYS) $("fCat").append(h("option", { value: k, text: CATS[k][0] }));
DAYS.forEach((n, i) => $("fDay").append(h("option", { value: String(i), text: n })));

$("fSave").onclick = () => void save();
$("fCancel").onclick = () => { resetForm(); say("fMsg", ""); };
$("secBtn").onclick = () => { $("secPanel").hidden = !$("secPanel").hidden; };
$("bakBtn").onclick = () => { $("bakPanel").hidden = !$("bakPanel").hidden; };
$("setPass").onclick = () => void setPass();
$("rmPass").onclick = () => void rmPass();
$("lockNow").onclick = showLock;
$("bakExport").onclick = () => void exportBackup();
$("bakImport").onclick = () => void importBackup();
$("bakCopy").onclick = () => {
  const t = $<HTMLTextAreaElement>("bakText");
  t.select();
  navigator.clipboard.writeText(t.value).then(
    () => say("bakMsg", "Copied."),
    () => say("bakMsg", "Select the text and copy it manually.", true),
  );
};
$("aiRun").onclick = () => void runAi();
$("unlockBtn").onclick = () => void unlock();
$("lockPass").onkeydown = (e) => { if ((e as KeyboardEvent).key === "Enter") void unlock(); };
$("eraseBtn").onclick = () => {
  if (!eraseArmed) {
    eraseArmed = true;
    $("eraseBtn").textContent = "Click again to permanently erase everything";
    return;
  }
  store.erase();
  eraseArmed = false;
  $("eraseBtn").textContent = "Forgot it? Erase all data";
  showApp();
};

/* ---------- start ---------- */
const stored = store.readStored();
if (stored && stored.enc === 1) showLock();
else {
  store.state.tasks = store.loadPlain(stored);
  showApp();
}
