/**
 * Граница ресурсов @jason1258t/mc-block-models.
 *
 * Общие функции чтения ресурсов, путей, JSON, разрешения текстур и загрузки
 * моделей берутся из точной зависимости @jason1258t/mc-resources 0.1.0.
 * Здесь остаётся только нормализация публичного контракта from/loadModel
 * к прежнему виду пакета:
 *   - from — результат layer.which(p) или layer.label (без префикса "jar ");
 *   - loadModel не содержит поля overrides, когда overrides отсутствуют.
 */
import {
  findResource as baseFindResource,
  loadModel as baseLoadModel,
  readJsonRes as baseReadJsonRes,
  modelPath,
} from '@jason1258t/mc-resources';

export {
  blockstatePath,
  modelPath,
  resLoc,
  resolveFaceTexture,
  resolveTexture,
  texturePath,
} from '@jason1258t/mc-resources';

function normalizeFrom(r, p) {
  if (!r) return r;
  const layer = r.layer;
  if (layer) r.from = layer.which ? layer.which(p) : layer.label;
  return r;
}

/** Файл из первого слоя, где он есть: { data, layer, from } или null. */
export function findResource(layers, p) {
  return normalizeFrom(baseFindResource(layers, p), p);
}

/** Чтение JSON ресурса (снимает BOM, парсит lenient — как GSON). */
export function readJsonRes(layers, p) {
  return normalizeFrom(baseReadJsonRes(layers, p), p);
}

/** Загрузка модели с цепочкой parent (контракт прежнего loadModel). */
export function loadModel(layers, id) {
  const m = baseLoadModel(layers, id);
  if (m.overrides === null) delete m.overrides;
  for (const entry of m.chain) {
    if (entry.from === 'встроенная') continue;
    const r = findResource(layers, modelPath(entry.id));
    if (r) entry.from = r.from;
  }
  return m;
}
