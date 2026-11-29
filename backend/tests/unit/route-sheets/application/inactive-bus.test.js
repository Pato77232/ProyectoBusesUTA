// FLEET-11 (CRF-000001): un bus inactivo no se programa en hojas de ruta.
const { randomUUID } = require('node:crypto');
const RouteSheet = require('../../../../src/modules/route-sheets/domain/entities/route-sheet');
const addAssignment = require('../../../../src/modules/route-sheets/application/use-cases/add-assignment-to-route-sheet.use-case');
const addRestDay = require('../../../../src/modules/route-sheets/application/use-cases/add-rest-day-to-route-sheet.use-case');
const getEditor = require('../../../../src/modules/route-sheets/application/use-cases/get-route-sheet-editor.use-case');
const prepareProgramming = require('../../../../src/modules/route-sheets/application/services/prepare-route-programming');
const {
  isActiveBus,
  inactiveBusMessage,
} = require('../../../../src/modules/route-sheets/domain/services/bus-availability');

const cooperativeId = randomUUID();
const busGroupId = randomUUID();

function bus(status, overrides = {}) {
  return {
    id: randomUUID(),
    cooperativeId,
    busGroupId,
    plate: 'TBM-0901',
    unitNumber: 7,
    status,
    ...overrides,
  };
}

describe('disponibilidad del bus', () => {
  test('solo INACTIVE deja de estar disponible; un resumen sin estado sigue activo', () => {
    expect(isActiveBus(bus('ACTIVE'))).toBe(true);
    expect(isActiveBus(bus(undefined))).toBe(true);
    expect(isActiveBus(bus('INACTIVE'))).toBe(false);
  });

  test('el mensaje nombra la unidad y la placa', () => {
    expect(inactiveBusMessage(bus('INACTIVE'))).toBe(
      'La unidad 7 (TBM-0901) está inactiva. Reemplázala por una unidad activa o actívala en la flota.',
    );
  });
});

describe('programación de la hoja', () => {
  test('rechaza con 409 BUS_INACTIVE una agenda con un bus inactivo', async () => {
    const inactive = bus('INACTIVE');
    await expect(
      prepareProgramming({
        programming: {
          requiredServices: [],
          agendas: [{ busId: inactive.id, activities: [], blocks: [] }],
        },
        cooperativeId,
        busGroupId,
        busQueryPort: { findById: jest.fn().mockResolvedValue(inactive) },
        frequencyQueryPort: { findWithStops: jest.fn() },
      }),
    ).rejects.toMatchObject({ code: 'BUS_INACTIVE', httpStatus: 409 });
  });
});

describe('rutas antiguas de asignación y parada', () => {
  let sheet, request, dependencies, inactive;
  beforeEach(() => {
    sheet = new RouteSheet({
      id: randomUUID(),
      cooperativeId,
      busGroupId,
      routeDate: '2026-12-01',
    });
    inactive = bus('INACTIVE');
    request = {
      routeSheetId: sheet.id,
      cooperativeId,
      busId: inactive.id,
      frequencyId: randomUUID(),
    };
    dependencies = {
      routeSheetRepository: { findById: jest.fn().mockResolvedValue(sheet) },
      routeSheetAssignmentRepository: {
        findByRouteSheetId: jest.fn().mockResolvedValue([]),
        save: jest.fn(async (entity) => entity),
      },
      routeSheetRestDayRepository: {
        findByRouteSheetId: jest.fn().mockResolvedValue([]),
        save: jest.fn(async (entity) => entity),
      },
      frequencyQueryPort: {
        findById: jest.fn().mockResolvedValue({ status: 'ACTIVE' }),
        findActiveByCooperativeId: jest.fn().mockResolvedValue([{}]),
      },
      busQueryPort: { findById: jest.fn().mockResolvedValue(inactive) },
    };
  });

  test('no asigna un bus inactivo ni escribe la asignación', async () => {
    await expect(addAssignment(dependencies)(request)).rejects.toMatchObject({
      code: 'BUS_INACTIVE',
      httpStatus: 409,
    });
    expect(dependencies.routeSheetAssignmentRepository.save).not.toHaveBeenCalled();
  });

  test('un día de parada de un bus inactivo se admite: no lo pone en servicio', async () => {
    const result = await addRestDay(dependencies)(request);
    expect(result.id).toBe(sheet.id);
    expect(dependencies.routeSheetRestDayRepository.save).toHaveBeenCalled();
  });
});

describe('editor de la hoja', () => {
  test('informa el estado de cada bus para no ofrecer los inactivos', async () => {
    const routeSheetId = randomUUID();
    const active = bus('ACTIVE');
    const inactive = bus('INACTIVE', { unitNumber: 8, plate: 'TBM-0902' });
    const legacy = bus(undefined, { unitNumber: 9, plate: 'TBM-0903' });
    const execute = getEditor({
      editorRepository: {
        findSnapshot: jest.fn(async () => ({
          sheet: { id: routeSheetId, cooperativeId, busGroupId },
          programming: { programming: null },
          tariff: { tariff: null },
        })),
      },
      busQueryPort: { findByBusGroupId: jest.fn(async () => [active, inactive, legacy]) },
      busGroupQueryPort: {
        findById: jest.fn(async () => ({
          id: busGroupId,
          cooperative_id: cooperativeId,
          name: 'Grupo QA',
        })),
      },
      frequencyQueryPort: {
        findActiveByCooperativeId: jest.fn(async () => []),
        findWithStops: jest.fn(),
      },
    });

    const result = await execute({ routeSheetId, cooperativeId });

    expect(result.buses.map((b) => [b.unitNumber, b.status])).toEqual([
      [7, 'ACTIVE'],
      [8, 'INACTIVE'],
      [9, 'ACTIVE'],
    ]);
  });
});
