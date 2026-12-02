// CRF-000049: sustitución de un bus en una hoja publicada. Solo se agregan filas; la
// historia comercial (route_sheet_trips e inventarios) no se modifica.
exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE route_sheet_bus_replacements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cooperative_id uuid NOT NULL, route_sheet_id uuid NOT NULL,
      from_bus_id uuid NOT NULL, to_bus_id uuid NOT NULL CHECK(to_bus_id<>from_bus_id),
      effective_from timestamptz NOT NULL,
      reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),
      created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(id,route_sheet_id,cooperative_id),
      FOREIGN KEY(route_sheet_id,cooperative_id) REFERENCES route_sheets(id,cooperative_id) ON DELETE RESTRICT
    );
    CREATE TABLE route_sheet_trip_bus_replacements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
      replacement_id uuid NOT NULL, cooperative_id uuid NOT NULL, route_sheet_id uuid NOT NULL,
      trip_id uuid NOT NULL REFERENCES route_sheet_trips(id) ON DELETE RESTRICT,
      from_bus_id uuid NOT NULL, to_bus_id uuid NOT NULL CHECK(to_bus_id<>from_bus_id),
      snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND snapshot ? 'seats'
        AND jsonb_typeof(snapshot->'seats')='array' AND jsonb_array_length(snapshot->'seats')>0),
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(replacement_id,trip_id),
      FOREIGN KEY(replacement_id,route_sheet_id,cooperative_id)
        REFERENCES route_sheet_bus_replacements(id,route_sheet_id,cooperative_id) ON DELETE RESTRICT
    );
    CREATE INDEX route_trip_bus_replacements_trip_idx
      ON route_sheet_trip_bus_replacements(cooperative_id,trip_id,sequence DESC);
    CREATE INDEX route_trip_bus_replacements_bus_idx
      ON route_sheet_trip_bus_replacements(cooperative_id,to_bus_id);
  `);
  for (const table of ['route_sheet_bus_replacements', 'route_sheet_trip_bus_replacements'])
    pgm.sql(`CREATE TRIGGER ${table}_immutable BEFORE UPDATE OR DELETE ON ${table}
      FOR EACH ROW EXECUTE FUNCTION protect_route_commercial_record();`);
};

exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN IF EXISTS(SELECT 1 FROM route_sheet_bus_replacements)
      OR EXISTS(SELECT 1 FROM route_sheet_trip_bus_replacements) THEN
    RAISE EXCEPTION 'No se puede revertir con sustituciones de bus registradas.';
    END IF; END $$;
    DROP TABLE route_sheet_trip_bus_replacements,route_sheet_bus_replacements;`);
};
