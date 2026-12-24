// Generates PNG PWA icons from public/icons/icon.svg (run: npm run icons)
import sharp from "sharp";
import path from "node:path";
const dir = path.join(process.cwd(), "public", "icons");
async function main() {
  const svg = path.join(dir, "icon.svg");
  await sharp(svg).resize(192, 192).png().toFile(path.join(dir, "icon-192.png"));
  await sharp(svg).resize(512, 512).png().toFile(path.join(dir, "icon-512.png"));
  // Maskable: add safe-zone padding on brand background
  const inner = await sharp(svg).resize(360, 360).png().toBuffer();
  await sharp({ create: { width: 512, height: 512, channels: 4, background: "#1e1d1b" } }).composite([{ input: inner, gravity: "center" }]).png().toFile(path.join(dir, "icon-maskable-512.png"));
  console.log("Icons written to", dir);

}
main();
