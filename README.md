# Week Planner

**See your whole week as seven 24 hour bars, and find out where your hours actually go.**

A private, local-first planner for people who want to squeeze more out of every day. Type in a task, and it appears on a colour-coded timeline. No account, no server, no tracking. Your schedule never leaves your device.

<!-- Add a screenshot or GIF here:
![Week Planner screenshot](docs/screenshot.png) -->

---

## What it does

- **Seven timelines, Monday to Sunday.** Each day is a 24 hour bar, with tasks drawn as coloured blocks.
- **Just type it in.** Enter a name, day, start and end time, and category. It's graphed instantly, with no drag and draw.
- **Midnight-proof.** A sleep block from 22:00 to 06:00 splits across two days automatically, and Sunday wraps back to Monday.
- **Spot wasted hours.** Every day shows its free hours, and a weekly breakdown shows how your 168 hours are split between sleep, study, work, gym and everything else.
- **A coach that reads your week.** Built-in tips flag short sleep, marathon study sessions with no break, missing workouts, long commutes, overlaps, and more.
- **Optional on-device AI.** One click runs a small AI model *inside your browser* to suggest improvements. No API key, no account.

| Category | Colour |
|---|---|
| Study | pale green |
| Work | light blue |
| Class | purple |
| Sleep | amber |
| Getting ready / eating | blue |
| Commute | red |
| Gym | green |
| Other | grey |

---

## Privacy and security

Everything is designed around one rule: **your data stays on your device.**

| Feature | How it works |
|---|---|
| **Local-only storage** | Tasks are saved in your browser’s `localStorage`. Nothing is uploaded, and there is no backend. |
| **Optional encryption** | Set a passphrase and your data is encrypted with **AES-256-GCM**. The key is derived with **PBKDF2** (SHA-256, 600,000 rounds, random salt), and a fresh IV is used on every save. |
| **Key never stored** | The passphrase is never saved. The derived key is non-extractable and lives in memory only. |
| **Autolock** | An encrypted planner locks itself after 5 minutes of inactivity and clears the screen. |
| **Strict CSP** | The built app ships a Content Security Policy that blocks outside scripts and styles. |
| **No HTML injection** | All text is rendered as text, never as HTML. |
| **Validated data** | Anything loaded from storage or restored from a backup is checked before it’s used. |
| **Backups you control** | Copy your data as text (encrypted if you set a passphrase) and restore it anywhere. |

```mermaid
flowchart LR
    A[You type a task] --> B[Validated in the browser]
    B --> C{Passphrase set?}
    C -- yes --> D[AES-256-GCM encrypt]
    C -- no --> E[Plain JSON]
    D --> F[(localStorage)]
    E --> F
    F -. never leaves your device .-> G[No server]
```

### Honest limits

- **A forgotten passphrase can’t be recovered.** There is no reset, by design.
- **Without a passphrase, data is stored unencrypted.** Anyone using your unlocked device could read it.
- **Clearing site data erases your tasks.** Use **Backup** regularly.
- **No sync between devices.** Move data with Backup.

---

## The coach

**Built-in tips (always on).** Rule based and instant, with no AI and no download. It looks at sleep per night, back to back focus runs over 3 hours, workout days, commute time, packed or empty days, late night sessions, meal blocks, and overlapping tasks.

**On device AI (optional).** Click **Run AI coach** and a small language model (Llama 3.2 1B, via [WebLLM](https://github.com/mlc-ai/web-llm)) runs in your browser using WebGPU. It reads a summary of your week and writes five specific suggestions with days and times.

- No API key, no account, no server.
- The first run downloads about 700 MB of model files, which are then cached.
- Needs a recent Chrome or Edge on a laptop or desktop.
- A small model gives modest advice. Treat it as ideas, not instructions.

---

## How to Run

You need [Node.js](https://nodejs.org) (LTS).

```bash
git clone https://github.com/YOUR-USERNAME/week-planner.git
cd week-planner
npm install
npm run dev
```

Open the link it prints (usually `http://localhost:5173`).

To try the secured production build:

```bash
npm run build
npm run preview
```

### Deploy it free with GitHub Pages

1. Push the repo to GitHub on the `main` branch.
2. Go to **Settings → Pages → Source: GitHub Actions**.
3. Every push builds and deploys automatically (see `.github/workflows/deploy.yml`).

---

## Built with

- **TypeScript** and **Vite**, with no UI framework
- **Web Crypto API** for encryption
- **WebLLM** for the optional on device AI
- Plain functions and types instead of classes, with logic kept separate from the UI

### Project layout

```
src/
  types.ts    Task type and categories
  time.ts     time maths, midnight splitting, per day coverage
  crypto.ts   AES-GCM + PBKDF2 helpers
  store.ts    saving, validation, lock state, backup/restore
  coach.ts    rule-based tips and the AI prompt
  ai.ts       on-device AI engine (loaded only when requested)
  main.ts     the UI
```

---

## Ideas for later

- [ ] Weekly goals (for example, “12h of study”) with progress bars
- [ ] Recurring tasks and weekly templates
- [ ] Dated calendar weeks instead of a repeating week
- [ ] Download backup as a file
- [ ] Installable app (PWA) so it works offline like a native app
- [ ] Wrap for desktop and mobile with Tauri and Capacitor

---

## Contributing

Issues and pull requests are welcome. Please keep the core promise: **no accounts, no tracking, and no data leaving the device** unless a user explicitly opts in.

## License

MIT, or choose your own. Add a `LICENSE` file to match.
