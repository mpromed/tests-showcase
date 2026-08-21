/**
 * Генерирует заглушки изображений и аудио по tasks.json.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const imagesDir = path.join(__dirname, "..", "..", "..", "public", "tests", "test-76-main", "images");
const audioDir = path.join(__dirname, "..", "..", "..", "public", "tests", "test-76-main", "media", "audio");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);
const EMPTY_MP3 = Buffer.alloc(0);

const images = new Set();
const audios = new Set();

for (const task of data.tasks ?? []) {
  for (const w of task.words ?? []) {
    if (w.image) images.add(w.image);
    if (w.audio) audios.add(w.audio);
  }
  for (const w of task.extraWords ?? []) {
    if (w.image) images.add(w.image);
  }
}

fs.mkdirSync(imagesDir, { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });

let written = 0;
for (const file of images) {
  const dest = path.join(imagesDir, file);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
    written += 1;
  }
}
for (const file of audios) {
  const dest = path.join(audioDir, file);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, EMPTY_MP3);
    written += 1;
  }
}

console.log(`Создано заглушек: ${written} (PNG: ${images.size}, MP3: ${audios.size}, force=${force})`);
