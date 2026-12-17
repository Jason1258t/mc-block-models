# mc-block-models

Сборка моделей блоков и текстур Minecraft для просмотра схем.

Имя npm-пакета: `@jason1258t/mc-block-models`.

## Подготовка первого выпуска

Репозиторий содержит исходные метаданные пакета. Реализация переносится отдельным этапом; пакет пока не опубликован в npm. Флаг `private: true` предотвращает случайную публикацию незавершённого пакета.

- [Подготовка реализации #869](https://tfc-plans-fd2c.web.app/dev?task=869).
- [Первая публикация #870](https://tfc-plans-fd2c.web.app/dev?task=870).
- [Интеграция потребителей #871](https://tfc-plans-fd2c.web.app/dev?task=871).

Перед первым выпуском нужны автономная сборка, корректные `exports`/`files`, проверки поведения, проверка содержимого `npm pack` и снятие флага `private`. Интеграция потребителей выполняется после публикации проверенной версии.

## Установка

Пакет пока не опубликован (`private: true`). После публикации:

```bash
npm install @jason1258t/mc-block-models
```

Для локальной разработки собрать из исходников:

```bash
git clone https://github.com/Jason1258t/mc-block-models.git
cd mc-block-models
npm install
npm run build   # node scripts/build.mjs — копирует src/ в dist/ (чистый ESM)
```

## API

### writeBlockModels(options) → result

Главная точка входа. Собирает модели блоков и текстуры из слоёв ресурсов и пишет
файлы `block-models/<ns>.json` по одному на namespace.

```js
import { writeBlockModels, BLOCK_MODELS_VERSION, PARTIAL_NAMESPACES } from '@jason1258t/mc-block-models';

const result = writeBlockModels({
  layers,           // ResourceLayer[] — слои ресурсов (первый найденный файл побеждает)
  blockstates,      // [{ ns, path }] — все блоки сборки
  models,           // [{ ns, path: 'block/…' }] — модели модов из PARTIAL_NAMESPACES (раздел pm)
  codeBlock,        // (ns, path) => { rotate: 'facing', variants: [{ when, quads }] } | null
  outDir,           // папка вывода block-models/<ns>.json
  iconsDir,         // папка иконок текстур (PNG копируются/генерируются туда)
  copyTexture,      // (id) => относительный путь в icons/ или null
  log,              // (msg) => void
});
// → { blocks, models, geometry, textures, noModel, partials, codeBlocks, kb, warnings }
```

#### ResourceLayer

```ts
interface ResourceLayer {
  label: string;          // метка для логов
  kind: string;           // 'dir' | 'zip' | 'jar' | 'minecraft' | 'addon' | …
  has(p: string): boolean;
  read(p: string): Buffer | null;
  list?(prefix: string): string[];
  which?(p: string): string | null;  // источник файла (путь к jar или метка)
}
```

#### Результат

```ts
{
  blocks: number,      // число блоков с моделью
  models: number,      // число уникальных моделей (m)
  geometry: number,    // число геометрий (geo)
  textures: number,    // число уникальных текстур (tex)
  noModel: number,     // блоков без модели
  partials: number,    // моделей в разделе pm
  codeBlocks: number,  // блоков, отрисованных кодом (facing)
  kb: number,          // размер вывода, KB
  warnings: string[],  // предупреждения
}
```

### Формат выходного файла block-models/<ns>.json (v = BLOCK_MODELS_VERSION)

```json
{
  "v": 1,
  "tex": ["create/block/andesite_casing", …],
  "geo": [[{ "f": [0,0,0], "t": [16,16,16], "faces": { "up": { "s": 0 } } }, …], …],
  "m": [[0, [0, 1]], …],
  "b": { "block/stone": { "v": [["facing=north", [[0, 0, 0]]]] } },
  "pm": { "block/belt/start": 3 }
}
```

- `tex` — пути текстур в `icons/` (слоты).
- `geo` — геометрии: элементы с `from`/`to` в пикселях, rotation `{o, a, g, rs}`, грани с `s` (слот текстуры), `uv`, `r`, `c`, `i`, `sh: 0` (без затемнения).
- `m` — модели: `[geoIdx, texSlots]`.
- `b` — по пути блока: вариации `v` (ключ состояния → partes) или multipart `mp` (`when` + partes). Часть — `[modelIdx, x, y, uvlock?]`.
- `pm` — только для модов из `PARTIAL_NAMESPACES` (по умолчанию `{'create'}`): все модели `models/block/**` по пути.

### Пример кода

```js
import { writeBlockModels } from '@jason1258t/mc-block-models';
import fs from 'node:fs';
import path from 'node:path';

// Слой «папка с assets/»
const dirLayer = (root) => ({
  label: root,
  kind: 'dir',
  has: (p) => fs.existsSync(path.join(root, p)),
  read: (p) => {
    try { return fs.readFileSync(path.join(root, p)); } catch { return null; }
  },
});

const layers = [dirLayer('/путь/к/mode/src/main/resources')];

const result = writeBlockModels({
  layers,
  blockstates: [
    { ns: 'minecraft', path: 'block/stone' },
    { ns: 'create', path: 'block/andesite_casing' },
  ],
  models: [],
  codeBlock: null,
  outDir: './dist/block-models',
  iconsDir: './dist/icons',
  copyTexture: null,
  log: (msg) => console.log(msg),
});
console.log(result);
```

## Публикация (задача #870)

Публикация в npm обрабатывается отдельной задачей (#870). Перед публикацией необходимо:

1. Убедиться, что `npm run build` формирует актуальный `dist/` (5 файлов).
2. Проверить `npm pack --dry-run` — tarball содержит ровно `dist/`, `types/`, `README.md`, `LICENSE`, `NOTICE`, `package.json`.
3. Проверить чистую установку tarball (`npm install <tarball>`) и импорт `writeBlockModels`.
4. Снять флаг `private: true` в `package.json` (только задача #870).
5. Выполнить `npm publish` (только задача #870, с подтверждением аутентификации).
6. Проверить provenance кода и совместимость лицензий в `NOTICE` перед выпуском.

Пакет публикуется под именем `@jason1258t/mc-block-models` с `publishConfig.access: public`.

## Лицензия

Наш код распространяется по [MIT](LICENSE). При переносе стороннего кода сохраняются его исходные лицензии и уведомления; их совместимость проверяется до публикации. Ресурсы Minecraft и модов в пакет не включаются. См. также [NOTICE](NOTICE).
