/**
 * Генерирует заглушки аудио по tasks.json (по одному файлу на задание).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const audioDir = path.join(__dirname, "..", "..", "..", "public", "tests", "test-79-main", "media", "audio");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const EMPTY_MP3 = Buffer.alloc(0);
const audios = new Set();

for (const task of data.tasks ?? []) {
  audios.add(`${task.id}.mp3`);
}

fs.mkdirSync(audioDir, { recursive: true });

let written = 0;
for (const file of audios) {
  const dest = path.join(audioDir, file);
  if (force || !fs.existsSync(dest)) {
    fs.writeFileSync(dest, EMPTY_MP3);
    written += 1;
  }
}

console.log(`Создано заглушек: ${written} (MP3: ${audios.size}, force=${force})`);
