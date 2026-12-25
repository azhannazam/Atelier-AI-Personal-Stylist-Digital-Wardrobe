# Environment Setup

## 1. Free and open-source vs free tier vs paid

These three are often confused. Atelier only needs the first kind.

| Kind | What it means | Risk | In Atelier |
|---|---|---|---|
| **Free & open-source software (FOSS)** | The source code is published under a licence (MIT, Apache-2.0, PostgreSQL…) that lets you use, modify and run it yourself, forever, at no cost. It runs on **your** hardware. | Only your hardware and electricity | Next.js, React, Tailwind, Prisma, PostgreSQL, Ollama, Qwen3-VL and Qwen2.5 models (Apache-2.0), sharp, rembg + U²-Net, Zod, Vitest, Playwright |
| **Free service / free tier** | Someone else runs it for you at no charge, within limits and terms they can change. Often limited to non-commercial use or capped by quota. | Limits, terms or availability can change; commercial use may need a paid plan | **Open-Meteo** weather, forecast and place search: free with no key for non-commercial use, attribution required (CC BY 4.0). **Google Fonts** (Inter, Instrument Serif; open font licence, downloaded once at build time by `next/font` and then self-hosted). **Docker Desktop**: free for personal use, education and small businesses; larger companies need a paid subscription. (Docker Engine on Linux is FOSS.) |
| **Paid service** | Billed per use or subscription, usually with an API key (e.g. hosted LLM APIs, image APIs, product-data APIs, cloud storage). | Cost, keys to protect, data leaves your machine | **None.** No API keys are needed or used. |

What this means in practice:
- Atelier costs nothing to run locally.
- Your photos stay on your computer.
- If you deploy it commercially, the only thing to review is Open-Meteo's commercial terms (or self-host its open-source server).

## 2. Requirements

| Component | Version | Notes |
|---|---|---|
| Node.js | 20 or newer (tested on 24) | |
| Docker | Docker Desktop or Docker Engine | Runs PostgreSQL. You can use your own Postgres 16 instead |
| Ollama | 0.40 or newer | https://ollama.com. Runs the local AI models |
| GPU (recommended) | 8 GB VRAM or more | Tested on an RTX 3070 Ti 8 GB. CPU works but is much slower (recognition 20–60 s) |
| Disk | ~10 GB | Models are ~8 GB, plus Docker images |
| Python 3.10–3.12 (optional) | | Only if you run `ai-service` without Docker |

## 3. Install

```bash
git clone <repo> atelier && cd atelier      # or unzip the project
npm install
cp .env.example .env
```

### Database

```bash
npm run db:up        # starts postgres:16-alpine as "atelier-db" on 127.0.0.1:5433
npm run db:deploy    # applies prisma/migrations
npm run db:seed      # clothing categories (also created automatically on first use)
```

Port 5433 avoids clashing with any Postgres you already run on 5432. Data persists in the `atelier-pgdata` Docker volume.

### Local AI models

```bash
ollama pull qwen3-vl:4b-instruct   # vision: clothing recognition and reference analysis (3.3 GB)
ollama pull qwen2.5:7b             # text: chat and styling notes (4.7 GB)
```

Use **`qwen3-vl:4b-instruct`**, not `qwen3-vl:4b`. The default tag is a "thinking" model that is much slower and cuts off structured answers. See AI_ARCHITECTURE §1.

With **8 GB of VRAM** the two models swap in and out of GPU memory, so the first request after switching between photo analysis and chat takes a few seconds longer. That's expected.

Settings → Local AI shows what's detected.

### Optional: background removal

```bash
docker compose --profile ai up -d ai-service      # builds ai-service/, listens on 127.0.0.1:8001
```

Or run it with Python; see [ai-service/README.md](../ai-service/README.md). Keep `BG_REMOVAL_URL="http://127.0.0.1:8001"`. Use `127.0.0.1`, not `localhost`: on Windows, Node resolves `localhost` to IPv6 first and won't reach a service bound to IPv4.

### Run

```bash
npm run dev          # http://localhost:3100
# or, production:
npm run build && npm start
```

The app uses **port 3100** on purpose, leaving 3000 free for other projects. To change it, edit the `dev` and `start` scripts in `package.json`.

## 4. Configuration (`.env`)

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | local Docker URL | PostgreSQL connection |
| `SESSION_TTL_DAYS` | 30 | Session lifetime |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama API |
| `OLLAMA_VISION_MODEL` | `qwen3-vl:4b-instruct` | Vision model |
| `OLLAMA_TEXT_MODEL` | `qwen2.5:7b` | Text and chat model |
| `AI_ENABLED` | `true` | `false` disables every LLM call (the engine still works) |
| `BG_REMOVAL_URL` | `http://127.0.0.1:8001` | Optional ai-service; empty to disable |
| `STORAGE_DIR` | `./storage` | Private photo storage (outside `/public`) |
| `MAX_UPLOAD_MB` | 10 | Upload size limit |
| `INVITE_ONLY` | false | `true`: sign-up needs a single-use invite code ([SHARING.md](SHARING.md)) |
| `PUBLIC_URL` | (empty) | Public address, used only to print invite links |
| `TRUST_PROXY` | false | Trust `X-Forwarded-For` for rate limits. Only behind a proxy that sets it, such as Tailscale Funnel (`npm run start:shared` sets it) |
| `NEXT_DIST_DIR` | `.next` | Build folder. `build:shared` / `start:shared` use `.next-shared` so other builds can't disturb the shared copy |
| `TRUST_PROXY` | unset | Set to `true` **only** behind a reverse proxy that sets `X-Forwarded-For`; otherwise clients could spoof their IP to dodge rate limits |

There are no secret API keys. `.env` holds only local connection settings and must not be committed.

## 5. Tests and checks

```bash
npm test             # Vitest: engine, colour science, taxonomy, retailers, recreate (39 tests)
npm run typecheck    # tsc --noEmit (strict)
npm run build        # production build, should finish with 0 warnings
npm run test:e2e     # build, then Playwright browser tests of the main flows (29 tests)
```

### Browser tests (Playwright)

`npm run test:e2e` builds the app, starts it on **port 3102** with the local AI and background removal switched off (so runs are fast and repeatable), and drives a real Chromium browser through the main flows:

| Area | What's checked |
|---|---|
| Sign-up and sign-in | Invite-only sign-up (the test server sets `INVITE_ONLY=true`): missing, made-up, expired and reused codes refused, no email probing; sign-up from an invite link → onboarding (choices saved) → upload page; signed-out redirects; wrong password rejected; sign out; cross-site API writes refused (CSRF) |
| Wardrobe | Sample wardrobe from the empty state; category tabs and search; photo upload → review → confirm → edit → delete, and the photo is served back; non-images rejected (415); several uploads selected and confirmed together (some, then Select all in the review view); bulk confirm ignores other users' items |
| Outfits | Today's outfit with explanation; "Generate Another" and "Surprise Me" show a different outfit; Dislike replaces it; Wear today logs history; stylist generate → like → save → saved list → swap a piece (the edited version stays saved and replaces the original in Saved outfits) → Improve (still saved); other users' outfits return 404 |
| Planner | Plan the whole week (7/7, no back-to-back repeats); mark worn → history; re-planning asks first and "Fill only empty days" keeps existing outfits |
| Shopping | Ranked by outfits unlocked; one "Best next buy"; no invented prices; labelled illustrations; HTTPS links in a new tab without tracking; category filter; budget from the profile shown |
| Inspiration | Search shortcuts open the real sites; style guide → recreate with "not an exact copy" disclaimer; "use only my wardrobe" re-runs and drops shopping suggestions |
| Chat and settings | AI-unavailable notice with disabled starters (or, when the AI is on, an outfit answer with outfit cards); training consent off by default and saved; JSON export (no password hash); account deletion needs the password and removes the account |
| Mobile (Pixel 7) | Bottom navigation; no sideways scrolling on 9 main pages |

- Every test creates its own `e2e-…@example.com` account and deletes it afterwards; a final clean-up step removes any a crashed run left behind. Real accounts are never touched.
- A test fails if the app returns a server error (5xx) or the page throws an uncaught error.
- `npm run test:e2e:only` skips the build (use it when the source hasn't changed since the last build).
- To test a server that's already running instead: `E2E_BASE_URL=http://localhost:3100 npm run test:e2e:only`. With the AI on, some steps are slower and the chat-notice test is skipped.
- GitHub Actions runs the same checks on every push and pull request (`.github/workflows/ci.yml`): type check, unit tests, build, then these browser tests against a throwaway Postgres, with the AI off. If a run fails, its Playwright report is attached to the run for 7 days.
- Failures save a screenshot and a trace in `test-results/`; `npm run test:e2e:report` opens the HTML report.
- Sign-ups are limited to 30 an hour per address. The test server runs with `TRUST_PROXY=true` and gives each test account its own made-up address, so you can run the suite as often as you like. A server you point `E2E_BASE_URL` at keeps the normal limit, so it allows about one run an hour.

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| `npm` scripts fail with odd path errors | Paths containing `&` (like "AI Personal Stylist & Digital Wardrobe") break `.cmd` shims on Windows. The scripts already call `node node_modules/...` directly; run them through `npm run`, not `npx` |
| Git Bash turns `/api/...` into `C:/Program Files/Git/api/...` | Use full URLs (`http://localhost:3100/api/...`) in curl, or set `MSYS_NO_PATHCONV=1` |
| "Photo recognition — not available" | `ollama serve` is running? `ollama list` shows `qwen3-vl:4b-instruct`? Check `OLLAMA_URL` |
| Recognition very slow or cut off | You're probably using the thinking `qwen3-vl:4b` tag; switch to `-instruct`. Also close other GPU-heavy apps |
| Background removal "not available" | Start the ai-service and use `127.0.0.1` in `BG_REMOVAL_URL` (see §3) |
| `P1001` can't reach database | `npm run db:up`, and wait for the healthcheck; the port is **5433** |
| Weather missing | Allow location in the browser or set a city in your profile. Open-Meteo needs internet access |
| Service worker not active | It only registers in production (`npm run build && npm start`) |
| `npm audit` warnings | 4 advisories in the Prisma CLI chain only (build-time tooling); see DEVELOPMENT_ROADMAP |

## 7. Attribution

- Weather and geocoding data by [Open-Meteo.com](https://open-meteo.com/), licensed CC BY 4.0. Attribution is shown in the app.
- Qwen models © Alibaba Cloud, Apache-2.0. rembg © Daniel Gatis, MIT. U²-Net © Xuebin Qin et al., Apache-2.0.
- Store names belong to their owners. Atelier only links to their public search pages and isn't affiliated with any of them.
