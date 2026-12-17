/**
 * Фиксированный синтетический набор ресурсов для приёмки публичного API.
 * Никакие ресурсы Minecraft или модов не используются: PNG зафиксированы
 * base64-байтами, JSON и OBJ заданы непосредственно в этом файле.
 */

/** Фиксированные PNG (RGBA 8 бит) и ожидаемые пиксели для проверки codec. */
export const PNG_FIXTURES = {
  stone: {
    w: 4,
    h: 4,
    pngBase64:
      'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAQElEQVR4nA3IMQEAMQgEQUSkpo6ck0NNjQhEIAI572A/U44dN5NfysV6YEcXSZSCVb9IoQwqm819MYGmqVl2Pn4BqCPiF3A+kgAAAABJRU5ErkJggg==',
    rgbaBase64: 'FB4AAFAeKP+MHlD/yB54/xRQKP9QUFD/jFB4/8hQoP8UglD/UIJ4/4yCoP/Igsj/FLR4/1C0oP+MtMj/yLTw/w==',
  },
  slab: {
    w: 2,
    h: 2,
    pngBase64:
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAGklEQVR4nGPgEon6f0IkqoGBa1pUw4lpUf8BOMUHX45rvIcAAAAASUVORK5CYII=',
    rgbaBase64: 'ChRa/8gUWoAKllqAyJZa/w==',
  },
  chest: {
    w: 4,
    h: 4,
    pngBase64:
      'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAPklEQVR4nBWLMREAMAgD0RRNFYEIRFQOMzNzZxy03+Evub/EZinP0m0ouo3rHmhXFmkTiFA2WfHF5rJZQNEfOWon94OZHeYAAAAASUVORK5CYII=',
    rgbaBase64: '8GQyyOZkMv/cZDL/0mQyyPB4Mv/meDL/3HgyyNJ4Mv/wjDL/5owyyNyMMv/SjDL/8KAyyOagMv/coDL/0qAyyA==',
  },
  belt: {
    w: 2,
    h: 3,
    pngBase64:
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAYAAAC56t6BAAAAHElEQVR4nGOQO/H/fx4QM8gtADIWgBgVQAYQAwDmYRFZr55tJgAAAABJRU5ErkJggg==',
    rgbaBase64: 'Hsj//27I//8eoP//bqD//x54//9ueP//',
  },
  obj: {
    w: 3,
    h: 2,
    pngBase64:
      'iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAYAAACddGYaAAAAG0lEQVR4nGNgYLD5nwLEJ4CYgaECyAHiE0AMAHv9CyPvV/OVAAAAAElFTkSuQmCC',
    rgbaBase64: 'AAA8/2QAPP/IADz/AHg8/2R4PP/IeDz/',
  },
};

export const pngBytes = (name) => Buffer.from(PNG_FIXTURES[name].pngBase64, 'base64');

/** Слой ресурсов в памяти с фиксированным содержимым. */
export function memoryLayer({ label, kind = 'dir', files, which }) {
  const entries = new Map(Object.entries(files).map(([p, v]) => [p, Buffer.isBuffer(v) ? v : Buffer.from(v, 'utf8')]));
  const layer = {
    label,
    kind,
    has: (p) => entries.has(p),
    read: (p) => entries.get(p) ?? null,
    list: (prefix) => [...entries.keys()].filter((p) => p.startsWith(prefix)).sort(),
  };
  if (which) layer.which = (p) => (entries.has(p) ? which(p) : null);
  return layer;
}

const json = (value) => JSON.stringify(value);

/** Два слоя: базовый (с which) и модовый (без which, с дублем текстуры для проверки приоритета). */
export function createLayers() {
  const baseFiles = {
    'assets/minecraft/blockstates/stone.json': json({ variants: { '': { model: 'minecraft:block/stone' } } }),
    'assets/minecraft/blockstates/slab.json': json({
      variants: {
        'type=bottom': { model: 'minecraft:block/slab' },
        'type=top': [{ model: 'minecraft:block/slab', x: 180, y: 90, uvlock: true }],
        'type=double': { model: 'minecraft:block/stone' },
      },
    }),
    'assets/minecraft/blockstates/fence.json': json({
      multipart: [
        { when: { north: 'true' }, apply: { model: 'minecraft:block/fence_post', y: 0 } },
        { apply: { model: 'minecraft:block/fence_side', y: 90 } },
      ],
    }),
    'assets/minecraft/blockstates/coded_chest.json': json({
      variants: { '': { model: 'minecraft:block/missing_chest' } },
    }),
    'assets/minecraft/blockstates/obj_block.json': json({
      variants: { '': { model: 'minecraft:block/obj_model' } },
    }),
    'assets/minecraft/models/block/cube_all.json': json({
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 16, 16],
          faces: {
            down: { texture: '#all', cullface: 'down' },
            up: { texture: '#all', cullface: 'up' },
            north: { texture: '#all', cullface: 'north' },
            south: { texture: '#all', cullface: 'south' },
            west: { texture: '#all', cullface: 'west' },
            east: { texture: '#all', cullface: 'east' },
          },
        },
      ],
    }),
    'assets/minecraft/models/block/stone.json': json({
      parent: 'minecraft:block/cube_all',
      textures: { all: 'minecraft:block/stone' },
    }),
    'assets/minecraft/models/block/slab.json': json({
      textures: { side: 'minecraft:block/slab' },
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 8, 16],
          shade: false,
          rotation: { origin: [8, 8, 8], axis: 'y', angle: 22.5, rescale: true },
          faces: {
            up: { texture: 'side', uv: [0, 0, 16, 16], rotation: 90, tintindex: 0 },
            north: { texture: '#side', cullface: 'north' },
            south: { texture: '#missing', cullface: 'south' },
          },
        },
      ],
    }),
    'assets/minecraft/models/block/fence_post.json': json({
      textures: { all: 'minecraft:block/stone' },
      elements: [{ from: [6, 0, 6], to: [10, 16, 10], faces: { up: { texture: '#all' }, north: { texture: '#all' } } }],
    }),
    'assets/minecraft/models/block/fence_side.json': json({
      textures: { side: 'minecraft:block/slab' },
      elements: [
        {
          from: [7, 0, 0],
          to: [9, 16, 16],
          faces: { north: { texture: '#side', cullface: 'north' }, south: { texture: '#side', cullface: 'south' } },
        },
      ],
    }),
    'assets/minecraft/models/block/obj_model.json': json({
      loader: 'neoforge:obj',
      model: 'minecraft:block/tri.obj',
      flip_v: true,
      textures: { base: 'minecraft:block/obj' },
    }),
    'assets/minecraft/block/tri.obj': [
      'mtllib tri.mtl',
      'o tri',
      'v 0 0 0',
      'v 1 0 0',
      'v 0 1 0',
      'vt 0 0',
      'vt 1 0',
      'vt 0 1',
      'usemtl base',
      'f 1/1 2/2 3/3',
      '',
    ].join('\n'),
    'assets/minecraft/block/tri.mtl': ['newmtl base', 'map_Kd #base', ''].join('\n'),
    'assets/minecraft/textures/block/stone.png': pngBytes('stone'),
    'assets/minecraft/textures/block/slab.png': pngBytes('slab'),
    'assets/minecraft/textures/block/chest.png': pngBytes('chest'),
    'assets/minecraft/textures/block/obj.png': pngBytes('obj'),
  };

  const addonFiles = {
    'assets/create/blockstates/belt.json': json({ variants: { '': { model: 'create:block/belt' } } }),
    'assets/create/models/block/belt.json': json({ parent: 'create:block/belt/start' }),
    'assets/create/models/block/belt/start.json': json({
      textures: { belt: 'create:block/belt' },
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 4, 16],
          faces: { up: { texture: '#belt' }, north: { texture: '#belt', cullface: 'north' } },
        },
      ],
    }),
    'assets/create/textures/block/belt.png': pngBytes('belt'),
    // Дубль текстуры в младшем слое: должен использоваться файл из base-слоя.
    'assets/minecraft/textures/block/chest.png': pngBytes('slab'),
    'assets/other/blockstates/device.json': json({ variants: { '': { model: 'other:block/device' } } }),
    'assets/other/models/block/device.json': json({
      textures: { part: 'create:block/belt' },
      elements: [{ from: [0, 0, 0], to: [8, 8, 8], faces: { up: { texture: '#part' } } }],
    }),
    'assets/other/models/block/device_part.json': json({
      textures: { part: 'create:block/belt' },
      elements: [{ from: [0, 0, 0], to: [4, 4, 4], faces: { up: { texture: '#part' } } }],
    }),
  };

  return [
    memoryLayer({ label: 'synthetic:base', kind: 'jar', files: baseFiles, which: () => 'synthetic-base.jar' }),
    memoryLayer({ label: 'synthetic:addon', kind: 'addon', files: addonFiles }),
  ];
}

export const BLOCKSTATES = [
  { ns: 'minecraft', path: 'stone' },
  { ns: 'minecraft', path: 'slab' },
  { ns: 'minecraft', path: 'fence' },
  { ns: 'minecraft', path: 'coded_chest' },
  { ns: 'minecraft', path: 'obj_block' },
  { ns: 'create', path: 'belt' },
  { ns: 'other', path: 'device' },
];

export const MODELS = [
  { ns: 'create', path: 'block/belt' },
  { ns: 'create', path: 'block/belt/start' },
  { ns: 'create', path: 'block/missing_part' },
  { ns: 'other', path: 'block/device_part' },
];

/** callbacks фиксированный: блок coded_chest рисуется кодом. */
export function codeBlock(ns, path) {
  if (ns !== 'minecraft' || path !== 'coded_chest') return null;
  return {
    rotate: 'facing',
    variants: [
      {
        when: null,
        quads: [
          {
            tex: 'minecraft:block/chest',
            P: [
              [0, 0, 0],
              [16, 0, 0],
              [16, 16, 0],
            ],
            uv: [0, 0, 1, 1],
          },
        ],
      },
      {
        when: 'type=left',
        quads: [
          {
            tex: 'minecraft:block/chest',
            P: [
              [0, 0, 0],
              [16, 0, 0],
              [0, 0, 16],
            ],
            uv: [0, 0, 1, 1],
          },
        ],
      },
    ],
  };
}
