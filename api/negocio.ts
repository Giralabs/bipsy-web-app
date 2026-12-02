// La ficha de un negocio (/negocio/{nombre}-{id}) con su SEO ya en el HTML.
//
// La web es una SPA: el index.html es el mismo para todas las páginas y el
// título, la descripción y la foto de cada negocio los pone Angular al cargar.
// Google acaba viéndolos (ejecuta JavaScript, aunque tarde), pero WhatsApp,
// Instagram, Facebook o Telegram no: al compartir una ficha enseñaban el título
// genérico de Bipsy y su logo. Aquí se sirve ese mismo index.html con lo del
// negocio puesto (server/seo-shell.ts). Angular arranca igual encima.
//
// Las reglas del texto son las de la propia página (business-seo-core.ts), así
// que la función y la web dicen siempre lo mismo.
//
// Si la API no contesta a tiempo se sirve el index.html tal cual: la ficha
// funciona como siempre y solo se pierde la vista previa de esa visita.
//
// vercel.json manda aquí /negocio/:slug (no /negocio/:slug/reservar, que es
// del flujo de reserva y no se indexa).

import type { BusinessResponse, ScheduleDayResponse, ServiceResponse } from '../src/app/models/bipsy.models';
import { absoluteOnly, businessCanonicalPath, businessSeoData } from '../src/app/pages/business-detail/business-seo-core';
import { htmlResponse, loadShell, unavailable, withSeo } from '../server/seo-shell';

export const config = { runtime: 'edge' };

const API = 'https://api.bipsy.es';
/** Lo que se espera a la API antes de servir la página sin SEO. */
const API_TIMEOUT_MS = 2500;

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

  if (!shell) return unavailable();

  // No existe: la SPA pinta su «no encontrado», pero Google tiene que ver un 404.
  if (business.status === 404 || business.status === 400) return htmlResponse(shell, 404, CACHE_SHORT);
  // La API no ha contestado: la página de siempre, sin SEO esta vez.
  if (!business.body) return htmlResponse(shell, 200, CACHE_SHORT);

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

  return htmlResponse(
    withSeo(shell, {
      title: seo.fullTitle,
      description: seo.description,
      path: seo.path,
      image: seo.image,
      imageAlt: business.body.name,
      jsonLd: seo.jsonLd,
    }),
    200,
    CACHE_OK,
  );
}
