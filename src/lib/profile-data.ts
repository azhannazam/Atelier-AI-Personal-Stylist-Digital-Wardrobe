import "server-only";
import { db } from "@/lib/db";
import type { ProfileData } from "@/components/profile-form";

export async function loadProfileData(userId: string): Promise<ProfileData> {
  const p = await db.userProfile.findUnique({ where: { userId } });
  return {
    styles: p?.styles ?? [],
    favoriteColors: p?.favoriteColors ?? [],
    dislikedColors: p?.dislikedColors ?? [],
    heightCm: p?.heightCm ?? null,
    bodyNotes: p?.bodyNotes ?? null,
    preferredFit: p?.preferredFit ?? null,
    budgetMin: p?.budgetMin ?? null,
    budgetMax: p?.budgetMax ?? null,
    lifestyle: p?.lifestyle ?? null,
    activities: p?.activities ?? [],
    preferredBrands: p?.preferredBrands ?? [],
    goals: p?.goals ?? [],
    defaultOccasion: p?.defaultOccasion ?? "casual-day",
    comfortPriority: p?.comfortPriority ?? 3,
    city: p?.city ?? null,
    latitude: p?.latitude ?? null,
    longitude: p?.longitude ?? null,
  };
}
