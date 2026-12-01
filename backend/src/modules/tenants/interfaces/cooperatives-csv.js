const HEADERS = [
  'Nombre',
  'RUC',
  'Correo electrónico',
  'Teléfono',
  'Dirección',
  'Fecha de registro',
];

function formatValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function escapeField(value) {
  const text = formatValue(value);
  const safeText = /^[\s\uFEFF]*[=+\-@]/u.test(text) ? "'" + text : text;
  return '"' + safeText.replace(/"/gu, '""') + '"';
}

function createCooperativesCsv(cooperatives) {
  const rows = [
    HEADERS,
    ...cooperatives.map((cooperative) => [
      cooperative.name,
      cooperative.ruc,
      cooperative.email,
      cooperative.phone,
      cooperative.address,
      cooperative.created_at,
    ]),
  ];
  return `\uFEFF${rows.map((row) => row.map(escapeField).join(',')).join('\r\n')}\r\n`;
}

module.exports = createCooperativesCsv;
