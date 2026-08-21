/**
 * Генерирует заглушки изображений по tasks.json в public/tests/test-72-main/images.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const imagesDir = path.join(__dirname, "..", "..", "..", "public", "tests", "test-72-main", "images");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);

const images = new Set();
for (const task of data.tasks ?? []) {
  for (const img of [...(task.baseImages ?? []), ...(task.targetImages ?? []), ...(task.hardImages ?? [])]) {
    images.add(img);
  }
}

fs.mkdirSync(imagesDir, { recursive: true });

let written = 0;
for (const file of images) {
  const dest = path.join(imagesDir, file);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
    written += 1;
  }
}

console.log(`Создано заглушек: ${written} (всего файлов: ${images.size}, force=${force})`);
