import { expect, expectNoHorizontalScroll, experience, setMode, test } from './fixtures';

test.describe('museum integration harness (simulated host)', () => {
  test('the museum keeps its navigation; MORPH renders without its own header', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/museum.html');
    await expect(page.getByRole('navigation', { name: 'Navigation du musée' })).toBeVisible();
    await expect(page.locator('.app-header')).toHaveCount(0);
    await expect(page.locator('[data-morph-embedded]')).toBeVisible();
    await expect(experience(page)).toHaveAttribute('data-experience', 'essential');
    await expectNoHorizontalScroll(page);
  });

  test('the host switches product, mode and locale through the adapter', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/museum.html');
    await page.getByRole('button', { name: 'Vitrine B — Vélo gravel' }).click();
    await expect(page).toHaveURL(/objet=velo/);
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    await setMode(page, 'Expert');
    await expect(page).toHaveURL(/mode=expert/);
    await page.getByLabel('Langue de l’interface').selectOption('en');
    await expect(page.getByTestId('mode-switch')).toContainText('Reading mode');
    await expect(page.locator('[data-morph-embedded] h1')).toHaveAttribute('lang', 'fr');
    await page.goBack();
    await expect(page.getByTestId('mode-switch')).toContainText('Mode de lecture');
  });

  test('host design tokens are applied, scoped to MORPH', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/museum.html');
    const focus = await page.locator('[data-morph-embedded]').evaluate((el) => getComputedStyle(el).getPropertyValue('--morph-host-focus').trim());
    expect(focus).toBe('#101d30');
    const accent = await page.locator('[data-morph-embedded]').evaluate((el) => getComputedStyle(el).getPropertyValue('--morph-host-accent').trim());
    expect(accent).toBe('#c5a36c');
    const bodyFont = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--morph-host-focus'));
    expect(bodyFont).toBe('');
  });
});
