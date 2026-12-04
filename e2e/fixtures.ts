import { test as base, expect, type Page } from '@playwright/test';

/** The official image CDN: its availability is outside the app's control (fallbacks are tested separately). */
export const IMAGE_CDN = /^https:\/\/contents\.mediadecathlon\.com\//;

/** A valid 1×1 grey PNG. */
const STUB_IMAGE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/**
 * Every test fails on a console error or an uncaught exception. The only tolerated messages are the
 * browser's own network errors for official CDN images: a slow or unreachable CDN must not hide or
 * fake an app defect, and the app's response to it (fallback, placeholder) has its own tests.
 */
export const test = base.extend<{ consoleErrors: string[]; stubCdn: void }>({
  /**
   * CDN images are served by a local stub so results do not depend on the CDN's latency (uncached
   * resizes can take ~10 s). Tests that route the CDN themselves take precedence (Playwright uses the
   * last registered route). MORPH_E2E_LIVE_CDN=1 runs the suite against the real CDN.
   */
  stubCdn: [
    async ({ page }, use) => {
      if (process.env.MORPH_E2E_LIVE_CDN !== '1') {
        await page.route(IMAGE_CDN, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: STUB_IMAGE }));
      }
      await use();
    },
    { auto: true },
  ],
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const isCdnNetworkError = /^Failed to load resource/.test(message.text()) && IMAGE_CDN.test(message.location().url);
      if (!isCdnNetworkError) errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(String(error)));
    await use(errors);
    expect(errors, 'console errors').toEqual([]);
  },
});

export { expect };

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const [scrollWidth, clientWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(scrollWidth, 'horizontal overflow').toBeLessThanOrEqual(clientWidth);
}

export const experience = (page: Page) => page.locator('[data-experience]');

/** Opens the settings panel (reading mode, text size, spacing, audio summary). */
export async function openReadingMenu(page: Page): Promise<void> {
  const menu = page.locator('details.reading-menu');
  if (!(await menu.evaluate((el) => (el as HTMLDetailsElement).open))) await page.getByTestId('reading-menu').click();
  await expect(menu.locator('.reading-panel')).toBeVisible();
}

/** Chooses a reading mode in the settings panel. */
export async function setMode(page: Page, name: string): Promise<void> {
  await openReadingMenu(page);
  await page.getByTestId('mode-switch').getByRole('radio', { name, exact: true }).check();
}

/** Opens the "Détails techniques" drawer (no-op when it is already open). */
export async function openDetails(page: Page): Promise<void> {
  const drawer = page.getByTestId('details-drawer');
  if (!(await drawer.evaluate((el) => (el as HTMLDialogElement).open))) await page.getByTestId('open-details').click();
  await expect(drawer).toBeVisible();
}

/**
 * Shows a section: opens the details drawer when the section lives there, then unfolds it if the
 * progressive disclosure folded it (no-op when it is already open).
 */
export async function openSection(page: Page, id: string): Promise<void> {
  if ((await page.locator(`.details-drawer [data-section="${id}"]`).count()) > 0) await openDetails(page);
  const toggle = page.locator(`[data-section="${id}"] .section-toggle`);
  if ((await toggle.count()) > 0 && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
  await expect(page.locator(`#section-${id}-body`)).toBeVisible();
}

/** Asks the MORPH Guide a question (opens it first). */
export async function askGuide(page: Page, question: string): Promise<void> {
  const launcher = page.getByTestId('guide-launcher');
  if ((await launcher.getAttribute('aria-expanded')) !== 'true') await launcher.click();
  await page.getByTestId('guide-input').fill(question);
  await page.getByTestId('guide-input').press('Enter');
}
