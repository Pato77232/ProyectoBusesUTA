const {
  activeNames,
  historicalNames,
  ignorePattern,
  validateCatalog,
  validateHistory,
} = require('../../scripts/migration-catalog');
const { transactionClient } = require('../../scripts/migrate');
const entry = (name) => ({ name, isFile: () => true });
const files = () => activeNames.map((name) => entry(name + '.js'));

test('catálogo explícito conserva la cadena de develop, Pagos, protección, renovación y totales', () => {
  // CRF-000053: conserva la cadena y agrega frecuencias (develop) y catálogos.
  // C-17 (develop) agrega lugares y cantones; CRF-000059, el estado; CRF-000060, el perfil;
  // CRF-000049 (hotfix de main), los reemplazos de bus; CRF-000023, el perfil del cliente;
  // CRF-000046, las paradas por cantón; CRF-000048, el historial de hojas de ruta;
  // CRF-000066, el logo anterior de la cooperativa; CRF-000069, el abordaje de los boletos;
  // CRF-000043, una frecuencia por bus y día en el calendario diario; CRF-000065, la publicidad;
  // CRF-000030, el rol chofer y la operación de viajes del chofer.
  expect(activeNames).toHaveLength(61);
  expect(activeNames[56]).toBe('1794590000000-advertising-contracts');
  expect(activeNames[57]).toBe('1794600000000-advertising-agreement-reference');
  expect(activeNames[58]).toBe('1794610000000-advertising-planned-routes');
  expect(activeNames[59]).toBe('1794620000000-driver-role');
  expect(activeNames[60]).toBe('1794630000000-trip-driver-operations');
  expect(activeNames[42]).toBe('1794420000000-link-frequencies-to-bus-groups');
  expect(activeNames[43]).toBe('1794430000000-bus-catalogs');
  expect(activeNames[44]).toBe('1794430000000-daily-route-rotation');
  expect(activeNames[45]).toBe('1794440000000-create-places');
  expect(activeNames[46]).toBe('1794440000001-link-frequency-cantons');
  expect(activeNames[47]).toBe('1794450000000-cooperative-status');
  expect(activeNames[48]).toBe('1794460000000-cooperative-profile');
  expect(activeNames[50]).toBe('1794520000000-customer-profiles');
  expect(activeNames[51]).toBe('1794530000000-link-frequency-stops-to-cantons');
  expect(activeNames[52]).toBe('1794540000000-create-route-sheet-versions');
  expect(activeNames[53]).toBe('1794560000000-cooperative-previous-logos');
  expect(activeNames[54]).toBe('1794570000000-ticket-boardings');
  expect(activeNames[55]).toBe('1794580000000-route-rotation-bus-day');
  expect(activeNames[40]).toBe('1794400000000-custom-seat-layouts');
  expect(activeNames[16]).toBe('1793730000000-commercial-trips');
  expect(activeNames[17]).toBe('1793740000000-allow-vip-bus-seats');
  expect(activeNames[18]).toBe('1793820000000-install-bookings');
  expect(activeNames[19]).toBe('1793910000000-booking-proof-receipts');
  expect(activeNames[20]).toBe('1794000000000-payment-booking-identifiers');
  expect(activeNames[21]).toBe('1794080000000-protect-bus-seats');
  expect(activeNames[22]).toBe('1794086400000-payment-proof-upload-provenance');
  expect(activeNames[23]).toBe('1794090000000-booking-sale-lifecycle');
  expect(activeNames[24]).toBe('1794100000000-payment-proof-rejection');
  expect(activeNames[25]).toBe('1794110000000-booking-guest-access');
  expect(activeNames[26]).toBe('1794160000000-route-sheet-renewals');
  expect(activeNames[27]).toBe('1794250000000-booking-commercial-totals');
  expect(activeNames[28]).toBe('1794260000000-booking-benefit-reviews');
  expect(activeNames[29]).toBe('1794270000000-identify-accessible-bus-spaces');
  expect(activeNames[30]).toBe('1794280000000-auth-password-reset-actions');
  expect(activeNames[31]).toBe('1794290000000-index-password-reset-attempt-retention');
  expect(activeNames[32]).toBe('1794300000000-index-password-reset-action-retention');
  expect(activeNames[33]).toBe('1794310000000-create-tickets');
  expect(activeNames[34]).toBe('1794320000000-booking-benefit-requests');
  expect(activeNames[35]).toBe('1794330000000-booking-benefit-request-reviews');
  expect(activeNames[36]).toBe('1794350000000-auth-guest-email-access');
  expect(activeNames[37]).toBe('1794360000000-booking-guest-contact');
  expect(activeNames[38]).toBe('1794370000000-booking-counter-cash-sales');
  expect(activeNames[39]).toBe('1794380000000-bus-operational-status');
  expect(activeNames[41]).toBe('1794410000000-cooperative-seat-types');
  expect(activeNames[49]).toBe('1794500000000-route-sheet-bus-replacements');
  expect(() => validateHistory(activeNames.slice(0, 22))).not.toThrow();
  expect(new Set(activeNames).size).toBe(activeNames.length);
  expect([...activeNames].sort()).toEqual(activeNames);
  expect(() => validateCatalog(files())).not.toThrow();
});

test('el filtro anclado preserva ocultos y excluye exactamente originales', () => {
  const filter = new RegExp(`^${ignorePattern}$`);
  for (const name of ['.gitkeep', '.oculta.js', ...historicalNames.map((n) => n + '.js')]) {
    expect(filter.test(name)).toBe(true);
  }
  for (const name of [...activeNames.map((n) => n + '.js'), historicalNames[0] + '-otro.js']) {
    expect(filter.test(name)).toBe(false);
  }
  expect(() =>
    validateCatalog([
      ...files(),
      entry('.gitkeep'),
      ...historicalNames.map((n) => entry(n + '.js')),
    ]),
  ).not.toThrow();
});

test.each(['extra', 'missing', 'symlink'])('rechaza catálogo %s antes de usarlo', (kind) => {
  const entries = files();
  if (kind === 'extra') entries.push(entry('1793900000000-unknown.js'));
  if (kind === 'missing') entries.pop();
  if (kind === 'symlink') entries[0].isFile = () => false;
  expect(() => validateCatalog(entries)).toThrow(
    expect.objectContaining({ code: 'MIGRATION_CATALOG_INVALID' }),
  );
});

test('acepta únicamente prefijos conocidos, incluida base vacía y esquema ya instalado', () => {
  for (let length = 0; length <= activeNames.length; length += 1) {
    expect(() => validateHistory(activeNames.slice(0, length))).not.toThrow();
  }
});

test.each(historicalNames)('rechaza el original %s incluso tras el catálogo completo', (name) => {
  expect(() => validateHistory([...activeNames, name])).toThrow(
    expect.objectContaining({ code: 'MIGRATION_HISTORY_UNSUPPORTED' }),
  );
});

test.each([
  ['unknown'],
  [activeNames[1]],
  [activeNames[0], activeNames[2]],
  [activeNames[1], activeNames[0]],
  [activeNames[0], activeNames[0]],
  [...activeNames, 'extra'],
])('rechaza historia no prefijo %#', (...names) => {
  expect(() => validateHistory(names)).toThrow(
    expect.objectContaining({ code: 'MIGRATION_HISTORY_UNEXPECTED' }),
  );
});

test('adapta solo los límites del batch a savepoints y delega SQL/argumentos intactos', async () => {
  const client = { query: jest.fn().mockResolvedValue({ rows: [] }) };
  const adapter = transactionClient(client);
  await adapter.query('BEGIN');
  await adapter.query('SELECT $1::text', ['dato']);
  await adapter.query('COMMIT');
  await adapter.query('ROLLBACK');
  expect(client.query.mock.calls).toEqual([
    ['SAVEPOINT migration_batch'],
    ['SELECT $1::text', ['dato']],
    ['RELEASE SAVEPOINT migration_batch'],
    ['ROLLBACK TO SAVEPOINT migration_batch'],
  ]);
});

test('la actualización desde develop conserva sus 34 migraciones como prefijo exacto', () => {
  expect(() => validateHistory(activeNames.slice(0, 34))).not.toThrow();
  expect(activeNames.slice(34)).toEqual([
    '1794320000000-booking-benefit-requests',
    '1794330000000-booking-benefit-request-reviews',
    '1794350000000-auth-guest-email-access',
    '1794360000000-booking-guest-contact',
    '1794370000000-booking-counter-cash-sales',
    '1794380000000-bus-operational-status',
    '1794400000000-custom-seat-layouts',
    '1794410000000-cooperative-seat-types',
    '1794420000000-link-frequencies-to-bus-groups',
    '1794430000000-bus-catalogs',
    '1794430000000-daily-route-rotation',
    '1794440000000-create-places',
    '1794440000001-link-frequency-cantons',
    '1794450000000-cooperative-status',
    '1794460000000-cooperative-profile',
    '1794500000000-route-sheet-bus-replacements',
    '1794520000000-customer-profiles',
    '1794530000000-link-frequency-stops-to-cantons',
    '1794540000000-create-route-sheet-versions',
    '1794560000000-cooperative-previous-logos',
    '1794570000000-ticket-boardings',
    '1794580000000-route-rotation-bus-day',
    '1794590000000-advertising-contracts',
    '1794600000000-advertising-agreement-reference',
    '1794610000000-advertising-planned-routes',
    '1794620000000-driver-role',
    '1794630000000-trip-driver-operations',
  ]);
});
