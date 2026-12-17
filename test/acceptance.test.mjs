import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from '@jason1258t/mc-block-models';
import { runAcceptance, sha256 } from './support/acceptance.mjs';
import { PNG_FIXTURES, createLayers, pngBytes, memoryLayer } from './support/synthetic.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/expected.json'), 'utf8'));

const readJson = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));

test('writeBlockModels: фиксированные JSON и PNG совпадают с эталоном', () => {
  const first = runAcceptance();
  try {
    const { manifest } = first;
    assert.deepEqual(manifest.result, EXPECTED.result);
    assert.deepEqual(manifest.logs, EXPECTED.logs);
    assert.deepEqual(manifest.outFiles, EXPECTED.outFiles);
    assert.deepEqual(manifest.jsonSha256, EXPECTED.jsonSha256);
    assert.deepEqual(manifest.pngSha256, EXPECTED.pngSha256);

    // Входные PNG не меняются при decode → encode: хэши выходных PNG равны хэшам фикстур.
    for (const rel of Object.keys(manifest.pngSha256)) {
      const fixture = rel
        .split('/')
        .pop()
        .replace(/\.png$/, '');
      assert.equal(manifest.pngSha256[rel], sha256(pngBytes(fixture)), `PNG ${rel} изменился`);
    }

    const mc = readJson(first.outDir, 'minecraft.json');
    assert.equal(mc.v, api.BLOCK_MODELS_VERSION);
    assert.equal(mc.v, 1);
    // blockstates variants, array и multipart
    assert.deepEqual(
      mc.b.stone.v.map(([k]) => k),
      [''],
    );
    assert.deepEqual(mc.b.slab.v, [
      ['type=bottom', [[5, 0, 0]]],
      ['type=top', [[5, 180, 90, 1]]],
      ['type=double', [[6, 0, 0]]],
    ]);
    assert.deepEqual(mc.b.fence.mp, [
      [{ north: 'true' }, [[2, 0, 0]]],
      [null, [[3, 0, 90]]],
    ]);
    // codeBlock callback: rotate=facing, when и квады
    const coded = mc.b.coded_chest.v;
    assert.equal(coded.length, 8);
    assert.deepEqual(
      coded.map(([k]) => k),
      [
        'facing=south',
        'facing=west',
        'facing=north',
        'facing=east',
        'facing=south,type=left',
        'facing=west,type=left',
        'facing=north,type=left',
        'facing=east,type=left',
      ],
    );
    assert.deepEqual(
      coded.map(([, parts]) => parts[0]),
      [
        [0, 0, 0],
        [0, 0, 90],
        [0, 0, 180],
        [0, 0, 270],
        [1, 0, 0],
        [1, 0, 90],
        [1, 0, 180],
        [1, 0, 270],
      ],
    );
    // OBJ (neoforge:obj): треугольники в geo и текстура материала
    const objModel = mc.b.obj_block.v[0][1][0][0];
    const [objGeoIdx, objTexSlots] = mc.m[objModel];
    assert.deepEqual(objTexSlots, [3]);
    assert.equal(mc.tex[3], 'minecraft/block/obj');
    assert.equal(mc.geo[objGeoIdx].length, 1);
    assert.equal(mc.geo[objGeoIdx][0].o.length, 15);
    // partial models: create присутствует, other и отсутствующая модель — нет
    const create = readJson(first.outDir, 'create.json');
    assert.deepEqual(create.pm, { 'block/belt': 0, 'block/belt/start': 0 });
    assert.equal('block/missing_part' in create.pm, false);
    const other = readJson(first.outDir, 'other.json');
    assert.equal('pm' in other, false);
  } finally {
    fs.rmSync(first.baseDir, { recursive: true, force: true });
  }
});

test('writeBlockModels: повторный запуск детерминирован', () => {
  const a = runAcceptance();
  const b = runAcceptance();
  try {
    const pick = (m) => ({ result: m.result, logs: m.logs, jsonSha256: m.jsonSha256, pngSha256: m.pngSha256 });
    assert.deepEqual(pick(a.manifest), pick(b.manifest));
    assert.deepEqual(pick(a.manifest), {
      result: EXPECTED.result,
      logs: EXPECTED.logs,
      jsonSha256: EXPECTED.jsonSha256,
      pngSha256: EXPECTED.pngSha256,
    });
  } finally {
    fs.rmSync(a.baseDir, { recursive: true, force: true });
    fs.rmSync(b.baseDir, { recursive: true, force: true });
  }
});

test('writeBlockModels: copyTexture избавляет от генерации PNG', () => {
  const run = runAcceptance({
    copyTexture: (id) => (id === 'minecraft:block/slab' ? 'prepared/slab' : null),
  });
  try {
    const mc = readJson(run.outDir, 'minecraft.json');
    assert.ok(mc.tex.includes('prepared/slab'));
    assert.ok(!mc.tex.includes('minecraft/block/slab'));
    assert.equal(run.manifest.pngSha256['minecraft/block/slab.png'], undefined);
    assert.equal(fs.existsSync(path.join(run.iconsDir, 'minecraft/block/slab.png')), false);
    assert.ok(run.manifest.pngSha256['minecraft/block/stone.png']);
  } finally {
    fs.rmSync(run.baseDir, { recursive: true, force: true });
  }
});

test('публичные экспорты соответствуют types/index.d.ts', () => {
  assert.equal(api.BLOCK_MODELS_VERSION, 1);
  assert.deepEqual([...api.PARTIAL_NAMESPACES], ['create']);
  const fns = [
    'writeBlockModels',
    'loadTexture',
    'objTriangles',
    'loadModel',
    'readJsonRes',
    'resLoc',
    'resolveTexture',
    'resolveFaceTexture',
    'findResource',
    'modelPath',
    'texturePath',
    'blockstatePath',
  ];
  for (const name of fns) assert.equal(typeof api[name], 'function', `нет экспорта ${name}`);
  assert.equal(api.modelPath('create:block/belt'), 'assets/create/models/block/belt.json');
  assert.equal(api.texturePath('minecraft:block/stone'), 'assets/minecraft/textures/block/stone.png');
  assert.equal(api.blockstatePath('minecraft:stone'), 'assets/minecraft/blockstates/stone.json');
  assert.deepEqual(api.resLoc('stone'), { ns: 'minecraft', path: 'stone' });
  assert.deepEqual(api.resLoc('create:block/belt'), { ns: 'create', path: 'block/belt' });
  assert.equal(api.resolveTexture({ side: '#base', base: 'minecraft:block/stone' }, '#side'), 'minecraft:block/stone');
  assert.equal(api.resolveFaceTexture({ side: 'minecraft:block/stone' }, 'side'), 'minecraft:block/stone');
});

test('контракт from и loadModel сохранён после перехода на @jason1258t/mc-resources', () => {
  const layers = createLayers();
  const stonePath = 'assets/minecraft/models/block/stone.json';

  assert.equal(api.findResource(layers, stonePath).from, 'synthetic-base.jar');
  assert.equal(api.readJsonRes(layers, stonePath).from, 'synthetic-base.jar');

  const tex = api.loadTexture(layers, 'minecraft:block/stone');
  assert.equal(tex.from, 'synthetic-base.jar');
  assert.equal(tex.w, 4);
  assert.equal(tex.h, 4);
  assert.equal(tex.frames, 1);

  const stone = api.loadModel(layers, 'minecraft:block/stone');
  assert.deepEqual(Object.keys(stone), [
    'id',
    'chain',
    'textures',
    'elements',
    'display',
    'generated',
    'entity',
    'missing',
    'errors',
    'loader',
    'loaderJson',
    'children',
  ]);
  assert.equal(stone.chain.length, 2);
  assert.equal(stone.chain[0].id, 'minecraft:block/stone');
  assert.equal(stone.chain[0].from, 'synthetic-base.jar');
  assert.equal(stone.chain[1].id, 'minecraft:block/cube_all');
  assert.equal(stone.chain[1].from, 'synthetic-base.jar');
  assert.equal(stone.elements.length, 1);

  const belt = api.loadModel(layers, 'create:block/belt');
  assert.equal(belt.chain[0].from, 'synthetic:addon');
  assert.equal(belt.chain[1].id, 'create:block/belt/start');
  assert.equal(belt.chain[1].from, 'synthetic:addon');
  assert.equal(belt.elements.length, 1);
});

test('objTriangles: разбор синтетического OBJ и flip_v', () => {
  const layers = createLayers();
  const model = api.loadModel(layers, 'minecraft:block/obj_model');
  const warnings = new Set();
  const tris = api.objTriangles(layers, model, warnings);
  assert.equal(warnings.size, 0);
  assert.equal(tris.length, 1);
  assert.deepEqual(tris[0].P, [
    [0, 0, 0],
    [16, 0, 0],
    [0, 16, 0],
  ]);
  assert.deepEqual(tris[0].UV, [
    [0, 1],
    [1, 1],
    [0, 0],
  ]);
  assert.equal(tris[0].tex, 'minecraft:block/obj');
});

test('палитры переданных слоёв и callbacks OBJ сохраняют поведение рендера', async () => {
  const { encodePng, decodePng } = await import('../dist/map-png.mjs');
  const png = (color) => encodePng(1, 1, new Uint8Array([...color, 255]));
  const atlas = (perm) =>
    JSON.stringify({
      sources: [
        {
          type: 'paletted_permutations',
          textures: ['test:block/base'],
          palette_key: 'test:key',
          permutations: { dyed: perm },
        },
      ],
    });
  const layers = [
    memoryLayer({
      label: 'fixture',
      files: {
        'assets/minecraft/atlases/blocks.json': atlas('test:red'),
        'assets/test/textures/block/base.png': png([100, 100, 100]),
        'assets/test/textures/key.png': png([100, 100, 100]),
        'assets/test/textures/red.png': png([255, 0, 0]),
        'assets/test/textures/green.png': png([0, 255, 0]),
        'assets/test/models/block/cube.json': JSON.stringify({
          textures: { all: 'test:block/base_dyed' },
          elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: { up: { texture: '#all' } } }],
        }),
        'assets/test/blockstates/cube.json': JSON.stringify({ variants: { '': { model: 'test:block/cube' } } }),
        'assets/test/model.obj': 'v 0 0 0\nv 1 0 0\nv 0 1 0\ng drill_frame\nf 1 2 3\ng upgrade\nf 1 2 3',
      },
    }),
  ];
  assert.equal(api.loadTexture(layers, 'test:block/base_dyed').rgb[0], 0xff0000);
  const override = memoryLayer({
    label: 'override',
    files: { 'assets/minecraft/atlases/blocks.json': atlas('test:green') },
  });
  assert.equal(api.loadTexture([override, ...layers], 'test:block/base_dyed').rgb[0], 0x00ff00);
  const tris = api.objTriangles(
    layers,
    {
      id: 'test:obj',
      textures: { particle: 'test:block/base' },
      loader: 'immersiveengineering:ie_obj',
      loaderJson: { model: 'test:model.obj', callbacks: 'immersiveengineering:drill' },
    },
    new Set(),
  );
  assert.equal(tris.length, 1, 'насадка скрыта callback');
  fs.mkdirSync(path.join(ROOT, '.tmp'), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(ROOT, '.tmp/palette-'));
  try {
    api.writeBlockModels({
      layers,
      blockstates: [{ ns: 'test', path: 'cube' }],
      outDir: path.join(tmp, 'models'),
      iconsDir: path.join(tmp, 'icons'),
    });
    const image = decodePng(fs.readFileSync(path.join(tmp, 'icons/test/block/base_dyed.png')));
    assert.equal(image.rgb[0], 0xff0000);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
