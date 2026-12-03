// CRF-000030 T1c/T2/T3: asignación de chofer e inicio y fin del viaje.
const {
  START_WINDOW_MINUTES,
  assertAssignable,
  assertStartable,
  assertFinishable,
  tripStatus,
} = require('../../../src/modules/route-sheets/domain/services/trip-operation-rules');
const manageTripDrivers = require('../../../src/modules/route-sheets/application/use-cases/manage-trip-drivers.use-case');
const operateDriverTrips = require('../../../src/modules/route-sheets/application/use-cases/operate-driver-trips.use-case');

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const DRIVER_ID = '22222222-2222-4222-8222-222222222222';
const SHEET_ID = '33333333-3333-4333-8333-333333333333';
const departureAt = '2030-01-01T12:00:00.000Z';
const arrivalAt = '2030-01-01T14:00:00.000Z';
const at = (iso) => new Date(iso);
const trip = (overrides = {}) => ({
  id: TRIP_ID,
  departureAt,
  arrivalAt,
  driverId: DRIVER_ID,
  operation: null,
  ...overrides,
});
const started = { startedAt: '2030-01-01T11:30:00.000Z', finishedAt: null };
const finished = { ...started, finishedAt: '2030-01-01T14:10:00.000Z' };
const code = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
};

describe('reglas de operación del viaje', () => {
  test('la ventana de inicio abre 60 minutos antes de la salida y cierra en la llegada', () => {
    expect(START_WINDOW_MINUTES).toBe(60);
    const startAt = (now) => code(() => assertStartable({ trip: trip(), now: at(now) }));
    expect(startAt('2030-01-01T10:59:59.999Z')).toBe('TRIP_START_TOO_EARLY');
    expect(startAt('2030-01-01T11:00:00.000Z')).toBeNull();
    expect(startAt('2030-01-01T13:59:59.999Z')).toBeNull();
    expect(startAt('2030-01-01T14:00:00.000Z')).toBe('TRIP_ALREADY_ENDED');
  });

  test('no se inicia dos veces', () => {
    expect(
      code(() => assertStartable({ trip: trip(), operation: started, now: at(departureAt) })),
    ).toBe('TRIP_ALREADY_STARTED');
  });

  test('solo se finaliza un viaje iniciado y una sola vez', () => {
    expect(code(() => assertFinishable({ operation: null }))).toBe('TRIP_NOT_STARTED');
    expect(code(() => assertFinishable({ operation: started }))).toBeNull();
    expect(code(() => assertFinishable({ operation: finished }))).toBe('TRIP_ALREADY_FINISHED');
  });

  test('la asignación se cierra al iniciar o al llegar el viaje', () => {
    expect(code(() => assertAssignable({ trip: trip(), now: at(departureAt) }))).toBeNull();
    expect(
      code(() => assertAssignable({ trip: trip(), operation: started, now: at(departureAt) })),
    ).toBe('TRIP_ALREADY_STARTED');
    expect(code(() => assertAssignable({ trip: trip(), now: at(arrivalAt) }))).toBe(
      'TRIP_ALREADY_ENDED',
    );
  });

  test('estado visible del viaje', () => {
    expect(tripStatus(null)).toBe('SCHEDULED');
    expect(tripStatus(started)).toBe('IN_PROGRESS');
    expect(tripStatus(finished)).toBe('FINISHED');
  });
});

function repository(overrides = {}) {
  return {
    findTrip: jest.fn().mockResolvedValue(trip()),
    listRouteSheetTrips: jest.fn().mockResolvedValue([trip()]),
    listDrivers: jest.fn().mockResolvedValue([{ id: DRIVER_ID, email: 'c@example.ec' }]),
    listDriverTrips: jest.fn().mockResolvedValue([trip({ operation: started })]),
    assignDriver: jest.fn().mockResolvedValue(true),
    unassignDriver: jest.fn().mockResolvedValue(),
    startTrip: jest.fn().mockResolvedValue(true),
    finishTrip: jest.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe('asignación de choferes por el administrador', () => {
  const now = () => at('2030-01-01T09:00:00.000Z');

  test('lista los viajes de la hoja con su estado y los choferes de la cooperativa', async () => {
    const repo = repository();
    const result = await manageTripDrivers({ tripOperationRepository: repo, now }).list({
      routeSheetId: SHEET_ID.toUpperCase(),
      cooperativeId: 'c',
    });
    expect(repo.listRouteSheetTrips).toHaveBeenCalledWith({
      routeSheetId: SHEET_ID,
      cooperativeId: 'c',
    });
    expect(result.trips[0].status).toBe('SCHEDULED');
    expect(result.drivers).toHaveLength(1);
  });

  test('asigna con la cooperativa y el autor de la sesión', async () => {
    const repo = repository();
    await manageTripDrivers({ tripOperationRepository: repo, now }).assign({
      tripId: TRIP_ID,
      cooperativeId: 'c',
      assignedBy: 'admin',
      body: { driverId: DRIVER_ID },
    });
    expect(repo.assignDriver).toHaveBeenCalledWith({
      tripId: TRIP_ID,
      cooperativeId: 'c',
      driverId: DRIVER_ID,
      assignedBy: 'admin',
    });
  });

  test.each([
    [
      'un viaje ajeno o inexistente',
      { findTrip: jest.fn().mockResolvedValue(null) },
      {},
      'TRIP_NOT_FOUND',
    ],
    [
      'un chofer que no es de la cooperativa',
      { assignDriver: jest.fn().mockResolvedValue(false) },
      {},
      'DRIVER_NOT_FOUND',
    ],
    ['un chofer sin identificador válido', {}, { driverId: 'x' }, 'DRIVER_NOT_FOUND'],
    [
      'un viaje ya iniciado',
      { findTrip: jest.fn().mockResolvedValue(trip({ operation: started })) },
      {},
      'TRIP_ALREADY_STARTED',
    ],
  ])('rechaza %s', async (_, overrides, body, expected) => {
    const repo = repository(overrides);
    await expect(
      manageTripDrivers({ tripOperationRepository: repo, now }).assign({
        tripId: TRIP_ID,
        cooperativeId: 'c',
        assignedBy: 'admin',
        body: { driverId: DRIVER_ID, ...body },
      }),
    ).rejects.toMatchObject({ code: expected });
  });

  test('un identificador de hoja inválido responde como hoja inexistente', async () => {
    await expect(
      manageTripDrivers({ tripOperationRepository: repository(), now }).list({
        routeSheetId: 'no-uuid',
        cooperativeId: 'c',
      }),
    ).rejects.toMatchObject({ code: 'ROUTE_SHEET_NOT_FOUND' });
  });
});

describe('operación del viaje por el chofer', () => {
  const identity = { tripId: TRIP_ID, cooperativeId: 'c', driverId: DRIVER_ID };
  const useCases = (repo, now) =>
    operateDriverTrips({ tripOperationRepository: repo, now: () => at(now) });

  test('lista sus viajes desde las últimas 24 horas', async () => {
    const repo = repository();
    const trips = await useCases(repo, '2030-01-02T12:00:00.000Z').list(identity);
    expect(repo.listDriverTrips).toHaveBeenCalledWith({
      cooperativeId: 'c',
      driverId: DRIVER_ID,
      since: '2030-01-01T12:00:00.000Z',
    });
    expect(trips[0].status).toBe('IN_PROGRESS');
  });

  test('inicia dentro de la ventana con la hora del servidor', async () => {
    const repo = repository();
    await useCases(repo, '2030-01-01T11:15:00.000Z').start(identity);
    expect(repo.startTrip).toHaveBeenCalledWith({
      ...identity,
      startedAt: '2030-01-01T11:15:00.000Z',
    });
  });

  test('otro chofer no opera el viaje', async () => {
    const repo = repository();
    await expect(
      useCases(repo, departureAt).start({ ...identity, driverId: 'otro' }),
    ).rejects.toMatchObject({ code: 'TRIP_NOT_FOUND', httpStatus: 404 });
    expect(repo.startTrip).not.toHaveBeenCalled();
  });

  test('una carrera al iniciar responde como viaje ya iniciado', async () => {
    const repo = repository({ startTrip: jest.fn().mockResolvedValue(false) });
    await expect(useCases(repo, departureAt).start(identity)).rejects.toMatchObject({
      code: 'TRIP_ALREADY_STARTED',
    });
  });

  test('finaliza un viaje iniciado', async () => {
    const repo = repository({
      findTrip: jest.fn().mockResolvedValue(trip({ operation: started })),
    });
    await useCases(repo, '2030-01-01T14:10:00.000Z').finish(identity);
    expect(repo.finishTrip).toHaveBeenCalledWith({
      ...identity,
      finishedAt: '2030-01-01T14:10:00.000Z',
    });
  });

  test('no finaliza un viaje sin iniciar', async () => {
    const repo = repository();
    await expect(useCases(repo, departureAt).finish(identity)).rejects.toMatchObject({
      code: 'TRIP_NOT_STARTED',
      httpStatus: 409,
    });
    expect(repo.finishTrip).not.toHaveBeenCalled();
  });
});
