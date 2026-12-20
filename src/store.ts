import { b64, decrypt, derive, encrypt, randomBytes, unb64 } from "./crypto";
import { CATS, Task } from "./types";

const KEY = "planner:v1";

export type Plain = { v: 1; enc: 0; tasks: Task[] };
export type Encrypted = { v: 1; enc: 1; salt: string; iv: string; ct: string };
export type Stored = Plain | Encrypted;

export const state = {
  tasks: [] as Task[],
  key: null as CryptoKey | null,
  salt: null as Uint8Array<ArrayBuffer> | null,
};

/** Validates anything loaded from storage or pasted in. Throws on bad data. */
export function sanitize(list: unknown): Task[] {
  if (!Array.isArray(list)) throw new Error("bad data");
  return list.slice(0, 5000).map((x: unknown) => {
    const t = x as Record<string, unknown>;
    const ok =
      t && typeof t.id === "string" && t.id.length < 64 && typeof t.name === "string" &&
      Number.isInteger(t.day) && (t.day as number) >= 0 && (t.day as number) < 7 &&
      Number.isInteger(t.start) && (t.start as number) >= 0 && (t.start as number) < 1440 &&
      Number.isInteger(t.end) && (t.end as number) >= 0 && (t.end as number) <= 1440 &&
      typeof t.cat === "string" && Object.prototype.hasOwnProperty.call(CATS, t.cat);
    if (!ok) throw new Error("bad task");
    return { ...(t as unknown as Task), name: (t.name as string).slice(0, 60) };
  });
}

export function readStored(): Stored | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null;
  } catch {
    return null;
  }
}

export function loadPlain(s: Stored | null): Task[] {
  try {
    return s && s.enc === 0 ? sanitize(s.tasks) : [];
  } catch {
    return [];
  }
}

export async function blob(): Promise<Stored> {
  if (!state.key || !state.salt) return { v: 1, enc: 0, tasks: state.tasks };
  const { iv, ct } = await encrypt(state.key, JSON.stringify(state.tasks));
  return { v: 1, enc: 1, salt: b64(state.salt.buffer), iv, ct };
}

export async function persist(): Promise<boolean> {
  try {
    localStorage.setItem(KEY, JSON.stringify(await blob()));
    return true;
  } catch {
    return false;
  }
}

export function lock(): void {
  state.tasks = [];
  state.key = null;
}

export async function unlock(pass: string): Promise<void> {
  const raw = readStored();
  if (!raw || raw.enc !== 1) throw new Error("not encrypted");
  const salt = unb64(raw.salt);
  const key = await derive(pass, salt);
  state.tasks = sanitize(JSON.parse(await decrypt(key, raw.iv, raw.ct)));
  state.key = key;
  state.salt = salt;
}

export async function setPassphrase(pass: string): Promise<boolean> {
  state.salt = randomBytes(16);
  state.key = await derive(pass, state.salt);
  return persist();
}

export async function removePassphrase(): Promise<boolean> {
  state.key = null;
  state.salt = null;
  return persist();
}

/** Restores from backup text. Returns "locked" if the backup is encrypted. */
export async function importText(text: string): Promise<"locked" | "loaded"> {
  const o = JSON.parse(text) as Partial<Stored>;
  if (o && o.enc === 1) {
    if (typeof o.salt !== "string" || typeof o.iv !== "string" || typeof o.ct !== "string") throw new Error("bad backup");
    localStorage.setItem(KEY, JSON.stringify({ v: 1, enc: 1, salt: o.salt, iv: o.iv, ct: o.ct }));
    lock();
    return "locked";
  }
  state.tasks = sanitize((o as Partial<Plain>).tasks);
  state.key = null;
  state.salt = null;
  await persist();
  return "loaded";
}

export function erase(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  lock();
}
