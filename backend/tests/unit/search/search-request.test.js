const createSearchRequest = require('../../../src/modules/search/domain/search-request');

const base = { origin: 'Loja', destination: 'Ambato', date: '2030-01-01' };

test.each(['1', '5', '10', 1, 5, 10])('acepta %p pasajeros', (passengers) => {
  expect(createSearchRequest({ ...base, passengers }).passengers).toBe(Number(passengers));
});

test.each(['0', '11', '1.5', '05', '', [], null, true])(
  'rechaza cantidad inválida %p',
  (passengers) => {
    expect(() => createSearchRequest({ ...base, passengers })).toThrow(
      expect.objectContaining({ code: 'SEARCH_INVALID' }),
    );
  },
);

test('conserva la búsqueda existente cuando no se envía la cantidad', () => {
  expect(createSearchRequest(base)).toEqual(base);
});
