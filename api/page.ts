// Buscar, Descargar and the legal pages of bipsy.es with their own SEO in the HTML.
//
// bipsy.es is a single-page app: every address gets the same index.html. A
// crawler that does not run JavaScript read /buscar or a legal page with the
// home's title. vercel.json rewrites these addresses here, and this serves
// that index.html with each page's title, description, canonical and Open
// Graph (server/seo-shell.ts). Angular boots on top of it as usual.
//
// A function, like api/negocio.ts, and not a routing middleware: the
// middleware failed on Vercel (MIDDLEWARE_INVOCATION_FAILED, 2/12/2026) and
// took the home down with it. The home itself stays the static index.html,
// whose title and description are already its own; the app sets its
// canonical and structured data.
//
// The texts are the app's own (site-seo.ts, download-seo.ts, the legal
// documents), so both always say the same.

import { SEARCH_SEO } from '../src/app/core/seo/site-seo';
import { downloadSeo } from '../src/app/pages/download/download-seo';
import { LEGAL_DOCUMENTS } from '../src/app/pages/legal/legal.content';
import { htmlResponse, loadShell, unavailable, withSeo, type ShellSeo } from '../server/seo-shell';

export const config = { runtime: 'edge' };

/** An hour at the CDN: these change with a deploy, and a deploy starts a fresh cache. */
const CACHE = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';
const CACHE_SHORT = 'public, max-age=0, s-maxage=60';

/** Same as PageMetaService: «{title} | Bipsy» unless the page brings its full title. */
const titled = (title: string) => `${title} | Bipsy`;

function seoFor(path: string): ShellSeo | null {
  switch (path) {
    case '/buscar':
      return { title: SEARCH_SEO.fullTitle ?? titled('Buscar'), description: SEARCH_SEO.description ?? '', path };
    case '/descargar':
    case '/descargar/negocio': {
      const seo = downloadSeo(path === '/descargar' ? 'customer' : 'business');
      return { title: seo.fullTitle ?? titled(seo.title ?? 'Descargar'), description: seo.description ?? '', path };
    }
  }
  const slug = path.match(/^\/legal\/([a-z-]+)$/)?.[1];
  const doc = slug ? LEGAL_DOCUMENTS[slug] : undefined;
  return doc ? { title: titled(doc.title), description: `${doc.subtitle}.`, path: `/legal/${doc.slug}` } : null;
}

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  // The rewrite passes the address as ?path=…
  const path = (url.searchParams.get('path') ?? url.pathname).replace(/\/+$/, '') || '/';

  const shell = await loadShell(request);
  if (!shell) return unavailable();

  try {
    const seo = seoFor(path);
    // An unknown legal page: the plain app, which shows its «not found».
    if (!seo) return htmlResponse(shell, 200, CACHE_SHORT);
    return htmlResponse(withSeo(shell, seo), 200, CACHE);
  } catch {
    // Whatever went wrong with the SEO, the page itself must still open.
    return htmlResponse(shell, 200, CACHE_SHORT);
  }
}
