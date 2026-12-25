# Atelier: AI Personal Stylist & Digital Wardrobe

[![Tests](https://github.com/azhannazam/Atelier-AI-Personal-Stylist-Digital-Wardrobe/actions/workflows/ci.yml/badge.svg)](https://github.com/azhannazam/Atelier-AI-Personal-Stylist-Digital-Wardrobe/actions/workflows/ci.yml)

> **Style better with what you own. Buy only what you need.**

Atelier is a full-stack web app (installable as a PWA). You photograph your clothes and it builds a digital wardrobe. It then puts together outfits for you, for the weather, the occasion and your personal style, using only the pieces you actually own.

Everything runs **on your own computer and costs nothing**. There are no paid APIs and no API keys. Your photos never go to a cloud AI.

![A walkthrough of Atelier: Today's outfit, the wardrobe, the AI stylist, the weekly planner and smart shopping](docs/media/walkthrough.gif)

<sub>A 30-second walkthrough ([MP4 version](docs/media/walkthrough.mp4)). All screenshots use the built-in **sample wardrobe** (illustrations, labelled "Sample"), not real photos.</sub>

## Screenshots

| Today's outfit | My Wardrobe |
|---|---|
| ![Today page with the weather, an outfit board and why the outfit works](docs/media/today.png) | ![Wardrobe gallery with category tabs, search, filters and sort](docs/media/wardrobe.png) |
| **AI Stylist** | **Outfit details** |
| ![Stylist form with occasion, must-include item, formality, styles and colours](docs/media/stylist.png) | ![An outfit with its palette, why it works, styling tips and alternatives](docs/media/outfit-detail.png) |
| **Weekly planner** | **Smart shopping** |
| ![Planner showing a week of outfits with swap, save and wore-it buttons](docs/media/planner.png) | ![Shopping suggestions ranked by how many new outfits each piece unlocks](docs/media/shopping.png) |
| **AI chat** | **Fashion inspiration** |
| ![Chat answering a dinner-date question with outfits from the wardrobe](docs/media/chat.png) | ![Inspiration page for uploading or pasting looks to recreate](docs/media/inspiration.png) |

<p align="center">
  <img src="docs/media/mobile-today.png" width="260" alt="Today page on a phone with the bottom navigation bar">
  &nbsp;&nbsp;
  <img src="docs/media/mobile-wardrobe.png" width="260" alt="Wardrobe page on a phone">
  <br><sub>On a phone (installable as an app)</sub>
</p>

<sub>To refresh these after a UI change: run `npm run build`, start it with `node node_modules/next/dist/bin/next start --port 3101` (a production build has no dev-mode badge), then run `node scripts/capture-readme.mjs http://localhost:3101`. It uses a temporary demo account and deletes it afterwards.</sub>

## Features

| | |
|---|---|
| **Today** | A daily outfit for the local weather and your plans, with "Generate another", "Surprise me" and no repeats |
| **My Wardrobe** | Camera, gallery or multi-photo upload; optional background removal; AI recognition of category, type, colour, pattern and style; editable; filter, search and sort |
| **Wardrobe Intelligence** | Most versatile and underused pieces, style coverage, colour balance, gaps, hard-to-pair items |
| **AI Stylist** | 17 styles × 12 occasions × weather × colour. Every outfit is explained (why it works, tips, alternatives). You can like, dislike, save, swap pieces, and use "Improve" (better, more formal, more casual, more expensive-looking, more minimalist, more colourful) |
| **Outfit Planner** | Monday to Sunday: plan one day or the whole week from the 16-day forecast. Swap, mark as worn, history, repetition prevention |
| **Fashion Inspiration** | Upload a reference look, or open Pinterest or Google Images searches in a new tab. The local vision AI analyses the look and **Recreate This Look** rebuilds it from your wardrobe, listing the differences honestly |
| **Smart Shopping** | Gap analysis that ranks purchases by how many new outfits each would unlock. Search links to 19 Malaysian stores. No made-up prices or stock |
| **AI Chat** | A stylist chatbot that knows your wardrobe. Outfit questions are answered with real outfit cards |
| **Settings** | AI status, photo-training consent (off by default), data export, reset, remove samples, delete account |

Outfit boards are **flat-lay boards made from your own item photos**. They are not virtual try-ons and never show a person.

## Quick start (Windows, macOS or Linux)

Prerequisites: **Node.js 20+**, **Docker** (for PostgreSQL) and **Ollama** (for the local AI). See [docs/ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md) for step-by-step help.

```bash
npm install
cp .env.example .env               # defaults work as-is for local use
npm run db:up                      # PostgreSQL 16 in Docker, on port 5433
npm run db:deploy                  # create the tables
npm run db:seed                    # reference data (categories)

ollama pull qwen3-vl:4b-instruct   # photo recognition (~3.3 GB)
ollama pull qwen2.5:7b             # chat and styling notes (~4.7 GB)

npm run dev                        # http://localhost:3100
```

Create an account, complete the short style profile, then add clothes. Or press **"Try with a sample wardrobe"**: these are clearly labelled illustrations, not real products, and you can remove them later in Settings.

Optional background removal: `docker compose --profile ai up -d ai-service`. See [ai-service/README.md](ai-service/README.md).

> **Port 3100.** The app deliberately uses port 3100, not Next.js's default 3000. Change it in `package.json` if you need to.

## What works without AI models?

| Feature | With Ollama models | Without |
|---|---|---|
| Outfit generation, Today, Planner, Improve, Intelligence, Shopping | ✅ (rule-based engine) | ✅ identical. The engine doesn't need an LLM |
| Photo recognition | ✅ vision model | Colour is measured from the pixels; you pick the category |
| Reference-photo analysis | ✅ | You list the pieces you see; Recreate still works |
| Written styling notes | ✅ | The engine's own explanations are always shown |
| Chat | ✅ | An honest "the local model isn't running" message |

The app never fakes an AI result. If a model isn't available, it says so.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3100 |
| `npm run build` / `npm start` | Production build and server (port 3100) |
| `npm test` | Vitest suite (fashion engine, colour science, taxonomy, retailers, recreate) |
| `npm run test:e2e` | Builds the app and runs the Playwright browser tests for the main flows (desktop and mobile) |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run build:shared` / `start:shared` | Build and run the shared copy on 127.0.0.1:3200, invite-only, in its own `.next-shared/` folder (see [SHARING.md](docs/SHARING.md)) |
| `npm run backup` / `backup:install` / `backup:remove` | Back up the database and photos now, or nightly at 03:00 ([SHARING.md](docs/SHARING.md#backups)) |
| `npm run autostart:install` / `autostart:remove` | Start the shared copy automatically at Windows login |
| `npm run invite -- create --note "Name"` | Single-use sign-up invite (`list`, `revoke <id>` too) |
| `npm run db:up` / `db:deploy` / `db:seed` / `db:studio` | Database helpers |

All scripts call `node node_modules/...` directly, so they work even when the project path contains characters such as `&`.

## Sharing it with friends

Atelier needs a computer that stays on: it runs the AI with Ollama, keeps photos on disk and uses native image tools. That rules out Vercel and Cloudflare Pages without giving up the AI. The free way to share it with a few people is to keep it on your PC and give it a public HTTPS address with **Tailscale Funnel**, with **invite-only sign-up** so only people you invite can create accounts. Setup takes about 10 minutes: see [docs/SHARING.md](docs/SHARING.md).

## Tech stack (all free and open-source)

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL 16 · Prisma 6 · Zod 4 · sharp · bcryptjs · Ollama with Qwen3-VL 4B Instruct and Qwen2.5 7B · rembg (optional) · Open-Meteo weather · Vitest and Playwright.

## Documentation

| Document | Contents |
|---|---|
| [PROJECT_SPECIFICATION.md](docs/PROJECT_SPECIFICATION.md) | Features, user flows, acceptance criteria, ethics and privacy rules |
| [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | Components, request flow, security model, API reference |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Tables, relations, indexes, data deletion |
| [AI_ARCHITECTURE.md](docs/AI_ARCHITECTURE.md) | Recognition, styling engine, personalisation, Recreate, shopping, chat, model choices, limits |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Phases 1–7: what was built and tested, what remains |
| [SHARING.md](docs/SHARING.md) | Sharing with a few friends for free: Tailscale Funnel, invite codes, day-to-day running |
| [ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md) | Installation, configuration, troubleshooting, **free vs free-tier vs paid** |

## Privacy at a glance

- Each user can only reach their own wardrobe, photos and data. Every query is scoped to the signed-in user, and photos are served only through an authenticated route.
- Photos are checked by their content (not their file name), size-limited, re-encoded, and stripped of EXIF/GPS data.
- Photos are **never** used to train models. Consent is an explicit opt-in that defaults to off, and no training feature exists.
- Atelier never estimates body type or appearance from photos.
- Atelier doesn't scrape Pinterest or Google, and doesn't download other people's images. You upload what you choose.
- Export everything as JSON, or delete your account and every photo from Settings.

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).

## License

Atelier's code is released under the [MIT License](LICENSE). You're free to use, change and share it, as long as you keep the copyright notice.

The AI models and libraries Atelier uses are separate projects with their own licences (for example Qwen models: Apache-2.0; rembg: MIT). They're downloaded when you set up the app, not included in this repository.
