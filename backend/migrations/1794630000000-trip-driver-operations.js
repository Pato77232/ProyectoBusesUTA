// CRF-000030 T1c y T3: chofer asignado a cada viaje publicado y su operación (inicio y fin).
// route_sheet_trips es inmutable (no admite UPDATE ni DELETE), por eso la pertenencia del viaje
// y del chofer a la cooperativa se comprueba al insertar, sin FK que obliguen a cambiar los
// TRUNCATE existentes de las pruebas.
exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE route_sheet_trip_drivers (
      trip_id uuid PRIMARY KEY,
      cooperative_id uuid NOT NULL,
      driver_id uuid NOT NULL,
      assigned_by uuid NOT NULL,
      assigned_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX route_sheet_trip_drivers_driver_idx
      ON route_sheet_trip_drivers(cooperative_id, driver_id);
    CREATE TABLE route_sheet_trip_operations (
      trip_id uuid PRIMARY KEY,
      cooperative_id uuid NOT NULL,
      driver_id uuid NOT NULL,
      started_at timestamptz NOT NULL,
      finished_at timestamptz CHECK (finished_at IS NULL OR finished_at >= started_at)
    );
  `);
};

exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM route_sheet_trip_drivers)
      OR EXISTS (SELECT 1 FROM route_sheet_trip_operations) THEN
      RAISE EXCEPTION 'Existen asignaciones u operaciones de viaje: la reversión requiere un plan sin pérdida de datos.';
    END IF;
  END $$;
  DROP TABLE route_sheet_trip_operations, route_sheet_trip_drivers;`);
};
