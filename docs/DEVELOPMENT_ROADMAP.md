# Development Roadmap

Each phase ended with: run → test → fix → responsive check → update docs → report. After each phase **a separate QA agent** tested the build independently: functional, security, responsive and edge cases. Every defect it reported was fixed or explicitly accepted, then re-verified.

Status: ✅ done and verified · 🟡 done with a noted limitation · ⏳ not started

## Phase 1: Foundation ✅

- Next.js 16 + TypeScript + Tailwind 4 project; editorial design system (cream, ivory, charcoal, sand, grey); desktop sidebar and mobile bottom navigation.
- PostgreSQL 16 (Docker) + Prisma schema for every entity in the specification; migrations and seed.
- Auth: registration, login, logout, hashed session tokens, CSRF origin check, rate limits, Zod validation.
- Profile and onboarding wizard (styles, colours, fit, budget, lifestyle, brands, goals, city), with no appearance inference.
- PWA manifest, icons, service worker and offline page.

## Phase 2: Digital Wardrobe ✅

- Camera, gallery and multi-photo upload queue; secure image pipeline (content check, size and pixel limits, EXIF/GPS strip, WebP); private storage and an authenticated image route.
- Local vision recognition with structured output; pixel-measured colours; taxonomy voting resolver; review status; editor.
- Gallery: category tabs, filters, search, sort; item detail; archive and delete with file cleanup; labelled sample wardrobe.
- **QA 2:** 11 defects (D1–D11), all fixed. The main one: recognition was slow and cut off its JSON, fixed by switching to `qwen3-vl:4b-instruct` and downscaling. Now 2–3 s per photo.

## Phase 3: Outfit engine, AI Stylist, Today ✅

- Fashion knowledge base: 17 styles, 12 occasions, colour science, weather rules.
- Scoring with a weakest-link penalty; generator with MMR diversity and Surprise mode; replace piece; Improve with directional goals; alternatives; personalisation from feedback.
- Outfit card and board (not a try-on), detail page, like, dislike, save; optional LLM notes.
- Today page with geolocation weather, "Generate another", "Surprise me", no repeats, "I wore this".
- **QA 3:** 3 high, 5 medium, 6 low. All fixed except L6: an LLM tip that occasionally contradicts an engine tip, accepted because LLM notes are optional and labelled.

## Phase 4: Planner and Wardrobe Intelligence ✅

- Weekly planner: per-day forecast (16 days), plan a day or the week, saved-outfit picker, swap, wear and undo, clear, history, repetition prevention, week navigation in the URL.
- Wardrobe Intelligence page.
- Engine fixes: formal occasions add a blazer; hot-weather warmth penalty; tighter occasion avoid lists.
- **QA 4:** 10 defects, including a load race, undo wear counts, overwriting worn days, marking tomorrow as worn, non-Monday week starts, and a hoodie suggested at 29 °C. All fixed. One partial: a blazer isn't *always* added for formal occasions when the wardrobe's options score poorly (accepted).

## Phase 5: Fashion Inspiration and Recreate This Look ✅

- Quick searches (Pinterest and Google Images in a new tab; presets for men, women, hijab, Malaysia and the user's own styles); upload and save-link; no-scraping and no-training notice.
- Vision reference analysis; editable item list; 17 style guides.
- Recreate: matching, similarity, honest differences, missing pieces with store links, 5 modifiers.
- Modest style added, plus tunic, abaya, baju kurung, baju Melayu and hijab/tudung, based on the user's inspiration sources.
- **QA 5:** 1 high (a malformed source link crashed the detail page), 5 medium, 6 low. All fixed: URL validation and safe hostname display; plural grammar; stricter "close match"; hijab links limited to general stores; mobile overflow; non-outfit photos no longer saved as "None"; Modest guide includes the hijab; failed recreate no longer overwrites the analysis; cheaper and minimalist modifiers now explain themselves; a11y labels and copy.

## Phase 6: Smart Shopping ✅

- Gap analysis ranked by outfits unlocked or improved; reasons and complements; filters; preferred brands; bought, not-for-me and undo.
- The user's 19 Malaysian stores, with tracking parameters removed and a verification status for each; no prices, stock or product images; an "About these stores" table.
- **QA 6:** 0 high, 2 medium, 6 low. All fixed:
  - item-type-aware store choice (no Nike for loafers; CHARLES & KEITH first)
  - store filters no longer leave cards without links
  - unknown filter values return 400
  - brand aliases ("M&S")
  - The Cap City labelled "Caps & hats"
  - the "Best next buy" badge logic
  - capitals kept in reasons
  - a budget under MYR 150 lists budget stores first.

## Phase 7: Chat, Settings, hardening, docs ✅

- **AI Chat:** grounded tool-calling chat; deterministic outfit routing so cards are always real engine outfits; safe markdown; clear history; honest offline state.
- **Settings:** account, consent toggle (default off), AI status, export, reset preferences, remove samples, delete account, sign out, the cost explanation.
- **Optional `ai-service`:** FastAPI + rembg; tested (health check, cut-out PNG, 415 for non-images); wired into uploads.
- **Production build:**
  - `next build` is clean: 0 warnings after scoping storage tracing and setting `turbopack.root`.
  - On the production server all 10 main pages return 200 with no mobile overflow, the service worker activates and the manifest is served.
- **Documentation:** all 7 documents.
- **QA 7:** 2 high, 2 medium, 7 low. Fixed:
  - **High:**
    - a wrong password in Delete account redirected home instead of showing the error (now 403, and only session-expiry 401s redirect)
    - "what should I buy next" was answered by the model's own ideas, including items already owned (buy questions now always use the shopping engine)
  - **Medium:**
    - the chat repeated earlier answers and carried the previous occasion into new questions (shorter history, explicit occasion note)
    - Recreate could force two bottoms or two tops into an outfit (now one per role, with the dropped match explained)
  - **Low:**
    - chat history order and window
    - "/" in labels and lost capitals
    - 4 px overflow at 390 px
    - "earrings" grammar
    - mobile composer gap and placeholder
    - Google Fonts and Docker added to the cost explanation
  - Not reproducible: a one-off hydration warning on `/login?deleted=1`
  - Re-verified live: wrong-password delete returns 403 and stays in the dialog; buy advice matches the Shopping page ranking; no occasion carry-over; office outfits no longer include caps.

## Browser test suite (Playwright) ✅

- 28 end-to-end tests in `e2e/` covering sign-up and onboarding, wardrobe, Today, the stylist, planner, shopping, inspiration, chat, settings and the mobile layout (see ENVIRONMENT_SETUP §5). `npm run test:e2e` builds and runs them against a fresh server on port 3102 with the AI off.
- Every test uses its own throwaway `e2e-…@example.com` account, deleted afterwards. A global teardown also removes any account a crashed run left behind.
- Any 5xx response or uncaught page error fails the test.
- App changes found along the way:
  - `persistOutfit` no longer fails if the outfit it was reusing is deleted mid-request.
  - The swap dialog's buttons have accessible names ("Replace …", "Swap in …").
- **Independent QA:**
  - **Result before fixes:** 23/23 green on 3 runs, with no flaky tests.
  - **High (fixed):**
    - Repeat runs within an hour hit the 30-per-hour sign-up limit (37 failures in a stress run). The test server now runs with `TRUST_PROXY` and each account signs up from its own made-up address. The user's normal server keeps the strict limit.
    - Assertions that passed even when the feature did nothing: "Generate Another" didn't check the outfit changed, the Like wasn't verified, and the recreate modifier wasn't awaited (it caused a teardown race and a server error).
  - **Medium (fixed):**
    - Silent cleanup failures.
    - A reused server could skip the test settings.
    - No guard against server errors.
    - Brittle swap selector, a no-op upload wait, and a loose "any 4xx" check.
  - **Low (fixed):** loose URL and checkbox selectors, and a price check that only knew RM/MYR.
  - **Added from the reviewer's coverage list:**
    - Dislike replaces Today's outfit; Wear today logs history.
    - Improve.
    - The uploaded photo is served back.
    - The re-plan confirmation.
    - Saved onboarding choices.
    - Budget shown on Shopping.
    - A chat test that runs when the AI is on.
  - **Not done:** background-removal upload in the browser tests (the test server turns it off for repeatable runs). Day-boundary flakiness if a run crosses midnight.
  - **After fixes:** 25 passed and 1 skipped (the AI-on chat test) on 2 runs, plus a stress run of 75/75 (`--repeat-each=3 --workers=4`). No leftover accounts.

## Saved edits and bulk confirm ✅

- **Edited outfits stay saved.**
  - Swapping a piece, trying an alternative or using Improve on a saved outfit saves the new version in place of the original. The original record is kept for planner days and history.
  - This is done atomically, so two edits at once can't leave two saved versions.
  - If the result matches an outfit that's already saved, that one is shown rather than a duplicate.
  - The page address always follows the outfit being shown.
- **Confirm several items at once.**
  - Checkboxes with "Select all" and "Confirm selected (n)" appear on the upload page and in the wardrobe's "Needs review" view.
  - They're backed by `POST /api/items/confirm`, which only changes the caller's own items that are waiting for review (max 200).
  - Items confirmed elsewhere in the meantime are refreshed, with an honest message.
  - An "All caught up" message appears when nothing is left to review.
  - Checkboxes have 44 px tap targets on phones.
- **Independent QA:**
  - **Medium (fixed):** swapping back to the original combination left the address on the old version, so after a reload the edit looked lost.
  - **Low (fixed):**
    - concurrent edits could leave two saved versions;
    - an edit could duplicate an existing saved outfit;
    - a stale "0 items confirmed" success message;
    - item checkboxes stayed active while confirming;
    - a misleading "Nothing matches" message after the last review;
    - small tap targets.
  - **Verified working:** API validation (other users' ids, duplicates, empty lists, more than 200 ids, malformed ids, CSRF, signed out); keyboard use and labels; mobile layout; planner and history after edits; liked originals; unsaved outfits stay unsaved.
  - **After fixes:** e2e 27 passed and 1 skipped on 2 runs; stress run 54/54; unit tests 39/39.

### Sharing: invite-only sign-up, Tailscale Funnel and CI ✅

- **GitHub Actions** (`.github/workflows/ci.yml`): type check, unit tests, build and the browser tests against a throwaway Postgres on every push and pull request. First run green.
- **Invite-only sign-up** (`INVITE_ONLY=true`): single-use codes (`ATL-XXXX-XXXX-XXXX`, about 59 bits, stored only as SHA-256) that expire; claimed in the same transaction that creates the user; checked before the email so people without a code can't probe accounts. CLI `npm run invite -- create | list | revoke`. Invite field on the sign-up page, prefilled from invite links.
- **Sharing** ([SHARING.md](SHARING.md)): `build:shared` / `start:shared` serve a production copy on 127.0.0.1:3200 from its own `.next-shared/` folder, behind Tailscale Funnel. Verified from the public internet that Tailscale replaces a visitor's `X-Forwarded-For` with their real address, so `TRUST_PROXY=true` is safe there.
- **Independent QA:**
  - **High (latent):** the launcher could start with open sign-up, because `.env.example` set `INVITE_ONLY="false"` and the launcher only forced it on when `.env` had no such line. Fixed: invite-only now fails closed (only an exact `"false"` turns it off, with a warning), the start-up log prints the mode, and the example line is commented out.
  - **Medium:** `npm run build`, including the one in `test:e2e`, replaced files under the running shared server. Fixed: the shared copy has its own build folder. Verified by running the full e2e build while the live server kept serving.
  - **Low:**
    - CLI options with a missing value were silently ignored; now strict parsing.
    - An over-long `?invite=` showed a raw validation error; it's now trimmed, with a friendly message.
    - The invite field wasn't marked or focused on an invite error, and hints weren't linked to their fields. `Field` now links its hint or error with `aria-describedby`.
    - There were no unit tests for codes; 5 added.
    - The e2e invite checks could silently skip; they now assert on the test server.
    - Doc wording on email probing and the README comparison was inaccurate; fixed.
  - **Verified working:**
    - Missing, blank, made-up, expired and reused codes are refused, with the same message.
    - No email probing without a code.
    - Normalisation (case, spaces, dashes, prefix).
    - 10 parallel sign-ups with one code give exactly one success, run twice.
    - Failed sign-ups don't use up the code.
    - Deleting an account keeps the invite marked "used".
    - Rate limit, CSRF and cookie flags.
    - The sign-up page on desktop and mobile.
  - **After fixes:** unit tests 44/44; e2e 28 passed and 1 skipped; public sign-up refuses requests without a code.
- **Nightly backups:** `npm run backup:install` (03:00 daily, catches up after the PC was off, retries up to 3 times), `npm run backup`, and `restore-backup.ps1`. Each backup holds a checked `pg_dump`, a tar of `storage/` and a manifest; the newest 14 are kept.
  - **Independent QA:**
    - **High:**
      - A test restore with `-Database` but no `-StorageDir` would have replaced the live photos.
      - The database was restored before the photos, so a photo failure left them out of step.
      - `pg_restore --clean` couldn't restore over a schema that had changed since the backup.
      - **Fixed:** a test restore needs both options and refuses the live photos folder. Restore now prepares everything first: photos in a staging folder, the database in a brand-new database. Then it swaps the photos folder and renames the databases, keeping the old ones, and undoes earlier steps on any failure.
    - **Medium:**
      - Task Scheduler always showed success, because `conhost --headless` swallows exit codes. The backup task now runs PowerShell directly, so failures register and are retried, and a `LAST_BACKUP_FAILED.txt` appears.
      - Neither task retried, and the keep-alive gave up after 15 minutes. It now waits as long as needed for the database.
      - A trailing `# comment` on `BACKUP_DIR` silently sent backups to the default folder. Fixed with a shared `.env` parser.
      - The restore's photo folder wasn't git-ignored. Fixed.
      - Retention counted any date-named folder, and `-Keep 0` deleted everything. Now only complete backups (with manifest and dump) count, ordered by creation time, and `-Keep` must be at least 1.
      - Restore checked only port 3200; now 3100 too. The docs' stop order was wrong.
    - **Low:**
      - The dump copy is now size-checked against the container copy.
      - The manifest is written without a BOM, and its restore command includes `-Yes`.
      - Native-command errors are checked everywhere.
      - `postgres` and template databases are refused.
      - Restore paths are resolved from the caller's folder, and a trailing backslash is handled.
      - Restore reads `STORAGE_DIR`.
      - The shared log is capped on each restart.
      - Unfinished `.partial` folders are cleaned up.
      - The docs now note that a restore brings back old sessions and invites. A duplicate `TRUST_PROXY` row is removed.
  - **Verified after fixes**, against a throwaway Postgres container and a fake project folder:
    - A live-path restore over a newer schema (an extra table with an FK to `users`, plus a changed row) gave exactly the backup's data, kept the old database and photos, and took a safety backup first.
    - With a failure injected before the database swap, and separately with a truncated dump, the live database and photos were unchanged, with no leftovers.
    - The test-restore guards (missing `-StorageDir`, the live folder, `postgres`) refuse.
    - A test restore with a trailing backslash works.
    - The scheduler reports a non-zero exit (3) for a failing task.
    - Nightly task result 0, retry count 3.
- **Auto-start at login (Windows):** `npm run autostart:install` registers a per-user scheduled task (no window, no admin) that waits for the database, starts the shared copy and restarts it if it stops. Verified: it started after install, and after the server process was killed it was back within 25 seconds, serving the public address.

## Remaining and future work

| Item | Notes |
|---|---|
| Accessibility audit | Labelled controls and native dialogs are in place; a formal WCAG audit (screen reader, contrast tooling) hasn't been done |
| Dependency audit | `npm audit` reports 4 high advisories, all in the Prisma *CLI* chain (`prisma` → `@prisma/config` → `effect`, `deepmerge-ts`), which runs only at build or migrate time with trusted input. The fix is a breaking upgrade to Prisma 8, deferred. The runtime `@prisma/client` isn't in the list |
| Multi-instance deploy | Swap the in-memory rate limiter for Redis and local storage for S3 (see SYSTEM_ARCHITECTURE §7) |
| Pinterest board import | Only via the official API with an approved app and user OAuth |
| Virtual try-on | Explored and documented (AI_ARCHITECTURE §10); not built, by design |
| Live prices | Only from retailers' official affiliate or product APIs, if access is ever granted; never scraped |
| Re-verify store links | Statuses are a 2026-12-24 snapshot |
