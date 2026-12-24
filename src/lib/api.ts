import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "@/lib/errors";

type Handler<P> = (req: NextRequest, ctx: { params: Promise<P> }) => Promise<Response | unknown>;

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Wraps a route handler with: same-origin check for mutating requests (CSRF defence
 * alongside SameSite=Lax cookies), JSON serialisation and consistent error responses.
 */
export function route<P = Record<string, string>>(handler: Handler<P>) {
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    try {
      if (MUTATING.has(req.method)) {
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
        let originHost: string | null = null;
        try { originHost = origin ? new URL(origin).host : null; } catch { originHost = "invalid"; }
        // Browsers always send Origin on POST/PATCH/DELETE; a missing Origin is only accepted
        // when Fetch Metadata confirms a same-origin request.
        const sameOriginFetch = req.headers.get("sec-fetch-site") === "same-origin";
        if ((!origin && !sameOriginFetch) || (origin && (!host || originHost !== host))) {
          return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
        }
      }
      const result = await handler(req, ctx);
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (err) {
      if (err instanceof ApiError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: err.issues[0]?.message ?? "Invalid input.", issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
          { status: 400 },
        );
      }
      if (err && typeof err === "object" && "digest" in err) throw err; // Next.js redirects / notFound
      console.error("[api]", req.method, req.nextUrl.pathname, err);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON.");
  }
}
