exports.up = (pgm) => {
  pgm.addColumns('frequency_stops', {
    canton_code: { type: 'text', references: 'place_cantons(code)' },
  });
  pgm.sql(`
    WITH unique_names AS (
      SELECT lower(name) AS name, min(code) AS code
      FROM place_cantons
      GROUP BY lower(name)
      HAVING count(*) = 1
    )
    UPDATE frequency_stops AS stop
    SET canton_code = canton.code
    FROM unique_names AS canton
    WHERE lower(btrim(stop.place)) = canton.name
  `);
};

exports.down = (pgm) => pgm.dropColumns('frequency_stops', ['canton_code']);
