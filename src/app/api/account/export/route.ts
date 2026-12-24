import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

/** Data portability: download everything we store about the user (photos referenced by path). */
export const GET = route(async () => {
  const user = await requireApiUser();
  const data = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true, email: true, name: true, createdAt: true, trainingConsent: true,
      profile: true, items: true, outfits: { include: { items: true } }, weeklyPlans: true, history: true,
      preferences: true, inspirations: true, shoppingRecs: true, feedback: true, chatMessages: true,
    },
  });
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="atelier-export-${new Date().toISOString().slice(0, 10)}.json"` },
  });
});
