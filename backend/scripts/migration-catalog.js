const { readdir } = require('node:fs/promises');
const path = require('node:path');

const historicalNames = Object.freeze([
  '1793145600000-create-bookings',
  '1793232000000-booking-creation-idempotency',
  '1793740000000-booking-payment-read-context',
]);
const activeNames = Object.freeze([
  '1792100000000-infrastructure',
  '1792100001000-authentication',
  '1792280000000-create-cooperatives',
  '1792280001000-user-cooperative-integrity',
  '1792280002000-unique-cooperative-admin',
  '1792460000000-frequencies',
  '1792460001000-frequency-segment-price-precision',
  '1792470000000-create-bus-groups',
  '1792480000000-create-route-sheets',
  '1793123000000-payment-proofs-and-outbox',
  '1793130000000-payment-proof-approvals',
  '1793140000000-payment-proof-approval-intents',
  '1793440000000-register-buses',
  '1793570000000-route-sheet-draft-tariffs',
  '1793570001000-freeze-route-sheet-tariffs',
  '1793650000000-route-sheet-programming',
  '1793730000000-commercial-trips',
  '1793740000000-allow-vip-bus-seats',
  '1793820000000-install-bookings',
  '1793910000000-booking-proof-receipts',
  '1794000000000-payment-booking-identifiers',
  '1794080000000-protect-bus-seats',
  '1794086400000-payment-proof-upload-provenance',
  '1794090000000-booking-sale-lifecycle',
  '1794100000000-payment-proof-rejection',
  '1794110000000-booking-guest-access',
  '1794160000000-route-sheet-renewals',
  '1794250000000-booking-commercial-totals',
  '1794260000000-booking-benefit-reviews',
  '1794270000000-identify-accessible-bus-spaces',
  '1794280000000-auth-password-reset-actions',
  '1794290000000-index-password-reset-attempt-retention',
  '1794300000000-index-password-reset-action-retention',
  '1794310000000-create-tickets',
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
const migrationsDirectory = path.join(__dirname, '../migrations');
// node-pg-migrate ancla este patrón; preservar explícitamente su exclusión de ocultos.
const ignorePattern = `(?:\\..*|(?:${historicalNames.join('|')})\\.js)`;

class MigrationSafetyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'MigrationSafetyError';
    this.code = code;
  }
}

function validateCatalog(entries) {
  const visible = entries.filter(({ name }) => !new RegExp(`^${ignorePattern}$`).test(name));
  const names = visible.map(({ name }) => name).sort();
  if (
    visible.some((entry) => !entry.isFile()) ||
    names.length !== activeNames.length ||
    names.some((name, index) => name !== activeNames[index] + '.js')
  ) {
    throw new MigrationSafetyError(
      'MIGRATION_CATALOG_INVALID',
      'El catálogo de migraciones no coincide con los archivos activos. Revise la versión del proyecto.',
    );
  }
}

async function assertCatalog() {
  validateCatalog(await readdir(migrationsDirectory, { withFileTypes: true }));
}

function validateHistory(names) {
  if (names.some((name) => historicalNames.includes(name))) {
    throw new MigrationSafetyError(
      'MIGRATION_HISTORY_UNSUPPORTED',
      'El historial contiene migraciones originales de Reservas. Esta base requiere un plan de actualización aparte; no se aplicaron cambios.',
    );
  }
  if (names.length > activeNames.length || names.some((name, i) => name !== activeNames[i])) {
    throw new MigrationSafetyError(
      'MIGRATION_HISTORY_UNEXPECTED',
      'Historial de migraciones inesperado: se exige un prefijo ordenado del catálogo activo. No se aplicaron cambios.',
    );
  }
}

module.exports = {
  activeNames,
  historicalNames,
  migrationsDirectory,
  ignorePattern,
  MigrationSafetyError,
  validateCatalog,
  assertCatalog,
  validateHistory,
};
