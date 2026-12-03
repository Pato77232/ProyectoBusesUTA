exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE route_sheet_versions (
      route_sheet_id uuid NOT NULL,
      cooperative_id uuid NOT NULL,
      version_number integer NOT NULL CHECK (version_number > 0),
      author_id uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      action text NOT NULL CHECK (action IN ('SAVE', 'PUBLISH')),
      assignments jsonb NOT NULL CHECK (jsonb_typeof(assignments) = 'array'),
      rest_days jsonb NOT NULL CHECK (jsonb_typeof(rest_days) = 'array'),
      PRIMARY KEY (route_sheet_id, version_number),
      FOREIGN KEY (route_sheet_id, cooperative_id)
        REFERENCES route_sheets (id, cooperative_id) ON DELETE CASCADE
    );
  `);
};

exports.down = (pgm) => pgm.dropTable('route_sheet_versions');
