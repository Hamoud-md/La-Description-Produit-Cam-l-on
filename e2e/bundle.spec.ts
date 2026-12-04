import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const assets = path.resolve('dist/app/assets');

test.describe('production bundle', () => {
  test.skip(({ isMobile }) => isMobile, 'file checks run once');

  test('ships normalized data only: no raw-only fields, no validator', () => {
    const js = readdirSync(assets).filter((f) => f.endsWith('.js')).map((f) => readFileSync(path.join(assets, f), 'utf8')).join('\n');
    for (const rawOnly of ['categoryLocationTriggers', 'availableInStores', 'sparePartsUrl', 'productBenefitPicto', 'safeParse']) {
      expect(js, rawOnly).not.toContain(rawOnly);
    }
  });

  test('stays within the weight budget', () => {
    const files = readdirSync(assets);
    const size = (ext: string) => files.filter((f) => f.endsWith(ext)).reduce((sum, f) => sum + statSync(path.join(assets, f)).size, 0);
    expect(size('.js'), 'JavaScript bytes').toBeLessThan(500_000);
    expect(size('.css'), 'CSS bytes').toBeLessThan(80_000);
  });
});
