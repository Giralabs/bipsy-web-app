// /sitemap-negocios.xml: una <url> por cada negocio que se puede encontrar en
// Bipsy, con su portada como imagen.
//
// Sale de la misma búsqueda pública que usa Buscar (GET /businesses sin
// filtros), que solo devuelve los negocios publicados. Así no hace falta nada
// nuevo en el backend: un negocio que se publica entra en la próxima lectura
// del sitemap, y uno que deja de estar visible sale.
//
// sitemap.xml es el índice que apunta a este y a sitemap-paginas.xml (las fijas).

import { SITE_URL } from '../src/app/core/site-url';
import type { BusinessResponse } from '../src/app/models/bipsy.models';
import { absoluteOnly, businessCanonicalPath } from '../src/app/pages/business-detail/business-seo-core';

export const config = { runtime: 'edge' };

const API = 'https://api.bipsy.es';
const PAGE_SIZE = 100;
/** 5.000 negocios. Cuando haya más, toca partir el sitemap. */
const MAX_PAGES = 50;

interface Page {
  content: BusinessResponse[];
  last: boolean;
}

function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function allBusinesses(): Promise<BusinessResponse[] | null> {
  const found: BusinessResponse[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    // The search keeps its own order; a business seen twice across pages is
    // dropped below.
    const response = await fetch(`${API}/businesses?page=${page}&size=${PAGE_SIZE}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (!response?.ok) return page === 0 ? null : found;
    const body = (await response.json()) as Page;
    found.push(...body.content);
    if (body.last || body.content.length === 0) break;
  }
  return found;
}

export default async function handler(): Promise<Response> {
  const businesses = await allBusinesses();
  // Sin respuesta de la API, mejor un error que un sitemap vacío: Google
  // entendería que las fichas ya no existen.
  if (!businesses) {
    return new Response('API no disponible', { status: 503, headers: { 'retry-after': '300', 'cache-control': 'no-store' } });
  }

  const seen = new Set<number>();
  const urls = businesses
    .filter(business => !seen.has(business.id) && seen.add(business.id))
    .map(business => {
      const image = absoluteOnly(business.coverImageUrl) ?? absoluteOnly(business.profileImageUrl);
      return [
        '  <url>',
        `    <loc>${xml(`${SITE_URL}${businessCanonicalPath(business)}`)}</loc>`,
        image ? `    <image:image><image:loc>${xml(image)}</image:loc></image:image>` : '',
        '  </url>',
      ].filter(Boolean).join('\n');
    });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
