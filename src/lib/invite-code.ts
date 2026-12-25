import { createHash, randomInt } from "node:crypto";

/**
 * Invite codes for invite-only sign-up (INVITE_ONLY=true). Codes look like ATL-7KQ4-M9XR-2HDV:
 * 12 random characters from an alphabet without look-alikes (no 0/O, 1/I/L), about 59 bits.
 * Only a SHA-256 of the normalised code is stored. Plain module (no "server-only") so the
 * CLI script and the e2e tests can use it too.
 */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateInviteCode(): string {
  const chars = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]);
  return `ATL-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8).join("")}`;
}

/** Case, spaces and dashes don't matter when someone types the code. */
export function normaliseInviteCode(code: string): string {
  const chars = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  // The ATL prefix is optional when typing; only strip it from a full-length code.
  return chars.length === 15 && chars.startsWith("ATL") ? chars.slice(3) : chars;
}

export function hashInviteCode(code: string): string {
  return createHash("sha256").update(normaliseInviteCode(code)).digest("hex");
}

export function inviteOnly(): boolean {
  return process.env.INVITE_ONLY === "true";
}
