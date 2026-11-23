// Cómo se enseña un precio en la web, con o sin rango (V137).
//
// Aparte de `dates.ts` porque necesita los modelos, y los modelos no dependen
// de nada de la interfaz.
import {
  ServiceResponse,
  VariablePriceView,
  servicePriceMax,
} from '../models/bipsy.models';
import { euroRange, euros } from './dates';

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

/** Lo mismo desde céntimos, para lo que llega así (hilo, lista de espera). */
export function centsPriceLabel(cents: number, maxCents?: number | null): string {
  return typeof maxCents === 'number'
    ? euroRange(cents / 100, maxCents / 100)
    : euros(cents / 100);
}
