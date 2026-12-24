import { route } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { bgRemovalAvailable } from "@/lib/services/bg-removal";
import { aiStatus } from "@/lib/services/ollama";

export const GET = route(async () => {
  await requireApiUser();
  return { ...(await aiStatus()), backgroundRemoval: await bgRemovalAvailable() };
});
