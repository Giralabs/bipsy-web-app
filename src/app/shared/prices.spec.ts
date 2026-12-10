import { ServiceResponse } from '../models/bipsy.models';
import { priceFor } from '../models/booking-extras.models';
import { specialPriceNote, specialPriceOn, specialPriceToAnnounce } from './prices';

function corte(extra: Partial<ServiceResponse> = {}): ServiceResponse {
  return {
    id: 1,
    businessId: 2,
    name: 'Corte',
    price: 30,
    duration: 30,
    active: true,
    homeSurchargeCents: 500,
    specialPrices: [{ startDate: '2027-12-01', endDate: '2027-12-15', price: 25 }],
    ...extra,
  };
}

describe('precio especial por temporada (V147)', () => {
  it('manda la fecha de la cita, con los dos extremos incluidos', () => {
    const s = corte();
    expect(priceFor(s, 'AT_BUSINESS', new Date(2027, 10, 30))).toBe(30);
    expect(priceFor(s, 'AT_BUSINESS', new Date(2027, 11, 1))).toBe(25);
    expect(priceFor(s, 'AT_BUSINESS', new Date(2027, 11, 15, 19, 30))).toBe(25);
    expect(priceFor(s, 'AT_BUSINESS', new Date(2027, 11, 16))).toBe(30);
  });

  it('el recargo a domicilio va encima, y sin fecha es el de siempre', () => {
    expect(priceFor(corte(), 'AT_CUSTOMER', new Date(2027, 11, 1))).toBe(30);
    expect(priceFor(corte(), 'AT_BUSINESS')).toBe(30);
  });

  it('un servicio de rango no tiene precio especial', () => {
    const rango = corte({ priceType: 'VARIABLE', priceMax: 40 });
    expect(specialPriceOn(rango, new Date(2027, 11, 1))).toBeNull();
  });

  it('se anuncia el que está en curso o el que empieza en 45 días', () => {
    expect(specialPriceToAnnounce(corte(), new Date(2027, 11, 10))?.price).toBe(25);
    expect(specialPriceToAnnounce(corte(), new Date(2027, 10, 1))?.price).toBe(25);
    expect(specialPriceToAnnounce(corte(), new Date(2027, 8, 1))).toBeNull();
    expect(specialPriceToAnnounce(corte(), new Date(2027, 11, 16))).toBeNull();
  });

  it('la línea bajo el precio', () => {
    expect(specialPriceNote(corte().specialPrices![0])).toBe('Precio especial del 1 al 15 de diciembre');
  });
});
