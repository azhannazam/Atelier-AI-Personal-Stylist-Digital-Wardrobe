import { route, readJson } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/session";
import { aiStatus } from "@/lib/services/ollama";
import { generateForUser } from "@/lib/stylist";
import { generateSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const user = await requireApiUser();
  const input = generateSchema.parse(await readJson(req));
  const result = await generateForUser(user.id, input);
  return { ...result, ai: await aiStatus() };
});
