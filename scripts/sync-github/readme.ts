/**
 * Markdown distant → HTML assaini.
 *
 * Le Markdown d'un dépôt est une donnée non fiable. Il est converti par `marked`, puis
 * `sanitize-html` ne laisse passer qu'une liste blanche stricte : c'est cette seconde étape
 * qui fait office de frontière de sécurité. Tout HTML brut présent dans le Markdown subit le
 * même filtre (les balises hors liste disparaissent, le contenu des `<script>`/`<style>` aussi).
 */
import { Marked, type Tokens } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { EXCERPT_MAX, LIMITS } from './config';

export interface RenderContext {
  /** `https://github.com/<owner>/<repo>` */
  repoUrl: string;
  branch: string;
  /** Chemin du fichier Markdown dans le dépôt, pour résoudre les liens relatifs. */
  filePath: string;
}

export interface RenderedMarkdown {
  html: string;
  excerpt: string | null;
  truncated: boolean;
}

const LINK_REL = 'noopener noreferrer nofollow';

const markdown = new Marked({
  gfm: true,
  async: false,
  renderer: {
    // Images et badges : supprimés dès le rendu.
    image() {
      return '';
    },
    // Un lien qui ne contenait qu'une image (badge) ne laisse rien derrière lui.
    link(token: Tokens.Link) {
      const inner = this.parser.parseInline(token.tokens);
      return inner.trim() === '' ? '' : false;
    },
  },
});

const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

const encodeSegments = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/** Lien relatif → URL `blob` du dépôt sur github.com. Les liens absolus sont laissés au filtre de schémas. */
function resolveHref(href: string, context: RenderContext): string {
  // Caractères de contrôle et espaces : retirés avant toute analyse (`java\tscript:`).
   
  const cleaned = href.replace(/[\u0000- \u007f]/g, '');
  if (cleaned === '' || HAS_SCHEME.test(cleaned) || cleaned.startsWith('//')) return cleaned;
  const base = `${context.repoUrl}/blob/${encodeSegments(context.branch)}/${encodeSegments(context.filePath)}`;
  try {
    const resolved = new URL(cleaned, base);
    // La résolution ne peut pas quitter github.com ; garde-fou explicite malgré tout.
    return resolved.origin === 'https://github.com' ? resolved.toString() : '';
  } catch {
    return '';
  }
}

function sanitize(html: string, context: RenderContext): string {
  const clean = sanitizeHtml(html, {
    allowedTags: [
      'h3', 'h4', 'h5', 'p', 'br', 'hr', 'ul', 'ol', 'li', 'pre', 'code', 'blockquote',
      'em', 'strong', 'del', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    ],
    allowedAttributes: {
      a: ['href', 'rel'],
      code: ['class'],
      th: [{ name: 'align', values: ['left', 'center', 'right'] }],
      td: [{ name: 'align', values: ['left', 'center', 'right'] }],
    },
    allowedClasses: { code: ['language-*'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    allowedStyles: {},
    disallowedTagsMode: 'discard',
    // Le contenu de ces balises est supprimé avec elles (pas seulement la balise).
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'svg', 'math', 'template', 'object', 'embed', 'title', 'head'],
    enforceHtmlBoundary: false,
    transformTags: {
      // Le README s'insère sous le h2 de la page : ses titres démarrent à h3.
      h1: 'h3',
      h2: 'h3',
      h3: 'h4',
      h4: 'h5',
      h5: 'h5',
      h6: 'h5',
      b: 'strong',
      i: 'em',
      s: 'del',
      a: (_tagName, attribs) => {
        const href = typeof attribs.href === 'string' ? resolveHref(attribs.href, context) : '';
        const next: Record<string, string> = href === '' ? { rel: LINK_REL } : { href, rel: LINK_REL };
        return { tagName: 'a', attribs: next };
      },
    },
  });

  // Nettoyage des coquilles vides laissées par la suppression des images et badges.
  // Opère sur une sortie déjà assainie et bien formée : aucun impact sur la sécurité.
  let out = clean;
  let previous: string;
  do {
    previous = out;
    out = out
      .replace(/<a\b[^>]*>\s*<\/a>/g, '')
      .replace(/<(p|h3|h4|h5|li|blockquote|strong|em|del)>(?:\s|<br \/>)*<\/\1>/g, '');
  } while (out !== previous);
  // Un lien sans destination valide n'a plus de raison d'être un lien.
  out = out.replace(/<a rel="[^"]*">([\s\S]*?)<\/a>/g, '$1');
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', amp: '&' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-z]+);/g, (whole, body: string) => {
    if (body.startsWith('#')) {
      const code = body[1] === 'x' ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[body] ?? whole;
  });
}

/** HTML quelconque → texte brut sur une ligne. */
function toPlainText(html: string): string {
  const stripped = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return decodeEntities(stripped).replace(/\s+/g, ' ').trim();
}

export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Premier vrai paragraphe (de premier niveau, non vide une fois les images retirées), en texte brut. */
function extractExcerpt(tokens: readonly Tokens.Generic[]): string | null {
  for (const token of tokens) {
    if (token.type !== 'paragraph') continue;
    const text = toPlainText(markdown.parser([token as Tokens.Paragraph]));
    if (/[\p{L}\p{N}]/u.test(text)) return truncateText(text, EXCERPT_MAX);
  }
  return null;
}

/** Convertit un Markdown distant en HTML assaini, avec extrait en texte brut. */
export function renderMarkdown(source: string, context: RenderContext): RenderedMarkdown {
  let text = source.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  let truncated = false;
  if (text.length > LIMITS.readmeSourceChars) {
    const cut = text.slice(0, LIMITS.readmeSourceChars);
    const lastBreak = cut.lastIndexOf('\n');
    text = lastBreak > 0 ? cut.slice(0, lastBreak) : cut;
    truncated = true;
  }

  const tokens = markdown.lexer(text);
  const excerpt = extractExcerpt(tokens);
  const html = sanitize(markdown.parser(tokens), context);
  return { html, excerpt, truncated };
}
