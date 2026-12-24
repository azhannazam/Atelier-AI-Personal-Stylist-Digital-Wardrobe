# Project Specification: Atelier

## 1. Vision

Most people wear a fraction of what they own and still feel they have "nothing to wear". Atelier is a personal stylist that works **from the user's real wardrobe**:

1. Digitise clothes quickly from photos.
2. Generate outfits that fit the weather, the occasion and the user's style, and explain them in plain language.
3. Show how to get more from what you own (Wardrobe Intelligence) before suggesting what to buy.
4. When buying makes sense, recommend the **one piece that unlocks the most new outfits**: *buy smarter, not more*.

**Target users:** fashion beginners who want guidance, busy professionals who want a quick daily decision, and style-conscious users who want to plan and get inspired. The product is built for Malaysia (MYR budget, Malaysian retailers, hot and humid weather, modest wear) but works anywhere.

## 2. Product principles

| Principle | What it means in practice |
|---|---|
| Real, not demo | Every button works. Sample data is labelled "Sample items" wherever it appears. |
| No fake AI | AI output comes from real models or a real algorithm. If a model is missing, the UI says so and offers the manual path. It never shows invented results. |
| Honest commerce | No invented prices, stock levels, product images or product links. Links are each store's own search page, labelled with how well they've been checked. |
| Respect for people | No body-type or appearance inference from photos. Body notes are optional free text the user writes. |
| Privacy by default | A private wardrobe per user, photos stripped of metadata, training consent off by default, full export and deletion. |
| Content rights | No scraping of Pinterest or Google Images. Users upload images they choose to save. Nothing is used for training. |
| Free to run | Free, open-source software running locally. No paid APIs or keys. |

## 3. Features and acceptance criteria

Status legend: ✅ built and tested · 🟡 built with a known limitation · ⏳ not built.

### A. Digital Wardrobe ✅

- Add items with the camera (`capture="environment"`), from the gallery, or several at once. Uploads are processed one by one; files added during a batch join the queue.
- Optional background removal through the local `ai-service` (rembg). Without it, the photo is kept as it is.
- AI recognition with the local vision model fills in: category, item type, primary and secondary colours, pattern, material, fit, styles, seasons, formality and warmth. The primary colour is **measured from the pixels** (CIEDE2000 nearest named colour), not guessed by the model.
- Every field can be edited. New uploads start with the status "review" so the user confirms what the AI detected: one at a time from the editor, or several at once by ticking items (or "Select all") and pressing "Confirm selected", on the upload page and in the wardrobe's "Needs review" view. Photos the model couldn't identify are flagged clearly.
- 8 categories: Tops, Bottoms, Outerwear, Shoes, Accessories, Headwear, Eyewear, Bags, with 70+ item types. These include modest and Malaysian garments: tunic, abaya, baju kurung, baju Melayu and hijab/tudung.
- Gallery with category tabs, filters, search, and sort (newest, oldest, name, colour, most formal, most worn, least worn).
- Item detail shows wear count, last worn date, outfits the item appears in, archive and delete. Deleting an item deletes its files.

### B. AI Outfit Generator ✅ (core feature)

- Inputs: up to 3 styles (17 available), occasion (12), weather (current location, a typed place, or none), colour preference, must-include items.
- Styles: Old Money, Minimalist, Streetwear, Smart Casual, Business Casual, Formal, Casual, Korean Fashion, Modest, Japanese Minimalist, Quiet Luxury, Vintage, Sporty, Techwear, Preppy, Normcore, Gorpcore.
- Each outfit shows: a name, the item images on a flat-lay **outfit board**, the colour palette, a 0–100 match score with breakdown, "why it works", watch-outs, styling tips and alternatives for each piece.
- Actions: like, dislike (removes the outfit and teaches the engine), save, replace a piece (with ranked candidates), Improve (better, more formal, more casual, more expensive-looking, more minimalist, more colourful), alternatives, and optional AI-written notes. Editing a saved outfit (swap, alternative, Improve) creates the new version as a saved outfit in place of the original; the original record is kept for planner days and history that use it.
- The outfit board is clearly **not a virtual try-on**: it never shows a person or a body.

### C. Today's Outfit ✅

- Local weather (permission-based geolocation, or the profile city), the default occasion, an editable occasion.
- "Generate another" and "Surprise me" (a wider, randomised search that still meets the quality bar). No repeats: recently worn items and outfits are penalised.
- "I wore this" records history. Once marked, the home page shows today's outfit first.

### D. Weekly Planner ✅

- Monday to Sunday grid with week navigation. Plan one day or the whole week (with confirmation before replacing a plan).
- Each day uses that day's **forecast** (Open-Meteo, up to 16 days ahead), dressing for 0.6 × high + 0.4 × low.
- Per-day occasion, pick from saved outfits, swap, view, mark worn or undo, clear.
- Days already worn are never overwritten. Future days can't be marked as worn.
- Repetition prevention within the week (distinct outfits, limited item reuse) and against recent history. History tab.

### E. Fashion Inspiration 🟡

- Quick-search buttons open **Pinterest and Google Images in a new tab**, with presets for men, women, hijab, Malaysia street style and the user's own styles. The user saves or screenshots a look they like and uploads it.
- Save a link (stored as a reference only, never fetched) or upload a photo (validated and stripped of metadata).
- Reference analysis by the local vision model: pieces, colours, aesthetic, silhouette, styling techniques. Everything is editable.
- 17 built-in style guides (key pieces and rules) that can also be recreated.
- *Limitation:* there is no in-app Pinterest feed. Pinterest's API only gives access to the user's own boards, requires an approved app and OAuth, and doesn't allow general search. Scraping is prohibited. See AI_ARCHITECTURE §9.

### F. Smart Shopping ✅

- Gap analysis: every candidate piece is tested against the wardrobe, and suggestions are ranked by **how many new good outfits it unlocks** (or how many existing outfits it improves).
- Shows the pieces it pairs with and a plain-language reason.
- Filters: category, colour, aesthetic, store type, price positioning, store. Preferred brands from the profile are listed first. A budget under MYR 150 lists budget-priced stores first.
- Links to 19 Malaysian stores (user-supplied list, tracking parameters removed). Each is labelled *verified*, *partly verified* or *unconfirmed*. **No prices, stock or product photos are shown.** Illustrations are labelled "not a product photo".
- "I bought this", "Not for me" and Undo. Bought items link to Add to wardrobe.

### G. Profile and onboarding ✅

- Styles, favourite and disliked colours, preferred fit, height (optional), body notes (optional free text), budget and currency, lifestyle, activities, preferred brands, goals, default occasion, comfort priority, city.
- **No assumptions from photos.** Profile photos aren't used for anything.

### H. AI Chat ✅

- Grounded in the user's actual wardrobe: the model receives the item list and calls tools (`generate_outfits`, `wardrobe_insights`, `shopping_suggestions`).
- Outfit requests are always answered by the styling engine (detected deterministically), so the cards shown are real outfits made from owned items.
- It never invents items, prices or links. It never comments on the user's body. Clear history. Honest offline message.

### Differentiators

- **Wardrobe Intelligence** ✅: most versatile items, underused items, style coverage, colour balance, formality range, category balance, hard-to-pair items, strongest combinations, gaps with severity.
- **Recreate This Look** ✅:
  - Matches each reference piece to the closest owned item, rated *close match*, *alternative* or *missing*.
  - Builds a complete outfit around the matches and shows an overall similarity score.
  - Lists the differences honestly, and says plainly that the result is **not an exact copy**.
  - Modifiers: more casual, more formal, use only my wardrobe, cheaper alternative, more minimalist.

### Settings ✅

AI status (Ollama, vision model, text model, background removal), the training-consent toggle, JSON export, reset learned preferences, remove samples, delete account (password + typing DELETE), sign out, and an explanation of what is free and what isn't.

## 4. Non-functional requirements

| Area | Requirement | Status |
|---|---|---|
| Responsive | Desktop sidebar (9 items); mobile bottom navigation + "More" sheet; no horizontal overflow at 390 px | ✅ checked on every page |
| PWA | Manifest, icons, service worker with an offline page; installable | ✅ (production build) |
| Performance | Outfit generation < 1 s for 50+ items; recognition 2–13 s per photo on an 8 GB GPU | ✅ measured |
| Accessibility | Keyboard-usable dialogs (native `<dialog>`), labelled controls, information not shown by colour alone, visible focus | 🟡 not formally audited |
| Security | See SYSTEM_ARCHITECTURE §5 | ✅ tested by QA each phase |

## 5. Ethics and privacy rules (binding)

1. Never expose secret keys in frontend code. (There are none: the only secrets, the DB URL and optional service URLs, stay on the server.)
2. Never use uploaded photos to train models without explicit consent. The consent flag exists and defaults to off, and no training pipeline exists.
3. Don't scrape Pinterest or bypass its restrictions. Don't download copyrighted images or assume they're free for AI training. Use permitted APIs, licensed datasets and user-provided content.
4. Don't invent product availability, prices or product links.
5. Don't infer body type or appearance from photos.
6. Users can only access their own data.
7. Secure auth, data isolation, input validation, secure uploads with type and size limits, access control, safe key management, and account and image deletion.
