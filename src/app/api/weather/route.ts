import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { weatherForUser } from "@/lib/stylist";

export const GET = route(async (req) => {
  const user = await requireApiUser();
  const lat = req.nextUrl.searchParams.get("lat");
  const lon = req.nextUrl.searchParams.get("lon");
  const weather = await weatherForUser(user.id, lat ? Number(lat) : null, lon ? Number(lon) : null);
  return { weather };
});
