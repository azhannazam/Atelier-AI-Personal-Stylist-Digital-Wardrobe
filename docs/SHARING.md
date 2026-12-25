# Sharing Atelier with a few friends (free)

Atelier is designed to run on your own computer: the AI (Ollama), the database and everyone's
photos all stay there. To let a handful of people use it, you keep it running on your PC and give
it a public HTTPS address with **Tailscale Funnel**. This costs nothing and needs no domain, no
open router ports and no cloud server.

> **Why not Vercel or Cloudflare Pages?** They can't run Ollama or keep uploaded photos on disk,
> and the image processing (sharp, rembg) doesn't run on Cloudflare's runtime. You would lose the
> AI and have to rewrite storage. A free always-on alternative is a cloud VM (e.g. Oracle Cloud's
> Always Free tier) running the same Docker + Ollama setup, but the AI is slower without a GPU.

## What your friends get

- An address like `https://your-pc.tailXXXX.ts.net`. It works in any browser and on phones, and
  can be installed as an app (PWA). They **don't** need Tailscale.
- **Invite-only sign-up.** Each person needs a single-use invite code from you.
- Their own private wardrobe. Accounts are isolated exactly as on your machine.

It's only available while your PC is on, awake and running the app.

## One-time setup

1. **Install Tailscale** (free Personal plan) and sign in:
   `winget install Tailscale.Tailscale`, then run `tailscale up` and open the link it prints.
2. **Build the shared copy:** `npm run build:shared`
   It builds into its own folder, `.next-shared/`, so `npm run build` and `npm run test:e2e`
   (which rebuild `.next/`) can never swap files under the running shared server.
3. **Start it:** `npm run start:shared`
   It listens on `127.0.0.1:3200` only (nothing on your network can reach it directly), turns on
   invite-only sign-up and trusts Tailscale's forwarded client address for rate limits. It prints
   `Invite-only sign-up: ON` when it starts. Invite-only fails closed: it's only turned off if
   `INVITE_ONLY` is exactly `"false"` in `.env` or the shell, and then it prints a warning.
   Your dev server on 3100 is separate and unaffected.
4. **Turn on Funnel:** `tailscale funnel --bg 3200`
   The first time, Tailscale prints a link to approve Funnel and HTTPS for your tailnet: open it
   and approve. The command then prints your public address. Funnel stays on across restarts
   until you run `tailscale funnel --https=443 off`.
5. Put that address in `.env` as `PUBLIC_URL="https://…ts.net"` so invite commands print a link.
   Allow up to 10 minutes the first time for the address to resolve everywhere.
6. **Start it automatically at login (Windows):** stop the server from step 3, then
   `npm run autostart:install`. This adds a scheduled task, "Atelier shared server", that runs as
   you with no window. It waits for the database (Docker Desktop must start at login, which is
   its default), skips starting if port 3200 is already in use, and restarts the server within
   15 seconds if it stops. Output goes to `logs/shared.log`. Remove it with
   `npm run autostart:remove`. Ollama and Tailscale start at login by themselves.

## Inviting people

```bash
npm run invite -- create --note "Aisha"            # single-use, valid 14 days
npm run invite -- create --note "Ben" --days 3
npm run invite -- list                             # open / used / expired, and who used it
npm run invite -- revoke <id>                      # cancel an unused invite
```

Send each person their link (`…/register?invite=ATL-…`, which fills in the code) or the code
itself. A code can't be shown again after it's created, works once, and expires. Only a SHA-256
of it is stored. People already signed up are unaffected by invites expiring.

To open sign-up to anyone with the address, set `INVITE_ONLY="false"` in `.env` and restart.
Not recommended on a public address.

Without a valid code, sign-up doesn't reveal whether an email already has an account. Someone
*with* a valid code could still try emails (a refused sign-up doesn't use up the code), limited to
30 attempts an hour, so only invite people you trust.

## Backups

Your friends' wardrobes live only on your PC, so back them up.

```bash
npm run backup:install     # nightly at 03:00, or at the next chance if the PC was off or asleep
npm run backup             # one backup now
npm run backup:remove      # stop the nightly backups (existing backups are kept)
```

- Each backup is a dated folder (`2026-12-25_030000`) with `db.dump` (the whole database,
  `pg_dump` custom format), `storage.tar` (every photo) and `manifest.json` (counts, sizes and
  the restore command). The dump is read back to check it before the backup counts as done.
- The newest **14** are kept; older ones are deleted. Only folders named like that are touched.
- They go to `%USERPROFILE%\Atelier Backups`, outside the project, so deleting the project doesn't
  delete them. Set `BACKUP_DIR` in `.env` to use another place, ideally an **external drive**:
  backups on the same disk don't survive that disk failing. Think twice before pointing it at a
  cloud-synced folder: it would upload your friends' photos to that cloud.
- A log of every run is in `logs/backup.log`. If a backup fails, `LAST_BACKUP_FAILED.txt`
  appears in the backup folder with the reason, Task Scheduler retries up to 3 times, 15 minutes
  apart, and the next successful backup removes the file. Glance at the backup folder now and then.
- If Docker Desktop is still starting, the backup waits up to 10 minutes for the database.
- The database and the photos are copied a second or so apart, so a photo uploaded in exactly
  that moment may be in one and not the other. Harmless in practice.

**Restoring** replaces the current data. First stop everything that uses it, in this order
(stopping `node.exe` first doesn't work: the auto-start brings it back within 15 seconds):

1. `npm run autostart:remove`
2. In Task Manager, end the `node.exe` that serves port 3200, and stop the dev server (port 3100)
   if it's running.
3. Restore:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\restore-backup.ps1 -From "C:\Users\you\Atelier Backups\2026-12-25_030000" -Yes
```

4. `npm run autostart:install`

What the restore does:
- It refuses to start while anything listens on port 3200 or 3100. Without `-Yes` it only says
  what it would do.
- It takes a fresh backup of the current state first.
- It prepares everything before changing anything live: the photos go into a folder next to the
  live one, and the database into a brand-new database. A schema that changed since the backup
  doesn't matter.
- Then it swaps them in. The previous data is kept: the database as
  `atelier_before_restore_<time>`, the photos as `storage.before-restore-<time>`. The restore
  prints how to delete them once you're happy.
- If any step fails, the earlier steps are undone and the live data stays as it was.
- Everything comes back as it was at backup time, including sign-ins and invites. Accounts,
  uploads and invites created after the backup are gone, and revoked invites are open again.

**Checking a backup** without touching anything: restore it under another name into an empty
folder (both are required), then delete them:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\restore-backup.ps1 -From "<backup folder>" -Yes -Database restore_test -StorageDir C:\temp\restore-test
docker exec atelier-db psql -U atelier -d postgres -c "DROP DATABASE restore_test"
```

## Day to day

| Task | Command |
|---|---|
| Start after a reboot | Automatic with `autostart:install`. Otherwise start Docker Desktop, then `npm run start:shared` |
| Update after code changes | `npm run build:shared` (the running copy is unaffected), then restart the server: with auto-start, end the `node.exe` that listens on port 3200 and it comes back on the new build within 15 seconds; otherwise stop it and `npm run start:shared` |
| Check it's running | `logs/shared.log`, or open `http://127.0.0.1:3200` |
| Stop sharing temporarily | Stop the shared server (visitors see an error page), or `tailscale funnel --https=443 off` |
| See who has accounts | `npm run invite -- list` (invited users), or the `users` table |

## Security notes

- Funnel only exposes port 3200. Your other devices and the rest of your tailnet stay private.
- Tailscale **replaces** any `X-Forwarded-For` a visitor sends with their real address, so
  `TRUST_PROXY=true` (set by `start:shared`) can't be spoofed through Funnel. Don't set
  `TRUST_PROXY=true` on a server that's reachable without a proxy.
- Session cookies are `Secure`, `HttpOnly` and `SameSite=Lax` in production; Funnel provides
  the HTTPS. Cross-site writes are refused (Origin check), as everywhere.
- Sign-up allows 30 attempts per address per hour; login is limited per email and per address.
- Everyone's photos are stored in `storage/` on your PC. Backups contain them too, so keep the
  backup folder as private as the project.
- Each person can export or delete their account and photos from Settings.
