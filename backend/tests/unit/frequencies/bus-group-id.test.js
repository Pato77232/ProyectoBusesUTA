const { createBusGroupId } = require('../../../src/modules/frequencies/domain/bus-group-id');
const { FrequencyValidationError } = require('../../../src/modules/frequencies/domain/frequency-error');

const GROUP_ID = '10000000-0000-4000-8000-000000000001';

test('normaliza el identificador UUID del grupo de buses', () => {
  expect(createBusGroupId(GROUP_ID.toUpperCase())).toBe(GROUP_ID);
});

test.each([undefined, null, '', 'grupo-a', {}, GROUP_ID.replace('4', '6')])(
  'rechaza un identificador de grupo inválido: %p',
  (value) => {
    expect(() => createBusGroupId(value)).toThrow(FrequencyValidationError);
  },
);
