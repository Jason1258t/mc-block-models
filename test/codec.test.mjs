import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePng, decodePng } from '../dist/map-png.mjs';
import { PNG_FIXTURES, pngBytes } from './support/synthetic.mjs';

test('map-png codec: decodePng читает фиксированные PNG, encodePng возвращает те же байты', () => {
  for (const [name, fixture] of Object.entries(PNG_FIXTURES)) {
    const png = pngBytes(name);
    const rgba = Buffer.from(fixture.rgbaBase64, 'base64');
    const decoded = decodePng(png);
    assert.equal(decoded.width, fixture.w, name);
    assert.equal(decoded.height, fixture.h, name);
    assert.equal(decoded.type, 6, name);
    assert.equal(decoded.depth, 8, name);

    const pixels = new Uint8Array(fixture.w * fixture.h * 4);
    for (let i = 0; i < fixture.w * fixture.h; i++) {
      pixels[i * 4] = decoded.rgb[i] >> 16;
      pixels[i * 4 + 1] = (decoded.rgb[i] >> 8) & 255;
      pixels[i * 4 + 2] = decoded.rgb[i] & 255;
      pixels[i * 4 + 3] = decoded.a[i];
    }
    assert.deepEqual(Buffer.from(pixels), rgba, name);

    const encoded = encodePng(fixture.w, fixture.h, new Uint8Array(rgba));
    const round = decodePng(encoded);
    assert.deepEqual(round.rgb, decoded.rgb, name);
    assert.deepEqual(round.a, decoded.a, name);
  }
});

test('map-png codec: round-trip RGBA и ошибка сигнатуры', () => {
  const rgba = new Uint8Array([1, 2, 3, 4, 250, 240, 230, 0, 0, 128, 255, 128, 10, 20, 30, 40]);
  const png = encodePng(2, 2, rgba);
  const decoded = decodePng(png);
  assert.equal(decoded.width, 2);
  assert.equal(decoded.height, 2);
  assert.deepEqual([...decoded.a], [4, 0, 128, 40]);
  assert.equal(decoded.rgb[0], (1 << 16) | (2 << 8) | 3);
  assert.equal(decoded.rgb[1], (250 << 16) | (240 << 8) | 230);
  assert.equal(decoded.rgb[2], (0 << 16) | (128 << 8) | 255);
  assert.equal(decoded.rgb[3], (10 << 16) | (20 << 8) | 30);
  assert.throws(() => decodePng(Buffer.from('not a png')), /не PNG/);
});
