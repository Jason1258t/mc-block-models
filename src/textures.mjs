/**
 * Автономная загрузка текстур Minecraft для @jason1258t/mc-block-models.
 * Перенос с tfc-scripts (mcp/render.mjs: loadTexture), но без зависимостей от tfc-среды:
 * нет paletted_permutations (нет jar-слоёв / атласа блоков) — палитровые текстуры
 * просто не поддерживаются (возвращают null, как если файла нет).
 * Использует decodePng из ./map-png.mjs (node:zlib, без внешних зависимостей).
 */
import { decodePng } from './map-png.mjs';
import { findResource, texturePath } from './resources.mjs';

/**
 * Текстура: { w, h, fullH, rgb, a, frames, from } или null.
 * Анимированная — первый кадр (квадрат по ширине). .mcmeta читается для подсчёта кадров.
 * Палитровые текстуры (paletted_permutations) в autonomous версии не поддерживаются — null.
 */
export function loadTexture(layers, id, cache = new Map()) {
  if (cache.has(id)) return cache.get(id);
  let t = null;
  const r = findResource(layers, texturePath(id));
  if (r) {
    try {
      const png = decodePng(r.data);
      const meta = findResource(layers, `${texturePath(id)}.mcmeta`);
      let h = png.height;
      let frames = 1;
      if (meta || png.height > png.width) {
        let anim = null;
        try {
          anim = meta ? JSON.parse(meta.data.toString('utf8')).animation : null;
        } catch {
          /* битый mcmeta — как без него */
        }
        const fw = anim?.width ?? png.width;
        const fh = anim?.height ?? (anim ? fw : png.width);
        if (png.height > fh && png.height % fh === 0) {
          frames = png.height / fh;
          h = fh;
        }
      }
      t = { w: png.width, h, fullH: png.height, rgb: png.rgb, a: png.a, frames, from: r.from };
    } catch (e) {
      t = { error: e.message, from: r.from };
    }
  }
  cache.set(id, t);
  return t;
}
