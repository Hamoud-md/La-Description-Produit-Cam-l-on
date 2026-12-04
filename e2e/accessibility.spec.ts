import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

const pages = ['/', '/produit/chaussettes', '/produit/chaussettes?mode=expert', '/produit/chaussettes?mode=simplified', '/produit/velo', '/produit/velo?mode=expert', '/produit/velo?mode=simplified', '/museum.html?objet=velo&lang=en'];

for (const url of pages) {
  test(`axe: no WCAG A/AA violation on ${url}`, async ({ page, consoleErrors }) => {
    void consoleErrors;
    // Audit the rendered page without waiting for remote image bytes, which do not change what axe checks.
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();
    // Open every folded section and disclosure so hidden content is audited too.
    await page.evaluate(() => {
      document.querySelectorAll<HTMLButtonElement>('.section-toggle[aria-expanded="false"]').forEach((b) => b.click());
      document.querySelectorAll('details').forEach((d) => (d.open = true));
    });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(summary).toEqual([]);
  });
}
