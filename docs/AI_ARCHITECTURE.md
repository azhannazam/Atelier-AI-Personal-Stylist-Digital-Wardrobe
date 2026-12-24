# AI Architecture

Atelier combines three kinds of intelligence. Each one does what it's reliable at:

| Layer | Technology | Responsible for | If unavailable |
|---|---|---|---|
| **Measurement** | sharp + CIEDE2000 colour science | Garment colour, palette, image checks | Always available |
| **Perception** | Local vision-language model (Ollama · `qwen3-vl:4b-instruct`) | Item type, pattern, fit and style tags from a photo; reference-look analysis | The user fills in fields; colour is still measured |
| **Styling engine** | Deterministic TypeScript (`src/lib/fashion`) | Outfit generation, scoring, explanations, Improve, Intelligence, shopping gaps, Recreate matching | Always available: no model needed |
| **Language** | Local LLM (Ollama · `qwen2.5:7b`) | Chat, optional written styling notes | Honest "not running" message; engine explanations are still shown |
| **Background removal** (optional) | rembg U²-Net (`ai-service`) | Cut-out item photos | Original photo kept |

**Design decision: the LLM never decides what goes in an outfit.** Small local models hallucinate items, ignore weather and can't count combinations reliably. The engine picks and scores outfits, and the LLM only explains them in words. This is also why every feature except chat keeps working with zero AI models installed.

---

## 1. Clothing recognition (`services/recognition.ts`)

1. **Normalise.** The upload is auto-rotated, stripped of metadata and stored as WebP. For the model it's downscaled to 768 px, flattened on white and sent as JPEG. This keeps image tokens well inside the context window and runs in 2–3 s on an RTX 3070 Ti.
2. **Measure colour.** Transparent pixels (after background removal), or pixels close to the median border colour, are discarded as background. The rest are clustered, and each cluster is mapped to the nearest named fashion colour with **CIEDE2000** (`colors.ts`). The primary colour shown to the user is measured, not guessed.
3. **Ask the vision model** with Ollama *structured outputs* (a JSON schema). It returns `isFashionItem`, category, a free-text `garmentType`, colour, pattern, material, fit, styles, a name and a description. Settings: temperature 0.1 (0.3 on the single retry), `numCtx 8192`, capped `numPredict`.
4. **Resolve to the taxonomy.** `resolveGarment()` weighs votes: the garment type counts ×2, the name ×1.5, the description ×0.75 and the model's category ×1. Each is matched against aliases for 70+ item types, including tunic, abaya, baju kurung, baju Melayu and hijab/tudung. This fixes the common small-model error of naming the right garment while picking the wrong category.
5. **Be honest.**
   - Not a fashion item: the name becomes "Unidentified item".
   - The model replied but its answer couldn't be parsed: the source is `pixels:unrecognised` and the editor says "The local AI couldn't identify this photo".
   - No model at all: the source is `pixels`.
   - Every new item starts in **review** so the user confirms what was detected.

### Model choice: why `qwen3-vl:4b-instruct` and not `qwen3-vl:4b`

The default `qwen3-vl:4b` tag is the **thinking** variant. It ignores `think:false` and spends its output budget on reasoning, so structured JSON came back cut off or timed out after 60–150 s. The **instruct** variant answers directly: on the same 8 test photos it was 2–3 s per photo with all 8 correct (including flagging a non-clothing image). Both are Apache-2.0, about 3.3 GB.

`qwen2.5:7b` (Apache-2.0, about 4.7 GB) is the text model. It supports tool calling and is strong enough for grounded explanations in 8 GB of VRAM.

**8 GB VRAM note:** the two models don't stay loaded together. Ollama swaps them, which adds a few seconds to the first request after switching between photo analysis and chat. With 12 GB or more both stay resident.

---

## 2. Styling engine (`src/lib/fashion`)

### 2.1 Knowledge base

| File | Content |
|---|---|
| `taxonomy.ts` | 8 categories and 70+ item types, each with role, formality, warmth, silhouette group, one-piece flag and aliases |
| `colors.ts` | Named fashion colours (hex, neutral flag, warmth), CIEDE2000, harmony analysis (neutral base, analogous, complementary, monochrome/tonal, accent count, contrast) |
| `styles.ts` | 17 style profiles (key pieces, palette, preferred and avoided item types, patterns, fits, formality range, rules) and 12 occasions (formality band, suggested styles, avoid list) |
| `weather.ts` | Temperature bands, rain and wind rules, warmth targets |

### 2.2 Scoring (`compatibility.ts`)

Each outfit is scored on 9 dimensions between 0 and 1, and combined into a weighted total:

| Dimension | Weight | Looks at |
|---|---|---|
| Colour | 0.22 | Harmony type, number of accents, contrast, clashing pairs (weighted by how much visual area each piece covers) |
| Style | 0.18 | Each piece's affinity to the requested styles (or the outfit's own coherence plus profile styles) |
| Formality | 0.15 | Spread between pieces and distance from the occasion's target |
| Weather | 0.13 | Warmth against temperature (e.g. "too warm for 31 °C"), rain-suitable shoes and layers |
| Proportion | 0.09 | Fit and silhouette pairing (e.g. oversized top with slim bottom), belts, tucking |
| Pattern | 0.07 | Pattern count and mixing rules |
| Occasion | 0.06 | Pieces on the occasion's avoid list |
| Personal | 0.06 | Favourite and disliked colours, preferred fit, comfort priority, **learned weights** |
| Finishing | 0.04 | Accessories, belt with tailored trousers, bag |

Then:
- **Weakest-link penalty:** 0.6 × the sum of shortfalls below 0.7 on the key dimensions. A single serious flaw sinks the outfit even when everything else is good.
- **Novelty / recency penalty:** up to 0.3 for items worn in the last few days and outfits worn recently.
- **Hard rule:** an outfit with no top and bottom (or one-piece) gets × 0.4.

The result is 0–100. **70 or more counts as a "good outfit"** (the threshold used by Intelligence and Shopping). Every rule that fires adds a plain-language reason, warning or tip. That's where "Why it works" comes from, with no LLM involved.

### 2.3 Generation (`generator.ts`)

1. **Filter.** Archived and excluded items are removed. If the profile includes the Modest style, shorts and tank tops are removed too (unless the user forces one in), and a hijab is added when one is owned. Weather and occasion aren't hard filters: they're handled by scoring, so a small wardrobe still gets an outfit, with a warning.
2. **Top-K per slot.** The best 8 tops, 8 bottoms, 6 shoes and 4 one-pieces are kept, by single-item fit to the context (style, formality, weather, occasion).
3. **Enumerate and score cores** (top × bottom × shoes, and one-piece × shoes), and keep the best 24.
4. **Complete each core.** Greedy additions (outerwear when it's cold, raining or formal; belt; bag; watch; sunglasses only when sunny and not formal; a blazer for formality 4 or above) are kept only if the score improves.
5. **Exclude** disliked outfit signatures and the ones already shown ("Generate another").
6. **Diverse selection (MMR):** pick by score − 14 × the maximum core overlap with outfits already chosen. **Surprise** mode samples from outfits within 15 points of the best, weighted towards rarely worn pieces and diversity.

### 2.4 Editing operations

- **Replace a piece:** every owned item in the same role is ranked by the score of the outfit with the swap.
- **Improve** (better, more formal, more casual, more expensive-looking, more minimalist, more colourful): hill-climbing over single-piece swaps and additions, with a **directional objective**. For example, "more formal" rewards raising average formality, "more colourful" rewards accent colour, "more minimalist" rewards fewer accents and plainer patterns. There's a quality floor of max(62, the original score − 10), so "more casual" can't produce a bad outfit. If nothing qualifies, the UI says so.
- **Alternatives:** for each piece, the best-scoring swap from the wardrobe.

### 2.5 Personalisation (`personalization.ts`)

Feedback updates weights in `fashion_preferences`:

| Event | item | pair (per core pair) | style | colour |
|---|---|---|---|---|
| like | +0.3 | +0.5 | +0.3 | +0.15 |
| save | +0.35 | +0.6 | +0.35 | +0.15 |
| wear | +0.2 | +0.3 | +0.15 | +0.05 |
| dislike | −0.15 | −0.6 | −0.2 | −0.1 |
| unsave | −0.1 | −0.2 | −0.1 | 0 |
| replace | — | −0.3 for the removed piece's pairs, +0.3 for the added piece's | — | — |

Weights are clamped to ±5. They feed the *personal* dimension through `0.25 × tanh(learned / 2)`, so learning nudges choices but can't override styling rules. Users can see and reset them in Settings.

### 2.6 Wardrobe Intelligence (`intelligence.ts`)

The engine enumerates every core combination the wardrobe can make, scores each one, and counts the good ones (≥ 70) per item. From that it reports:
- the most versatile items and **hard-to-pair** items (in zero good outfits)
- underused items (good options but rarely worn)
- style coverage (good outfits per style), colour balance, formality range and category balance
- the strongest combinations
- gaps with severity, e.g. "only 2 pairs of shoes", or "no outerwear for rain".

---

## 3. Recreate This Look (`recreate.ts`, `services/inspiration.ts`)

1. **Analysis.** The reference is downscaled to 896 px and sent to the vision model, which returns items (category, garment type, colour, pattern, fit, description), aesthetic, styles, silhouette and techniques. Items are resolved to the taxonomy with the same voting resolver. If the image isn't an outfit, the model's text is discarded and only the measured palette is kept. **The user can edit everything.**
2. **Matching.** For each reference piece, the closest owned item that isn't already used is chosen. Similarity = 0.34 × item type (exact 1, same silhouette group 0.75, otherwise 0.35) + 0.36 × colour (CIEDE2000) + 0.10 × pattern + 0.08 × fit + 0.12 × style affinity.
3. **Quality labels:**
   - **close match:** ≥ 0.68, *and* the same silhouette group, *and* colour similarity ≥ 0.75
   - **alternative:** ≥ 0.50
   - **missing:** below that
4. **Outfit.** The matched pieces are forced into the generator, which completes a coherent outfit and provides 2 alternatives.
5. **Honesty.**
   - An overall similarity percentage, plus the line "closest combination from your wardrobe — not an exact copy".
   - Every difference spelled out: lighter or darker colour, different shape, fit, pattern, and pieces added to complete the outfit.
   - Missing pieces get store **search** links, filtered by item type.
6. **Modifiers:**
   - **more casual / more formal:** shift the target formality by ±1
   - **only my wardrobe:** hides the purchase suggestions
   - **cheaper:** budget-priced stores only, with a note saying so
   - **more minimalist:** favours plain pieces and minimalist styling, with a note.

---

## 4. Smart Shopping (`shopping.ts`)

1. **Candidates.** 28 classic "archetype" pieces (e.g. white Oxford shirt, navy chinos, Chelsea boots), each with an illustration that's labelled as not a product photo.
2. **Gap test.** Each candidate the user doesn't already own (or near-duplicate) is added virtually to the wardrobe. The engine counts the **new good outfits it unlocks** and the existing outfits it **improves**.
3. **Ranking and reasons.** Candidates are ranked by unlocks (then improvements and profile fit). Reasons are plain language, e.g. "You only have 2 pairs of shoes. Adding black Chelsea boots would unlock 18 new well-matched outfits…". The best complements come from the wardrobe.
4. **Store links.** Links are store **search URLs** only. Stores are chosen by category *and* item type:
   - sportswear stores only for sporty items
   - specialists first (CHARLES & KEITH for shoes and bags)
   - modest garments only at general stores.

   Verified stores come first, then the user's preferred brands. A budget under MYR 150 puts budget stores first.
5. **No prices, ever.** Live prices and stock aren't available for free from these retailers, and guessing would be dishonest. The UI says this plainly.

### Retailer verification (checked 2026-12-24)

| Status | Stores | Meaning |
|---|---|---|
| **Verified** | Padini, Cotton On, Nike, PUMA, CHARLES & KEITH | The search URL returned real results for a test query |
| **Partly verified** | ZARA, Marks & Spencer (`marksandspencer.my`) | The search page loads; results render in the browser (JS) |
| **Unconfirmed** | UNIQLO, H&M, adidas (bot protection blocked automated checks); SVG Worldwide, OPT, AGAINST LAB, Pestle & Mortar, Futuremade Studio, TNTCO, HDPC, The Cap City (Shopify-style `/search?q=`, blocked); AEGIS 601 (didn't respond) | The link uses the store's usual pattern; the homepage link always works |

The list is the user's own. Tracking parameters (`utm_source`, `srsltid`) were removed. Statuses are shown in the UI and should be re-checked periodically, because store URLs change.

---

## 5. AI Chat (`services/chat.ts`)

- **System prompt:** the stylist persona and the rules (recommend only listed items; never invent items, brands, prices or links; never comment on the body), plus the profile, the current weather, and the **full wardrobe list** with IDs.
- **Tools:**
  - `generate_outfits(occasion, styles, must_include_item_ids, count)` → the engine
  - `wardrobe_insights()` → Intelligence
  - `shopping_suggestions(category)` → gap analysis

  Tool arguments are validated: unknown IDs, styles and occasions are dropped.
- **Deterministic routing.** Purchase questions ("what should I buy") always run `shopping_suggestions` first, and the model may only recommend those results, never an item already owned.
- **Deterministic outfit routing.** A 7B model sometimes describes an outfit instead of calling the tool. So the server detects outfit requests itself ("what should I wear…", "what goes with my beige chinos", "style my…"), works out the occasion from plain words (wedding/kenduri, interview, dinner, gym…) and the items mentioned, and **runs the engine before the model answers**. The model is told the cards are already shown and asked to explain them. The cards in the UI are therefore always real outfits from the user's wardrobe.
- Up to 3 tool rounds, the last 10 messages of history, `numCtx 12288`, and a 60 messages per hour limit.
- Offline: `aiAvailable:false` and an explicit message pointing to the AI Stylist page, which works without the LLM.

## 6. Optional LLM styling notes (`services/stylist-llm.ts`)

"Add AI notes" sends the engine's outfit (items, scores, reasons) to the text model and asks for 2–3 extra tips. These are merged with the engine's tips, removing duplicates, and the outfit is marked as AI-written.

## 7. Weather (`services/weather.ts`)

Open-Meteo (free, no key, non-commercial use, CC BY 4.0):
- **Current:** temperature, feels-like, weather code, precipitation probability. Cached for 15 minutes.
- **Daily forecast:** up to 16 days, cached for 1 hour. The planner dresses each day for 0.6 × high + 0.4 × low.
- **Geocoding:** place search.

Location comes from browser geolocation (with permission) or the profile city. If neither is available, outfits ignore the weather and the UI says so.

## 8. Ethics built into the AI

| Rule | Implementation |
|---|---|
| No body or appearance inference | Prompts say "describe clothes only — never comment on the person's body, face or appearance". No feature uses a body estimate. Body notes are optional text the user writes. |
| No training on user photos | No training code exists. `trainingConsent` defaults to false, so any future feature must check it. Ollama runs locally and doesn't train on inputs. |
| No fabricated commerce | No price fields. Links are search pages with a verification status. Illustrations are labelled. |
| No fake AI | Every AI-sourced value records where it came from (`aiSource`: `vision:…`, `pixels`, `manual`). Missing models are reported, never simulated. |
| Not a try-on | Outfit boards show item photos only. |

## 9. Pinterest and image sources

- **What Pinterest allows:** the Pinterest API v5 requires a registered app approved by Pinterest, plus OAuth consent from each user. It gives access to **that user's own boards and pins**; there's no general search for third-party apps. Scraping and automated access violate Pinterest's Terms, and pins are copyrighted by their creators.
- **Atelier's approach:** quick-search buttons open Pinterest and Google Images **in the user's own browser tab**. The user chooses a look and uploads a screenshot or saved image (personal use), or saves the link as a text reference. Atelier never fetches, scrapes or stores third-party images on its own, never signs in to anyone's account, and never uses references for training.
- **Possible future option:** official Pinterest OAuth to import the user's *own* boards, once a Pinterest developer app is approved.

## 10. Virtual try-on: explored, deliberately not built

A realistic try-on would need a diffusion-based model (e.g. IDM-VTON, OOTDiffusion, CatVTON) that takes a photo of the person plus the garment photos.

| Consideration | Finding |
|---|---|
| Hardware | 12–24 GB VRAM and 20–60 s per image; it doesn't fit alongside the vision and text models in 8 GB |
| Licences | Several popular checkpoints are research-only or non-commercial (e.g. CC BY-NC-SA), so the "free and open" requirement isn't met for every use |
| Accuracy | Outputs invent fit, drape and body shape. That risks the body and appearance assumptions this project forbids, and misleads purchase decisions |
| Privacy | Needs a full-body photo of the user, which is a sensitive biometric-adjacent image |

**Decision:** Atelier uses flat-lay outfit boards and labels them as such. If try-on is ever added, it should be opt-in, run locally, use a commercially licensed model, never store the person photo, and be clearly labelled "AI-generated preview — not how the clothes will actually fit".

## 11. Known limitations

- Small local models still make occasional perception mistakes (e.g. loafers read as a "flat cap" once). Review status and "Analyse again" exist for this.
- The colour vocabulary is fixed (about 30 named colours). Unusual shades map to the nearest one.
- The engine encodes general, mostly Western and Malaysian style conventions. Culture-specific rules beyond modest dressing aren't modelled.
- Chat quality is limited by a 7B model. Facts, outfits and purchase advice come from the engine; the model often re-lists the outfit pieces even though the cards show them, and its wording can be generic. Outfit descriptions are pre-written sentences, so it no longer mislabels which piece is the top or the outerwear.
- Store links can break when retailers change their sites. Statuses are a snapshot from 2026-12-24.
