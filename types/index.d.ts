// TypeScript типы для @jason1258t/mc-block-models.
// Исходный код на ESM (.mjs) с JSDoc аннотациями; типы здесь согласованы с движком и форматом вывода writeBlockModels.

/** Ресурсный слой: autonomный интерфейс доступа к ресурсам (папка, zip, jar). */
export interface ResourceLayer {
  /** Метка слоя для логирования и предупреждений. */
  label: string;
  /** Вид слоя: 'dir' | 'zip' | 'jar' | 'minecraft' | 'addon' | 'kubejs' | 'resourcepack'. */
  kind: string;
  /** Есть ли файл по относительному пути (например 'assets/minecraft/blockstates/stone.json'). */
  has(p: string): boolean;
  /** Прочитать файл как Buffer или null, если отсутствует. */
  read(p: string): Buffer | null;
  /** Перечислить файлы с префиксом (опционально). */
  list?(prefix: string): string[];
  /** Вернуть источник файла (путь к jar или метка) — опционально. */
  which?(p: string): string | null;
}

/** Элемент модели блока (как в JSON модели Minecraft). */
export interface BlockElement {
  from?: [number, number, number];
  to?: [number, number, number];
  faces?: Record<string, BlockFace | undefined>;
  rotation?: {
    axis?: 'x' | 'y' | 'z';
    angle?: number;
    origin?: [number, number, number];
    rescale?: boolean;
  };
  shade?: boolean;
  tintindex?: number;
}

/** Грань элемента модели. */
export interface BlockFace {
  texture?: string;
  uv?: [number, number, number, number];
  rotation?: number;
  cullface?: 'up' | 'down' | 'north' | 'south' | 'east' | 'west';
  tintindex?: number;
}

/** Файл модели блока Minecraft (сырой JSON). */
export interface BlockModelFile {
  parent?: string;
  textures?: Record<string, string>;
  elements?: BlockElement[];
  display?: Record<string, unknown>;
  loader?: string;
  loaderJson?: Record<string, unknown>;
  children?: Record<string, string | { parent?: string; textures?: Record<string, string>; elements?: BlockElement[] }>;
  overrides?: Array<{ predicate: Record<string, unknown>; model: string }>;
  [key: string]: unknown;
}

/** Результат разбора модели с цепочкой parent (как возвращает loadModel). */
export interface BlockModel {
  id: string;
  chain: Array<{ id: string; from: string }>;
  textures: Record<string, string>;
  elements: BlockElement[] | null;
  display: Record<string, unknown>;
  generated: boolean;
  entity: boolean;
  missing: string[];
  errors: string[];
  loader: string | null;
  loaderJson: Record<string, unknown> | null;
  children: Record<string, unknown> | null;
  overrides?: Array<{ predicate: Record<string, unknown>; model: string }>;
}

/** Выходной файл block-models/<ns>.json (формат v1). */
export interface BlockModelsFile {
  v: number;
  tex: string[]; // пути текстур в icons/, по слотам
  geo: Array<Array<BlockElementGeo>>; // геометрии: индексы по m
  m: Array<[number, number[]]>; // модели: [geoIdx, texSlots]
  b: Record<string, BlockVariantMap>; // по пути блока: { v: [[when, [pt…]], …] | { mp: [[when|null, [pt…]], …] } }
  pm?: Record<string, number>; // только для PARTIAL_NAMESPACES: модели по пути
}

/** Один элемент геометрии в выходном файле. */
export interface BlockElementGeo {
  f: [number, number, number];
  t: [number, number, number];
  sh?: 0;
  r?: { o: [number, number, number]; a: string; g: number; rs?: 1 };
  faces: Record<string, { s: number; uv?: [number, number, number, number]; r?: number; c?: string; i?: number }>;
}

/** Вариант блока в выходном файле. */
export interface BlockVariantMap {
  v?: Array<[string, Array<[number, number, number, number?]>]>;
  mp?: Array<[string | null, Array<[number, number, number, number?]>]>;
}

/** Один треугольник кода (грань блока, отрисованного кодом). */
export interface BlockModelQuad {
  tex: string | null;
  /** Три вершины треугольника в пикселях модели. */
  P: Array<[number, number, number]>;
  /** Плоские UV четырёхугольника: [u1, v1, u2, v2]. */
  uv: [number, number, number, number];
}

/** Один вариант кода: условие состояния + треугольники. */
export interface BlockModelCodeVariant {
  when: string | null;
  quads: BlockModelQuad[];
}

/** Результат codeBlock(ns, path): блок без модели, рисуемый кодом предмета. */
export interface BlockModelCodeBlock {
  rotate: string;
  variants: BlockModelCodeVariant[];
}

/** PARTIAL_NAMESPACES — моды, чьи все модели models/block/** попадают в раздел pm. */
export const PARTIAL_NAMESPACES: Set<string>;
export const BLOCK_MODELS_VERSION: number;

/** Параметры writeBlockModels. */
export interface WriteBlockModelsOptions {
  /** Слои ресурсов (первый найденный файл побеждает). */
  layers: ResourceLayer[];
  /** Контекст рендера сборки; по умолчанию использует только layers. */
  runtime?: { loadTexture: typeof loadTexture; objTriangles?: typeof objTriangles };
  /** Блоки сборки: [{ ns, path }]. */
  blockstates: Array<{ ns: string; path: string }>;
  /** Модели блоков модов из PARTIAL_NAMESPACES: [{ ns, path: 'block/…' }]. */
  models?: Array<{ ns: string; path: string }>;
  /** codeBlock(ns, path) → { rotate: 'facing', variants: [{ when, quads }] } | null. */
  codeBlock?: ((ns: string, path: string) => BlockModelCodeBlock | null) | null;
  /** Папка вывода block-models/<ns>.json. */
  outDir: string;
  /** Папка иконок текстур (копируются/генерируются PNG). */
  iconsDir: string;
  /** copyTexture(id) → относительный путь в icons/ или null. */
  copyTexture?: ((id: string) => string | null) | null;
  /** Лог-обратный вызов. */
  log?: (msg: string) => void;
}

/** Результат writeBlockModels. */
export interface WriteBlockModelsResult {
  blocks: number;
  models: number;
  geometry: number;
  textures: number;
  noModel: number;
  partials: number;
  codeBlocks: number;
  kb: number;
  warnings: string[];
}

/** Загрузка текстуры (loadTexture). */
export function loadTexture(
  layers: ResourceLayer[],
  id: string,
  cache?: Map<string, TextureResult | TextureError | null>,
  runtime?: {
    loadTexture: (
      layers: ResourceLayer[],
      id: string,
      cache?: Map<string, TextureResult | TextureError | null>,
    ) => TextureResult | TextureError | null;
  },
): TextureResult | TextureError | null;

/** Разбор .obj в треугольники (objTriangles). */
export function objTriangles(
  layers: ResourceLayer[],
  m: BlockModel,
  warnings: Set<string>,
): Array<{
  P: Array<[number, number, number]>;
  UV: Array<[number, number]>;
  tex: string | null;
  tint: number | null;
  N: [number, number, number] | null;
}>;

/** Поиск ресурса по слоям. */
export function findResource(
  layers: ResourceLayer[],
  p: string,
): { data: Buffer; layer: ResourceLayer; from: string } | null;

/** Чтение JSON ресурса (с BOM, lenient). */
export function readJsonRes(
  layers: ResourceLayer[],
  p: string,
): { data: Buffer; layer: ResourceLayer; from: string; json: unknown; error?: string } | null;

/** 'ns:path' → { ns, path }. */
export function resLoc(id: string, def?: string): { ns: string; path: string };

/** Разрешение #ссылки текстуры через словарь textures модели. */
export function resolveTexture(textures: Record<string, string>, ref: string): string | null;

/** faces.texture (с # или без). */
export function resolveFaceTexture(textures: Record<string, string>, ref: string): string | null;

/** Загрузка модели с цепочкой parent. */
export function loadModel(layers: ResourceLayer[], id: string): BlockModel;

/** Хелперы путей ресурсов. */
export function modelPath(id: string): string;
export function texturePath(id: string): string;
export function blockstatePath(id: string): string;

/** Результат загрузки текстуры. */
export interface TextureResult {
  w: number;
  h: number;
  fullH: number;
  rgb: Int32Array;
  a: Uint8Array;
  frames: number;
  from: string;
}

/** Ошибка декодирования существующего файла текстуры. */
export interface TextureError {
  error: string;
  from: string;
}

export function writeBlockModels(options: WriteBlockModelsOptions): WriteBlockModelsResult;
