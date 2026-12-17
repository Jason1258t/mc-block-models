/**
 * Автономная загрузка ресурсов Minecraft для @jason1258t/mc-block-models.
 * Перенос с tfc-scripts (mcp/resources.mjs), но без зависимостей от tfc-среды:
 * нет data.mjs (WORK), jars.mjs (jarToc, jarList, readEntry), kubejs.mjs (KUBEJS),
 * переменных окружения TFC_PACK_ROOT/WORK.
 * Слои задаются вызывающим через ResourceLayer; findResource ищет по слоям —
 * первый найденный файл побеждает.
 */
import fs from 'node:fs';
import path from 'node:path';

const BOM = '\uFEFF';

/** «ns:path» → { ns, path }; без namespace — minecraft. */
export function resLoc(id, def = 'minecraft') {
  const s = String(id ?? '').trim();
  const i = s.indexOf(':');
  return i < 0 ? { ns: def, path: s } : { ns: s.slice(0, i), path: s.slice(i + 1) };
}

export const modelPath = (id) => {
  const { ns, path: p } = resLoc(id);
  return `assets/${ns}/models/${p}.json`;
};
export const texturePath = (id) => {
  const { ns, path: p } = resLoc(id);
  return `assets/${ns}/textures/${p}.png`;
};
export const blockstatePath = (id) => {
  const { ns, path: p } = resLoc(id);
  return `assets/${ns}/blockstates/${p}.json`;
};

/** Файл из первого слоя, где он есть: { data, layer, from } или null. */
export function findResource(layers, p) {
  for (const l of layers) {
    const data = l.read(p);
    if (data) return { data, layer: l, from: l.which ? l.which(p) : l.label };
  }
  return null;
}

/** Чтение JSON ресурса (снимает BOM, парсит lenient — как GSON). */
export function readJsonRes(layers, p) {
  const r = findResource(layers, p);
  if (!r) return null;
  try {
    const text = r.data.toString('utf8').replace(/^\uFEFF/, '');
    return { ...r, json: JSON.parse(text) };
  } catch (e) {
    return { ...r, json: null, error: e.message };
  }
}

/** Текстура по ссылке: «#side» → textures.side; готовый ResourceLocation остаётся как есть. */
export function resolveTexture(textures, ref) {
  let r = ref;
  for (let i = 0; i < 16 && typeof r === 'string' && r.startsWith('#'); i++) r = textures[r.slice(1)];
  if (r && typeof r === 'object') r = r.sprite;
  return typeof r === 'string' && !r.startsWith('#') ? r : null;
}

/** faces.texture — ключ textures с «#» или без него, по правилам BlockModel.getMaterial. */
export function resolveFaceTexture(textures, ref) {
  if (typeof ref !== 'string') return null;
  return resolveTexture(textures, ref.startsWith('#') ? ref : `#${ref}`);
}

const BUILTIN = new Set(['builtin/generated', 'builtin/entity', 'builtin/missing']);

/**
 * Модель с цепочкой parent:
 * { id, chain: [{ id, from }], textures (слитые), elements (ближайшие), display (слитые по ключу),
 *   generated (предмет из слоёв текстур), entity (рисуется кодом), missing: [id], loader,
 *   loaderJson, children, overrides }.
 */
export function loadModel(layers, id) {
  const out = {
    id,
    chain: [],
    textures: {},
    elements: null,
    display: {},
    generated: false,
    entity: false,
    missing: [],
    errors: [],
    loader: null,
    loaderJson: null,
    children: null,
  };
  let cur = id;
  const seen = new Set();
  while (cur) {
    const { ns, path: p } = resLoc(cur);
    const key = `${ns}:${p}`;
    if (seen.has(key)) {
      out.errors.push(`цикл parent на ${key}`);
      break;
    }
    seen.add(key);
    if (BUILTIN.has(p) && ns === 'minecraft') {
      out.chain.push({ id: key, from: 'встроенная' });
      if (p === 'builtin/generated') out.generated = true;
      if (p === 'builtin/entity') out.entity = true;
      break;
    }
    const r = readJsonRes(layers, modelPath(key));
    if (!r) {
      out.missing.push(key);
      break;
    }
    out.chain.push({ id: key, from: r.from });
    if (!r.json) {
      out.errors.push(`${key}: JSON не разобрался (${r.error})`);
      break;
    }
    const m = r.json;
    for (const [k, v] of Object.entries(m.textures ?? {})) if (!(k in out.textures)) out.textures[k] = v;
    if (!out.elements && Array.isArray(m.elements)) out.elements = m.elements;
    for (const [k, v] of Object.entries(m.display ?? {})) if (!(k in out.display)) out.display[k] = v;
    // overrides — у ближайшей модели (предметы с состояниями: заряд, наполнение)
    if (!out.overrides && Array.isArray(m.overrides)) out.overrides = m.overrides;
    if (!out.loader && m.loader) {
      out.loader = m.loader;
      out.loaderJson = m; // поля загрузчика: model (obj), base/perspectives, children, base_name…
      if (m.children) out.children = m.children;
    }
    cur = typeof m.parent === 'string' ? m.parent : null;
  }
  return out;
}
