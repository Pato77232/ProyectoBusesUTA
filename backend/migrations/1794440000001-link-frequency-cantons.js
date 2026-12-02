exports.up = (pgm) => {
  pgm.addColumns('frequencies', {
    origin_canton_code: { type: 'text', references: 'place_cantons(code)' },
    destination_canton_code: { type: 'text', references: 'place_cantons(code)' },
  });

  pgm.sql(`
    WITH unique_names AS (
      SELECT lower(name) AS name, min(code) AS code
      FROM place_cantons
      GROUP BY lower(name)
      HAVING count(*) = 1
    )
    UPDATE frequencies AS f
    SET origin_canton_code = (
      SELECT code FROM unique_names WHERE name = lower(btrim(f.origin))
    ), destination_canton_code = (
      SELECT code FROM unique_names WHERE name = lower(btrim(f.destination))
    )
  `);
};

exports.down = (pgm) => {
  pgm.dropColumns('frequencies', ['origin_canton_code', 'destination_canton_code']);
};
