// CRF-000069: validación del QR del boleto al abordar.
const { boardingCode } = require('../../../src/modules/tickets/domain/boarding-code');
const createValidateBoarding = require('../../../src/modules/tickets/application/validate-boarding');

const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const clerk = { id: 'u-1', role: 'CLERK', cooperative_id: 'coop-1' };
const ticket = { id: 't-1', cooperativeId: 'coop-1', bookingId: 'b-1', seatId: 's-2', code: CODE };
const sale = {
  passengers: [
    { seatId: 's-1', fullName: 'Ana Uno' },
    { seatId: 's-2', fullName: 'Beto Dos', identificationNumber: '1710034065' },
  ],
  trip: {
    departureDate: '2030-01-01',
    origin: { locationKey: 'Ambato', departureAt: '2030-01-01T08:00:00-05:00' },
    destination: { locationKey: 'Quito', arrivalAt: '2030-01-01T10:30:00-05:00' },
  },
};
const NOW = new Date('2030-01-01T12:55:00Z');

function setup(overrides = {}) {
  const ticketRepository = {
    findByCodeForCooperative: jest.fn(async () => ticket),
    markBoarded: jest.fn(async () => ({ boardedAt: NOW })),
    findBoardedAt: jest.fn(async () => NOW),
    ...overrides.ticketRepository,
  };
  const soldBookings = {
    findSoldForBoarding: jest.fn(async () => sale),
    ...overrides.soldBookings,
  };
  const validate = createValidateBoarding({ ticketRepository, soldBookings, clock: () => NOW });
  return { validate, ticketRepository, soldBookings };
}

describe('código del boleto', () => {
  test('acepta el QR de BOLETOS-01 y el código escrito, sin importar espacios ni minúsculas', () => {
    expect(boardingCode(`TRANSVIAJE:TICKET:${CODE}`)).toBe(CODE);
    expect(boardingCode(` ${CODE.toLowerCase()} `)).toBe(CODE);
    expect(boardingCode('abcd efgh ijkl mnop qrst uvwx yz')).toBe(CODE);
  });

  test.each([
    '',
    'https://example.ec/boleto',
    'TRANSVIAJE:TICKET:',
    `TRANSVIAJE:TICKET:${CODE}1`,
    'ABCDEFGHIJKLMNOPQRSTUVWXY1',
    null,
    42,
    'A'.repeat(201),
  ])('rechaza %p', (value) => {
    expect(() => boardingCode(value)).toThrow(
      expect.objectContaining({ code: 'BOARDING_QR_INVALID', httpStatus: 400 }),
    );
  });
});

describe('validar abordaje', () => {
  test('marca el boleto y devuelve el pasajero y el viaje, sin la cédula', async () => {
    const { validate, ticketRepository, soldBookings } = setup();
    const result = await validate({ qr: `TRANSVIAJE:TICKET:${CODE}`, actor: clerk });
    expect(result).toEqual({
      status: 'BOARDED',
      code: CODE,
      boardedAt: NOW.toISOString(),
      passenger: { fullName: 'Beto Dos', number: 2, total: 2 },
      trip: {
        departureDate: '2030-01-01',
        origin: 'Ambato',
        departureAt: '2030-01-01T08:00:00-05:00',
        destination: 'Quito',
        arrivalAt: '2030-01-01T10:30:00-05:00',
      },
    });
    expect(JSON.stringify(result)).not.toContain('1710034065');
    expect(ticketRepository.findByCodeForCooperative).toHaveBeenCalledWith({
      code: CODE,
      cooperativeId: 'coop-1',
    });
    expect(soldBookings.findSoldForBoarding).toHaveBeenCalledWith({
      bookingId: 'b-1',
      cooperativeId: 'coop-1',
    });
    expect(ticketRepository.markBoarded).toHaveBeenCalledWith({
      ticketId: 't-1',
      boardedAt: NOW,
      boardedBy: 'u-1',
    });
  });

  test('un boleto ya abordado responde ALREADY_BOARDED con la hora y no vuelve a marcarse', async () => {
    const used = new Date('2030-01-01T12:40:00Z');
    const { validate, ticketRepository } = setup({
      ticketRepository: {
        findByCodeForCooperative: jest.fn(async () => ({ ...ticket, boardedAt: used })),
      },
    });
    await expect(validate({ qr: CODE, actor: clerk })).resolves.toEqual({
      status: 'ALREADY_BOARDED',
      code: CODE,
      boardedAt: used.toISOString(),
    });
    expect(ticketRepository.markBoarded).not.toHaveBeenCalled();
  });

  test('si otra validación ganó la carrera responde ALREADY_BOARDED (C2)', async () => {
    const { validate } = setup({ ticketRepository: { markBoarded: jest.fn(async () => null) } });
    await expect(validate({ qr: CODE, actor: clerk })).resolves.toMatchObject({
      status: 'ALREADY_BOARDED',
      boardedAt: NOW.toISOString(),
    });
  });

  test('boleto inexistente, de otra cooperativa o sin venta aprobada responde 404', async () => {
    const missing = setup({
      ticketRepository: { findByCodeForCooperative: jest.fn(async () => null) },
    });
    await expect(missing.validate({ qr: CODE, actor: clerk })).rejects.toMatchObject({
      code: 'BOARDING_TICKET_NOT_FOUND',
      httpStatus: 404,
    });
    const unpaid = setup({ soldBookings: { findSoldForBoarding: jest.fn(async () => null) } });
    await expect(unpaid.validate({ qr: CODE, actor: clerk })).rejects.toMatchObject({
      code: 'BOARDING_TICKET_NOT_FOUND',
    });
    expect(unpaid.ticketRepository.markBoarded).not.toHaveBeenCalled();
  });

  test.each([
    ['cliente', { id: 'c', role: 'CUSTOMER' }],
    ['sistema', { id: 's', role: 'SYSTEM_ADMIN', cooperative_id: null }],
    ['sin cooperativa', { id: 'x', role: 'CLERK' }],
    ['sin sesión', undefined],
  ])('%s no puede validar', async (_name, actor) => {
    const { validate, ticketRepository } = setup();
    await expect(validate({ qr: CODE, actor })).rejects.toMatchObject({
      code: 'BOARDING_FORBIDDEN',
      httpStatus: 403,
    });
    expect(ticketRepository.findByCodeForCooperative).not.toHaveBeenCalled();
  });

  test('el administrador de la cooperativa también valida', async () => {
    const { validate } = setup();
    await expect(
      validate({ qr: CODE, actor: { ...clerk, role: 'COOPERATIVE_ADMIN' } }),
    ).resolves.toMatchObject({ status: 'BOARDED' });
  });
});
