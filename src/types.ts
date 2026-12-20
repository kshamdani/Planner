export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

// [label, colour]; colours follow your original mockup
export const CATS = {
  study: ["Study", "#c9d9a3"],
  work: ["Work", "#9ccbe8"],
  class: ["Class", "#b57be0"],
  sleep: ["Sleep", "#e0a93a"],
  prep: ["Getting ready / eating", "#5b8def"],
  commute: ["Commute", "#ea5a5a"],
  gym: ["Gym", "#3fb35f"],
  other: ["Other", "#a0a5af"],
} as const;

export type Category = keyof typeof CATS;
export const CAT_KEYS = Object.keys(CATS) as Category[];

export interface Task {
  id: string;
  name: string;
  day: number;   // 0 = Mon ... 6 = Sun
  start: number; // minutes since midnight
  end: number;   // minutes since midnight (1440 = midnight)
  cat: Category;
}
