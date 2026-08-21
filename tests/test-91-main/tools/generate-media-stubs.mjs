/**
 * Генерирует заглушки изображений по tasks.json.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "tasks.json");
const publicRoot = path.join(__dirname, "..", "..", "..", "public", "tests", "test-91-main");
const force = process.argv.includes("--force");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));

/** Минимальный валидный JPEG 1×1 */
const JPEG_1x1 = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBxAQEBUQEBAVFRUVFRUVFRUVFRUVFRUWFxUVFRUYHSggGBolGxUVITEhJSkrLi4uFx8zODMtNygtLisBCgoKDg0OGxAQGy0lHyUtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLf/AABEIAAEAAQMBIgACEQEDEQH/xAAbAAACAwEBAQAAAAAAAAAAAAADBAECBQYAB//EADkQAAIBAgQDBgQEBQUAAAAAAAECAwQRAAUSITFBBhNRYXEUIoGRMkKhFSMzUrHB0fAVJGLw8f/EABgBAQEBAQEAAAAAAAAAAAAAAAABAgME/8QAHxEBAQEBAAICAwEAAAAAAAAAAQIRAxIhMUFRBCP/2gAMAwEAAhEDEQAAD8A0gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/Z",
  "base64",
);

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5G2s0AAAAASUVORK5CYII=",
  "base64",
);

const images = new Set();

for (const task of data.tasks ?? []) {
  if (task.image) images.add(task.image);
}

let writtenImages = 0;

if (images.size > 0) {
  const imagesDir = path.join(publicRoot, "media", "images");
  fs.mkdirSync(imagesDir, { recursive: true });
  for (const file of images) {
    const dest = path.join(imagesDir, file);
    if (force || !fs.existsSync(dest)) {
      const ext = path.extname(String(file)).toLowerCase();
      const buf = ext === ".jpg" || ext === ".jpeg" ? JPEG_1x1 : PNG_1x1;
      fs.writeFileSync(dest, buf);
      writtenImages += 1;
    }
  }
}

console.log(`Создано заглушек: images=${writtenImages}/${images.size}, force=${force}`);
