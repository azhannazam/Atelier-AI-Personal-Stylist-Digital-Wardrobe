-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trainingConsent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "styles" TEXT[],
    "favoriteColors" TEXT[],
    "dislikedColors" TEXT[],
    "heightCm" INTEGER,
    "bodyNotes" TEXT,
    "preferredFit" TEXT,
    "budgetMin" INTEGER,
    "budgetMax" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'MYR',
    "lifestyle" TEXT,
    "activities" TEXT[],
    "preferredBrands" TEXT[],
    "goals" TEXT[],
    "defaultOccasion" TEXT NOT NULL DEFAULT 'casual-day',
    "comfortPriority" INTEGER NOT NULL DEFAULT 3,
    "city" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clothing_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "clothing_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wardrobe_items" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "subcategory" TEXT NOT NULL,
    "primaryColor" TEXT NOT NULL,
    "primaryHex" TEXT NOT NULL,
    "secondaryColors" TEXT[],
    "pattern" TEXT NOT NULL DEFAULT 'plain',
    "material" TEXT,
    "fit" TEXT,
    "styles" TEXT[],
    "seasons" TEXT[],
    "formality" INTEGER NOT NULL DEFAULT 2,
    "warmth" INTEGER NOT NULL DEFAULT 2,
    "brand" TEXT,
    "notes" TEXT,
    "imagePath" TEXT,
    "originalPath" TEXT,
    "thumbPath" TEXT,
    "bgRemoved" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ready',
    "aiSource" TEXT,
    "aiRaw" JSONB,
    "wearCount" INTEGER NOT NULL DEFAULT 0,
    "lastWornAt" TIMESTAMP(3),
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wardrobe_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outfit_recommendations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "styles" TEXT[],
    "occasion" TEXT,
    "palette" TEXT[],
    "explanation" TEXT NOT NULL,
    "tips" TEXT[],
    "score" DOUBLE PRECISION NOT NULL,
    "scoreBreakdown" JSONB,
    "source" TEXT NOT NULL,
    "context" JSONB,
    "signature" TEXT NOT NULL,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "rating" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outfit_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outfit_items" (
    "outfitId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "outfit_items_pkey" PRIMARY KEY ("outfitId","itemId")
);

-- CreateTable
CREATE TABLE "weekly_plans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "occasion" TEXT NOT NULL,
    "outfitId" TEXT,
    "worn" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,

    CONSTRAINT "weekly_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outfit_history" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "outfitId" TEXT NOT NULL,
    "wornOn" DATE NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'today',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outfit_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fashion_preferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fashion_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_inspirations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "imagePath" TEXT,
    "sourceUrl" TEXT,
    "styleKey" TEXT,
    "notes" TEXT,
    "analysis" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_inspirations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shopping_recommendations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "archetypeKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "subcategory" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "style" TEXT[],
    "reason" TEXT NOT NULL,
    "complements" TEXT[],
    "unlockCount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'suggested',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopping_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_feedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "outfitId" TEXT,
    "type" TEXT NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "data" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_userId_key" ON "user_profiles"("userId");

-- CreateIndex
CREATE INDEX "wardrobe_items_userId_categoryId_idx" ON "wardrobe_items"("userId", "categoryId");

-- CreateIndex
CREATE INDEX "wardrobe_items_userId_archived_idx" ON "wardrobe_items"("userId", "archived");

-- CreateIndex
CREATE INDEX "outfit_recommendations_userId_createdAt_idx" ON "outfit_recommendations"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "outfit_recommendations_userId_signature_idx" ON "outfit_recommendations"("userId", "signature");

-- CreateIndex
CREATE INDEX "outfit_recommendations_userId_saved_idx" ON "outfit_recommendations"("userId", "saved");

-- CreateIndex
CREATE INDEX "outfit_items_itemId_idx" ON "outfit_items"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_plans_userId_date_key" ON "weekly_plans"("userId", "date");

-- CreateIndex
CREATE INDEX "outfit_history_userId_wornOn_idx" ON "outfit_history"("userId", "wornOn");

-- CreateIndex
CREATE UNIQUE INDEX "outfit_history_userId_outfitId_wornOn_key" ON "outfit_history"("userId", "outfitId", "wornOn");

-- CreateIndex
CREATE UNIQUE INDEX "fashion_preferences_userId_key_key" ON "fashion_preferences"("userId", "key");

-- CreateIndex
CREATE INDEX "saved_inspirations_userId_createdAt_idx" ON "saved_inspirations"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "shopping_recommendations_userId_archetypeKey_key" ON "shopping_recommendations"("userId", "archetypeKey");

-- CreateIndex
CREATE INDEX "user_feedback_userId_createdAt_idx" ON "user_feedback"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "chat_messages_userId_createdAt_idx" ON "chat_messages"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wardrobe_items" ADD CONSTRAINT "wardrobe_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wardrobe_items" ADD CONSTRAINT "wardrobe_items_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "clothing_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_recommendations" ADD CONSTRAINT "outfit_recommendations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfit_recommendations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "wardrobe_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_plans" ADD CONSTRAINT "weekly_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_plans" ADD CONSTRAINT "weekly_plans_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfit_recommendations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_history" ADD CONSTRAINT "outfit_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "outfit_history" ADD CONSTRAINT "outfit_history_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfit_recommendations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fashion_preferences" ADD CONSTRAINT "fashion_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_inspirations" ADD CONSTRAINT "saved_inspirations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopping_recommendations" ADD CONSTRAINT "shopping_recommendations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_feedback" ADD CONSTRAINT "user_feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_feedback" ADD CONSTRAINT "user_feedback_outfitId_fkey" FOREIGN KEY ("outfitId") REFERENCES "outfit_recommendations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
