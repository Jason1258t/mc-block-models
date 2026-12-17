/**
 * Автономный парсер .obj (neoforge:obj, ie_obj) для @jason1258t/mc-block-models.
 * Перенос с tfc-scripts (mcp/render.mjs: objTriangles), но без objCallback / реестра моделей:
 * callbacks возвращают null, видимость групп не фильтруется кодом мода.
 * Читает .obj и .mtl через resource-слои (findResource).
 */
import { findResource, resLoc, resolveTexture } from './resources.mjs';

/**
 * Геометрия OBJ: треугольники в пикселях модели (0–16 = блок) с uv 0–1 (v сверху, как у
 * картинки; flip_v — как в ObjLoader NeoForge) и текстурой материала (map_Kd: id текстуры
 * или #переменная модели).
 * Возвращает массив { P: [[x,y,z]×3], UV: [[u,v]×3], tex, tint, shade }.
 */
export function objTriangles(layers, m, warnings) {
  const j = m.loaderJson ?? {};
  const ref = typeof j.model === 'string' ? j.model : null;
  if (!ref) {
    warnings.add(`${m.id}: у загрузчика ${m.loader} нет поля model`);
    return [];
  }
  const { ns, path: p } = resLoc(ref);
  const file = `assets/${ns}/${p}`;
  const r = findResource(layers, file);
  if (!r) {
    warnings.add(`${m.id}: нет файла ${file}`);
    return [];
  }
  const dir = file.slice(0, file.lastIndexOf('/') + 1);
  const materials = new Map();
  const vs = [];
  const vts = [];
  const vns = [];
  const tris = [];
  let mat = null;
  let group = null;
  // ie_obj переворачивает v всегда, NeoForge — по flip_v
  const flipV = j.flip_v === true || m.loader === 'immersiveengineering:ie_obj';
  for (const raw of r.data.toString('utf8').split(/\r?\n/)) {
    const line = raw.trim();
    const [cmd, ...a] = line.split(/\s+/);
    if (cmd === 'v') vs.push(a.slice(0, 3).map(Number));
    else if (cmd === 'vt') vts.push(a.slice(0, 2).map(Number));
    else if (cmd === 'vn') vns.push(a.slice(0, 3).map(Number));
    else if (cmd === 'usemtl') mat = a.join(' ');
    else if (cmd === 'o' || cmd === 'g') group = a.join(' ');
    else if (cmd === 'mtllib') {
      const mr = findResource(layers, dir + a.join(' '));
      if (!mr) warnings.add(`${m.id}: нет материалов ${dir}${a.join(' ')}`);
      let cur = null;
      for (const ml of mr ? mr.data.toString('utf8').split(/\r?\n/) : []) {
        const [mc, ...ma] = ml.trim().split(/\s+/);
        if (mc === 'newmtl') cur = ma.join(' ');
        else if (mc === 'map_Kd' && cur) materials.set(cur, ma.join(' '));
      }
    } else if (cmd === 'f' && a.length >= 3) {
      const idx = (n, len) => (n < 0 ? len + n : n - 1);
      const pts = a.map((t) => {
        const [vi, ti, ni] = t.split('/');
        return {
          v: vs[idx(Number(vi), vs.length)],
          t: ti ? vts[idx(Number(ti), vts.length)] : null,
          n: ni ? vns[idx(Number(ni), vns.length)] : null,
        };
      });
      if (pts.some((x) => !x.v)) continue;
      // Текстура материала: map_Kd — id текстуры (ns:block/x) или #переменная модели; нет — #материал / particle
      const kd = materials.get(mat);
      const tex =
        resolveTexture(m.textures, kd && !kd.startsWith('#') ? kd : (kd ?? `#${mat}`)) ??
        resolveTexture(m.textures, `#${mat}`) ??
        resolveTexture(m.textures, '#particle');
      for (let i = 1; i + 1 < pts.length; i++) {
        const tri = [pts[0], pts[i], pts[i + 1]];
        tris.push({
          P: tri.map((x) => [x.v[0] * 16, x.v[1] * 16, x.v[2] * 16]),
          UV: tri.map((x) => (x.t ? [x.t[0], flipV ? 1 - x.t[1] : x.t[1]] : [0, 0])),
          tex,
          tint: null,
          shade: 1,
        });
      }
    }
  }
  if (!tris.length) warnings.add(`${m.id}: в ${file} нет граней`);
  return tris;
}
