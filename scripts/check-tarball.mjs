import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mc-block-models-pack-'));
try {
  const user = path.join(tmp, 'user.npmrc'),
    global = path.join(tmp, 'global.npmrc');
  fs.writeFileSync(user, '');
  fs.writeFileSync(global, '');
  const env = {
    ...process.env,
    NPM_CONFIG_USERCONFIG: user,
    NPM_CONFIG_GLOBALCONFIG: global,
    npm_config_registry: 'https://registry.npmjs.org',
  };
  const run = (args, cwd = process.cwd()) => execFileSync('npm', args, { cwd, env, encoding: 'utf8' });
  const [pack] = JSON.parse(run(['pack', '--json', '--ignore-scripts', '--pack-destination', tmp]));
  assert(pack.files.every((f) => /^(dist\/|types\/|README.md$|LICENSE$|NOTICE$|package.json$)/.test(f.path)));
  assert(pack.files.some((f) => f.path === 'dist/index.mjs'));
  const consumer = path.join(tmp, 'consumer');
  fs.mkdirSync(consumer);
  fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  run(['install', '--ignore-scripts', '--no-audit', '--no-fund', path.join(tmp, pack.filename)], consumer);
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import {writeBlockModels,loadTexture,objTriangles} from '@jason1258t/mc-block-models'; if (![writeBlockModels,loadTexture,objTriangles].every(v=>typeof v==='function')) throw Error('API');`,
    ],
    { cwd: consumer },
  );
  console.log(`pack:check OK — ${pack.files.length} файлов, чистая установка и импорт API`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
