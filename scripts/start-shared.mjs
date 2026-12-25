/**
 * The shared (production) copy of Atelier for Tailscale Funnel. See docs/SHARING.md.
 *
 *   npm run build:shared    build it into .next-shared/ (separate from `npm run build`'s .next/)
 *   npm run start:shared    serve it on 127.0.0.1:3200
 *
 * - Listens on 127.0.0.1 only, so nothing on your network can reach it except through Tailscale
 *   (which replaces any X-Forwarded-For a visitor sends with their real address).
 * - TRUST_PROXY=true gives each visitor their own sign-up and login rate limits.
 * - Invite-only sign-up is ON, and fails closed: it is only turned off when INVITE_ONLY is
 *   exactly "false" in the shell or .env.
 * - Its own build folder means `npm run build` and `npm run test:e2e` can't break it while it runs.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const DIST = ".next-shared";
const PORT = "3200";
const mode = process.argv[2] === "build" ? "build" : "start";

function fromEnvFile(name) {
  if (!existsSync(".env")) return undefined;
  const m = readFileSync(".env", "utf8").match(new RegExp(`^\\s*${name}\\s*=\\s*"?([^"\\r\\n]*)"?\\s*$`, "m"));
  return m?.[1];
}

const requested = (process.env.INVITE_ONLY ?? fromEnvFile("INVITE_ONLY") ?? "").trim().toLowerCase();
const inviteOnly = requested !== "false";
const env = { ...process.env, NODE_ENV: "production", NEXT_DIST_DIR: DIST, TRUST_PROXY: "true", INVITE_ONLY: inviteOnly ? "true" : "false" };

let args;
if (mode === "build") {
  args = ["build"];
} else {
  if (!existsSync(`${DIST}/BUILD_ID`)) {
    console.error(`No shared build found in ${DIST}/. Run \`npm run build:shared\` first.`);
    process.exit(1);
  }
  args = ["start", "--port", PORT, "-H", "127.0.0.1"];
  console.log(`[shared] Atelier on http://127.0.0.1:${PORT}, build ${readFileSync(`${DIST}/BUILD_ID`, "utf8").trim()}`);
  if (inviteOnly) console.log("[shared] Invite-only sign-up: ON");
  else console.warn("\n[shared] WARNING: invite-only is OFF (INVITE_ONLY=\"false\"). Anyone with the address can create an account.\n");
}

const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", ...args], { env, stdio: "inherit" });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code) => process.exit(code ?? 0));
