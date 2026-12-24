import "server-only";
import { outfitFacts } from "@/lib/fashion/explain";
import type { GeneratedOutfit, StyleContext } from "@/lib/fashion/types";
import { chat, parseJson, TEXT_MODEL } from "./ollama";

/**
 * Turns the engine's computed facts into friendly, beginner-level stylist notes.
 * The LLM only rephrases — selection and scoring are done by the engine.
 */
export interface StylistNotes {
  name: string;
  explanation: string;
  tips: string[];
}

const SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string", description: "Evocative outfit name, max 5 words" },
    explanation: { type: "string", description: "2-3 sentences explaining why the combination works, for a fashion beginner" },
    tips: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 },
  },
  required: ["name", "explanation", "tips"],
};

export async function stylistNotes(o: GeneratedOutfit, ctx: StyleContext): Promise<StylistNotes | null> {
  const facts = outfitFacts(o);
  const res = await chat({
    model: TEXT_MODEL,
    format: SCHEMA,
    temperature: 0.6,
    timeoutMs: 60_000,
    messages: [
      {
        role: "system",
        content:
          "You are a warm, expert personal stylist writing for fashion beginners. Use simple language. " +
          "Only use the facts provided: do not add clothing items, brands or colours that are not listed. " +
          "Never comment on the wearer's body. British/Malaysian English spelling.",
      },
      {
        role: "user",
        content: `Occasion: ${ctx.occasion ?? "everyday"}. Weather: ${ctx.weather ? `${Math.round(ctx.weather.temperatureC)}°C, ${ctx.weather.description ?? ""}` : "unknown"}.
Outfit facts (computed by the styling engine):
${JSON.stringify(facts, null, 1)}
Write the outfit name, a short explanation of why it works, and 2-4 practical styling tips.`,
      },
    ],
  });
  const out = res ? parseJson<StylistNotes>(res.content) : null;
  if (!out?.explanation) return null;
  return {
    name: (out.name || o.name).replace(/["“”]/g, "").slice(0, 60),
    explanation: out.explanation.slice(0, 700),
    tips: (out.tips ?? []).map((t) => t.slice(0, 200)).slice(0, 4),
  };
}
