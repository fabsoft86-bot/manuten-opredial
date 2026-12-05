import { describe, expect, it } from 'vitest';

import { buildPhotoPath, fitWithin } from './photos';

describe('fitWithin', () => {
  it('reduz pelo maior lado, mantendo a proporção', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it('não amplia imagem pequena', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('buildPhotoPath', () => {
  it('segue o formato exigido pelo banco', () => {
    expect(buildPhotoPath('t', 'os', 'foto')).toBe('t/os/foto.jpg');
  });
});
