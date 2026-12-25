# Database Schema

PostgreSQL 16 through Prisma 6. The source of truth is [`prisma/schema.prisma`](../prisma/schema.prisma). Migrations are in `prisma/migrations`, applied with `npm run db:deploy`.

## Design rules

1. **Every user-owned table has `userId` with `ON DELETE CASCADE`.** Deleting a user removes all of their rows in one statement. The app then deletes `storage/users/<id>/`.
2. **Every query is scoped by `userId`.** Rows are looked up with `findFirst({ where: { id, userId } })`, never by `id` alone.
3. **Photos aren't in the DB.** Rows hold private storage paths, and files are served only through the authenticated `/api/images` route.
4. **Taxonomy values are slugs** (`tops`, `oxford-shirt`, `navy`, `old-money`), validated by Zod against the definitions in `src/lib/fashion/*`. Only categories have their own table, for referential integrity.

## Entity relationships

```
users ─┬─< sessions
       ├── invites       (the invite used to sign up; SET NULL)
       ├── user_profiles (1:1)
       ├─< wardrobe_items >── clothing_categories
       ├─< outfit_recommendations ─< outfit_items >── wardrobe_items
       │          ├─< weekly_plans      (outfit optional, SET NULL)
       │          ├─< outfit_history
       │          └─< user_feedback     (outfit optional)
       ├─< fashion_preferences
       ├─< saved_inspirations
       ├─< shopping_recommendations
       └─< chat_messages
```

## Tables

### `users`

| Column | Type | Notes |
|---|---|---|
| id | text (cuid) | PK |
| email | text, unique | lower-cased |
| passwordHash | text | bcrypt, cost 12 |
| name | text | |
| trainingConsent | bool, default **false** | Explicit opt-in. No training pipeline exists. |
| createdAt / updatedAt | timestamptz | |

### `sessions`

| Column | Notes |
|---|---|
| tokenHash (unique) | SHA-256 of the cookie token. The raw token is never stored. |
| userId → users | cascade |
| expiresAt, createdAt, userAgent | |

### `user_profiles` (1:1 with users)

`styles[]`, `favoriteColors[]`, `dislikedColors[]`, `heightCm?`, `bodyNotes?` (free text the user writes, never inferred), `preferredFit?`, `budgetMin?`/`budgetMax?`, `currency` (default MYR), `lifestyle?`, `activities[]`, `preferredBrands[]`, `goals[]`, `defaultOccasion`, `comfortPriority` (1–5), `city?`, `latitude?`/`longitude?`, `onboardingCompleted`.

### `clothing_categories`

Reference data from `db:seed` (and on first use): `tops, bottoms, outerwear, shoes, accessories, headwear, eyewear, bags`.

### `wardrobe_items`

| Column | Notes |
|---|---|
| name, categoryId → clothing_categories, subcategory | e.g. `tops` / `oxford-shirt` |
| primaryColor, primaryHex, secondaryColors[] | named colour plus the hex measured from the photo |
| pattern, material?, fit?, styles[], seasons[] | |
| formality (1–5), warmth (1–5) | used by the engine |
| brand?, notes? | |
| imagePath?, originalPath?, thumbPath?, bgRemoved | private storage paths |
| status | `review` (fresh upload) or `ready` |
| aiSource, aiRaw (json) | `vision:<model>`, `pixels`, `pixels:unrecognised`, `manual` or `sample`, plus the raw detection, for transparency |
| wearCount, lastWornAt | updated on "wore it" and undo |
| archived, isSample | sample items are labelled in the UI |

Indexes: `(userId, categoryId)`, `(userId, archived)`.

### `outfit_recommendations` (model `Outfit`)

The outfits that were generated or saved. `name`, `styles[]`, `occasion?`, `palette[]` (hex), `explanation`, `tips[]`, `score` (0–100), `scoreBreakdown` (json), `source` (`engine`, `engine:surprise`, `recreate`, `chat`, …), `context` (json: weather and request), `signature` (sorted item IDs, used for repetition checks and dislike exclusion), `saved`, `rating` (1 or -1).

Indexes: `(userId, createdAt)`, `(userId, signature)`, `(userId, saved)`.

An unsaved, unrated outfit with no history or plan entry is reused when the same combination comes up again for the same occasion, to avoid duplicate rows.

### `outfit_items`

Join table, PK `(outfitId, itemId)`, with `role` (top, bottom, outerwear, shoes, accessory, headwear, eyewear, bag) and `position`. Cascades from both sides, so deleting an item removes the outfits' links to it.

### `weekly_plans`

`date` (date), `occasion`, `outfitId?` (SET NULL on outfit delete), `worn`, `notes?`. Unique `(userId, date)`.

### `outfit_history`

`outfitId`, `wornOn` (date), `source` (`today`, `planner`, `manual`). Unique `(userId, outfitId, wornOn)`. Index `(userId, wornOn)`. Drives no-repeat penalties, Planner history and wear counts.

### `fashion_preferences`

Learned personalisation weights. `key` + `weight` (clamped to ±5). Unique `(userId, key)`. Keys look like `item:<id>`, `pair:<idA>|<idB>`, `style:<key>`, `color:<name>`. Viewable and resettable (`DELETE /api/preferences`).

### `saved_inspirations`

`title`, `kind` (`upload`, `link`, `style-guide`), `imagePath?` (private upload), `sourceUrl?` (stored as a reference only, **never fetched or scraped**), `styleKey?`, `notes?`, `analysis` (json: reference items, palette, styles, techniques). Index `(userId, createdAt)`.

### `shopping_recommendations`

The latest computed suggestions and the user's decision on each. `archetypeKey`, `name`, `categoryId`, `subcategory`, `color`, `style[]`, `reason`, `complements[]` (item IDs), `unlockCount`, `status` (`suggested`, `dismissed`, `purchased`). Unique `(userId, archetypeKey)`. **No price columns exist, by design.**

### `user_feedback`

Event log: `type` (`like`, `dislike`, `save`, `unsave`, `wear`, `replace`), `outfitId?`, `detail` (json). Feeds `fashion_preferences`.

### `invites`

Single-use sign-up invites, used when `INVITE_ONLY=true` (see [SHARING.md](SHARING.md)).

| Column | Type | Notes |
|---|---|---|
| id | text (cuid) | PK |
| codeHash | text, unique | SHA-256 of the normalised code. The code itself is never stored. |
| note | text, nullable | Who it's for, e.g. "Aisha" |
| expiresAt | timestamptz | Default 14 days after creation |
| usedAt | timestamptz, nullable | Set when the code is claimed, in the same transaction that creates the user |
| usedById | text, unique, nullable | FK → users, `SET NULL` when that account is deleted |
| createdAt | timestamptz | |

### `chat_messages`

`role` (`user`, `assistant`), `content`, `data` (json: outfits shown and AI availability). Index `(userId, createdAt)`. Cleared with `DELETE /api/chat`.

## Data lifecycle

| Action | Effect |
|---|---|
| Delete item | Row removed; outfit links cascade; image, thumbnail and original files deleted |
| Remove samples | Sample items and every outfit containing one are deleted |
| Reset preferences | `fashion_preferences` rows deleted; saved outfits kept |
| Clear chat | `chat_messages` rows deleted |
| Export | Every user-owned table as JSON (no password hash, no session tokens) |
| Delete account | Password + typing "DELETE". Sessions revoked, user row deleted (everything cascades), storage folder removed. The invite they used stays as "used" with no link to them. |
