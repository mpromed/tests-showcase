/**
 * Медиа в data95.json нет — скрипт оставлен для единообразия пайплайна.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicRoot = path.join(__dirname, "..", "..", "..", "public", "tests", "test-95-main");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const images = new Set();
const sounds = new Set();

for (const task of data.tasks ?? []) {
  for (const word of task.words ?? []) {
    if (word.image) images.add(word.image);
    if (word.audio) sounds.add(word.audio);
  }
}

fs.mkdirSync(path.join(publicRoot, "media", "images"), { recursive: true });
fs.mkdirSync(path.join(publicRoot, "media", "audio"), { recursive: true });

console.log(
  `test-95-main: медиа не требуется (images=${images.size}, sounds=${sounds.size}), каталоги созданы`,
);
