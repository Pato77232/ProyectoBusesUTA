exports.up = (pgm) => {
  pgm.sql(`ALTER TABLE frequencies ADD COLUMN schedule jsonb CHECK(schedule IS NULL OR jsonb_typeof(schedule)='object');
    ALTER TABLE route_sheet_programmings ADD COLUMN rotation_calendar jsonb CHECK(rotation_calendar IS NULL OR jsonb_typeof(rotation_calendar)='object');`);
};
exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN
    IF EXISTS(SELECT 1 FROM route_sheet_programmings WHERE rotation_calendar IS NOT NULL)
      OR EXISTS(SELECT 1 FROM frequencies WHERE schedule IS NOT NULL) THEN
      RAISE EXCEPTION 'No se pueden borrar horarios o calendarios reales.';
    END IF;
    END $$;
    ALTER TABLE route_sheet_programmings DROP COLUMN rotation_calendar;
    ALTER TABLE frequencies DROP COLUMN schedule;`);
};
