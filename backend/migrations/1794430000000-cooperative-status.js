// CRF-000059: la baja de una cooperativa conserva los datos y cambia su disponibilidad.
exports.up = (pgm) => {
  pgm.addColumn('cooperatives', {
    status: {
      type: 'text',
      notNull: true,
      default: 'ACTIVE',
    },
  });
  pgm.addConstraint('cooperatives', 'cooperatives_status_check', {
    check: "status IN ('ACTIVE', 'INACTIVE')",
  });
};

exports.down = (pgm) => {
  pgm.sql(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM cooperatives WHERE status = 'INACTIVE') THEN
        RAISE EXCEPTION 'No se puede revertir la migración: hay cooperativas INACTIVE.';
      END IF;
    END $$;
  `);
  pgm.dropConstraint('cooperatives', 'cooperatives_status_check');
  pgm.dropColumn('cooperatives', 'status');
};
