const HEADERS = [
  'Nombre',
  'RUC',
  'Correo electrónico',
  'Teléfono',
  'Dirección',
  'Fecha de registro',
];
const CSV_DELIMITER = ';';
const TEXT_COLUMN_INDICES = new Set([1, 3]);

function formatValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function escapeField(value, preserveAsText = false) {
  const text = formatValue(value);
  const requiresTextMarker = preserveAsText && text.length > 0;
  const requiresFormulaMarker = /^[\s\uFEFF]*[=+\-@]/u.test(text);
  const safeText = requiresTextMarker || requiresFormulaMarker ? "'" + text : text;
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
  return `\uFEFF${rows
    .map((row, rowIndex) =>
      row
        .map((value, columnIndex) =>
          escapeField(value, rowIndex > 0 && TEXT_COLUMN_INDICES.has(columnIndex)),
        )
        .join(CSV_DELIMITER),
    )
    .join('\r\n')}\r\n`;
}

module.exports = createCooperativesCsv;
