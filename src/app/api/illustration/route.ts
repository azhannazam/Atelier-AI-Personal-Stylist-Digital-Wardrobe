import { NextResponse, type NextRequest } from "next/server";
import { isValidHex } from "@/lib/fashion/colors";
import { illustrationSvg } from "@/lib/fashion/illustration";
import { SUBCATEGORY_MAP } from "@/lib/fashion/taxonomy";

/** Generated flat illustration (no user content). Labelled as an illustration wherever shown. */
export async function GET(req: NextRequest) {
  const sub = req.nextUrl.searchParams.get("sub") ?? "t-shirt";
  const hex = req.nextUrl.searchParams.get("hex") ?? "8E8E8B";
  const svg = illustrationSvg(SUBCATEGORY_MAP.has(sub) ? sub : "t-shirt", isValidHex(hex) ? `#${hex.replace("#", "")}` : "#8E8E8B");
  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=604800, immutable",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
