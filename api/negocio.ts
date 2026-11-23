// La ficha de un negocio (/negocio/{nombre}-{id}) con su SEO ya en el HTML.
//
// La web es una SPA: el index.html es el mismo para todas las páginas y el
// título, la descripción y la foto de cada negocio los pone Angular al cargar.
// Google acaba viéndolos (ejecuta JavaScript, aunque tarde), pero WhatsApp,
// Instagram, Facebook o Telegram no: al compartir una ficha enseñaban el título
// genérico de Bipsy y su logo. Aquí se sirve ese mismo index.html con lo del
// negocio puesto: <title>, description, Open Graph, Twitter, canonical y los
// datos estructurados (LocalBusiness + migas). Angular arranca igual encima.
//
// Las reglas del texto son las de la propia página (business-seo-core.ts), así
// que la función y la web dicen siempre lo mismo.
//
// Si la API no contesta a tiempo se sirve el index.html tal cual: la ficha
// funciona como siempre y solo se pierde la vista previa de esa visita.
//
// vercel.json manda aquí /negocio/:slug (no /negocio/:slug/reservar, que es
// del flujo de reserva y no se indexa).

import { SITE_URL } from '../src/app/core/site-url';
import type { BusinessResponse, ScheduleDayResponse, ServiceResponse } from '../src/app/models/bipsy.models';
import { absoluteOnly, businessCanonicalPath, businessSeoData } from '../src/app/pages/business-detail/business-seo-core';

export const config = { runtime: 'edge' };

const API = 'https://api.bipsy.es';
/** Lo que se espera a la API antes de servir la página sin SEO. */
const API_TIMEOUT_MS = 2500;

/** Las etiquetas del index.html que cambian con el negocio (y que se guardan aparte, ver abajo). */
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

const attrOf = (key: string) => (key.startsWith('og:') ? 'property' : 'name');

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function unescapeAttr(value: string): string {
  return value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/** JSON dentro de <script>: un «</script>» en un nombre no puede cerrar el bloque. */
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

function readTitle(html: string): string | null {
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  return title == null ? null : unescapeAttr(title.trim());
}

/** El HTML de la página con estas etiquetas cambiadas; `null` la quita. */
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

async function getJson<T>(path: string): Promise<{ status: number; body: T | null }> {
  try {
    const response = await fetch(`${API}${path}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    return { status: response.status, body: response.ok ? ((await response.json()) as T) : null };
  } catch {
    return { status: 0, body: null };
  }
}

/** El index.html de este mismo despliegue (en una preview, con las cookies de quien mira). */
async function loadShell(request: Request): Promise<string | null> {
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

function html(body: string, status: number, cache: string): Response {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': cache,
    },
  });
}

/** Cinco minutos en la CDN, y mientras se renueva se sirve la de antes. */
const CACHE_OK = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';
const CACHE_SHORT = 'public, max-age=0, s-maxage=30';

export default async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  // Por la reescritura llega como ?slug=…; la ruta, por si se llama directa.
  const slug = url.searchParams.get('slug') ?? decodeURIComponent(url.pathname.split('/')[2] ?? '');
  const id = slug.match(/(\d+)$/)?.[1];

  const [shell, business, services, schedule] = await Promise.all([
    loadShell(request),
    id ? getJson<BusinessResponse>(`/businesses/${id}`) : Promise.resolve({ status: 404, body: null }),
    id ? getJson<ServiceResponse[]>(`/businesses/${id}/services`) : Promise.resolve({ status: 0, body: null }),
    id ? getJson<ScheduleDayResponse[]>(`/businesses/${id}/schedule`) : Promise.resolve({ status: 0, body: null }),
  ]);

  if (!shell) {
    return new Response('Bipsy no está disponible ahora mismo. Vuelve a intentarlo en un momento.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '10', 'cache-control': 'no-store' },
    });
  }

  // No existe: la SPA pinta su «no encontrado», pero Google tiene que ver un 404.
  if (business.status === 404 || business.status === 400) return html(shell, 404, CACHE_SHORT);
  // La API no ha contestado: la página de siempre, sin SEO esta vez.
  if (!business.body) return html(shell, 200, CACHE_SHORT);

  // Un nombre viejo, o solo el id: a la dirección buena, que es la que se indexa.
  const canonicalPath = businessCanonicalPath(business.body);
  if (slug !== canonicalPath.slice('/negocio/'.length)) {
    const target = new URL(canonicalPath, url.origin);
    url.searchParams.forEach((value, key) => key !== 'slug' && target.searchParams.append(key, value));
    return new Response(null, { status: 301, headers: { location: target.toString(), 'cache-control': CACHE_OK } });
  }

  const seo = businessSeoData(
    { business: business.body, services: services.body ?? [], schedule: schedule.body ?? [] },
    absoluteOnly,
  );
  const pageUrl = `${SITE_URL}${seo.path}`;

  // Lo de Bipsy que esta página tapa, para que la web lo recupere al navegar
  // a otra página sin recargar (PageMetaService lo lee de aquí).
  const siteDefaults = {
    title: readTitle(shell),
    tags: Object.fromEntries(TAGS.map(key => [key, readTag(shell, key)])),
  };

  let page = shell.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(seo.fullTitle)}</title>`);
  page = withTags(page, {
    description: seo.description,
    'og:title': seo.fullTitle,
    'og:description': seo.description,
    'og:url': pageUrl,
    'twitter:title': seo.fullTitle,
    'twitter:description': seo.description,
    ...(seo.image
      ? {
          'og:image': seo.image,
          'og:image:alt': business.body.name,
          // Las medidas y el tipo del index.html son los de og-image.jpg, no los de esta foto.
          'og:image:type': null,
          'og:image:width': null,
          'og:image:height': null,
        }
      : {}),
  });
  page = withCanonical(page, pageUrl);

  const blocks = [
    `<script type="application/json" id="site-defaults">${scriptJson(siteDefaults)}</script>`,
    ...seo.jsonLd.map(block => `<script type="application/ld+json" data-page-jsonld>${scriptJson(block)}</script>`),
  ];
  page = page.replace(/<\/head>/i, `  ${blocks.join('\n  ')}\n</head>`);

  return html(page, 200, CACHE_OK);
}
