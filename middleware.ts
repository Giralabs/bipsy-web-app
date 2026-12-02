// The fixed public pages of bipsy.es with their own SEO in the HTML.
//
// bipsy.es is a single-page app: every address used to get the very same
// index.html, with the home's title and a canonical pointing at the home. A
// crawler that does not run JavaScript, and Google before it renders, read
// /buscar or a legal page as a copy of the home. This serves the same
// index.html with each page's title, description, canonical, Open Graph and,
// on the home, its structured data (server/seo-shell.ts). Angular boots on top
// of it as usual.
//
// A routing middleware and not a rewrite to a function because it is the
// only thing Vercel runs before its static files: «/» is index.html on disk,
// and a rewrite never reaches it.
//
// The texts are the app's own (site-seo.ts, download-seo.ts, the legal
// documents), so both always say the same. Business pages: api/negocio.ts.

import { HOME_SEO, SEARCH_SEO } from './src/app/core/seo/site-seo';
import { homeJsonLd } from './src/app/core/seo/home-json-ld';
import { downloadSeo } from './src/app/pages/download/download-seo';
import { LEGAL_DOCUMENTS } from './src/app/pages/legal/legal.content';
import { htmlResponse, loadShell, readTitle, unavailable, withSeo, type ShellSeo } from './server/seo-shell';

export const config = {
  matcher: ['/', '/buscar', '/descargar', '/descargar/negocio', '/legal/:slug'],
};

/** An hour at the CDN: these change with a deploy, and a deploy starts a fresh cache. */
const CACHE = 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';

/** Same as PageMetaService: «{title} | Bipsy» unless the page brings its full title. */
const titled = (title: string) => `${title} | Bipsy`;

function seoFor(path: string, shell: string): ShellSeo | null {
  switch (path) {
    case '/':
      return {
        title: readTitle(shell) ?? 'Bipsy',
        description: HOME_SEO.description ?? '',
        path: '/',
        jsonLd: homeJsonLd(),
      };
    case '/buscar':
      return { title: SEARCH_SEO.fullTitle ?? titled('Buscar'), description: SEARCH_SEO.description ?? '', path: '/buscar' };
    case '/descargar':
    case '/descargar/negocio': {
      const seo = downloadSeo(path === '/descargar' ? 'customer' : 'business');
      return {
        title: seo.fullTitle ?? titled(seo.title ?? 'Descargar'),
        description: seo.description ?? '',
        path,
      };
    }
  }
  const legal = path.match(/^\/legal\/([a-z-]+)$/)?.[1];
  const doc = legal ? LEGAL_DOCUMENTS[legal] : undefined;
  if (doc) {
    return { title: titled(doc.title), description: `${doc.subtitle}.`, path: `/legal/${doc.slug}` };
  }
  return null;
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  // Only page loads: anything else goes on untouched.
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/';

  const shell = await loadShell(request);
  if (!shell) return unavailable();

  const seo = seoFor(path, shell);
  // An unknown legal page: the app shows its «not found», as before.
  if (!seo) return undefined;

  return htmlResponse(withSeo(shell, seo), 200, CACHE);
}
