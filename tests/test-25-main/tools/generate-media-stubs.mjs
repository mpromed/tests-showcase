/**
 * Генерирует заглушки медиа по data.json в public/tests/...
 * - картинки: прозрачный PNG 1x1 (в UI покажем текст слова)
 * - звук: пустой MP3 (в UI упадём в TTS по тексту слова)
 *
 * По умолчанию создаёт только отсутствующие файлы.
 * Запуск с `--force` перезапишет существующие.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "data.json");
const publicMedia = path.join(__dirname, "..", "..", "..", "public", "tests", "test-25-main", "media");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const PNG_1x1_TRANSPARENT = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);
const EMPTY_MP3 = Buffer.alloc(0);

const images = new Set();
const audios = new Set();
for (const group of data) {
  for (const w of group.words) {
    images.add(w.image);
    audios.add(w.audio);
  }
}

fs.mkdirSync(path.join(publicMedia, "images"), { recursive: true });
fs.mkdirSync(path.join(publicMedia, "audio"), { recursive: true });

let created = 0;
for (const f of images) {
  const dest = path.join(publicMedia, "images", f);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, PNG_1x1_TRANSPARENT);
    created += 1;
  }
}
for (const f of audios) {
  const dest = path.join(publicMedia, "audio", f);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, EMPTY_MP3);
    created += 1;
  }
}
console.log(
  `Создано заглушек: ${created} (всего уникальных PNG: ${images.size}, MP3: ${audios.size}, force=${force})`,
);
