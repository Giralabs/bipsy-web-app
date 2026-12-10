// Horarios especiales del negocio (V146) en la ficha: «Horario especial del 7
// al 24 de diciembre». Las mismas reglas que la app de cliente
// (`special_hours_label.dart`): la línea bajo las acciones sale con el periodo
// en curso o con el próximo si empieza pronto, y en el horario se enseña solo
// ese, nunca más de uno.
import { SpecialHoursResponse } from '../../models/bipsy.models';
import {
  SEASON_NOTICE_AHEAD_DAYS,
  parseDay,
  seasonIncludes,
  seasonRange,
  startOfDay,
} from '../../shared/seasons';

/** Lunes primero, como `java.time.DayOfWeek`. */
const DAY_CODES = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/** «del 1 al 31 de marzo», «del 20 de marzo al 5 de abril» o «el 6 de abril». */
export function specialHoursRange(p: SpecialHoursResponse): string {
  return seasonRange(p.startDate, p.endDate);
}

/** La línea bajo las acciones: sin la nota, que va en el horario. */
export function specialHoursNotice(p: SpecialHoursResponse): string {
  return `Horario especial ${specialHoursRange(p)}`;
}

/** El título del bloque en el horario: con la nota si la hay. */
export function specialHoursTitle(p: SpecialHoursResponse): string {
  const note = p.note?.trim();
  return note ? `${specialHoursNotice(p)} · ${note}` : specialHoursNotice(p);
}

export function specialHoursIncludes(p: SpecialHoursResponse, today: Date): boolean {
  return seasonIncludes(p.startDate, p.endDate, today);
}

/**
 * El que se avisa en la ficha: el de ahora, o el próximo si empieza en los
 * próximos 45 días. El servidor los manda ordenados y sin los ya terminados.
 */
export function specialHoursToAnnounce(list: SpecialHoursResponse[], today: Date): SpecialHoursResponse | null {
  const first = list[0];
  if (!first) return null;
  const limit = startOfDay(today);
  limit.setDate(limit.getDate() + SEASON_NOTICE_AHEAD_DAYS);
  return specialHoursIncludes(first, today) || parseDay(first.startDate) <= limit ? first : null;
}

/**
 * Los códigos de día («MONDAY»…) que tiene el periodo si dura menos de una
 * semana; null si los tiene todos. Un domingo especial no enseña el lunes.
 */
export function specialHoursDays(p: SpecialHoursResponse): Set<string> | null {
  const a = parseDay(p.startDate);
  const days = Math.round((parseDay(p.endDate).getTime() - a.getTime()) / 86_400_000) + 1;
  if (days >= 7) return null;
  const codes = new Set<string>();
  for (let i = 0; i < days; i++) {
    const d = new Date(a.getFullYear(), a.getMonth(), a.getDate() + i);
    codes.add(DAY_CODES[(d.getDay() + 6) % 7]);
  }
  return codes;
}
