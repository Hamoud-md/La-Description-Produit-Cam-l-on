import { expect, expectNoHorizontalScroll, experience, openSection, test } from './fixtures';

test.describe('navigation and routing', () => {
  test('home is a visual choice between the two worlds, decided by the engine', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('MORPH');
    await expect(page.getByTestId('world-chaussettes')).toContainText('Expérience Essentielle');
    await expect(page.getByTestId('world-velo')).toContainText('Expérience Performance');
    // Each panel shows an official photo (official CDN URL), never a substitute.
    for (const slug of ['chaussettes', 'velo']) {
      await expect(page.getByTestId(`world-${slug}`).locator('img')).toHaveAttribute('src', /^https:\/\/contents\.mediadecathlon\.com\//);
    }
    await expectNoHorizontalScroll(page);
  });

  test('moves from one product to the other in-app and with the history', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/');
    await page.getByTestId('world-chaussettes').getByRole('link').click();
    await expect(page).toHaveURL(/\/produit\/chaussettes$/);
    await expect(experience(page)).toHaveAttribute('data-experience', 'essential');
    await page.getByRole('navigation', { name: 'Produits' }).getByRole('link', { name: /vélo/i }).click();
    await expect(page).toHaveURL(/\/produit\/velo$/);
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    await expect(page).toHaveTitle(/GRVL AF/);
    await page.goBack();
    await expect(experience(page)).toHaveAttribute('data-experience', 'essential');
  });

  test('deep links survive a refresh, including the reading mode', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo?mode=expert');
    await expect(experience(page)).toHaveAttribute('data-mode', 'expert');
    await page.reload();
    await expect(experience(page)).toHaveAttribute('data-mode', 'expert');
    await openSection(page, 'geometry');
    await expect(page.getByTestId('geometry')).toBeVisible();
    await page.goto('/produit/chaussettes');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Chaussettes');
  });

  test('unknown routes and products show a not-found page', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/inconnu');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
    await page.goto('/nulle-part');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
  });

  test('skip link moves keyboard users to the content', async ({ page, consoleErrors, isMobile }) => {
    void consoleErrors;
    test.skip(isMobile, 'keyboard flow is checked on desktop');
    await page.goto('/produit/chaussettes');
    await page.locator('body').press('Tab');
    const skip = page.getByRole('link', { name: 'Aller au contenu' });
    await expect(skip).toBeFocused();
    await skip.press('Enter');
    await expect(page.locator('#morph-main')).toBeFocused();
  });
});
