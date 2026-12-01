const createCooperativesCsv = require('../../../src/modules/tenants/interfaces/cooperatives-csv');

test('genera encabezados UTF-8 y filas CSV con caracteres especiales escapados', () => {
  const csv = createCooperativesCsv([
    {
      name: 'Águila, "Express"',
      ruc: '0012345678901',
      email: 'contacto@example.ec',
      phone: null,
      address: 'Calle 1,\r\nAmbato',
      created_at: new Date('2026-11-30T12:00:00.000Z'),
    },
  ]);

  expect(csv).toBe(
    '\uFEFF"Nombre","RUC","Correo electrónico","Teléfono","Dirección","Fecha de registro"\r\n' +
      '"Águila, ""Express""","0012345678901","contacto@example.ec","","Calle 1,\r\nAmbato","2026-11-30T12:00:00.000Z"\r\n',
  );
});

test('un catálogo vacío conserva el encabezado y el terminador de fila', () => {
  expect(createCooperativesCsv([])).toBe(
    '\uFEFF"Nombre","RUC","Correo electrónico","Teléfono","Dirección","Fecha de registro"\r\n',
  );
});
