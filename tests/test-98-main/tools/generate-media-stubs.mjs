/**
 * Медиа в задании нет — скрипт оставлен для единообразия пайплайна.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(__dirname, "..", "..", "..", "public", "tests", "test-98-main");

fs.mkdirSync(path.join(publicRoot, "media", "images"), { recursive: true });
fs.mkdirSync(path.join(publicRoot, "media", "audio"), { recursive: true });

console.log("test-98-main: медиа не требуется, каталоги созданы");
