import "server-only";

/**
 * Minimal client for a local Ollama server (MIT-licensed, runs models on your own GPU/CPU).
 * No API keys, no data leaves the machine. Every caller must handle `null` (AI unavailable)
 * and fall back to the rule-based engine — the app never fakes an AI response.
 */
const BASE = (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(/\/$/, "");
export const VISION_MODEL = process.env.OLLAMA_VISION_MODEL ?? "qwen3-vl:4b-instruct";
export const TEXT_MODEL = process.env.OLLAMA_TEXT_MODEL ?? "qwen2.5:7b";
const ENABLED = (process.env.AI_ENABLED ?? "true") !== "false";

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  images?: string[]; // base64
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
  tool_name?: string;
}

export interface ToolDef {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

let statusCache: { at: number; models: string[] | null } = { at: 0, models: null };

/** Installed model names, or null if Ollama is not reachable. Cached for 30 s. */
export async function installedModels(): Promise<string[] | null> {
  if (!ENABLED) return null;
  if (Date.now() - statusCache.at < 30_000) return statusCache.models;
  try {
    const res = await fetch(`${BASE}/api/tags`, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    const json = (await res.json()) as { models?: { name: string }[] };
    statusCache = { at: Date.now(), models: json.models?.map((m) => m.name) ?? [] };
  } catch {
    statusCache = { at: Date.now(), models: null };
  }
  return statusCache.models;
}

const matches = (installed: string[], model: string) => installed.some((m) => m === model || m === `${model}:latest`);

export async function aiStatus() {
  const models = await installedModels();
  return {
    enabled: ENABLED,
    reachable: models !== null,
    vision: models ? matches(models, VISION_MODEL) : false,
    text: models ? matches(models, TEXT_MODEL) : false,
    visionModel: VISION_MODEL,
    textModel: TEXT_MODEL,
  };
}

export async function isModelAvailable(model: string) {
  const models = await installedModels();
  return !!models && matches(models, model);
}

interface ChatOptions {
  model: string;
  messages: ChatMessage[];
  /** JSON schema to constrain output (Ollama structured outputs) */
  format?: Record<string, unknown> | "json";
  tools?: ToolDef[];
  temperature?: number;
  timeoutMs?: number;
  numCtx?: number;
  /** max tokens to generate (guards against runaway output) */
  numPredict?: number;
}

export interface ChatResult {
  content: string;
  toolCalls: { name: string; arguments: Record<string, unknown> }[];
}

/** Non-streaming chat call. Returns null when the model or server is unavailable. */
export async function chat(opts: ChatOptions): Promise<ChatResult | null> {
  if (!(await isModelAvailable(opts.model))) return null;
  try {
    const res = await fetch(`${BASE}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 90_000),
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        stream: false,
        think: false,
        format: opts.format,
        tools: opts.tools,
        keep_alive: "10m",
        options: { temperature: opts.temperature ?? 0.4, num_ctx: opts.numCtx ?? 8192, ...(opts.numPredict ? { num_predict: opts.numPredict } : {}) },
      }),
    });
    if (!res.ok) {
      console.warn("[ollama]", res.status, await res.text().catch(() => ""));
      return null;
    }
    const json = (await res.json()) as { message?: { content?: string; tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[] } };
    return {
      content: stripThinking(json.message?.content ?? ""),
      toolCalls: (json.message?.tool_calls ?? []).map((t) => ({ name: t.function.name, arguments: t.function.arguments ?? {} })),
    };
  } catch (err) {
    console.warn("[ollama] request failed:", (err as Error).message);
    return null;
  }
}

function stripThinking(s: string) {
  return s.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

/** Parse a JSON object from model output (tolerates code fences). */
export function parseJson<T>(text: string): T | null {
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try { return JSON.parse(m[0]) as T; } catch { return null; }
  }
}
