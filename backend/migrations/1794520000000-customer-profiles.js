// CRF-000023 (C-23): perfil del cliente. La cédula identifica al cliente (única) y la
// facturación es opcional, pero se guarda completa o no se guarda.
const BILLING = [
  'billing_identification',
  'billing_name',
  'billing_address',
  'billing_phone',
  'billing_email',
];

exports.up = (pgm) => {
  pgm.createTable('customer_profiles', {
    user_id: { type: 'uuid', primaryKey: true, references: 'users(id)' },
    identification_number: {
      type: 'text',
      notNull: true,
      check: "identification_number ~ '^[0-9]{10}$'",
    },
    full_name: {
      type: 'text',
      notNull: true,
      check: 'char_length(full_name) BETWEEN 1 AND 120',
    },
    birth_date: { type: 'date', notNull: true },
    billing_identification: {
      type: 'text',
      check: "billing_identification ~ '^([0-9]{10}|[0-9]{13})$'",
    },
    billing_name: { type: 'text', check: 'char_length(billing_name) BETWEEN 1 AND 150' },
    billing_address: { type: 'text', check: 'char_length(billing_address) BETWEEN 1 AND 200' },
    billing_phone: { type: 'text', check: "billing_phone ~ '^[0-9]{9,10}$'" },
    billing_email: { type: 'text', check: 'char_length(billing_email) <= 254' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('CURRENT_TIMESTAMP') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('CURRENT_TIMESTAMP') },
  });
  pgm.addConstraint('customer_profiles', 'customer_profiles_identification_unique', {
    unique: 'identification_number',
  });
  pgm.addConstraint('customer_profiles', 'customer_profiles_billing_complete', {
    check: `num_nonnulls(${BILLING.join(', ')}) IN (0, ${BILLING.length})`,
  });
};

exports.down = (pgm) => {
  pgm.dropTable('customer_profiles');
};
