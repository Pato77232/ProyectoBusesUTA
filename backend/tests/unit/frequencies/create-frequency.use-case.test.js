const createFrequencyUseCase = require('../../../src/modules/frequencies/application/create-frequency.use-case');
const { createFrequency } = require('../../../src/modules/frequencies/domain/frequency');
const {
  FrequencyRequiresAntResolutionError,
  FrequencySegmentPricesMismatchError,
  FrequencyAlreadyExistsError,
  FrequencyValidationError,
  FrequencyError,
  BusGroupNotFoundError,
} = require('../../../src/modules/frequencies/domain/frequency-error');

const valid = {
  bus_group_id: '10000000-0000-4000-8000-000000000001',
  origin: 'Ambato',
  destination: 'Quito',
  departure_time: '14:00',
  ant_resolution_number: 'ANT-2026-000123',
  segment_prices: [8.5],
};

test('crea la frecuencia cuando el usuario es COOPERATIVE_ADMIN de la cooperativa', async () => {
  // Arrange
  const frequency = createFrequency(valid);
  const repository = {
    create: jest.fn().mockResolvedValue({ id: 'uuid-123', ...frequency }),
  };
  const busGroupQueries = { findById: jest.fn().mockResolvedValue({ id: valid.bus_group_id }) };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries });

  // Act
  const result = await useCase(valid, { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' });

  // Assert
  expect(repository.create).toHaveBeenCalledTimes(1);
  expect(repository.create).toHaveBeenCalledWith('coop-1', frequency);
  expect(busGroupQueries.findById).toHaveBeenCalledWith(valid.bus_group_id, 'coop-1');
  expect(result).toEqual({ id: 'uuid-123', ...frequency });
});

test('rechaza a usuarios sin rol COOPERATIVE_ADMIN', async () => {
  // Arrange
  const repository = { create: jest.fn() };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries: { findById: jest.fn() } });

  // Act / Assert
  await expect(useCase(valid, { role: 'CUSTOMER' })).rejects.toBeInstanceOf(FrequencyError);
  await expect(useCase(valid, { role: 'CUSTOMER' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  expect(repository.create).not.toHaveBeenCalled();
});

test('rechaza cuando el actor no tiene cooperative_id', async () => {
  // Arrange
  const repository = { create: jest.fn() };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries: { findById: jest.fn() } });

  // Act / Assert
  await expect(useCase(valid, { role: 'COOPERATIVE_ADMIN' })).rejects.toMatchObject({
    code: 'FORBIDDEN',
  });
  expect(repository.create).not.toHaveBeenCalled();
});

test('propaga FrequencyRequiresAntResolutionError del dominio', async () => {
  // Arrange
  const input = { ...valid, ant_resolution_number: '' };
  const repository = { create: jest.fn() };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries: { findById: jest.fn() } });

  // Act / Assert
  await expect(
    useCase(input, { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' }),
  ).rejects.toBeInstanceOf(FrequencyRequiresAntResolutionError);
  expect(repository.create).not.toHaveBeenCalled();
});

test('propaga FrequencySegmentPricesMismatchError del dominio', async () => {
  // Arrange
  const input = { ...valid, segment_prices: [] };
  const repository = { create: jest.fn() };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries: { findById: jest.fn() } });

  // Act / Assert
  await expect(
    useCase(input, { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' }),
  ).rejects.toBeInstanceOf(FrequencySegmentPricesMismatchError);
  expect(repository.create).not.toHaveBeenCalled();
});

test('propaga FrequencyValidationError del dominio', async () => {
  // Arrange
  const input = { ...valid, origin: 'Quito', destination: 'Quito' };
  const repository = { create: jest.fn() };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries: { findById: jest.fn() } });

  // Act / Assert
  await expect(
    useCase(input, { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' }),
  ).rejects.toBeInstanceOf(FrequencyValidationError);
  expect(repository.create).not.toHaveBeenCalled();
});

test('propaga FrequencyAlreadyExistsError del repositorio', async () => {
  // Arrange
  const repository = { create: jest.fn().mockRejectedValue(new FrequencyAlreadyExistsError()) };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries: { findById: jest.fn().mockResolvedValue({ id: valid.bus_group_id }) } });

  // Act / Assert
  await expect(
    useCase(valid, { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' }),
  ).rejects.toBeInstanceOf(FrequencyAlreadyExistsError);
});

test('rechaza un grupo inexistente o ajeno antes de guardar la frecuencia', async () => {
  const repository = { create: jest.fn() };
  const busGroupQueries = { findById: jest.fn().mockResolvedValue(null) };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries });

  await expect(
    useCase(valid, { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' }),
  ).rejects.toBeInstanceOf(BusGroupNotFoundError);
  expect(repository.create).not.toHaveBeenCalled();
});

test('resuelve los nombres oficiales y conserva las referencias al crear la frecuencia', async () => {
  const repository = {
    findCantons: jest.fn().mockResolvedValue(new Map([['1801', 'Ambato'], ['1701', 'Quito']])),
    create: jest.fn(),
  };
  const busGroupQueries = { findById: jest.fn().mockResolvedValue({ id: valid.bus_group_id }) };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries });
  const codes = { origin_canton_code: '1801', destination_canton_code: '1701' };
  const actor = { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' };

  await useCase({ ...valid, ...codes, origin: 'Texto distinto' }, actor);

  expect(repository.create).toHaveBeenCalledWith('coop-1', { ...createFrequency(valid), ...codes });
  await expect(
    useCase({ ...valid, ...codes, origin_canton_code: 'desconocido' }, actor),
  ).rejects.toBeInstanceOf(FrequencyValidationError);
  expect(repository.create).toHaveBeenCalledTimes(1);
});

test('resuelve las paradas del catálogo en orden y rechaza códigos desconocidos o repetidos', async () => {
  const repository = {
    findCantons: jest.fn().mockResolvedValue(
      new Map([['1801', 'Ambato'], ['1701', 'Quito'], ['0501', 'Latacunga'], ['0601', 'Riobamba']]),
    ),
    create: jest.fn(),
  };
  const busGroupQueries = { findById: jest.fn().mockResolvedValue({ id: valid.bus_group_id }) };
  const useCase = createFrequencyUseCase({ repository, busGroupQueries });
  const actor = { role: 'COOPERATIVE_ADMIN', cooperative_id: 'coop-1' };
  const input = {
    ...valid,
    origin_canton_code: '1801',
    destination_canton_code: '1701',
    stop_canton_codes: ['0601', '0501'],
    segment_prices: [4, 5, 6],
  };

  await useCase(input, actor);
  expect(repository.create).toHaveBeenCalledWith('coop-1', expect.objectContaining({
    stops: ['Riobamba', 'Latacunga'],
    stop_canton_codes: ['0601', '0501'],
  }));
  for (const invalid of [['1801'], ['1701'], ['0501', '0501'], ['inexistente']]) {
    await expect(useCase({ ...input, stop_canton_codes: invalid }, actor))
      .rejects.toBeInstanceOf(FrequencyValidationError);
  }
  expect(repository.create).toHaveBeenCalledTimes(1);
});
