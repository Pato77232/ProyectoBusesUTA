// FLEET-11 (CRF-000001): estado operativo del bus. Las unidades existentes quedan activas.
exports.up = (pgm) => {
  pgm.sql(`ALTER TABLE buses ADD COLUMN status text NOT NULL DEFAULT 'ACTIVE'
      CONSTRAINT buses_status_check CHECK (status IN ('ACTIVE', 'INACTIVE'));`);
};
exports.down = (pgm) => {
  pgm.sql('ALTER TABLE buses DROP COLUMN status;');
};
