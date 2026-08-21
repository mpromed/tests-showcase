/**
 * Генерирует заглушки изображений и аудио по tasks.json (только если поля есть в данных).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicRoot = path.join(__dirname, "..", "..", "..", "public", "tests", "test-83-main");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);

const images = new Set();
const audios = new Set();

for (const task of data.tasks ?? []) {
  if (task.image) images.add(task.image);
  if (task.audio) audios.add(task.audio);
  for (const phrase of task.phrases ?? []) {
    if (phrase.image) images.add(phrase.image);
    if (phrase.audio) audios.add(phrase.audio);
  }
}

let writtenImages = 0;
let writtenAudio = 0;

if (images.size > 0) {
  const imagesDir = path.join(publicRoot, "images");
  fs.mkdirSync(imagesDir, { recursive: true });
  for (const file of images) {
    const dest = path.join(imagesDir, file);
    if (force || !fs.existsSync(dest)) {
      fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
      writtenImages += 1;
    }
  }
}

if (audios.size > 0) {
  const audioDir = path.join(publicRoot, "media", "audio");
  fs.mkdirSync(audioDir, { recursive: true });
  for (const file of audios) {
    const dest = path.join(audioDir, file);
    if (force || !fs.existsSync(dest)) {
      fs.writeFileSync(dest, Buffer.alloc(0));
      writtenAudio += 1;
    }
  }
}

console.log(
  `Создано заглушек: images=${writtenImages}/${images.size}, audio=${writtenAudio}/${audios.size}, force=${force}`,
);
