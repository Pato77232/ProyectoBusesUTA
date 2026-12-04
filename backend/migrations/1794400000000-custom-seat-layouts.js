exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE seat_layouts (
      id uuid PRIMARY KEY,
      cooperative_id uuid NOT NULL REFERENCES cooperatives(id) ON DELETE RESTRICT,
      current_version integer NOT NULL CHECK(current_version > 0),
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(id,cooperative_id)
    );
    CREATE INDEX seat_layouts_cooperative_idx ON seat_layouts(cooperative_id);
    CREATE TABLE seat_layout_versions (
      layout_id uuid NOT NULL,
      cooperative_id uuid NOT NULL,
      version integer NOT NULL CHECK(version > 0),
      layout jsonb NOT NULL CHECK(jsonb_typeof(layout)='object'),
      PRIMARY KEY(layout_id,cooperative_id,version),
      FOREIGN KEY(layout_id,cooperative_id) REFERENCES seat_layouts(id,cooperative_id) ON DELETE RESTRICT,
      CHECK(layout->>'id'=layout_id::text AND (layout->>'version')::integer=version)
    );
  `);
};
exports.down = (pgm) => {
  pgm.sql(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM seat_layouts) THEN
      RAISE EXCEPTION 'No se pueden eliminar plantillas guardadas.';
    END IF;
  END $$;`);
  pgm.dropTable('seat_layout_versions');
  pgm.dropTable('seat_layouts');
};
