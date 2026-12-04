import { expect, expectNoHorizontalScroll, experience, openSection, test } from './fixtures';

test.describe('Performance experience (gravel bike)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/produit/velo');
  });

  test('uses the cinematic layout, exploration first', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    await expect(page.locator('[data-template="cinematic-scroll"]')).toBeVisible();
    const order = await page.locator('[data-section]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-section')));
    // The studio is the hero: anatomy first, then key figures and size; the rest is in the details.
    expect(order.slice(0, 3)).toEqual(['anatomy', 'key-figures', 'size-finder']);
    await expect(page.locator('.details-drawer [data-section="spec-explorer"]')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Trouver ma taille' })).toBeVisible();
    expect(order).not.toContain('variant-picker');
    await expectNoHorizontalScroll(page);
  });

  test('anatomy explorer: verbatim excerpts, keyboard and pointer', async ({ page, consoleErrors, isMobile }) => {
    void consoleErrors;
    const panel = page.getByTestId('anatomy-panel');
    await expect(panel).toContainText('Le flare de 16º');
    const list = page.getByTestId('anatomy').getByRole('list', { name: 'Anatomie' });
    if (!isMobile) {
      await list.getByRole('button').first().focus();
      await page.keyboard.press('ArrowDown');
      await expect(list.getByRole('button').nth(1)).toBeFocused();
      await expect(panel).toContainText('La fourche du GRVL AF est en carbone');
      await page.keyboard.press('End');
      await expect(panel).toContainText('Roues compatibles');
    }
    await page.locator('[data-hotspot="brakes"]').click();
    await expect(panel).toContainText('Disques avant / arrière SRAM paceline 160mm centerlock');
    await list.getByRole('button', { name: /Cadre aluminium/ }).click();
    await expect(panel).toContainText('aluminium 6061');
  });

  test('size finder: text reference, infographic conflict, outside guide, never XXL', async ({ page, consoleErrors }) => {
    void consoleErrors;
    const finder = page.getByTestId('size-finder');
    const input = finder.getByRole('spinbutton');
    const result = page.getByTestId('size-result');
    await input.fill('181');
    await expect(result).toContainText('L');
    await expect(result).toContainText('M / L');
    await expect(result).toContainText('ne donnent pas la même réponse');
    await input.fill('165');
    await expect(result).toContainText('XS / S');
    await expect(result).toContainText('limite de deux tailles');
    await input.fill('205');
    await expect(result).toContainText('Hors du guide officiel');
    await expect(result).not.toContainText('XXL');
    await input.fill('200');
    await expect(result).toContainText('XL');
    await expect(result).not.toContainText('XXL');
    await expect(finder).toContainText('Taille XXL : vendue mais absente du guide officiel');
    await expect(page.getByTestId('size-matrix').locator('th.is-highlight')).toHaveText(['XL']);
  });

  test('weight is never reduced to one value', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.getByRole('button', { name: /Plusieurs valeurs officielles/ }).click();
    const disclosure = page.getByTestId('weight-disclosure');
    await expect(disclosure).toHaveAttribute('open', '');
    await expect(disclosure).toContainText('11,3 kg');
    await expect(disclosure).toContainText('10,88 kg');
    await expect(disclosure).toContainText('10,5 kg');
  });

  test('accessories come only from quoted official text', async ({ page, consoleErrors }) => {
    void consoleErrors;
    const section = page.locator('[data-section="accessories"]');
    await expect(section.locator('.accessory')).toHaveCount(6);
    await expect(section).toContainText('réf. 8551979');
    await expect(section).toContainText('« nous conseillons l\'usage de pédales automatiques');
  });

  test('the carbon fork never becomes a carbon bike', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo?mode=expert');
    const text = (await page.locator('main').innerText()).toLowerCase();
    expect(text).not.toMatch(/(vélo|cadre) (en )?carbone/);
    await expect(page.locator('[data-section="key-figures"]')).toContainText('cadre aluminium');
  });

  test('manual link announces its size', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await openSection(page, 'repair');
    await expect(page.getByRole('link', { name: /Notice d’utilisation \(PDF, 81 Mo\)/ })).toHaveAttribute('href', /\.pdf$/);
  });
});
