import { expect, expectNoHorizontalScroll, experience, openSection, test } from './fixtures';

test.describe('Essential experience (socks)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/produit/chaussettes');
  });

  test('uses the editorial layout with the decision column first', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await expect(experience(page)).toHaveAttribute('data-experience', 'essential');
    await expect(page.locator('[data-template="editorial-split"]')).toBeVisible();
    const order = await page.locator('[data-section]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-section')));
    expect(order.slice(0, 3)).toEqual(['variant-picker', 'fit-finder', 'benefits']);
    expect(order).not.toContain('anatomy');
    // Everything else is one click away, in the details drawer.
    const details = await page.locator('.details-drawer [data-section]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-section')));
    expect(details).toEqual(expect.arrayContaining(['care', 'materials', 'reviews', 'transparency']));
    await expectNoHorizontalScroll(page);
  });

  test('unavailable and CORRUPTED colours are visible, disabled and explained', async ({ page, consoleErrors }) => {
    void consoleErrors;
    const picker = page.getByTestId('variant-picker');
    const radios = picker.getByRole('radio');
    await expect(radios).toHaveCount(4);
    const disabled = picker.locator('input[type=radio]:disabled');
    await expect(disabled).toHaveCount(2);
    for (const input of await disabled.all()) {
      const describedBy = await input.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      await expect(page.locator(`[id="${describedBy}"]`)).toContainText(/relevé|CORRUPTED/);
    }
    await expect(picker).toContainText('CORRUPTED');
  });

  test('changing colour changes the gallery', async ({ page, consoleErrors }) => {
    void consoleErrors;
    const main = page.getByTestId('gallery').locator('.gallery-main img');
    const before = await main.getAttribute('src');
    await page.getByTestId('variant-picker').getByRole('radio', { name: /noir fumé/i }).check({ force: true });
    await expect(page.getByTestId('variant-picker')).toContainText('Noir fumé');
    await expect(main).not.toHaveAttribute('src', before ?? '');
  });

  test('fit finder maps a shoe size to the size that covers it', async ({ page, consoleErrors }) => {
    void consoleErrors;
    const finder = page.getByTestId('fit-finder');
    // Sizes come first; the shoe-size guide is one tap away.
    await expect(finder.getByRole('radio', { name: '39/42' })).toBeVisible();
    await finder.getByText('Guide des pointures').click();
    await finder.getByRole('button', { name: '41', exact: true }).click();
    await expect(finder.getByRole('status')).toContainText('Pointure 41 → taille 39/42');
    await expect(finder.getByRole('radio', { name: '39/42' })).toBeChecked();
    await finder.getByRole('button', { name: '46', exact: true }).click();
    await expect(finder.getByRole('radio', { name: '43/46' })).toBeChecked();
  });

  test('gallery thumbnails work with the keyboard', async ({ page, consoleErrors, isMobile }) => {
    void consoleErrors;
    test.skip(isMobile, 'keyboard flow is checked on desktop');
    const thumbs = page.getByTestId('gallery').locator('.gallery-thumb');
    await thumbs.first().focus();
    await page.keyboard.press('ArrowDown');
    await expect(thumbs.nth(1)).toBeFocused();
    await expect(thumbs.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('gallery')).toContainText('Image 2 sur');
  });

  test('prices stay hidden until asked, then carry their capture date', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await expect(page.locator('main')).not.toContainText('€');
    await openSection(page, 'transparency');
    await page.getByRole('button', { name: 'Afficher les prix relevés' }).click();
    await expect(page.locator('#morph-prices')).toContainText('Prix relevé le 16/11/2026');
    await expect(page.locator('#morph-prices')).toContainText('€');
  });

  test('discloses the incomplete carbon breakdown and the review limits', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await expect(page.locator('[data-section="environment"]')).toContainText('Écart non documenté');
    await expect(page.locator('[data-section="reviews"]')).toContainText('Échelle de notation non précisée');
    await expect(page.locator('[data-section="reviews"]')).toContainText('Aucun avis rédigé');
  });
});
