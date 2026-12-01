exports.up = (pgm) => {
  pgm.sql(`CREATE TABLE bus_catalog_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL CHECK (kind IN ('BRAND','CHASSIS')),
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
    name_key text NOT NULL,
    status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
    UNIQUE(kind,name_key)
  );
  ALTER TABLE buses ADD COLUMN chassis_option_id uuid REFERENCES bus_catalog_entries(id), ADD COLUMN chassis_option text;`);
};
exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN IF EXISTS(SELECT 1 FROM buses WHERE chassis_option_id IS NOT NULL) THEN RAISE EXCEPTION 'Hay buses con opciones de chasis; conserve sus datos.'; END IF; END $$;
  ALTER TABLE buses DROP COLUMN chassis_option_id, DROP COLUMN chassis_option;
  DROP TABLE bus_catalog_entries;`);
};
