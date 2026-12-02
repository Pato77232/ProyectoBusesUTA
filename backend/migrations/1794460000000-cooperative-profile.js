// CRF-000060: perfil e identidad visual de la cooperativa.
const COLOR_CHECK = (column) => `${column} IS NULL OR ${column} ~ '^#[0-9a-f]{6}$'`;

exports.up = (pgm) => {
  pgm.addColumns('cooperatives', {
    description: { type: 'text' },
    primary_color: { type: 'text' },
    secondary_color: { type: 'text' },
  });
  pgm.addConstraint('cooperatives', 'cooperatives_description_length', {
    check: 'description IS NULL OR char_length(description) <= 500',
  });
  pgm.addConstraint('cooperatives', 'cooperatives_primary_color_format', {
    check: COLOR_CHECK('primary_color'),
  });
  pgm.addConstraint('cooperatives', 'cooperatives_secondary_color_format', {
    check: COLOR_CHECK('secondary_color'),
  });
  pgm.createTable('cooperative_logos', {
    cooperative_id: { type: 'uuid', primaryKey: true, references: 'cooperatives(id)' },
    content_type: {
      type: 'text',
      notNull: true,
      check: "content_type IN ('image/png', 'image/jpeg')",
    },
    size: { type: 'integer', notNull: true, check: 'size > 0 AND size <= 1048576' },
    bytes: { type: 'bytea', notNull: true },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('CURRENT_TIMESTAMP') },
  });
  pgm.addConstraint('cooperative_logos', 'cooperative_logos_size_matches', {
    check: 'octet_length(bytes) = size',
  });
};

exports.down = (pgm) => {
  pgm.dropTable('cooperative_logos');
  pgm.dropConstraint('cooperatives', 'cooperatives_secondary_color_format');
  pgm.dropConstraint('cooperatives', 'cooperatives_primary_color_format');
  pgm.dropConstraint('cooperatives', 'cooperatives_description_length');
  pgm.dropColumns('cooperatives', ['description', 'primary_color', 'secondary_color']);
};
