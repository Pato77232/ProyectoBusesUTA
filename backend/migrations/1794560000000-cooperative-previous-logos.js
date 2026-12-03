// CRF-000066: conserva el logo anterior de cada cooperativa para poder restituirlo.
// Reversión: elimina solo el logo anterior; el logo vigente (cooperative_logos) no cambia.
exports.up = (pgm) => {
  pgm.createTable('cooperative_previous_logos', {
    cooperative_id: { type: 'uuid', primaryKey: true, references: 'cooperatives(id)' },
    content_type: {
      type: 'text',
      notNull: true,
      check: "content_type IN ('image/png', 'image/jpeg')",
    },
    size: { type: 'integer', notNull: true, check: 'size > 0 AND size <= 1048576' },
    bytes: { type: 'bytea', notNull: true },
    replaced_at: { type: 'timestamptz', notNull: true, default: pgm.func('CURRENT_TIMESTAMP') },
  });
  pgm.addConstraint('cooperative_previous_logos', 'cooperative_previous_logos_size_matches', {
    check: 'octet_length(bytes) = size',
  });
};

exports.down = (pgm) => {
  pgm.dropTable('cooperative_previous_logos');
};
