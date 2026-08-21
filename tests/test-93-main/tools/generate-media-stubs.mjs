/**
 * Генерирует заглушки аудио по tasks.json.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicRoot = path.join(__dirname, "..", "..", "..", "public", "tests", "test-93-main");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const audios = new Set();

for (const task of data.tasks ?? []) {
  for (const button of task.buttons ?? []) {
    for (const word of button.words ?? []) {
      if (word.audio) audios.add(word.audio);
    }
  }
}

let writtenAudio = 0;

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

console.log(`Создано заглушек: audio=${writtenAudio}/${audios.size}, force=${force}`);
