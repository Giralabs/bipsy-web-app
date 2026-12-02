import { SITE_URL } from '../../core/site-url';
import {
  BusinessResponse,
  ScheduleDayResponse,
  ServiceResponse,
  primaryCategory,
} from '../../models/bipsy.models';
import { businessSocialLinks } from '../../models/business-social.models';
import { businessSlug } from '../../shared/slug';

/**
 * SEO of a business page: title, description, canonical and its JSON-LD
 * (`LocalBusiness` + `BreadcrumbList`).
 *
 * Plain functions with no Angular, because two places use them: the page
 * itself (`business-seo.ts`) and the edge function that serves `/negocio/…`
 * with all of this already in the HTML (`api/negocio.ts`), for crawlers and
 * link previews that do not run JavaScript. One source, so both always say
 * the same.
 *
 * **Nothing here is made up.** Every field comes from the API and is left out
 * when the API does not send it: no rating without real reviews, no hours
 * without a published schedule, no price on a service that has none. Google
 * penalises structured data that says more than the page does.
 */

/** What the page has loaded so far. Services and schedule arrive after the business. */
export interface BusinessSeoInput {
  business: BusinessResponse;
  services?: ServiceResponse[];
  schedule?: ScheduleDayResponse[];
}

/** Turns what the API sends as an image into an absolute URL, or nothing. */
export type ImageResolver = (raw?: string | null) => string | undefined;

/**
 * The most specific schema.org type for each category code
 * (`shared/category-icons.ts` has the full list). Codes without a fitting
 * type, or unknown to this build, stay `LocalBusiness`.
 */
const TYPE_BY_CATEGORY: Readonly<Record<string, string>> = {
  BARBER: 'HairSalon',
  BARBERSHOP: 'HairSalon',
  HAIRDRESSER: 'HairSalon',
  NAILS: 'NailSalon',
  ESTHETIC: 'BeautySalon',
  EYEBROWS: 'BeautySalon',
  MAKEUP: 'BeautySalon',
  LASER: 'BeautySalon',
  MASSAGE: 'HealthAndBeautyBusiness',
  TATTOO: 'TattooParlor',
  PHYSIO: 'Physiotherapy',
  DENTAL: 'Dentist',
};

const SCHEMA_DAYS: Readonly<Record<string, string>> = {
  MONDAY: 'https://schema.org/Monday',
  TUESDAY: 'https://schema.org/Tuesday',
  WEDNESDAY: 'https://schema.org/Wednesday',
  THURSDAY: 'https://schema.org/Thursday',
  FRIDAY: 'https://schema.org/Friday',
  SATURDAY: 'https://schema.org/Saturday',
  SUNDAY: 'https://schema.org/Sunday',
};

/** More than this and the block weighs more than it helps. */
const MAX_OFFERS = 50;

/** What Google shows of a title before cutting it with «…». */
const MAX_TITLE = 65;

/** And of a description. */
const MAX_DESCRIPTION = 160;

export function businessCanonicalPath(business: BusinessResponse): string {
  return `/negocio/${businessSlug(business)}`;
}

/** Only absolute http(s) URLs: a relative one means nothing to a crawler. */
export const absoluteOnly: ImageResolver = raw => {
  const value = raw?.trim();
  return value && /^https?:\/\//.test(value) ? value : undefined;
};

/** The town to name: the city, or the province when there is no city. */
function townOf(business: BusinessResponse): string {
  return (business.city ?? business.province ?? '').trim();
}

function includes(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

/** «Barbería Luna en Sevilla», without repeating the town if the name already says it. */
function nameAndTown(business: BusinessResponse): string {
  const town = townOf(business);
  if (!town || includes(business.name, town)) return business.name;
  return `${business.name} en ${town}`;
}

/** The category in lower case, unless the name already says it («Barbería Luna»). */
function categoryOf(business: BusinessResponse): string | null {
  const category = primaryCategory(business)?.name?.trim();
  if (!category || includes(business.name, category)) return null;
  return category.toLowerCase();
}

function hasRating(business: BusinessResponse): boolean {
  return (business.reviewCount ?? 0) > 0 && (business.averageRating ?? 0) > 0;
}

/** «4,8», one decimal and a comma, as it is written in Spain. */
function ratingText(business: BusinessResponse): string {
  return business.averageRating!.toFixed(1).replace('.', ',');
}

/** «15 €», «12,50 €». */
function euros(amount: number): string {
  return Number.isInteger(amount) ? `${amount} €` : `${amount.toFixed(2).replace('.', ',')} €`;
}

/**
 * The page title, the most complete that fits in a search result:
 *
 * «Barbería Luna, barbería en Sevilla ★ 4,8 | Reserva tu cita online en Bipsy»
 *
 * and shorter versions of it when the name is long: first the brand goes,
 * then the category, then the stars (only ever shown with real reviews).
 */
export function businessTitle(business: BusinessResponse): string {
  const town = townOf(business);
  const category = categoryOf(business);
  const heads = [
    category && town && !includes(business.name, town) ? `${business.name}, ${category} en ${town}` : null,
    nameAndTown(business),
    business.name,
  ].filter((head, i, all): head is string => !!head && all.indexOf(head) === i);
  const stars = hasRating(business) ? [` ★ ${ratingText(business)}`, ''] : [''];
  const tails = [' | Reserva tu cita online en Bipsy', ' | Reserva tu cita online'];

  for (const head of heads) {
    for (const star of stars) {
      for (const tail of tails) {
        const title = `${head}${star}${tail}`;
        if (title.length <= MAX_TITLE) return title;
      }
    }
  }
  return `${business.name} | Bipsy`;
}

/**
 * The meta description, built from what the business has:
 *
 * «Reserva en Barbería Luna, barbería en Sevilla, en un minuto y sin llamar.
 * ★ 4,8 de 5 con 23 reseñas. Servicios desde 12 €. Elige día y hora y listo.»
 *
 * The last sentences give way first when it would not fit.
 */
export function businessDescription(business: BusinessResponse, services: ServiceResponse[] = []): string {
  const category = categoryOf(business);
  const town = townOf(business);
  let lead = `Reserva en ${business.name}`;
  if (category) lead += `, ${category}`;
  if (town && !includes(business.name, town)) lead += ` en ${town}`;
  if (business.worksAtHome) lead += ' a domicilio';
  lead += category || town ? ', en un minuto y sin llamar.' : ' en un minuto y sin llamar.';

  const parts = [lead];
  if (hasRating(business)) {
    const count = business.reviewCount!;
    parts.push(`★ ${ratingText(business)} de 5 con ${count} ${count === 1 ? 'reseña' : 'reseñas'}.`);
  }
  const prices = services.filter(s => s.active && s.price > 0).map(s => s.price);
  if (prices.length) parts.push(`Servicios desde ${euros(Math.min(...prices))}.`);
  parts.push('Elige día y hora y listo.');

  while (parts.length > 1 && parts.join(' ').length > MAX_DESCRIPTION) parts.pop();
  return parts.join(' ');
}

/** «C. Sierpes, 1, 41004 Sevilla, España» → street without the country, its postcode and country. */
function postalAddress(business: BusinessResponse): object | undefined {
  // A business that goes to the customer has no premises: its own address,
  // if it has one, is someone's home.
  if (business.worksAtHome) return undefined;
  const raw = (business.address ?? '').trim();
  const city = business.city?.trim();
  const province = business.province?.trim();
  if (!raw && !city) return undefined;

  // Older businesses stored Google's full address, country included.
  const inSpain = /,\s*españa$/i.test(raw);
  const street = raw.replace(/,\s*españa$/i, '').trim();
  const postcode = street.match(/\b\d{5}\b/)?.[0];
  return {
    '@type': 'PostalAddress',
    streetAddress: street || undefined,
    postalCode: postcode,
    addressLocality: city || undefined,
    addressRegion: province || undefined,
    addressCountry: inSpain ? 'ES' : undefined,
  };
}

/** One entry per published time range; closed days are simply absent. */
function openingHours(schedule: ScheduleDayResponse[]): object[] {
  return schedule
    .filter(entry => SCHEMA_DAYS[entry.dayOfWeek] && entry.startTime && entry.endTime)
    .map(entry => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: SCHEMA_DAYS[entry.dayOfWeek],
      opens: entry.startTime!.slice(0, 5),
      closes: entry.endTime!.slice(0, 5),
    }));
}

function offers(services: ServiceResponse[]): object[] {
  return services
    .filter(service => service.active)
    .slice(0, MAX_OFFERS)
    .map(service => ({
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: service.name,
        description: service.description?.trim() || undefined,
      },
      // No price rather than «0 €»: a 0 from the API does not say «free».
      ...(service.price > 0
        ? { price: service.price.toFixed(2), priceCurrency: 'EUR' }
        : {}),
    }));
}

/** The `LocalBusiness` block (or its most specific subtype). */
export function businessJsonLd(
  { business, services = [], schedule = [] }: BusinessSeoInput,
  image: ImageResolver = absoluteOnly,
): object {
  const url = `${SITE_URL}${businessCanonicalPath(business)}`;
  const cover = image(business.coverImageUrl);
  const logo = image(business.profileImageUrl);
  const images = [cover, logo].filter((src): src is string => !!src);
  const hours = openingHours(schedule);
  const offered = offers(services);
  // WhatsApp is a way to write, not a profile of the business.
  const profiles = businessSocialLinks(business)
    .filter(link => link.network !== 'whatsapp')
    .map(link => link.url);
  const town = townOf(business);
  const hasGeo = !business.worksAtHome && business.latitude != null && business.longitude != null;

  return {
    '@context': 'https://schema.org',
    '@type': TYPE_BY_CATEGORY[primaryCategory(business)?.code ?? ''] ?? 'LocalBusiness',
    '@id': `${url}#business`,
    name: business.name,
    url,
    description: business.description?.trim() || undefined,
    image: images.length ? images : undefined,
    logo,
    telephone: business.phone?.trim() || undefined,
    address: postalAddress(business),
    geo: hasGeo
      ? { '@type': 'GeoCoordinates', latitude: business.latitude, longitude: business.longitude }
      : undefined,
    areaServed: business.worksAtHome && town ? { '@type': 'City', name: town } : undefined,
    aggregateRating: hasRating(business)
      ? {
          '@type': 'AggregateRating',
          ratingValue: Math.round(business.averageRating! * 10) / 10,
          reviewCount: business.reviewCount,
          bestRating: 5,
          worstRating: 1,
        }
      : undefined,
    openingHoursSpecification: hours.length ? hours : undefined,
    makesOffer: offered.length ? offered : undefined,
    sameAs: profiles.length ? profiles : undefined,
  };
}

/** Bipsy › {business}. */
export function businessBreadcrumbJsonLd(business: BusinessResponse): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Bipsy', item: `${SITE_URL}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: business.name,
        item: `${SITE_URL}${businessCanonicalPath(business)}`,
      },
    ],
  };
}

/** Everything a business page says about itself, in the shape of `PageSeo`. */
export interface BusinessSeoData {
  fullTitle: string;
  description: string;
  path: string;
  image?: string;
  jsonLd: object[];
}

export function businessSeoData(input: BusinessSeoInput, image: ImageResolver = absoluteOnly): BusinessSeoData {
  const { business } = input;
  return {
    fullTitle: businessTitle(business),
    description: businessDescription(business, input.services),
    path: businessCanonicalPath(business),
    image: image(business.coverImageUrl) ?? image(business.profileImageUrl),
    jsonLd: [businessJsonLd(input, image), businessBreadcrumbJsonLd(business)],
  };
}
