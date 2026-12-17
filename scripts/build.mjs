/**
 * Сборка @jason1258t/mc-block-models.
 * Чистый ESM без компиляции: копирует src/*.mjs → dist/*.mjs.
 * Каталог types/ остаётся на месте (указывается в package.json exports/types).
 * Запуск: npm run build (или node scripts/build.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const name of fs.readdirSync(SRC)) {
  if (!name.endsWith('.mjs')) continue;
  fs.copyFileSync(path.join(SRC, name), path.join(DIST, name));
  console.log(`build: dist/${name}`);
}

console.log(`build: готово — ${fs.readdirSync(DIST).length} файлов в dist/`);
