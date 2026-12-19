import { expect, test, type Page } from '@playwright/test';

/** Attend l'hydratation de l'île Preact qui contient l'élément (les démos s'hydratent à l'entrée à l'écran). */
const hydrated = async (page: Page, selector: string) => {
  await page.locator(selector).scrollIntoViewIfNeeded();
  await page.locator('astro-island:not([ssr])', { has: page.locator(selector) }).waitFor({ state: 'attached' });
};

const consoleErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

test('accueil : identité, statut et accès directs visibles sans défiler', async ({ page }) => {
  const errors = consoleErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Clément');
  await expect(page.locator('.hero__role')).toContainText('Développeur Full Stack');
  await expect(page.locator('.hero__status')).toBeInViewport();
  await expect(page.locator('.hero__cta .btn--primary')).toBeInViewport();
  await expect(page.locator('.hero').getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', /github\.com\/ClemNTTS/);
  await expect(page.locator('.hero').getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', /linkedin\.com\/in\//);
  await expect(page.locator('#experience')).toContainText('moins d’une heure');
  expect(errors).toEqual([]);
});

for (const width of [360, 390, 768, 1280, 1440, 1920]) {
  test(`pas de débordement horizontal à ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', '/en/', '/projects/', '/projects/mailpilot/']) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} à ${width}px`).toBeLessThanOrEqual(1);
    }
  });
}

test('changement de langue en conservant la page', async ({ page }) => {
  await page.goto('/projects/memstack/');
  await page.locator('header .lang').click();
  await expect(page).toHaveURL(/\/en\/projects\/memstack\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveAttribute('href', /\/projects\/memstack\/$/);
  await page.locator('header .lang').click();
  await expect(page).toHaveURL(/\/projects\/memstack\/$/);
});

test('catalogue : filtres, URL partageable, état vide et réinitialisation', async ({ page }) => {
  await page.goto('/projects/');
  const rows = page.locator('.row:visible');
  const total = await rows.count();
  expect(total).toBeGreaterThan(2);
  await page.getByRole('searchbox').fill('mailpilot');
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/q=mailpilot/);
  await page.getByRole('searchbox').fill('zzzz-introuvable');
  await expect(page.locator('[data-empty]')).toBeVisible();
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(rows).toHaveCount(total);
  await page.goto('/projects/?tech=FastAPI');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('MailPilot');
});

test('fiche projet : ouverture depuis le catalogue, retour navigateur, clavier', async ({ page }) => {
  await page.goto('/projects/');
  await page.locator('.row__link', { hasText: 'MemStack' }).click();
  await expect(page).toHaveURL(/\/projects\/memstack\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('MemStack');
  await expect(page.getByRole('link', { name: /Voir sur GitHub/ })).toHaveAttribute('href', 'https://github.com/ClemNTTS/MemStack');
  await page.keyboard.press('ArrowRight');
  await expect(page).not.toHaveURL(/memstack/);
  await page.goBack();
  await expect(page).toHaveURL(/\/projects\/memstack\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/projects\/$/);
});

test('démos : carte de révision et scénario MailPilot', async ({ page }) => {
  await page.goto('/projects/memstack/');
  await hydrated(page, '.srs');
  await page.getByRole('button', { name: 'Retourner la carte', exact: true }).click();
  await page.getByRole('button', { name: 'Oui' }).click();
  await expect(page.locator('.srs__controls')).toContainText('Prochaine révision : dans 4 jours');

  await page.goto('/projects/mailpilot/');
  await hydrated(page, '.mail');
  const next = page.locator('.mail__bar .btn');
  for (let i = 0; i < 5; i++) await next.click();
  await expect(page.locator('.mail__audit')).toContainText('modulo 97 = 1');
  await next.click();
  await next.click();
  await expect(page.locator('.mail__status')).toHaveText('Validé');
});

test('démo SQL : exécution réelle et erreur lisible', async ({ page }) => {
  await page.goto('/');
  const demo = page.locator('.ttd');
  await hydrated(page, '.ttd');
  await demo.getByRole('button', { name: 'Quelles factures sont en retard ?' }).click();
  await expect(demo.locator('tbody tr')).toHaveCount(2);
  await demo.locator('textarea').fill('SELECT nope FROM factures');
  await demo.getByRole('button', { name: /Exécuter/ }).click();
  await expect(demo.locator('.ttd__error')).toContainText('Colonne inconnue');
});

test('copie de l’adresse e-mail avec confirmation', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#contact');
  const copy = page.locator('[data-copy]');
  await copy.click();
  await expect(copy).toContainText('Adresse copiée');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('clement.nutt@gmail.com');
  await expect(page.locator('.contact__address')).toHaveAttribute('href', 'mailto:clement.nutt@gmail.com');
});

test('palette de commandes : ouverture clavier, recherche, navigation', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox');
  await expect(input).toBeFocused();
  await input.fill('mailpilot');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projects\/mailpilot\/$/);
});

test('page 404 et accès direct aux URL', async ({ page }) => {
  const res = await page.goto('/cette-page-n-existe-pas/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('nulle part');
  await expect(page.getByRole('link', { name: 'Retour à l’accueil' })).toBeVisible();
  expect((await page.goto('/en/projects/elden-chill/'))?.status()).toBe(200);
});

test('animations réduites : contenu visible, pas de boucle d’animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#about').scrollIntoViewIfNeeded();
  await expect(page.locator('#about h2')).toBeVisible();
  const opacity = await page.locator('#contact h2').evaluate((el) => getComputedStyle(el).opacity);
  expect(opacity).toBe('1');
});

test('sans JavaScript : contenu essentiel et liens présents', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Clément');
  await expect(page.locator('#work h3').first()).toBeVisible();
  await expect(page.locator('.contact__address')).toBeVisible();
  await expect(page.locator('.hero__fallback')).toBeVisible();
  await page.goto('/projects/');
  expect(await page.locator('.row').count()).toBeGreaterThan(2);
  await context.close();
});

test('SEO : canonical, hreflang, données structurées, sitemap', async ({ page, request }) => {
  await page.goto('/en/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://clem-hub.fr/en/');
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', 'https://clem-hub.fr/');
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!).mainEntity.name).toBe('Clément Nuttens');
  expect((await request.get('/sitemap-index.xml')).ok()).toBe(true);
  expect((await request.get('/robots.txt')).ok()).toBe(true);
  expect((await request.get('/og/default.png')).ok()).toBe(true);
});
