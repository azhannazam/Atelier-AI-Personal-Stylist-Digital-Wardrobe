import "server-only";
import { db } from "@/lib/db";
import { getColor } from "@/lib/fashion/colors";
import { analyseWardrobe } from "@/lib/fashion/intelligence";
import { recommendPurchases } from "@/lib/fashion/shopping";
import { getStyle, OCCASIONS, STYLE_KEYS } from "@/lib/fashion/styles";
import { midSentence } from "@/lib/fashion/taxonomy";
import { generateForUser, weatherForUser } from "@/lib/stylist";
import { loadStyleContext, loadWardrobe, type OutfitDTO } from "@/lib/wardrobe";
import { chat, TEXT_MODEL, type ChatMessage, type ToolDef } from "./ollama";

/**
 * Component: AI Fashion Chatbot. A local LLM (Ollama) with tool-calling. Outfit
 * suggestions come from the real engine via tools, so answers are grounded in the
 * user's actual wardrobe; the model explains, it doesn't invent clothes.
 */
const TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "generate_outfits",
      description: "Create outfits from the user's wardrobe. Use for 'what should I wear', 'create outfits with X', 'style my X'.",
      parameters: {
        type: "object",
        properties: {
          occasion: { type: "string", enum: OCCASIONS.map((o) => o.key) },
          styles: { type: "array", items: { type: "string", enum: STYLE_KEYS } },
          must_include_item_ids: { type: "array", items: { type: "string" }, description: "IDs from the wardrobe list that must be in every outfit" },
          count: { type: "integer", minimum: 1, maximum: 5 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "wardrobe_insights",
      description: "Analyse the whole wardrobe: most versatile items, underused items, style coverage, colour balance and gaps.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "shopping_suggestions",
      description: "Find the few purchases that would unlock the most new outfits with what the user owns. Only call if the user asks what to buy.",
      parameters: { type: "object", properties: { category: { type: "string", enum: ["tops", "bottoms", "outerwear", "shoes", "accessories", "bags", "headwear", "eyewear"] } } },
    },
  },
];

/** Plain-word cues for each occasion (checked in order; first match wins). */
const OCCASION_CUES: [string, RegExp][] = [
  ["interview", /\binterview/i],
  ["wedding", /\b(wedding|kenduri|nikah|gala|black[- ]tie|formal (event|dinner))/i],
  ["business-meeting", /\b(business meeting|client meeting|presentation|pitch)/i],
  ["work-office", /\b(office|work|workplace|job)\b/i],
  ["date-night", /\b(date|dinner|romantic)/i],
  ["party", /\b(party|night out|clubbing|birthday)/i],
  ["gym", /\b(gym|workout|sport|run(ning)?|futsal|badminton)\b/i],
  ["outdoor", /\b(hik(e|ing)|outdoor|trail|camping)/i],
  ["travel", /\b(travel|flight|airport|trip)/i],
  ["campus", /\b(class|campus|uni(versity)?|college|lecture)/i],
  ["weekend", /\b(weekend|lazy|relax)/i],
  ["casual-day", /\b(casual|errand|mall|hang ?out|brunch)/i],
];

/** Outfit requests are answered by the styling engine every time, not only when the small model remembers to call the tool. */
export function detectOutfitRequest(message: string, items: { id: string; name: string }[]) {
  const m = message.toLowerCase();
  const wantsOutfit = /\b(wear|outfits?|dress (up|for)|style (my|this|it|the)|what goes with|go(es)? well with|pair (with|my)|match(es)? (with|my)|put[- ]together|look for)\b/i.test(m);
  if (!wantsOutfit || /\b(buy|shop|purchase)\b/i.test(m)) return null;
  const occasion = OCCASION_CUES.find(([, re]) => re.test(m))?.[0] ?? null;
  const styles = STYLE_KEYS.filter((k) => m.includes(getStyle(k)!.label.toLowerCase()) || m.includes(k.replace(/-/g, " ")));
  // "my beige chinos" matches "Beige cotton chinos": the colour/first word and the garment noun (last word) both appear.
  const words = new Set(m.split(/[^a-z0-9-]+/));
  const mentions = (name: string) => {
    const t = name.toLowerCase().split(/\s+/).filter(Boolean);
    return m.includes(name.toLowerCase()) || (t.length >= 2 && words.has(t[0]) && (words.has(t[t.length - 1]) || words.has(t[t.length - 1].replace(/s$/, ""))));
  };
  const must = items.filter((i) => mentions(i.name)).map((i) => i.id).slice(0, 2);
  return { occasion, styles: styles.slice(0, 2), must };
}

/** Purchase questions are always answered from the gap analysis, never from the model's own ideas. */
export function detectBuyRequest(message: string) {
  const m = message.toLowerCase();
  if (!/\b(buy|shop|shopping|purchase|invest in|add to my wardrobe|missing from my wardrobe|what am i missing|gap)\b/.test(m)) return null;
  const cats: [string, RegExp][] = [["shoes", /\b(shoes?|sneakers|boots|loafers|footwear)\b/], ["outerwear", /\b(jackets?|blazers?|coats?|outerwear)\b/], ["bottoms", /\b(trousers|pants|jeans|chinos|bottoms|skirts?)\b/], ["tops", /\b(shirts?|tops?|tees?|t-shirts?|polos?|sweaters?)\b/], ["bags", /\bbags?\b/], ["accessories", /\b(accessor(y|ies)|belts?|watch(es)?)\b/], ["headwear", /\b(hats?|caps?|hijabs?|tudung)\b/]];
  return { category: cats.find(([, re]) => re.test(m))?.[0] };
}

/** A ready-made sentence ("Navy blazer over a cream knit sweater, with beige chinos and black loafers…") so the model never has to infer which piece plays which role. */
function describeOutfit(items: { name: string; role: string }[]) {
  const n = (role: string) => items.filter((i) => i.role === role).map((i) => midSentence(i.name));
  const [outer, top, bottom, shoes] = [n("outerwear"), n("top"), n("bottom"), n("shoes")];
  const extras = [...n("bag"), ...n("headwear"), ...n("eyewear"), ...n("accessory")];
  let text = outer.length && top.length ? `${outer.join(" and ")} over ${top.join(" and ")}` : [...outer, ...top].join(" and ");
  if (bottom.length) text += `, with ${bottom.join(" and ")}`;
  if (shoes.length) text += ` and ${shoes.join(" and ")}`;
  if (extras.length) text += `; finished with ${extras.join(", ")}`;
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

export interface ChatReply {
  content: string;
  outfits: OutfitDTO[];
  aiAvailable: boolean;
}

export async function runChat(userId: string, userMessage: string): Promise<ChatReply> {
  const [{ items }, profile, history, user] = await Promise.all([
    loadWardrobe(userId),
    db.userProfile.findUnique({ where: { userId } }),
    db.chatMessage.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 6 }),
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
  ]);
  const weather = await weatherForUser(userId).catch(() => null);
  const inventory = items.map((i) => `${i.id} | ${i.name} | ${i.category}/${i.subcategory} | ${getColor(i.primaryColor)?.label ?? i.primaryColor} | ${i.pattern} | fit:${i.fit ?? "-"} | formality ${i.formality}/5 | styles: ${i.styles.join(",") || "-"}`).join("\n");

  const system = `You are Atelier, a friendly expert personal stylist for ${user?.name ?? "the user"}. Explain fashion simply, for beginners.
Philosophy: "Style better with what you own. Buy only what you need." Always prefer the user's existing clothes.
Rules:
- Only recommend items that appear in the WARDROBE list. Never invent items, brands, prices or links.
- To propose outfits, call generate_outfits (pass item IDs from the list in must_include_item_ids when the user mentions a specific item). The app will show the outfit cards; you then explain why they work.
- If the wardrobe lacks something, say so honestly and suggest what type of item would help.
- Answer only the user's latest message. Never repeat or paste an earlier answer, and don't assume an occasion from earlier messages unless the user says so.
- Never comment on the user's body or appearance. Keep answers under 180 words unless asked for detail. Use short paragraphs or bullet points.
PROFILE: styles=${profile?.styles.map((s) => getStyle(s)?.label).join(", ") || "not set"}; favourite colours=${profile?.favoriteColors.join(", ") || "-"}; dislikes=${profile?.dislikedColors.join(", ") || "-"}; preferred fit=${profile?.preferredFit ?? "-"}; goals=${profile?.goals.join("; ") || "-"}.
WEATHER NOW: ${weather ? `${Math.round(weather.temperatureC)}°C, ${weather.description}${weather.location ? " in " + weather.location : ""}` : "unknown"}. Today is ${new Date().toDateString()}.
WARDROBE (${items.length} items; id | name | category | colour | pattern | fit | formality | styles):
${inventory || "(empty — encourage the user to add items in My Wardrobe)"}`;

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    // Older answers are shortened so the model doesn't repeat them or carry their context (e.g. an occasion) into new questions.
    ...history.reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.role === "assistant" && m.content.length > 280 ? `${m.content.slice(0, 280)}… [earlier answer, shortened]` : m.content })),
    { role: "user", content: userMessage },
  ];

  const outfits: OutfitDTO[] = [];
  const intent = detectOutfitRequest(userMessage, items);
  if (intent && items.length) {
    const args = { occasion: intent.occasion, styles: intent.styles, must_include_item_ids: intent.must, count: 3 };
    const result = await runTool(userId, "generate_outfits", args, items.map((i) => i.id));
    if (result.outfits) outfits.push(...result.outfits);
    messages.push({ role: "assistant", content: "", tool_calls: [{ function: { name: "generate_outfits", arguments: args } }] });
    messages.push({ role: "tool", tool_name: "generate_outfits", content: JSON.stringify(result.summary) });
    const occasionNote = intent.occasion
      ? `They were built for the occasion "${OCCASIONS.find((o) => o.key === intent.occasion)?.label}".`
      : "They are general outfits, not built for any particular occasion — don't describe them as being for an event mentioned earlier.";
    messages.push({ role: "system", content: `The outfits above are already shown to the user as cards. ${occasionNote} The cards already list every piece, so don't re-list the outfits item by item. In 3–6 sentences (or a few short bullets), say which outfit you'd pick and why, mentioning pieces by name, plus one styling tip. Don't propose different outfits or tell the user to generate anything.` });
  }
  const buy = intent ? null : detectBuyRequest(userMessage);
  if (buy && items.length) {
    const args = buy.category ? { category: buy.category } : {};
    const result = await runTool(userId, "shopping_suggestions", args, items.map((i) => i.id));
    messages.push({ role: "assistant", content: "", tool_calls: [{ function: { name: "shopping_suggestions", arguments: args } }] });
    messages.push({ role: "tool", tool_name: "shopping_suggestions", content: JSON.stringify(result.summary) });
    messages.push({ role: "system", content: "Recommend only the pieces in the shopping_suggestions result above, in that order, with their new-outfit counts. Never suggest buying something already in the WARDROBE list, and don't add other purchase ideas, prices or links. Point to the Shopping Assistant page for store links." });
  }
  for (let round = 0; round < 3; round++) {
    const res = await chat({ model: TEXT_MODEL, messages, tools: TOOLS, temperature: 0.5, timeoutMs: 120_000, numCtx: 12288 });
    if (!res) {
      return {
        aiAvailable: false,
        outfits,
        content: "The AI chat runs on a local model (Ollama), and it isn't reachable right now. Start Ollama and try again — in the meantime, the AI Stylist page can still generate outfits from your wardrobe.",
      };
    }
    if (!res.toolCalls.length) return { content: res.content || "I couldn't come up with an answer — could you rephrase?", outfits, aiAvailable: true };
    messages.push({ role: "assistant", content: res.content, tool_calls: res.toolCalls.map((t) => ({ function: { name: t.name, arguments: t.arguments } })) });
    for (const call of res.toolCalls) {
      // An outfit request was already answered by the engine above; don't generate a second, different set.
      if ((call.name === "generate_outfits" && intent) || (call.name === "shopping_suggestions" && buy)) { messages.push({ role: "tool", tool_name: call.name, content: JSON.stringify({ note: "Already answered above; use that result." }) }); continue; }
      const result = await runTool(userId, call.name, call.arguments, items.map((i) => i.id));
      if (result.outfits) outfits.push(...result.outfits);
      messages.push({ role: "tool", tool_name: call.name, content: JSON.stringify(result.summary) });
    }
  }
  const final = await chat({ model: TEXT_MODEL, messages, temperature: 0.5, timeoutMs: 120_000, numCtx: 12288 });
  return { content: final?.content || "Here's what I found in your wardrobe.", outfits, aiAvailable: !!final };
}

async function runTool(userId: string, name: string, args: Record<string, unknown>, ownedIds: string[]): Promise<{ summary: unknown; outfits?: OutfitDTO[] }> {
  if (name === "generate_outfits") {
    const must = (Array.isArray(args.must_include_item_ids) ? args.must_include_item_ids : []).map(String).filter((id) => ownedIds.includes(id));
    const styles = (Array.isArray(args.styles) ? args.styles : []).map(String).filter((s) => STYLE_KEYS.includes(s));
    const occasion = typeof args.occasion === "string" && OCCASIONS.some((o) => o.key === args.occasion) ? args.occasion : null;
    const count = Math.min(5, Math.max(1, Number(args.count) || 3));
    const weather = await weatherForUser(userId).catch(() => null);
    const gen = await generateForUser(userId, { occasion, styles, mustInclude: must, count, weather, source: "chat" });
    if (!gen.readiness.ready) return { summary: { error: `Wardrobe can't form an outfit yet; missing ${gen.readiness.missing.join(", ")}.` } };
    return {
      outfits: gen.outfits,
      summary: gen.outfits.map((o) => ({ name: o.name, score: o.score, styles: o.styles, outfit: describeOutfit(o.items), whyItWorks: o.reasons.slice(0, 3), watchOuts: o.warnings, tips: o.tips.slice(0, 2) })),
    };
  }
  if (name === "wardrobe_insights") {
    const { items } = await loadWardrobe(userId);
    const r = analyseWardrobe(items);
    const nameOf = (id: string) => items.find((i) => i.id === id)?.name ?? id;
    return {
      summary: {
        items: r.totalItems, goodOutfits: r.goodCombos, possibleCombinations: r.totalCombos,
        mostVersatile: r.items.slice(0, 5).map((i) => `${i.name} (${i.goodCombos} good outfits)`),
        underused: r.underused.map((i) => i.name),
        hardToStyle: r.orphans.map((i) => nameOf(i.id)),
        styleCoverage: r.styleCoverage.slice(0, 6).map((s) => `${s.label}: ${s.outfits}`),
        colours: r.colorBalance.map((c) => `${c.label} x${c.count}`),
        gaps: r.gaps.map((g) => g.message),
      },
    };
  }
  if (name === "shopping_suggestions") {
    const { items } = await loadWardrobe(userId);
    const ctx = await loadStyleContext(userId);
    const recs = recommendPurchases(items, ctx, { category: typeof args.category === "string" ? args.category : undefined }, 4);
    if (!recs.length) return { summary: { result: "No single purchase would add many new good outfits right now. The wardrobe already covers this well; suggest styling what they own." } };
    return { summary: recs.map((r) => ({ item: r.archetype.name, newOutfits: r.unlockCount, improvesOutfits: r.improvedCount, why: r.reason, note: "Prices not verified — see Shopping Assistant for retailer search links." })) };
  }
  return { summary: { error: `Unknown tool ${name}` } };
}
