import { describe, expect, it } from 'vitest';
import { getActiveStatus, status, type ProfessionalStatus } from '../../src/config/site';
import { alternateHref, href, stripLocale } from '../../src/i18n';
import { ui } from '../../src/i18n/ui';
import { MODES, SHAPES, staticPaths } from '../../src/lib/curves/shapes';

const base: ProfessionalStatus = { ...status!, expiresAt: '2027-07-12' };

describe('statut professionnel', () => {
  it('est affiché avant la date d’expiration', () => {
    expect(getActiveStatus(new Date('2027-07-12T12:00:00Z'), base)).toBe(base);
  });
  it('est masqué après expiration, sans rien inventer à la place', () => {
    expect(getActiveStatus(new Date('2027-07-13T00:00:01Z'), base)).toBeNull();
  });
  it('reste affiché sans date d’expiration', () => {
    expect(getActiveStatus(new Date('2040-01-01'), { ...base, expiresAt: undefined })).not.toBeNull();
  });
  it('gère un statut absent ou une date invalide', () => {
    expect(getActiveStatus(new Date(), null)).toBeNull();
    expect(getActiveStatus(new Date(), { ...base, expiresAt: 'bientôt' })).toBeNull();
  });
});

describe('i18n', () => {
  it('construit les chemins localisés', () => {
    expect(href('fr', '/projects/')).toBe('/projects/');
    expect(href('en', '/projects/')).toBe('/en/projects/');
    expect(href('en')).toBe('/en/');
  });
  it('retrouve la route logique', () => {
    expect(stripLocale('/en/projects/memstack/')).toEqual({ lang: 'en', route: '/projects/memstack/' });
    expect(stripLocale('/en')).toEqual({ lang: 'en', route: '/' });
    expect(stripLocale('/enquete/')).toEqual({ lang: 'fr', route: '/enquete/' });
    expect(stripLocale('/clem-hub/en/', '/clem-hub')).toEqual({ lang: 'en', route: '/' });
  });
  it('conserve la page lors du changement de langue', () => {
    expect(alternateHref('/projects/mailpilot/', 'en')).toBe('/en/projects/mailpilot/');
    expect(alternateHref('/en/projects/mailpilot/', 'fr')).toBe('/projects/mailpilot/');
  });
  it('a les mêmes clés en français et en anglais', () => {
    const keys = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(ui.en).sort()).toEqual(keys(ui.fr).sort());
  });
});

describe('courbes', () => {
  it('chaque mode produit des points finis', () => {
    const p = { x: 0, y: 0 };
    for (const mode of MODES)
      for (const u of [0, 0.5, 1])
        for (const s of [0, 0.3, 1]) {
          SHAPES[mode](u, s, 12.3, 1.6, p);
          expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        }
  });
  it('génère un chemin SVG par ligne', () => {
    const paths = staticPaths('ribbon', { width: 100, height: 50, lines: 4, segments: 10 });
    expect(paths).toHaveLength(4);
    expect(paths[0]).toMatch(/^M[\d.-]+ [\d.-]+(L[\d.-]+ [\d.-]+){10}$/);
  });
});
