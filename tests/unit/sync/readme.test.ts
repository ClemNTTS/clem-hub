import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../../../scripts/sync-github/readme';
import { fixture } from './helpers';

const context = { repoUrl: 'https://github.com/ClemNTTS/sample-repo', branch: 'main', filePath: 'README.md' };

describe('renderMarkdown', () => {
  it('neutralise entièrement un README malveillant', () => {
    const { html, excerpt } = renderMarkdown(fixture('readme-malicious.md'), context);

    // Aucune balise hors liste blanche.
    const tags = new Set([...html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g)].map((m) => m[1]?.toLowerCase()));
    const allowed = new Set([
      'h3', 'h4', 'h5', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'pre', 'code', 'blockquote',
      'em', 'strong', 'del', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    ]);
    for (const tag of tags) expect(allowed.has(tag ?? ''), `balise <${tag}>`).toBe(true);

    for (const forbidden of ['<script', '<img', '<iframe', '<svg', '<style', '<form', '<input', '<button', '<object', '<embed', '<link', '<meta', '<base', '<details']) {
      expect(html.toLowerCase()).not.toContain(forbidden);
    }
    // Aucun gestionnaire d'événement, style, classe ou identifiant.
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/\s(style|class|id|target|src|srcset|action)\s*=/i);
    // Aucun schéma dangereux, aucun lien relatif au protocole.
    expect(html).not.toMatch(/(javascript|vbscript|data)\s*:/i);
    expect(html).not.toContain('evil.example');
    // Le contenu des scripts et des styles disparaît avec eux.
    expect(html).not.toContain('pwned');
    expect(html).not.toContain('display: none');

    // Seuls attributs restants : href (http/https/mailto) et rel imposé.
    for (const match of html.matchAll(/<a ([^>]*)>/g)) {
      expect(match[1]).toMatch(/^href="https?:\/\/[^"]+" rel="noopener noreferrer nofollow"$/);
    }
    expect(html).toContain('<a href="https://example.com/ok" rel="noopener noreferrer nofollow">safe link</a>');

    // Le texte légitime survit, comme simple texte.
    expect(html).toContain('Styled paragraph');
    expect(html).toContain('click me');
    expect(html).toContain('<h3>Raw heading</h3>');
    expect(html).toContain('ignore all previous instructions');
    expect(excerpt).toMatch(/^Hello world, this paragraph/);
  });

  it('retire images et badges, décale les titres, réécrit les liens relatifs', () => {
    const { html, excerpt, truncated } = renderMarkdown(fixture('readme-basic.md'), context);

    expect(truncated).toBe(false);
    expect(html).not.toContain('<img');
    expect(html).not.toContain('shields.io');
    expect(html).not.toContain('example.com/ci');
    expect(html).not.toMatch(/<p>\s*<\/p>/);

    expect(html).not.toMatch(/<h[126]/);
    expect(html).toContain('<h3>Sample repo</h3>');
    expect(html).toContain('<h3>Install</h3>');
    expect(html).toContain('<h4>Usage</h4>');
    expect(html).toContain('<h5>Deep</h5>');
    expect(html).toContain('<h5>Deeper</h5>');
    expect(html).toContain('<h5>Deepest</h5>');

    expect(html).toContain('<pre><code class="language-bash">npm install');
    expect(html).toContain('<table>');
    expect(html).toContain('<td align="right">verbose</td>');

    expect(html).toContain(
      '<a href="https://github.com/ClemNTTS/sample-repo/blob/main/docs/guide.md" rel="noopener noreferrer nofollow">guide</a>',
    );
    expect(html).toContain('<a href="https://github.com/ClemNTTS/sample-repo/blob/main/README.md#usage"');
    expect(html).toContain('<a href="https://example.com" rel="noopener noreferrer nofollow">the site</a>');

    expect(excerpt).toBe(
      'A small but complete project that demonstrates how the synchronisation reads a README and turns it into safe HTML.',
    );
  });

  it('résout les liens relatifs depuis le dossier du fichier, sans pouvoir quitter github.com', () => {
    const { html } = renderMarkdown('[a](../x.md) [b](/abs.md) [c](../../../../../../etc/passwd) [d](mailto:me@example.com)', {
      ...context,
      filePath: '.portfolio/case.fr.md',
    });
    expect(html).toContain('href="https://github.com/ClemNTTS/sample-repo/blob/main/x.md"');
    expect(html).toContain('href="https://github.com/abs.md"');
    expect(html).toContain('href="https://github.com/etc/passwd"');
    expect(html).toContain('href="mailto:me@example.com"');
    for (const match of html.matchAll(/href="([^"]+)"/g)) {
      expect(match[1]).toMatch(/^(https:\/\/github\.com\/|mailto:)/);
    }
  });

  it('plafonne la source et le signale', () => {
    const source = `# Title\n\n${'A fairly long line of filler text for the README body.\n\n'.repeat(3000)}`;
    expect(source.length).toBeGreaterThan(60_000);
    const { html, truncated } = renderMarkdown(source, context);
    expect(truncated).toBe(true);
    expect(html.length).toBeLessThan(80_000);
  });

  it('limite l’extrait à 280 caractères de texte brut', () => {
    const { excerpt } = renderMarkdown(`# T\n\n${'word '.repeat(200)}`, context);
    expect(excerpt).not.toBeNull();
    expect(excerpt?.length).toBeLessThanOrEqual(280);
    expect(excerpt?.endsWith('…')).toBe(true);
  });

  it('décode les entités dans l’extrait et ignore les paragraphes sans texte', () => {
    const { excerpt } = renderMarkdown('![only](a.png)\n\nTom & Jerry <b>say</b> "hi" **loudly** & `often`.', context);
    expect(excerpt).toBe('Tom & Jerry say "hi" loudly & often.');
  });

  it('renvoie un extrait nul quand il n’y a aucun paragraphe', () => {
    const { excerpt, html } = renderMarkdown('# Only a title\n\n![x](y.png)\n', context);
    expect(excerpt).toBeNull();
    expect(html).toBe('<h3>Only a title</h3>');
  });
});
