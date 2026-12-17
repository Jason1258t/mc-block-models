/**
 * Проверка метаданных, сборки, синтаксиса и соответствия types/ реальным экспортам.
 * Запуск: npm run check (после npm run build).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const fail = (msg) => {
  console.error(`check: ${msg}`);
  process.exitCode = 1;
};
const assert = (ok, msg) => {
  if (!ok) fail(msg);
};
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const pkg = readJson('package.json');
assert(pkg.name === '@jason1258t/mc-block-models', 'имя пакета');
assert(/^\d+\.\d+\.\d+$/.test(pkg.version), 'semver');
assert(pkg.private !== true, 'пакет предназначен для публикации');
assert(pkg.license === 'MIT', 'лицензия MIT');
assert(pkg.type === 'module', 'type: module');
assert(pkg.main === 'dist/index.mjs', 'main');
assert(pkg.types === 'types/index.d.ts', 'types');
assert(pkg.exports?.['.']?.import === './dist/index.mjs', 'exports["."].import');
assert(pkg.exports?.['.']?.types === './types/index.d.ts', 'exports["."].types');
assert(
  JSON.stringify(pkg.dependencies) ===
    JSON.stringify({ '@jason1258t/mc-resources': '0.1.0', '@jason1258t/mc-item-icons': '0.1.0' }),
  'точная зависимость @jason1258t/mc-resources 0.1.0',
);
for (const f of ['dist', 'types', 'README.md', 'LICENSE', 'NOTICE']) {
  assert(pkg.files?.includes(f), `files должен включать ${f}`);
}

const lock = readJson('package-lock.json');
assert(lock.lockfileVersion >= 3, 'package-lock.json актуален');
assert(lock.packages?.['node_modules/@jason1258t/mc-resources']?.version === '0.1.0', 'lock: mc-resources 0.1.0');

const srcDir = path.join(ROOT, 'src');
const distDir = path.join(ROOT, 'dist');
const srcFiles = fs
  .readdirSync(srcDir)
  .filter((f) => f.endsWith('.mjs'))
  .sort();
const distFiles = fs.existsSync(distDir)
  ? fs
      .readdirSync(distDir)
      .filter((f) => f.endsWith('.mjs'))
      .sort()
  : [];
assert(
  JSON.stringify(srcFiles) === JSON.stringify(distFiles),
  'dist/ должен содержать ровно файлы src/*.mjs (нужен npm run build)',
);
for (const f of srcFiles) {
  if (fs.existsSync(path.join(distDir, f))) {
    assert(
      sha256(path.join(srcDir, f)) === sha256(path.join(distDir, f)),
      `dist/${f} устарел — выполните npm run build`,
    );
  }
}

const syntaxTargets = [
  ...srcFiles.map((f) => path.join('src', f)),
  ...fs
    .readdirSync(path.join(ROOT, 'scripts'))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => path.join('scripts', f)),
  ...distFiles.map((f) => path.join('dist', f)),
  'test/acceptance.test.mjs',
  'test/codec.test.mjs',
];
for (const rel of syntaxTargets) {
  const r = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
  assert(r.status === 0, `синтаксис ${rel}: ${r.stderr.trim()}`);
}

const EXPECTED_EXPORTS = [
  'BLOCK_MODELS_VERSION',
  'PARTIAL_NAMESPACES',
  'blockstatePath',
  'findResource',
  'loadModel',
  'loadTexture',
  'modelPath',
  'objTriangles',
  'readJsonRes',
  'resLoc',
  'resolveFaceTexture',
  'resolveTexture',
  'texturePath',
  'writeBlockModels',
];
const api = await import(pathToFileURL(path.join(distDir, 'index.mjs')).href);
const runtimeExports = Object.keys(api).sort();
assert(
  JSON.stringify(runtimeExports) === JSON.stringify([...EXPECTED_EXPORTS].sort()),
  `экспорты dist/index.mjs: ${runtimeExports.join(', ')}`,
);
const typesText = fs.readFileSync(path.join(ROOT, 'types/index.d.ts'), 'utf8');
for (const name of EXPECTED_EXPORTS) {
  assert(new RegExp(`export (?:function|const) ${name}\\b`).test(typesText), `types/index.d.ts не объявляет ${name}`);
}
assert(fs.statSync(path.join(ROOT, 'types/index.d.ts')).size > 0, 'types/index.d.ts не пуст');

if (!process.exitCode) console.log(`check: метаданные, сборка (${srcFiles.length} файлов), синтаксис и types/ — ок`);
