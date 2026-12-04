import { askGuide, expect, experience, openReadingMenu, openSection, setMode, test } from './fixtures';

test.describe('content modes and reading aids', () => {
  test('beginner → expert → simplified changes structure and URL', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await expect(page.getByTestId('geometry')).toHaveCount(0);
    await setMode(page, 'Expert');
    await expect(page).toHaveURL(/mode=expert/);
    // Expert adds the geometry, kept with the other technical details in the drawer.
    await openSection(page, 'geometry');
    await expect(page.getByTestId('geometry')).toBeVisible();
    await expect(page.getByTestId('geometry')).toContainText('Angle de direction');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('details-drawer')).toBeHidden();
    await setMode(page, 'Lecture simplifiée');
    await expect(page).toHaveURL(/mode=simplified/);
    await expect(experience(page)).toHaveAttribute('data-mode', 'simplified');
    await expect(page.getByTestId('anatomy')).toHaveCount(0);
    await expect(page.getByTestId('glossary')).toHaveCount(0);
    await expect(page.getByTestId('size-finder')).toBeVisible();
    const sections = await page.locator('[data-section]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-section')));
    // On the page: the size finder; in the details: benefits and data transparency (no glossary).
    expect(sections).toEqual(['size-finder', 'benefits', 'transparency']);
  });

  test('the guide answers the guided questions from data and says what is unavailable', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    const log = page.getByTestId('guide-log');
    await askGuide(page, 'Qu’en pensent les clients ?');
    await expect(log).toContainText('Aucun avis rédigé');
    await page.keyboard.press('Escape'); // the answer opened the reviews in the details
    await askGuide(page, 'Quel est son impact environnemental ?');
    await expect(log).toContainText('Aucun impact environnemental dans les données');
    await page.keyboard.press('Escape');
    await openSection(page, 'guided-questions');
    await expect(page.getByTestId('glossary')).toContainText('Définitions éditoriales MORPH');
  });

  test('text size and line spacing are applied and remembered', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    const size = () => experience(page).evaluate((el) => parseFloat(getComputedStyle(el.querySelector('.ess') as Element).fontSize));
    const before = await size();
    await openReadingMenu(page);
    await page.getByRole('radio', { name: 'Texte très grand' }).check();
    await page.getByLabel('Interlignage aéré').check();
    expect(await size()).toBeGreaterThan(before * 1.25);
    await page.reload();
    expect(await size()).toBeGreaterThan(before * 1.25);
    await openReadingMenu(page);
    await expect(page.getByLabel('Interlignage aéré')).toBeChecked();
    // Escape closes the menu and gives the focus back to its button.
    await page.keyboard.press('Escape');
    await expect(page.locator('.reading-panel')).toBeHidden();
    await expect(page.getByTestId('reading-menu')).toBeFocused();
  });

  test('audio summary speaks the grounded French script', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.addInitScript(() => {
      const spoken: { text: string; lang: string }[] = [];
      (window as unknown as { __spoken: typeof spoken }).__spoken = spoken;
      class FakeUtterance {
        text: string;
        lang = '';
        voice: unknown = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: { speak: (u: FakeUtterance) => spoken.push({ text: u.text, lang: u.lang }), cancel: () => undefined, getVoices: () => [] },
      });
    });
    await page.goto('/produit/velo');
    await openReadingMenu(page);
    await page.getByTestId('audio-summary').click();
    await expect(page.getByTestId('audio-summary')).toHaveAttribute('aria-pressed', 'true');
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: { text: string; lang: string }[] }).__spoken);
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.lang).toBe('fr-FR');
    expect(spoken[0]?.text).toContain('En quête de liberté et de nature?');
    expect(spoken[0]?.text).not.toMatch(/€|1149/);
  });

  test('audio summary degrades gracefully without speech synthesis', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.addInitScript(() => {
      delete (window as unknown as Record<string, unknown>).speechSynthesis;
      Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    });
    await page.goto('/produit/chaussettes');
    await openReadingMenu(page);
    await expect(page.getByTestId('audio-summary')).toBeDisabled();
    await expect(page.getByText('Synthèse vocale indisponible dans ce navigateur')).toBeVisible();
  });
});

test.describe('motion', () => {
  test('product change uses a view transition when motion is allowed', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    const supported = await page.evaluate(() => 'startViewTransition' in document);
    test.skip(!supported, 'View Transitions unsupported');
    await page.evaluate(() => {
      const doc = document as unknown as { startViewTransition: (cb: () => void) => unknown; __vt?: number };
      const original = doc.startViewTransition.bind(doc);
      doc.__vt = 0;
      doc.startViewTransition = (cb) => {
        doc.__vt = (doc.__vt ?? 0) + 1;
        return original(cb);
      };
    });
    await page.getByRole('navigation', { name: 'Produits' }).getByRole('link', { name: /vélo/i }).click();
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    expect(await page.evaluate(() => (document as Document & { __vt?: number }).__vt)).toBe(1);
  });

  test('reduced motion: no view transition, no animation', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/produit/chaussettes');
    await page.evaluate(() => {
      const doc = document as unknown as { startViewTransition?: (cb: () => void) => unknown; __vt?: number };
      doc.__vt = 0;
      doc.startViewTransition = (cb) => {
        doc.__vt = (doc.__vt ?? 0) + 1;
        cb();
        return undefined;
      };
    });
    await page.getByRole('navigation', { name: 'Produits' }).getByRole('link', { name: /vélo/i }).click();
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    expect(await page.evaluate(() => (document as Document & { __vt?: number }).__vt)).toBe(0);
    const duration = await page.locator('.studio-canvas').evaluate((el) => getComputedStyle(el).animationDuration);
    expect(parseFloat(duration)).toBeLessThan(0.001);
  });
});

test.describe('images', () => {
  test('optimized CDN requests fall back to the original official URL', async ({ page, consoleErrors }) => {
    await page.route(/format=auto/, (route) => route.abort());
    await page.goto('/produit/chaussettes');
    const main = page.getByTestId('gallery').locator('.gallery-main img');
    await expect(main).toHaveAttribute('data-stage', 'original');
    await expect(main).not.toHaveAttribute('src', /format=auto/);
    await expect.poll(() => main.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 20_000 }).toBe(true);
    // The aborted optimized requests are logged by the browser as network errors: expected here.
    consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((e) => !/ERR_FAILED|Failed to load resource/.test(e)));
  });

  test('when no image can load, an accessible placeholder replaces it', async ({ page, consoleErrors }) => {
    await page.route(/mediadecathlon\.com/, (route) => route.abort());
    await page.goto('/produit/chaussettes');
    const failed = page.getByTestId('gallery').locator('.gallery-main [data-stage="failed"]');
    await expect(failed).toHaveAttribute('role', 'img');
    await expect(failed).toHaveAttribute('aria-label', /Chaussettes/);
    consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((e) => !/ERR_FAILED|Failed to load resource/.test(e)));
  });
});
