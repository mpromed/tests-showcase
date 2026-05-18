/**
 * Генерирует заглушки медиа по tasks.json в public/tests/test-37-main/media.
 * Формат tasks.json: массив уровней [{ items, tasks }, ...].
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicMedia = path.join(__dirname, "..", "..", "..", "public", "tests", "test-37-main", "media");
const force = process.argv.includes("--force");

const raw = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const packs = Array.isArray(raw) ? raw : raw.levels ?? [];

const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);
const EMPTY_MP3 = Buffer.alloc(0);

const images = new Set();
const audios = new Set();
for (const pack of packs) {
  for (const it of pack.items ?? []) images.add(it.image);
  for (const t of pack.tasks ?? []) audios.add(t.audio);
}

fs.mkdirSync(path.join(publicMedia, "images"), { recursive: true });
fs.mkdirSync(path.join(publicMedia, "audio"), { recursive: true });

let written = 0;
for (const f of images) {
  const dest = path.join(publicMedia, "images", f);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
    written += 1;
  }
}
for (const f of audios) {
  const dest = path.join(publicMedia, "audio", f);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, EMPTY_MP3);
    written += 1;
  }
}

console.log(
  `Создано заглушек: ${written} (PNG: ${images.size}, MP3: ${audios.size}, уровней: ${packs.length}, force=${force})`,
);
