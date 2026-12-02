const http = require('node:http');
const express = require('express');
const { randomUUID } = require('node:crypto');
const searchTrips = require('../../../src/modules/search/application/search-trips');
const listUpcoming = require('../../../src/modules/search/application/list-upcoming');
const getTripImage = require('../../../src/modules/search/application/get-trip-image');
const createRouter = require('../../../src/modules/search/interfaces/search-router');
const errorHandler = require('../../../src/shared/middlewares/error-handler');

const query = { origin: 'Salcedo', destination: 'Latacunga', date: '2030-01-01' };
const withPhoto = randomUUID();
const withoutPhoto = randomUUID();
const coopLogo = randomUUID();
const coopPlain = randomUUID();
const trip = (busId, cooperativeId, extra = {}) => ({
  tripId: randomUUID(),
  cooperativeId,
  busId,
  fromPosition: 1,
  toPosition: 2,
  boardingAt: '2030-01-01T12:30:00Z',
  arrivalAt: '2030-01-01T13:00:00Z',
  origin: 'Salcedo',
  destination: 'Latacunga',
  stopCount: 0,
  currency: 'USD',
  amountCents: 250,
  ...extra,
});
const cooperativeQueries = {
  findByIds: jest.fn(async () => [
    // CRF-000059: la búsqueda exige el estado de la cooperativa.
    { id: coopLogo, name: 'Cooperativa con logo', status: 'ACTIVE', has_logo: true },
    { id: coopPlain, name: 'Cooperativa sin logo', status: 'ACTIVE', has_logo: false },
  ]),
};
const busPhotos = { findBusIdsWithPhotos: jest.fn(async () => [withPhoto]) };
const segment = (t) => `fromPosition=${t.fromPosition}&toPosition=${t.toPosition}`;

describe('CRF-000062: identidad de la cooperativa en los resultados', () => {
  const photoTrip = trip(withPhoto, coopLogo, { boardingAt: '2030-01-01T10:00:00Z' });
  const logoTrip = trip(withoutPhoto, coopLogo, { boardingAt: '2030-01-01T11:00:00Z' });
  const plainTrip = trip(withoutPhoto, coopPlain, { boardingAt: '2030-01-01T12:00:00Z' });
  const found = { trips: [photoTrip, logoTrip, plainTrip], truncated: false };

  test('usa la foto del bus, si no hay el logo, y si no hay ninguno null', async () => {
    const tripSearch = { find: jest.fn(async () => found) };
    const { trips } = await searchTrips({ tripSearch, cooperativeQueries, busPhotos })(query);
    expect(trips.map((t) => [t.cooperativeName, t.image])).toEqual([
      [
        'Cooperativa con logo',
        {
          kind: 'BUS_PHOTO',
          url: `/api/v1/trips/${photoTrip.tripId}/bus-photo?${segment(photoTrip)}`,
        },
      ],
      [
        'Cooperativa con logo',
        {
          kind: 'COOPERATIVE_LOGO',
          url: `/api/v1/trips/${logoTrip.tripId}/cooperative-logo?${segment(logoTrip)}`,
        },
      ],
      ['Cooperativa sin logo', null],
    ]);
    expect(busPhotos.findBusIdsWithPhotos).toHaveBeenCalledWith([
      { busId: withPhoto, cooperativeId: coopLogo },
      { busId: withoutPhoto, cooperativeId: coopLogo },
      { busId: withoutPhoto, cooperativeId: coopPlain },
    ]);
  });

  test('consulta cada bus una sola vez aunque tenga varios viajes', async () => {
    const again = trip(withPhoto, coopLogo, { boardingAt: '2030-01-01T15:00:00Z' });
    const photos = { findBusIdsWithPhotos: jest.fn(async () => [withPhoto]) };
    const tripSearch = {
      find: jest.fn(async () => ({ trips: [photoTrip, again], truncated: false })),
    };
    const { trips } = await searchTrips({ tripSearch, cooperativeQueries, busPhotos: photos })(
      query,
    );
    expect(photos.findBusIdsWithPhotos).toHaveBeenCalledWith([
      { busId: withPhoto, cooperativeId: coopLogo },
    ]);
    expect(trips.every((t) => t.image.kind === 'BUS_PHOTO')).toBe(true);
  });

  test('no expone el bus asignado en la respuesta pública', async () => {
    const tripSearch = { find: jest.fn(async () => found) };
    const result = await searchTrips({ tripSearch, cooperativeQueries, busPhotos })(query);
    expect(result.trips[0]).not.toHaveProperty('busId');
    expect(JSON.stringify(result)).not.toContain(withPhoto);
  });

  test('si Fleet falla la búsqueda sigue y recurre al logo', async () => {
    const tripSearch = { find: jest.fn(async () => found) };
    const broken = { findBusIdsWithPhotos: jest.fn().mockRejectedValue(new Error('fleet caído')) };
    const { trips } = await searchTrips({ tripSearch, cooperativeQueries, busPhotos: broken })(
      query,
    );
    expect(trips.map((t) => t.image?.kind ?? null)).toEqual([
      'COOPERATIVE_LOGO',
      'COOPERATIVE_LOGO',
      null,
    ]);
  });

  test('las próximas salidas también identifican a la cooperativa', async () => {
    const tripSearch = { findUpcoming: jest.fn(async () => found) };
    const { trips } = await listUpcoming({ tripSearch, cooperativeQueries, busPhotos })({});
    expect(trips.map((t) => t.image?.kind ?? null)).toEqual([
      'BUS_PHOTO',
      'COOPERATIVE_LOGO',
      null,
    ]);
    expect(trips[0]).not.toHaveProperty('busId');
  });
});

describe('CRF-000062: imagen pública del viaje', () => {
  const tripId = randomUUID();
  const owner = { busId: withPhoto, cooperativeId: coopLogo };
  const photo = { contentType: 'image/jpeg', bytes: Buffer.from('foto') };
  const logo = { contentType: 'image/png', bytes: Buffer.from('logo') };
  const ports = (overrides = {}) => ({
    tripSearch: { findOwner: jest.fn(async () => owner) },
    busPhotos: { readPrimaryPhoto: jest.fn(async () => photo) },
    cooperativeQueries: { findLogo: jest.fn(async () => logo) },
    ...overrides,
  });
  const input = (kind, extra = {}) => ({
    tripId,
    kind,
    query: { fromPosition: '1', toPosition: '2', ...extra },
  });

  test('sirve la foto del bus y el logo del dueño del viaje en el tramo pedido', async () => {
    const p = ports();
    await expect(getTripImage(p)(input('bus-photo'))).resolves.toEqual(photo);
    expect(p.tripSearch.findOwner).toHaveBeenCalledWith({ tripId, fromPosition: 1, toPosition: 2 });
    expect(p.busPhotos.readPrimaryPhoto).toHaveBeenCalledWith(owner);
    await expect(getTripImage(p)(input('cooperative-logo'))).resolves.toEqual(logo);
    expect(p.cooperativeQueries.findLogo).toHaveBeenCalledWith(coopLogo);
  });

  test.each([
    ['tipo desconocido', { tripId, kind: 'seats', query: { fromPosition: '1', toPosition: '2' } }],
    ['viaje no UUID', { ...input('bus-photo'), tripId: 'abc' }],
    ['tramo invertido', input('bus-photo', { fromPosition: '2', toPosition: '1' })],
    ['parámetro extra', input('bus-photo', { cooperativeId: coopLogo })],
    ['posición no numérica', input('bus-photo', { fromPosition: '-1' })],
  ])('responde 404 sin consultar si la petición es inválida: %s', async (_name, request) => {
    const p = ports();
    await expect(getTripImage(p)(request)).rejects.toMatchObject({
      code: 'TRIP_IMAGE_NOT_FOUND',
      httpStatus: 404,
    });
    expect(p.tripSearch.findOwner).not.toHaveBeenCalled();
  });

  test('viaje no vendible o sin imagen responde 404', async () => {
    const closed = ports({ tripSearch: { findOwner: jest.fn(async () => null) } });
    await expect(getTripImage(closed)(input('bus-photo'))).rejects.toMatchObject({
      httpStatus: 404,
    });
    const noLogo = ports({ cooperativeQueries: { findLogo: jest.fn(async () => null) } });
    await expect(getTripImage(noLogo)(input('cooperative-logo'))).rejects.toMatchObject({
      httpStatus: 404,
    });
  });

  test('una fuente caída o un tipo no permitido responde 503 sin detalles', async () => {
    const broken = ports({
      busPhotos: { readPrimaryPhoto: jest.fn().mockRejectedValue(new Error('ruta privada')) },
    });
    await expect(getTripImage(broken)(input('bus-photo'))).rejects.toMatchObject({
      code: 'SEARCH_UNAVAILABLE',
      httpStatus: 503,
      message: expect.not.stringContaining('ruta'),
    });
    const svg = ports({
      busPhotos: {
        readPrimaryPhoto: jest.fn(async () => ({
          contentType: 'image/svg+xml',
          bytes: Buffer.from('x'),
        })),
      },
    });
    await expect(getTripImage(svg)(input('bus-photo'))).rejects.toMatchObject({ httpStatus: 503 });
  });

  test('la ruta HTTP entrega la imagen con nosniff y caché pública corta', async () => {
    const app = express();
    app.use(
      '/api/v1/trips',
      createRouter({ search: jest.fn(), upcoming: jest.fn(), tripImage: getTripImage(ports()) }),
    );
    app.use(errorHandler);
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/v1/trips/${tripId}`;
    try {
      const ok = await fetch(`${base}/bus-photo?fromPosition=1&toPosition=2`);
      expect(ok.status).toBe(200);
      expect(ok.headers.get('content-type')).toBe('image/jpeg');
      expect(ok.headers.get('x-content-type-options')).toBe('nosniff');
      expect(ok.headers.get('cache-control')).toBe('public, max-age=300');
      expect(Buffer.from(await ok.arrayBuffer()).toString()).toBe('foto');
      const missing = await fetch(`${base}/bus-photo`);
      expect(missing.status).toBe(404);
      expect((await missing.json()).error.code).toBe('TRIP_IMAGE_NOT_FOUND');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
