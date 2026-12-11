// Cómo se enseña un precio en la web, con o sin rango (V137).
//
// Aparte de `dates.ts` porque necesita los modelos, y los modelos no dependen
// de nada de la interfaz.
import {
  ServiceResponse,
  SpecialPrice,
  VariablePriceView,
  servicePriceMax,
} from '../models/bipsy.models';
import { euroRange, euros } from './dates';
import { SEASON_NOTICE_AHEAD_DAYS, parseDay, seasonIncludes, seasonRange, startOfDay } from './seasons';

/**
 * El precio de una cita para enseñarlo: el suyo, o «20–35 € · precio a
 * confirmar» mientras el negocio no pone el final (V137). Null si no trae precio.
 */
export function bookingPriceLabel(booking: {
  priceCents?: number | null;
  price?: number;
  variablePrice?: VariablePriceView | null;
}): string | null {
  const rango = booking.variablePrice;
  if (rango?.pending) {
    return `${euroRange(rango.minCents / 100, rango.maxCents / 100)} · precio a confirmar`;
  }
  if (typeof booking.priceCents === 'number') return euros(booking.priceCents / 100);
  return typeof booking.price === 'number' ? euros(booking.price) : null;
}

/** El precio de un servicio de la carta: «25,00 €» o «20–35 €». */
export function servicePriceLabel(service: ServiceResponse): string {
  const max = servicePriceMax(service);
  return max === null ? euros(service.price) : euroRange(service.price, max);
}

/** El precio especial del día [day], o null si ese día cuesta lo de siempre (V147). */
export function specialPriceOn(service: ServiceResponse, day: Date): SpecialPrice | null {
  if (servicePriceMax(service) !== null) return null;
  return (service.specialPrices ?? []).find(p => seasonIncludes(p.startDate, p.endDate, day)) ?? null;
}

/**
 * El que se anuncia en la ficha: el que está en curso o, si no hay, el
 * siguiente que empieza en los próximos 45 días. Como `specialPriceToAnnounce`
 * de la app.
 */
export function specialPriceToAnnounce(service: ServiceResponse, today: Date): SpecialPrice | null {
  if (servicePriceMax(service) !== null) return null;
  const hoy = startOfDay(today);
  const limit = new Date(hoy);
  limit.setDate(limit.getDate() + SEASON_NOTICE_AHEAD_DAYS);
  const next = [...(service.specialPrices ?? [])]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .find(p => parseDay(p.endDate) >= hoy);
  return next && parseDay(next.startDate) <= limit ? next : null;
}

/** La línea bajo el precio: «Precio especial del 1 al 15 de diciembre». */
export function specialPriceNote(p: SpecialPrice): string {
  return `Precio especial ${seasonRange(p.startDate, p.endDate)}`;
}

/** Lo mismo desde céntimos, para lo que llega así (hilo, lista de espera). */
export function centsPriceLabel(cents: number, maxCents?: number | null): string {
  return typeof maxCents === 'number'
    ? euroRange(cents / 100, maxCents / 100)
    : euros(cents / 100);
}
