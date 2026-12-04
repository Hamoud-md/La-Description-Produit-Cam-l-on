import { askGuide, expect, experience, openDetails, openReadingMenu, openSection, setMode, test } from './fixtures';

test.describe('product switch', () => {
  test('switching object recomposes the page with a typed view transition, no text panel', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    const supported = await page.evaluate(() => 'startViewTransition' in document);
    if (supported) {
      await page.evaluate(() => {
        const doc = document as unknown as { startViewTransition: (arg: unknown) => unknown; __types?: string[] };
        const original = doc.startViewTransition.bind(doc);
        doc.startViewTransition = (arg) => {
          if (arg && typeof arg === 'object' && 'types' in arg) doc.__types = [...(arg as { types: string[] }).types];
          return original(arg);
        };
      });
    }
    await page.getByRole('navigation', { name: 'Produits' }).getByRole('link', { name: /vélo/i }).click();
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    await expect(page.getByTestId('anatomy')).toBeVisible();
    await expect(page.locator('.moment, [data-testid="morph-moment"]')).toHaveCount(0);
    if (supported) {
      const types = await page.evaluate(() => (document as Document & { __types?: string[] }).__types);
      // Browsers without typed transitions fall back to the callback form: the types are then absent.
      if (types) expect(types).toEqual(expect.arrayContaining(['morph-product', 'morph-to-performance']));
    }
  });
});

test.describe('smart information reveal', () => {
  test('beginner folds secondary sections; the toggle works by keyboard; expert opens them', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await expect(page.getByTestId('mode-hint')).toHaveText('L’essentiel d’abord, les détails à la demande.');
    const repair = page.locator('[data-section="repair"]');
    await expect(repair).toHaveAttribute('data-disclosure', 'collapsed');
    await openDetails(page);
    await expect(page.locator('#section-repair-body')).toBeHidden();
    const toggle = repair.locator('.section-toggle');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#section-repair-body')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Escape');
    await setMode(page, 'Expert');
    await expect(page.getByTestId('mode-hint')).toHaveText('Toutes les données : tableaux, géométrie, sources.');
    await expect(page.locator('[data-section="repair"]')).toHaveAttribute('data-disclosure', 'open');
    await expect(page.getByTestId('size-matrix')).toHaveAttribute('open', '');
    await page.keyboard.press('Escape'); // closes the settings panel
    await openDetails(page);
    await expect(page.locator('#section-repair-body')).toBeVisible();
    await page.keyboard.press('Escape');

    await setMode(page, 'Lecture simplifiée');
    await expect(page.getByTestId('mode-hint')).toHaveText('Parcours court, phrases simples, texte agrandi.');
  });

  test('essential: three benefits in view, the rest one click away (all of them in expert)', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    const benefits = page.locator('[data-section="benefits"]');
    const visible = benefits.locator('ol.benefits').first().locator(':scope > li');
    await expect(visible).toHaveCount(3);
    const more = benefits.locator('details.benefits-more');
    const extra = await more.count();
    await setMode(page, 'Expert');
    await expect(benefits.locator('details.benefits-more')).toHaveCount(0);
    expect(await benefits.locator('li.benefit').count()).toBeGreaterThanOrEqual(3 + extra);
  });

  test('sources read in plain words, never as file names or data paths', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    const note = page.locator('[data-section="benefits"] .source-note').first();
    await expect(note.locator('summary').first()).toContainText('Fiche Decathlon');
    await note.locator('summary').first().click();
    await expect(note).toContainText('Données issues de la fiche produit Decathlon.');
    // No file name, JSON path or hash anywhere in the interface (provenance is checked by the tests).
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    const text = await page.locator('body').evaluate((el) => el.textContent ?? '');
    expect(text).not.toMatch(/\.json|\$\.[a-z]|SHA-256|sha256/i);
  });

  test('the size conflict warning survives the simplified mode', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo?mode=simplified');
    await openSection(page, 'size-finder');
    await page.getByTestId('size-finder').getByRole('spinbutton').fill('181');
    await expect(page.getByTestId('size-result')).toContainText('ne donnent pas la même réponse');
  });
});

const STUDIO: readonly { id: string; label: RegExp; excerpt: string; zoom: boolean }[] = [
  { id: 'cockpit', label: /Poste de pilotage/, excerpt: 'Le flare de 16º', zoom: false },
  { id: 'fork', label: /Fourche carbone/, excerpt: 'La fourche du GRVL AF est en carbone', zoom: false },
  { id: 'brakes', label: /Freins à disque/, excerpt: 'SRAM paceline 160mm centerlock', zoom: false },
  { id: 'tyres', label: /Pneus/, excerpt: 'Hutchinson Touareg 45x700mm', zoom: false },
  { id: 'frame', label: /Cadre aluminium/, excerpt: 'aluminium 6061 double épaisseur', zoom: false },
  { id: 'saddle', label: /Selle et tige de selle/, excerpt: 'diamètre de 27,2', zoom: false },
  { id: 'crankset', label: /Pédalier/, excerpt: 'SRAM Apex 1 D1 DUB WIDE 40T', zoom: false },
  { id: 'drivetrain', label: /Transmission 1x12/, excerpt: 'mono plateau et 12 vitesses', zoom: false },
  { id: 'wheels', label: /Roues/, excerpt: 'minimum de 35 mm et maximum 50 mm', zoom: true },
];

test.describe('bike studio', () => {
  test('all nine points: verbatim excerpt, active marker, official close-up or zoom of the official photo', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    const studio = page.getByTestId('anatomy');
    const list = studio.getByRole('list', { name: 'Anatomie' });
    const panel = page.getByTestId('anatomy-panel');
    await expect(list.getByRole('button')).toHaveCount(STUDIO.length);
    for (const [index, point] of STUDIO.entries()) {
      const button = list.getByRole('button', { name: point.label });
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'true');
      await expect(panel).toContainText(point.excerpt);
      await expect(panel).toContainText(`${String(index + 1).padStart(2, '0')} / 09`);
      await expect(studio.locator(`[data-hotspot="${point.id}"]`)).toHaveClass(/hotspot--active/);
      await expect(panel.locator('.studio-closeup-note')).toHaveText(point.zoom ? 'Vue rapprochée de la photo officielle' : 'Gros plan officiel');
      await expect(panel.locator('.studio-zoom')).toHaveCount(point.zoom ? 1 : 0);
      // The active rail item shows the quoted line in full, with its sources.
      const item = list.locator('li.is-active');
      await expect(item.locator('.rail-excerpt')).toContainText(point.excerpt);
      await expect(item.locator('.source-note')).toBeVisible();
    }
  });

  test('the close-up lens and the label never cover a marker', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await page.waitForTimeout(700); // entrance animation
    const overlaps = await page.evaluate(() => {
      const lens = document.querySelector('.studio-lens')!.getBoundingClientRect();
      return [...document.querySelectorAll('.hotspot')]
        .map((h) => ({ id: h.getAttribute('data-hotspot'), r: h.getBoundingClientRect() }))
        .filter(({ r }) => r.left < lens.right && r.right > lens.left && r.top < lens.bottom && r.bottom > lens.top)
        .map(({ id }) => id);
    });
    expect(overlaps).toEqual([]);
  });

  test('"Trouver ma taille" leads to the size finder, ready to type', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await page.getByRole('link', { name: 'Trouver ma taille' }).click();
    const input = page.getByTestId('size-finder').getByRole('spinbutton');
    await expect(input).toBeFocused();
    await expect(input).toBeInViewport();
    await expect(page).toHaveURL(/\/produit\/velo$/);
  });
});

test.describe('MORPH Guide (local mode)', () => {
  test('says honestly that it is rule-based, not generative AI', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await page.getByTestId('guide-launcher').click();
    await expect(page.getByTestId('guide-input')).toBeFocused();
    await expect(page.getByTestId('guide-mode')).toHaveText('Mode local');
    await expect(page.getByTestId('guide')).toContainText('Aucune IA générative');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('guide')).toBeHidden();
    await expect(page.getByTestId('guide-launcher')).toBeFocused();
  });

  test('a component question selects it on the bike and quotes the official text', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await askGuide(page, 'Quels freins ?');
    await expect(page.locator('[data-hotspot="brakes"]')).toHaveClass(/hotspot--active/);
    await expect(page.getByTestId('anatomy-panel')).toContainText('Freins à disque');
    await expect(page.getByTestId('guide-log')).toContainText('SRAM paceline 160mm centerlock');
    await expect(page.getByTestId('guide-log')).toContainText('Composant : Freins à disque');
  });

  test('a height runs the size finder', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await askGuide(page, 'Quelle taille pour 1m81 ?');
    await expect(page.getByTestId('size-finder').getByRole('spinbutton')).toHaveValue('181');
    await expect(page.getByTestId('size-result')).toContainText('L');
    await expect(page.getByTestId('guide-log')).toContainText('Pour 181 cm');
  });

  test('a shoe size chooses the sock size; a care question opens the verified detail', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    await askGuide(page, 'Je chausse du 41');
    const finder = page.getByTestId('fit-finder');
    await expect(finder.getByRole('radio', { name: '39/42' })).toBeChecked();
    await expect(finder.locator('.fit-result')).toContainText('Pointure 41 → taille 39/42');
    await askGuide(page, 'Comment laver ces chaussettes ?');
    await expect(page.getByTestId('details-drawer')).toBeVisible();
    await expect(page.locator('#section-care-body')).toBeVisible();
    await expect(page.locator('[data-section="care"]')).toHaveClass(/guide-flash/);
  });

  test('an unknown question gets an honest "not in the data", with no action', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    await askGuide(page, 'Qui a gagné le match hier soir ?');
    await expect(page.getByTestId('guide-log')).toContainText('Je ne trouve pas cette information dans les données officielles');
    await expect(page.getByTestId('guide-log').locator('.guide-action')).toHaveCount(0);
  });
});

test.describe('journey and settings', () => {
  test('Choose → Explore → Understand: the third step opens the details, Escape closes them', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    const journey = page.getByRole('list', { name: 'Parcours' });
    await expect(journey.locator('[aria-current="step"]')).toContainText('Explorer');
    await page.getByTestId('journey-understand').click();
    const drawer = page.getByTestId('details-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('heading', { level: 2, name: 'Détails techniques' })).toBeVisible();
    await expect(journey.locator('[aria-current="step"]')).toContainText('Comprendre');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(page.getByTestId('journey-understand')).toBeFocused();
  });

  test('one settings panel holds reading mode, text size, spacing and audio', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/chaussettes');
    await expect(page.getByTestId('mode-switch')).toBeHidden();
    await openReadingMenu(page);
    const panel = page.locator('.reading-panel');
    await expect(panel.getByTestId('mode-switch')).toBeVisible();
    await expect(panel.getByRole('radio', { name: 'Texte très grand' })).toBeVisible();
    await expect(panel.getByLabel('Interlignage aéré')).toBeVisible();
    await expect(panel.getByTestId('audio-summary')).toBeVisible();
    await setMode(page, 'Expert');
    await expect(page).toHaveURL(/mode=expert/);
  });

  test('studio: explored counter and zoom on the chosen component', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/produit/velo');
    await expect(page.getByTestId('studio-progress')).toContainText('1 / 9');
    await page.getByTestId('anatomy').getByRole('list', { name: 'Anatomie' }).getByRole('button', { name: /Pneus/ }).click();
    await expect(page.getByTestId('studio-progress')).toContainText('2 / 9');
    const zoom = page.getByTestId('studio-zoom');
    await zoom.click();
    await expect(zoom).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('anatomy')).toHaveClass(/studio--zoomed/);
  });
});

test.describe('museum concept (simulated host)', () => {
  test('a short, foldable introduction leads into MORPH', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/museum.html');
    await expect(page.getByRole('heading', { level: 1, name: 'L’Atelier des Objets Vivants' })).toBeVisible();
    await expect(page.locator('#atelier')).toContainText('Deux objets. Deux univers. Une seule intelligence.');
    const toggle = page.locator('#atelier-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#atelier-more')).toBeHidden();
    await page.reload();
    await expect(page.locator('#atelier-more')).toBeHidden();
    await page.locator('#atelier-toggle').click();
    await expect(page.locator('#atelier-more')).toBeVisible();
    await page.locator('#atelier-enter').click();
    await expect(page.locator('#morph-title')).toBeFocused();
  });

  test('the visit has a way back and a next object', async ({ page, consoleErrors }) => {
    void consoleErrors;
    await page.goto('/museum.html');
    const top = page.getByRole('navigation', { name: 'Navigation de la visite' });
    await expect(top.getByRole('link', { name: /Retour au musée/ })).toHaveAttribute('href', '/museum.html');
    await expect(top).toContainText('L’Atelier des Objets Vivants');
    const end = page.getByRole('navigation', { name: 'Suite de la visite' });
    await expect(end.getByRole('link', { name: /Retour au musée/ })).toBeVisible();
    await end.getByRole('link', { name: /Objet suivant/ }).click();
    await expect(page).toHaveURL(/objet=velo/);
    await expect(experience(page)).toHaveAttribute('data-experience', 'performance');
    await expect(page.locator('#morph-title')).toBeFocused();
  });
});
