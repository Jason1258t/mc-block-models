/** Загрузка текстур и paletted_permutations только из переданных слоёв. */
import { createRendererRuntime } from '@jason1258t/mc-item-icons/render';
import { findResource } from './resources.mjs';

export function textureRuntime(layers) {
  // Первый слой побеждает, в том числе при одинаковом имени виртуальной текстуры.
  const indices = layers.map((_, i) => String(i)).reverse();
  return createRendererRuntime({
    jars: {
      jarList: () => indices,
      jarToc: (i) => (layers[Number(i)].list?.('') ?? []).map((name) => ({ name })),
      readEntry: (i, name) => {
        const data = layers[Number(i)].read(name);
        return data ? { data, entry: { name } } : null;
      },
    },
    platform: { platform: () => null, platformAssets: () => [] },
    manifest: () => new Map(),
    fluid: { fluidLook: () => null, dyeColors: () => new Map() },
    stamp: () => 0,
  });
}

export function loadTexture(layers, id, cache = new Map(), runtime = textureRuntime(layers)) {
  const texture = runtime.loadTexture(layers, id, cache);
  // Сохраняем публичную подпись источника прежнего самостоятельного пакета.
  const resource = findResource(
    layers,
    `assets/${id.includes(':') ? id.replace(':', '/textures/') : 'minecraft/textures/' + id}.png`,
  );
  return texture && resource ? { ...texture, from: resource.from } : texture;
}
