// Cómo se dice una temporada en la ficha: un horario especial (V146) o un
// precio especial de un servicio (V147). Igual que `seasonRange` de la app.

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Cuánto antes de empezar se avisa en la ficha. Más lejos solo confunde. */
export const SEASON_NOTICE_AHEAD_DAYS = 45;

/** «2026-12-07» como fecha LOCAL: `new Date(texto)` la leería en UTC. */
export function parseDay(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

const dayMonth = (d: Date) => `${d.getDate()} de ${MONTHS[d.getMonth()]}`;

/** «del 1 al 31 de marzo», «del 20 de marzo al 5 de abril» o «el 6 de abril». */
export function seasonRange(startDate: string, endDate: string): string {
  const a = parseDay(startDate);
  const b = parseDay(endDate);
  if (a.getTime() === b.getTime()) return `el ${dayMonth(a)}`;
  const sameMonth = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  return `del ${sameMonth ? a.getDate() : dayMonth(a)} al ${dayMonth(b)}`;
}

/** Si [day] cae dentro de la temporada, los dos extremos incluidos. */
export function seasonIncludes(startDate: string, endDate: string, day: Date): boolean {
  const d = startOfDay(day);
  return d >= parseDay(startDate) && d <= parseDay(endDate);
}
