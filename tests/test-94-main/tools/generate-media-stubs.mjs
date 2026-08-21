/**
 * Генерирует заглушки изображений по tasks.json.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicRoot = path.join(__dirname, "..", "..", "..", "public", "tests", "test-94-main");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);

const images = new Set();

for (const task of data.tasks ?? []) {
  for (const key of ["firstLetter", "middleLetter", "lastLetter"]) {
    for (const item of task[key] ?? []) {
      if (item.image) images.add(item.image);
    }
  }
}

let writtenImages = 0;

if (images.size > 0) {
  const imagesDir = path.join(publicRoot, "media", "images");
  fs.mkdirSync(imagesDir, { recursive: true });
  for (const file of images) {
    const dest = path.join(imagesDir, file);
    if (force || !fs.existsSync(dest)) {
      fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
      writtenImages += 1;
    }
  }
}

console.log(`Создано заглушек: images=${writtenImages}/${images.size}, force=${force}`);
