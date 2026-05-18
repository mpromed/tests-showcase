/**
 * Заглушки PNG по tasks.json → public/tests/test-43-main/media/images
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicImages = path.join(__dirname, "..", "..", "..", "public", "tests", "test-43-main", "media", "images");
const force = process.argv.includes("--force");

const tasks = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);

const images = new Set();
for (const t of tasks) {
  for (const p of t.phrases ?? []) {
    if (p.image) images.add(p.image);
  }
}

fs.mkdirSync(publicImages, { recursive: true });

let written = 0;
for (const f of images) {
  const dest = path.join(publicImages, f);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
    written += 1;
  }
}

console.log(`Создано заглушек PNG: ${written} (всего имён: ${images.size}, force=${force})`);
