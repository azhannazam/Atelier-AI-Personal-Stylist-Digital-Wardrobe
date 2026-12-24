import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { badRequest } from "@/lib/errors";
import { geocode } from "@/lib/services/weather";

export const GET = route(async (req) => {
  await requireApiUser();
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 100) throw badRequest("Enter a city name.");
  return { results: await geocode(q) };
});
