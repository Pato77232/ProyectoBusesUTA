// CRF-000069: registro del abordaje de cada boleto (una sola vez).
// Reversión: elimina solo el registro de abordajes; los boletos no cambian.
exports.up = (pgm) => {
  pgm.sql(`ALTER TABLE tickets
    ADD COLUMN boarded_at timestamptz,
    ADD COLUMN boarded_by text CHECK (boarded_by IS NULL OR length(btrim(boarded_by)) > 0),
    ADD CONSTRAINT tickets_boarding_consistent CHECK ((boarded_at IS NULL) = (boarded_by IS NULL));`);
};

exports.down = (pgm) => {
  pgm.sql(`ALTER TABLE tickets
    DROP CONSTRAINT tickets_boarding_consistent,
    DROP COLUMN boarded_by,
    DROP COLUMN boarded_at;`);
};
