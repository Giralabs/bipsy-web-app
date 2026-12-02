// Serving the SPA's index.html with a page's own SEO already in the head.
//
// Shared by api/negocio.ts (each business page) and middleware.ts (the home,
// Buscar, Descargar and the legal pages). Crawlers and link previews that do
// not run JavaScript read this HTML; Angular boots on top of it as usual and
// PageMetaService takes over from there.
//
// Not under api/: Vercel would try to make it a function of its own.

import { SITE_URL } from '../src/app/core/site-url';

/** The head tags a page changes (and that are set aside as the site's defaults). */
const TAGS = [
  'description',
  'og:type',
  'og:title',
  'og:description',
  'og:image',
  'og:image:type',
  'og:image:width',
  'og:image:height',
  'og:image:alt',
  'twitter:title',
  'twitter:description',
] as const;

type Tag = (typeof TAGS)[number] | 'og:url';

export interface ShellSeo {
  title: string;
  description: string;
  /** `/buscar`, `/negocio/luna-3`: canonical and og:url are built on SITE_URL. */
  path: string;
  /** Absolute URL of the preview image; left out, the site's own og-image stays. */
  image?: string;
  imageAlt?: string;
  jsonLd?: object[];
}

const attrOf = (key: string) => (key.startsWith('og:') ? 'property' : 'name');

export function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function unescapeAttr(value: string): string {
  return value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/** JSON inside <script>: a «</script>» in a name cannot close the block. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function tagPattern(key: string): RegExp {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`<meta\\s[^>]*(?:name|property)="${escaped}"[^>]*>`, 'i');
}

function readTag(html: string, key: string): string | null {
  const tag = html.match(tagPattern(key))?.[0];
  const content = tag?.match(/content="([^"]*)"/i)?.[1];
  return content == null ? null : unescapeAttr(content);
}

export function readTitle(html: string): string | null {
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  return title == null ? null : unescapeAttr(title.trim());
}

/** The HTML with these tags changed; `null` removes one. */
function withTags(html: string, tags: Partial<Record<Tag, string | null>>): string {
  let out = html;
  for (const [key, value] of Object.entries(tags)) {
    const pattern = tagPattern(key);
    const tag = value == null ? '' : `<meta ${attrOf(key)}="${key}" content="${escapeAttr(value)}">`;
    if (pattern.test(out)) {
      out = out.replace(pattern, tag);
    } else if (tag) {
      out = out.replace(/<\/head>/i, `  ${tag}\n</head>`);
    }
  }
  return out;
}

function withCanonical(html: string, url: string): string {
  const link = `<link rel="canonical" href="${escapeAttr(url)}">`;
  const pattern = /<link\s[^>]*rel="canonical"[^>]*>/i;
  return pattern.test(html) ? html.replace(pattern, link) : html.replace(/<\/head>/i, `  ${link}\n</head>`);
}

/**
 * The index.html of this same deployment (on a preview, with the viewer's
 * cookies, so Vercel's protection lets it through). `/index.html` is a static
 * file and is not matched by the middleware or the rewrites, so this does not
 * loop.
 */
export async function loadShell(request: Request): Promise<string | null> {
  try {
    const cookie = request.headers.get('cookie');
    const response = await fetch(new URL('/index.html', request.url), {
      headers: cookie ? { cookie } : {},
    });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

/** The shell with [seo] in its head. */
export function withSeo(shell: string, seo: ShellSeo): string {
  const pageUrl = `${SITE_URL}${seo.path}`;

  // What this page covers of Bipsy's own head, for the app to restore when it
  // navigates elsewhere without a reload (PageMetaService reads it).
  const siteDefaults = {
    title: readTitle(shell),
    tags: Object.fromEntries(TAGS.map((key) => [key, readTag(shell, key)])),
  };

  let page = shell.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(seo.title)}</title>`);
  page = withTags(page, {
    description: seo.description,
    'og:title': seo.title,
    'og:description': seo.description,
    'og:url': pageUrl,
    'twitter:title': seo.title,
    'twitter:description': seo.description,
    ...(seo.image
      ? {
          'og:image': seo.image,
          'og:image:alt': seo.imageAlt ?? seo.title,
          // The size and type in index.html describe og-image.jpg, not this one.
          'og:image:type': null,
          'og:image:width': null,
          'og:image:height': null,
        }
      : {}),
  });
  page = withCanonical(page, pageUrl);

  const blocks = [
    `<script type="application/json" id="site-defaults">${scriptJson(siteDefaults)}</script>`,
    ...(seo.jsonLd ?? []).map((block) => `<script type="application/ld+json" data-page-jsonld>${scriptJson(block)}</script>`),
  ];
  return page.replace(/<\/head>/i, `  ${blocks.join('\n  ')}\n</head>`);
}

export function htmlResponse(body: string, status: number, cache: string): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache },
  });
}

/** The page could not be built: Bipsy is down for a moment, not a broken page. */
export function unavailable(): Response {
  return new Response('Bipsy no está disponible ahora mismo. Vuelve a intentarlo en un momento.', {
    status: 503,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '10', 'cache-control': 'no-store' },
  });
}
