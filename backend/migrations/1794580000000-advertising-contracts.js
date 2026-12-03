exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE advertising_contracts (
      cooperative_id uuid PRIMARY KEY REFERENCES cooperatives(id),
      monthly_quota integer NOT NULL CHECK (monthly_quota >= 0),
      recorded_by uuid NOT NULL REFERENCES users(id),
      updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
    );
    CREATE TABLE advertising_routes (
      id uuid PRIMARY KEY,
      cooperative_id uuid NOT NULL REFERENCES advertising_contracts(cooperative_id),
      month date NOT NULL CHECK (extract(day from month) = 1),
      origin text NOT NULL CHECK (origin <> ''),
      destination text NOT NULL CHECK (destination <> '' AND destination <> origin),
      active boolean NOT NULL DEFAULT true,
      created_by uuid NOT NULL REFERENCES users(id),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      deactivated_at timestamptz
    );
    CREATE UNIQUE INDEX advertising_routes_active_unique
      ON advertising_routes(cooperative_id, month, origin, destination) WHERE active;
  `);
};

exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM advertising_contracts) OR EXISTS (SELECT 1 FROM advertising_routes) THEN
      RAISE EXCEPTION 'No se puede eliminar publicidad con datos registrados';
    END IF;
  END $$`);
  pgm.dropTable('advertising_routes');
  pgm.dropTable('advertising_contracts');
};
