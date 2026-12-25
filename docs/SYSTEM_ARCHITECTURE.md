# System Architecture

## 1. Overview

```
 Browser (React 19, PWA)
   │  HTTPS (same origin) · httpOnly session cookie
   ▼
 Next.js 16 server (App Router, port 3100)
   ├─ proxy.ts ─────────── redirects signed-out visitors (optimistic only)
   ├─ Server Components ── pages: requireUser() → DB queries scoped to user.id
   ├─ Route Handlers ───── /api/** : route() wrapper → auth, CSRF, Zod, errors
   ├─ lib/fashion/** ───── styling engine (pure TypeScript, no I/O, unit-tested)
   ├─ lib/services/** ──── adapters: Ollama, ai-service, Open-Meteo
   └─ lib/storage.ts ───── private files under ./storage (outside /public)
        │                     │                     │                 │
        ▼                     ▼                     ▼                 ▼
 PostgreSQL 16        Ollama :11434          ai-service :8001     Open-Meteo
 (Docker :5433)       qwen3-vl:4b-instruct   FastAPI + rembg      weather / forecast /
 via Prisma 6         qwen2.5:7b             (optional)           place search (no key)
```

Everything except Open-Meteo runs on the user's machine. All services are bound to `127.0.0.1`.

### Why this shape

- **A single Next.js app** (UI and API together) keeps deployment simple. Server Components read the DB directly, and client components call `/api/**`.
- **The styling engine is pure TypeScript** (`src/lib/fashion`), with no DB, network or LLM. That makes it fast (< 1 s), deterministic for a given seed, testable, and fully functional with no AI models installed.
- **AI sits behind adapters** (`src/lib/services`) that return `null` when a model is missing. Callers then fall back to an honest manual path. The rest of the app never talks to Ollama directly.
- **The Python AI service is optional.** Background removal is the only feature that needs Python (rembg), so it's a separate container you can skip.

## 2. Source layout

```
src/
  app/
    (auth)/login, register           public pages
    (app)/…                          signed-in pages: home (Today), wardrobe, wardrobe/insights, wardrobe/add,
                                     wardrobe/[id], stylist, outfits/[id], planner, inspiration, inspiration/[id],
                                     shopping, chat, profile, settings
    onboarding/                      first-run profile wizard
    api/**                           route handlers (see §6)
    manifest.ts, icon.png            PWA
  components/                        client components (views, outfit card/board, dialogs, ui/*)
  lib/
    api.ts                           route() wrapper: errors → JSON, CSRF origin check
    auth/                            password hashing, sessions
    validation.ts                    Zod schemas for every request body
    images.ts                        upload validation and normalisation (sharp)
    storage.ts                       private file storage with path-traversal protection
    rate-limit.ts                    in-memory sliding-window limiter
    wardrobe.ts, stylist.ts          DB ↔ engine glue (load wardrobe, persist and serialise outfits)
    fashion/                         the styling engine (see AI_ARCHITECTURE.md)
    services/                        ollama, recognition, inspiration, chat, stylist-llm, weather, bg-removal
  proxy.ts                           Next 16 "proxy" (formerly middleware)
prisma/                              schema, migrations, seed
ai-service/                          optional FastAPI + rembg background removal
public/sw.js, offline.html, icons/   service worker and offline page
tests/                               Vitest unit tests
```

## 3. Main request flows

**Add an item:**
1. The browser downscales the photo and POSTs `/api/items` (multipart).
2. The server checks auth, CSRF, rate limit and size.
3. `processUpload` checks the content with sharp, auto-rotates, strips metadata and creates the WebP display image and thumbnail.
4. Optional background removal (ai-service).
5. `recognizeClothing`: the colour is measured from the pixels, the vision model gives a structured JSON guess, and `resolveGarment` maps it to the taxonomy.
6. The files are saved privately and the DB row is created with `status: "review"`.
7. The editor shows what was detected, for the user to confirm.

**Generate outfits:**
1. POST `/api/outfits/generate` with occasion, styles, weather and must-include items.
2. `stylist.generateForUser` loads the wardrobe, profile, learned preferences, recent history and disliked signatures.
3. `generateOutfits` runs (beam search + MMR diversity). Results are stored in `outfit_recommendations` and returned.
4. Optional: `/enhance` asks the text LLM for notes.

**Recreate a look:**
1. Upload or link a reference.
2. `/analyze` sends it to the vision model, which returns a reference analysis.
3. The user edits it.
4. `/recreate` runs `recreateLook`: matches, the outfit, differences, missing pieces with store search links.

**Chat:**
1. POST `/api/chat` (60 per hour per user).
2. `runChat` builds the system prompt (profile, weather, wardrobe list).
3. Outfit requests run the engine first; then the LLM is called with tools for up to 3 rounds.
4. The reply and outfit IDs are stored.

## 4. Front end

- **Design system:** cream, ivory, charcoal, sand, grey and clay tokens in `globals.css` (Tailwind 4 `@theme`). Editorial serif display font plus a clean sans for UI. Components are in `components/ui` (Button, Card, Dialog on native `<dialog>`, Input, Select, Tabs, Notice, Skeleton, Toast).
- **Navigation:** a desktop sidebar with 9 items (Home, My Wardrobe, AI Stylist, Outfit Planner, Fashion Inspiration, Shopping Assistant, AI Chat, My Profile, Settings). On mobile, a bottom bar with the 4 main items plus a "More" sheet.
- **PWA:** `manifest.ts`, generated icons, and `public/sw.js`, registered in production only. It caches static assets (`/_next/static`, icons) and serves `offline.html` when a page can't load. API responses and private photos are never cached.
- **Outfit board:** a flat-lay layout of the item photos (or labelled illustrations for samples). It's explicitly not a try-on.

## 5. Security model

| Threat | Control |
|---|---|
| Account takeover | bcrypt (cost 12). Login rate limit of 10 per 15 min per email and 100 per IP. Generic error messages. |
| Session theft | Opaque 256-bit random token in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production). Only its **SHA-256 hash** is stored. Sessions expire after `SESSION_TTL_DAYS`, and logout and account deletion revoke them. |
| CSRF | Every mutating `/api` request must carry an `Origin` that matches the host. A missing Origin is accepted only with `Sec-Fetch-Site: same-origin`. Otherwise 403. |
| Broken access control / IDOR | Every query includes `userId: user.id`. Another user's IDs return **404** (not 403), so existence isn't revealed. Images are served by `/api/images/[...path]`, which checks that the path is under `users/<own id>/`. |
| Malicious uploads | The type is checked from the content (sharp decodes it; JPEG, PNG, WebP, AVIF, GIF and TIFF are accepted (HEIC only where the installed sharp build can decode it, otherwise a clear 415) and re-encoded to WebP). There's a size limit (`MAX_UPLOAD_MB`, default 10 → 413) and a 50 MP pixel limit (decompression bombs). Animation is dropped. **EXIF/GPS is stripped.** File names come from the server (UUIDs). Storage is outside `/public`. |
| Path traversal | `storage.safeJoin` resolves the path and refuses anything outside the storage root. User IDs must be alphanumeric. |
| Injection | Prisma uses parameterised queries. Every body is validated with Zod (lengths, enums, calendar dates). Chat markdown is rendered with React elements only (no `dangerouslySetInnerHTML`). |
| SSRF / scraping | The server never fetches user-supplied URLs. Links are stored as text and opened only by the user's browser (`rel="noopener noreferrer"`). |
| Secret exposure | No client-side secrets exist. Server env vars aren't prefixed `NEXT_PUBLIC_`. `.env` is git-ignored. |
| Abuse | Rate limits on login, registration, uploads and chat. Note that the limiter is in-memory (single process); use Redis for multi-instance deploys. Set `TRUST_PROXY=true` only behind a proxy that sets `X-Forwarded-For`. |
| Headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` (camera and geolocation self only). `X-Powered-By` is off. |
| Data rights | Full JSON export. Account deletion cascades every table and deletes the user's storage folder. Item deletion removes its files. |

## 6. API reference

All endpoints return JSON. Errors look like `{ "error": "message" }` with 400, 401, 403, 404, 413, 415, 429 or 500.

| Endpoint | Methods | Purpose |
|---|---|---|
| `/api/auth/register` · `login` · `logout` | POST | Accounts and sessions. With `INVITE_ONLY=true`, register needs a valid, unused, unexpired `inviteCode`, checked before the email, so people without a valid code can't probe which emails have accounts |
| `/api/me` · `/api/settings` | GET · PATCH | Current user · name and training consent |
| `/api/profile` · `/api/preferences` | PUT · GET/DELETE | Save style profile (read via `/api/me` and server pages) · learned weights (view and reset) |
| `/api/account` · `/api/account/export` | DELETE · GET | Delete account (password + `confirm:"DELETE"`) · export JSON |
| `/api/items` | GET, POST | List (filters, search, sort, pagination) · upload with recognition |
| `/api/items/[id]` · `/reanalyze` | GET, PATCH, DELETE · POST | Item CRUD · run recognition again |
| `/api/items/sample` | POST, DELETE | Add or remove labelled sample items |
| `/api/items/confirm` | POST | Confirm several reviewed items at once (`{ ids }`, max 200; only the caller's own items in "review" change) |
| `/api/images/[...path]` | GET | Authenticated private image serving |
| `/api/illustration` | GET | SVG illustration for samples and shopping (not product photos) |
| `/api/outfits` · `/generate` | GET · POST | Saved and recent outfits · generate |
| `/api/outfits/[id]` | GET, PATCH, DELETE | Detail, save or unsave, delete |
| `…/feedback` · `/swap` · `/replace` · `/improve` · `/enhance` · `/wear` | POST | Like/dislike · swap a piece · replacement candidates · Improve goals · LLM notes · mark worn |
| `/api/today` | GET | Today's outfit plus weather (`worn` if already worn today) |
| `/api/planner` · `/generate` · `/week` · `/[date]` | GET · POST · POST · PATCH/DELETE | Week view with forecast · one day · whole week · edit, wear or undo, clear |
| `/api/history` | GET | Wear history |
| `/api/intelligence` | GET | Wardrobe Intelligence report |
| `/api/inspiration` · `/[id]` · `/analyze` · `/recreate` | GET/POST · GET/PATCH/DELETE · POST · POST | References and style guides · analysis · Recreate This Look |
| `/api/shopping` · `/[key]` | GET · PATCH | Ranked purchase suggestions · bought, hidden or undo |
| `/api/chat` | GET, POST, DELETE | History · send · clear |
| `/api/weather` · `/api/geocode` | GET | Current weather · place search (Open-Meteo) |
| `/api/ai/status` | GET | Ollama, model and background-removal availability |

## 7. Deployment notes

The defaults are for local, single-user or household use. For a hosted deployment:
- Use managed Postgres (`DATABASE_URL`).
- Replace `lib/storage.ts` with S3-compatible object storage (same interface).
- Run Ollama on a GPU host (or switch the adapters to a hosted model, which is a paid service).
- Use a Redis-backed rate limiter and set `TRUST_PROXY=true` behind the proxy.
- Serve over HTTPS (the cookie becomes `Secure` automatically in production).
- Check Open-Meteo's terms: commercial use needs their paid plan.
