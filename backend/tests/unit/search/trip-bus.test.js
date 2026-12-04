const http = require('node:http');
const express = require('express');
const { randomUUID } = require('node:crypto');
const getTripBus = require('../../../src/modules/search/application/get-trip-bus');
const createRouter = require('../../../src/modules/search/interfaces/search-router');
const errorHandler = require('../../../src/shared/middlewares/error-handler');

const tripId = randomUUID();
const owner = { busId: randomUUID(), cooperativeId: randomUUID() };
const stored = {
  unitNumber: 12,
  bodyworkBrand: ' Marcopolo ',
  chassisOption: 'Mercedes-Benz O500',
  color: 'Azul',
  capacity: 42,
  seatLayout: { name: 'Un piso 2+2', arrangement: '2+2', decks: 1 },
  plate: 'TBM-0013',
  vin: 'VIN-PRIVADO',
  id: owner.busId,
};
const ports = (overrides = {}) => ({
  tripSearch: { findOwner: jest.fn(async () => owner) },
  busDetails: { findPublicDetails: jest.fn(async () => stored) },
  ...overrides,
});
const input = (query = { fromPosition: '1', toPosition: '2' }) => ({ tripId, query });

describe('CRF-000064: detalle público del bus del viaje', () => {
  test('devuelve solo los datos públicos del bus del viaje vendible', async () => {
    const p = ports();
    const result = await getTripBus(p)(input());
    expect(result).toEqual({
      bus: {
        unitNumber: 12,
        bodyworkBrand: 'Marcopolo',
        chassisOption: 'Mercedes-Benz O500',
        color: 'Azul',
        capacity: 42,
        seatLayout: { name: 'Un piso 2+2', arrangement: '2+2', decks: 1 },
      },
    });
    expect(JSON.stringify(result)).not.toMatch(/TBM|VIN|plate|vin/);
    expect(JSON.stringify(result)).not.toContain(owner.busId);
    expect(p.tripSearch.findOwner).toHaveBeenCalledWith({ tripId, fromPosition: 1, toPosition: 2 });
    expect(p.busDetails.findPublicDetails).toHaveBeenCalledWith(owner);
  });

  test('los datos opcionales ausentes quedan en null', async () => {
    const p = ports({
      busDetails: {
        findPublicDetails: jest.fn(async () => ({
          ...stored,
          chassisOption: null,
          seatLayout: { name: '', arrangement: null, decks: 0 },
        })),
      },
    });
    const { bus } = await getTripBus(p)(input());
    expect(bus.chassisOption).toBeNull();
    expect(bus.seatLayout).toEqual({ name: null, arrangement: null, decks: null });
  });

  test.each([
    ['viaje no UUID', { tripId: 'abc', query: { fromPosition: '1', toPosition: '2' } }],
    ['tramo invertido', input({ fromPosition: '2', toPosition: '1' })],
    ['parámetro extra', input({ fromPosition: '1', toPosition: '2', plate: 'x' })],
    ['sin tramo', input({})],
  ])('responde 404 sin consultar si la petición es inválida: %s', async (_name, request) => {
    const p = ports();
    await expect(getTripBus(p)(request)).rejects.toMatchObject({
      code: 'TRIP_BUS_NOT_FOUND',
      httpStatus: 404,
    });
    expect(p.tripSearch.findOwner).not.toHaveBeenCalled();
  });

  test('viaje no vendible o bus inexistente responde 404', async () => {
    const closed = ports({ tripSearch: { findOwner: jest.fn(async () => null) } });
    await expect(getTripBus(closed)(input())).rejects.toMatchObject({ httpStatus: 404 });
    const missing = ports({ busDetails: { findPublicDetails: jest.fn(async () => null) } });
    await expect(getTripBus(missing)(input())).rejects.toMatchObject({ httpStatus: 404 });
  });

  test('fuente caída o datos incoherentes responden 503 sin detalles internos', async () => {
    const broken = ports({
      busDetails: { findPublicDetails: jest.fn().mockRejectedValue(new Error('SQL privado')) },
    });
    await expect(getTripBus(broken)(input())).rejects.toMatchObject({
      code: 'SEARCH_UNAVAILABLE',
      httpStatus: 503,
      message: expect.not.stringContaining('SQL'),
    });
    const incoherent = ports({
      busDetails: { findPublicDetails: jest.fn(async () => ({ ...stored, unitNumber: 0 })) },
    });
    await expect(getTripBus(incoherent)(input())).rejects.toMatchObject({ httpStatus: 503 });
  });

  test('la ruta HTTP responde JSON sin caché y 404 si falta el tramo', async () => {
    const app = express();
    app.use(
      '/api/v1/trips',
      createRouter({
        search: jest.fn(),
        upcoming: jest.fn(),
        tripImage: jest.fn(),
        tripBus: getTripBus(ports()),
      }),
    );
    app.use(errorHandler);
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/v1/trips/${tripId}/bus`;
    try {
      const ok = await fetch(`${base}?fromPosition=1&toPosition=2`);
      expect(ok.status).toBe(200);
      expect(ok.headers.get('cache-control')).toBe('no-store');
      expect((await ok.json()).bus.unitNumber).toBe(12);
      const missing = await fetch(base);
      expect(missing.status).toBe(404);
      expect((await missing.json()).error.code).toBe('TRIP_BUS_NOT_FOUND');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
