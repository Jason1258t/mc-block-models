/**
 * Прогон приёмки на фиксированном синтетическом наборе.
 * Возвращает манифест с результатом, логами, JSON и SHA-256 всех выходных файлов.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { decodePng } from '../../dist/map-png.mjs';
import { fileURLToPath } from 'node:url';
import { writeBlockModels } from '@jason1258t/mc-block-models';
import { BLOCKSTATES, MODELS, codeBlock, createLayers } from './synthetic.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const sha256 = (buf) => {
  // PNG сравниваются по пикселям: сжатие zlib зависит от ОС/Node.
  if (buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') {
    const p = decodePng(buf);
    buf = Buffer.from(JSON.stringify([p.width, p.height, [...p.rgb], [...p.a]]));
  }
  return crypto.createHash('sha256').update(buf).digest('hex');
};

function listFiles(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(abs, rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

export function runAcceptance({ copyTexture = null, workDir } = {}) {
  fs.mkdirSync(path.join(ROOT, '.tmp'), { recursive: true });
  const baseDir = workDir ?? fs.mkdtempSync(path.join(ROOT, '.tmp', 'acceptance-'));
  const outDir = path.join(baseDir, 'block-models');
  const iconsDir = path.join(baseDir, 'icons');
  const layers = createLayers();
  const logs = [];
  const result = writeBlockModels({
    layers,
    blockstates: BLOCKSTATES,
    models: MODELS,
    codeBlock,
    outDir,
    iconsDir,
    copyTexture,
    log: (msg) => logs.push(msg),
  });

  const jsonFiles = listFiles(outDir).filter((f) => f.endsWith('.json'));
  const pngFiles = listFiles(iconsDir).filter((f) => f.endsWith('.png'));

  const manifest = {
    result,
    logs,
    outFiles: listFiles(outDir),
    jsonSha256: {},
    pngSha256: {},
    png: {},
  };
  for (const rel of jsonFiles) {
    const buf = fs.readFileSync(path.join(outDir, rel));
    manifest.jsonSha256[rel] = sha256(buf);
  }
  for (const rel of pngFiles) {
    const buf = fs.readFileSync(path.join(iconsDir, rel));
    manifest.pngSha256[rel] = sha256(buf);
    manifest.png[rel] = buf.toString('base64');
  }
  return { manifest, outDir, iconsDir, baseDir, layers };
}
