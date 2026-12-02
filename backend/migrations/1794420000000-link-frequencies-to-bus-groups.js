// CRF-000040: cada frecuencia queda ligada a un grupo de buses de su cooperativa.
// Las cooperativas con frecuencias históricas deben tener exactamente un grupo para
// permitir una migración determinista; de otro modo se aborta sin modificar datos.
exports.up = (pgm) => {
  pgm.sql('ALTER TABLE frequencies ADD COLUMN bus_group_id uuid;');
  pgm.sql(`
    DO $$
    DECLARE invalid_cooperative uuid;
    BEGIN
      SELECT f.cooperative_id INTO invalid_cooperative
      FROM frequencies f
      LEFT JOIN bus_groups bg ON bg.cooperative_id = f.cooperative_id
      GROUP BY f.cooperative_id
      HAVING COUNT(DISTINCT bg.id) <> 1
      LIMIT 1;
      IF invalid_cooperative IS NOT NULL THEN
        RAISE EXCEPTION 'No se puede asociar frecuencias históricas de la cooperativa %: debe existir exactamente un grupo de buses.', invalid_cooperative;
      END IF;
    END $$;
  `);
  pgm.sql(`
    UPDATE frequencies f
    SET bus_group_id = bg.id
    FROM bus_groups bg
    WHERE bg.cooperative_id = f.cooperative_id;
  `);
  pgm.alterColumn('frequencies', 'bus_group_id', { notNull: true });
  pgm.addConstraint('frequencies', 'frequencies_bus_group_cooperative_fk', {
    foreignKeys: {
      columns: ['bus_group_id', 'cooperative_id'],
      references: 'bus_groups(id, cooperative_id)',
      onDelete: 'RESTRICT',
    },
  });
  pgm.createIndex('frequencies', ['cooperative_id', 'bus_group_id'], {
    name: 'frequencies_cooperative_bus_group_idx',
  });
};

exports.down = (pgm) => {
  pgm.dropIndex('frequencies', ['cooperative_id', 'bus_group_id'], {
    name: 'frequencies_cooperative_bus_group_idx',
  });
  pgm.dropConstraint('frequencies', 'frequencies_bus_group_cooperative_fk');
  pgm.dropColumn('frequencies', 'bus_group_id');
};
