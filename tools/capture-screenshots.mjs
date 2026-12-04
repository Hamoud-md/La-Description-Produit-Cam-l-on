// Captures the visual evidence set into docs/screenshots/ from a running preview server.
// Usage: npm run build && npm run preview   (in another terminal)   then   node tools/capture-screenshots.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.MORPH_URL ?? 'http://localhost:4173';
const OUT = 'docs/screenshots';
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const shots = [
  { name: '01-home-desktop', url: '/', viewport: DESKTOP },
  { name: '02-essential-socks-desktop', url: '/produit/chaussettes', viewport: DESKTOP },
  { name: '03-essential-variants-fit-desktop', url: '/produit/chaussettes', viewport: DESKTOP, scrollTo: '[data-testid=variant-picker]', actions: async (p) => {
      await p.getByTestId('fit-finder').getByText('Guide des pointures').click();
      await p.getByTestId('fit-finder').getByRole('button', { name: '41', exact: true }).click();
    } },
  { name: '04-performance-hero-desktop', url: '/produit/velo', viewport: DESKTOP },
  { name: '05-performance-anatomy-desktop', url: '/produit/velo', viewport: DESKTOP, scrollTo: '[data-testid=anatomy]', actions: async (p) => p.locator('[data-hotspot="fork"]').click() },
  { name: '06-performance-size-finder-desktop', url: '/produit/velo', viewport: DESKTOP, scrollTo: '[data-testid=size-finder]', actions: async (p) => p.getByTestId('size-finder').getByRole('spinbutton').fill('181') },
  { name: '07-performance-expert-matrix-desktop', url: '/produit/velo?mode=expert', viewport: DESKTOP, scrollTo: '[data-testid=size-matrix]' },
  { name: '08-essential-socks-mobile', url: '/produit/chaussettes', viewport: MOBILE, scrollTo: '.ess-panel' },
  { name: '09-performance-anatomy-mobile', url: '/produit/velo', viewport: MOBILE, scrollTo: '[data-testid=anatomy]' },
  { name: '10-simplified-bike-mobile', url: '/produit/velo?mode=simplified', viewport: MOBILE },
  { name: '11-museum-harness-en', url: '/museum.html?objet=velo&lang=en', viewport: DESKTOP },
  { name: '12-home-mobile', url: '/', viewport: MOBILE },
  { name: '13-studio-wheels-zoom-desktop', url: '/produit/velo', viewport: DESKTOP, scrollTo: '[data-testid=anatomy]', actions: async (p) => p.locator('[data-hotspot="wheels"]').click() },
  { name: '14-essential-folded-flow-desktop', url: '/produit/chaussettes', viewport: DESKTOP, scrollTo: '.ess-flow' },
  {
    name: '15-source-note-open-desktop',
    url: '/produit/chaussettes',
    viewport: DESKTOP,
    scrollTo: '[data-section=benefits]',
    actions: async (p) => {
      const note = p.locator('[data-section=benefits] .source-note').first();
      await note.locator('summary').first().click();
      await note.locator('.source-tech summary').click();
    },
  },
  { name: '16-simplified-socks-mobile', url: '/produit/chaussettes?mode=simplified', viewport: MOBILE },
  { name: '17-museum-atelier-intro-desktop', url: '/museum.html', viewport: DESKTOP },
  { name: '18-museum-visit-end-mobile', url: '/museum.html?objet=velo', viewport: MOBILE, scrollTo: '.morph-visit-end' },
  { name: '19-reading-menu-desktop', url: '/produit/velo', viewport: DESKTOP, actions: async (p) => p.getByTestId('reading-menu').click() },
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const shot of shots) {
  const page = await browser.newPage({ viewport: shot.viewport });
  await page.goto(BASE + shot.url, { waitUntil: 'load', timeout: 60_000 });
  if (shot.scrollTo) await page.locator(shot.scrollTo).first().scrollIntoViewIfNeeded();
  if (shot.actions) await shot.actions(page);
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
  // Wait until every image in the viewport has decoded (the CDN can be slow on uncached sizes).
  await page
    .waitForFunction(
      () =>
        [...document.images]
          .filter((img) => {
            const r = img.getBoundingClientRect();
            return r.bottom > 0 && r.top < innerHeight && r.width > 0;
          })
          .every((img) => img.complete && img.naturalWidth > 0),
      undefined,
      { timeout: 45_000 },
    )
    .catch(() => console.warn(`  images still loading for ${shot.name}`));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${shot.name}.jpg`, type: 'jpeg', quality: 78 });
  console.log(`${OUT}/${shot.name}.jpg`);
  await page.close();
}
await browser.close();
