import { SpecialHoursResponse } from '../../models/bipsy.models';
import {
  specialHoursDays,
  specialHoursIncludes,
  specialHoursNotice,
  specialHoursTitle,
  specialHoursToAnnounce,
} from './special-hours';

function period(startDate: string, endDate: string, note?: string): SpecialHoursResponse {
  return {
    startDate,
    endDate,
    note,
    slots: [{ dayOfWeek: 'MONDAY', startTime: '09:00:00', endTime: '21:00:00' }],
  };
}

describe('horarios especiales en la ficha', () => {
  it('el mismo mes no repite el mes', () => {
    expect(specialHoursNotice(period('2027-03-01', '2027-03-31'))).toBe('Horario especial del 1 al 31 de marzo');
  });

  it('entre dos meses dice los dos, y la nota solo va en el título', () => {
    const p = period('2027-03-20', '2027-04-05', 'Semana Santa');
    expect(specialHoursNotice(p)).toBe('Horario especial del 20 de marzo al 5 de abril');
    expect(specialHoursTitle(p)).toBe('Horario especial del 20 de marzo al 5 de abril · Semana Santa');
  });

  it('un solo día', () => {
    expect(specialHoursNotice(period('2027-04-06', '2027-04-06'))).toBe('Horario especial el 6 de abril');
  });

  it('las fechas se leen en hora local, con los dos extremos dentro', () => {
    const p = period('2026-12-07', '2026-12-24');
    expect(specialHoursIncludes(p, new Date(2026, 11, 7, 0, 5))).toBeTrue();
    expect(specialHoursIncludes(p, new Date(2026, 11, 24, 23, 55))).toBeTrue();
    expect(specialHoursIncludes(p, new Date(2026, 11, 25, 0, 5))).toBeFalse();
  });

  it('se avisa del de ahora o del que empieza pronto, no de uno lejano', () => {
    const hoy = new Date(2026, 11, 4);
    expect(specialHoursToAnnounce([period('2026-12-07', '2026-12-24')], hoy)).not.toBeNull();
    expect(specialHoursToAnnounce([period('2026-12-01', '2026-12-10')], hoy)).not.toBeNull();
    expect(specialHoursToAnnounce([period('2027-03-01', '2027-03-31')], hoy)).toBeNull();
    expect(specialHoursToAnnounce([], hoy)).toBeNull();
  });

  it('un periodo de menos de una semana enseña solo sus días', () => {
    // 2027-04-03 es sábado: sábado y domingo.
    expect([...specialHoursDays(period('2027-04-03', '2027-04-04'))!]).toEqual(['SATURDAY', 'SUNDAY']);
    expect(specialHoursDays(period('2027-03-01', '2027-03-31'))).toBeNull();
  });
});
