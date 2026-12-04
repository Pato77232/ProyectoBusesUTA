// CRF-000043 (C-05): respaldo en la base de datos de la regla «una frecuencia por bus y
// día» del calendario diario. El día es la fecha local de salida (America/Guayaquil).
// Es diferido para que un intercambio entre dos celdas se valide al confirmar la
// transacción completa. La programación manual anterior (sin calendario) no cambia.
exports.up = (pgm) => {
  pgm.sql(`
    DO $$ BEGIN
      IF EXISTS (
        SELECT 1 FROM route_sheet_assignments a
        JOIN route_sheet_programmings p ON p.route_sheet_id = a.route_sheet_id
        WHERE p.rotation_calendar IS NOT NULL AND a.required_service_id IS NOT NULL
        GROUP BY a.route_sheet_id, a.bus_id, (a.departure_at AT TIME ZONE 'America/Guayaquil')::date
        HAVING count(*) > 1
      ) THEN
        RAISE EXCEPTION 'Hay calendarios con un bus en dos frecuencias el mismo día; corrígelos antes de migrar.';
      END IF;
    END $$;

    CREATE FUNCTION assert_route_rotation_bus_day() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.required_service_id IS NULL THEN RETURN NULL; END IF;
      IF EXISTS (
        SELECT 1 FROM route_sheet_programmings p
        WHERE p.route_sheet_id = NEW.route_sheet_id AND p.rotation_calendar IS NOT NULL
      ) AND EXISTS (
        SELECT 1 FROM route_sheet_assignments other
        WHERE other.route_sheet_id = NEW.route_sheet_id
          AND other.bus_id = NEW.bus_id
          AND other.id <> NEW.id
          AND other.required_service_id IS NOT NULL
          AND (other.departure_at AT TIME ZONE 'America/Guayaquil')::date
            = (NEW.departure_at AT TIME ZONE 'America/Guayaquil')::date
      ) THEN
        RAISE EXCEPTION 'Un bus solo puede cubrir una frecuencia por día.'
          USING ERRCODE = '23505', CONSTRAINT = 'route_rotation_bus_day_unique';
      END IF;
      RETURN NULL;
    END $$;

    CREATE CONSTRAINT TRIGGER route_rotation_bus_day_unique
      AFTER INSERT OR UPDATE OF bus_id, departure_at, required_service_id ON route_sheet_assignments
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION assert_route_rotation_bus_day();

    -- Una hoja con calendario diario no vuelve a la programación manual (RN-30) para evitar la regla.
    CREATE FUNCTION keep_route_rotation_calendar() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.rotation_calendar IS NOT NULL AND NEW.rotation_calendar IS NULL THEN
        RAISE EXCEPTION 'Una hoja con calendario diario no puede pasar a programación manual.'
          USING ERRCODE = '23514', CONSTRAINT = 'route_rotation_calendar_kept';
      END IF;
      RETURN NEW;
    END $$;

    CREATE TRIGGER route_rotation_calendar_kept
      BEFORE UPDATE OF rotation_calendar ON route_sheet_programmings
      FOR EACH ROW EXECUTE FUNCTION keep_route_rotation_calendar();
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TRIGGER route_rotation_calendar_kept ON route_sheet_programmings;
    DROP FUNCTION keep_route_rotation_calendar();
    DROP TRIGGER route_rotation_bus_day_unique ON route_sheet_assignments;
    DROP FUNCTION assert_route_rotation_bus_day();
  `);
};
