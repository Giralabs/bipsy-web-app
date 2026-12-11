/**
 * The public origin. Canonicals, og:url and structured data always point here,
 * never at a preview.
 *
 * On its own, with no Angular around it, because the edge function that
 * serves the business pages (`api/negocio.ts`) uses it too.
 */
export const SITE_URL = 'https://bipsy.es';
