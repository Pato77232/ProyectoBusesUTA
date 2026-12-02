const { escapeLiteral } = require('pg');
const { provinces, cantons } = require('../src/modules/places/ecuador.json');

exports.up = (pgm) => {
  pgm.createTable('place_provinces', {
    code: { type: 'text', primaryKey: true },
    name: { type: 'text', notNull: true },
  });
  pgm.createTable('place_cantons', {
    code: { type: 'text', primaryKey: true },
    province_code: { type: 'text', notNull: true, references: 'place_provinces(code)' },
    name: { type: 'text', notNull: true },
  });

  const provinceValues = provinces
    .map(({ code, name }) => `(${escapeLiteral(code)}, ${escapeLiteral(name)})`)
    .join(', ');
  const cantonValues = cantons
    .map(({ code, provinceCode, name }) =>
      `(${escapeLiteral(code)}, ${escapeLiteral(provinceCode)}, ${escapeLiteral(name)})`,
    )
    .join(', ');

  pgm.sql(`INSERT INTO place_provinces (code, name) VALUES ${provinceValues}`);
  pgm.sql(`INSERT INTO place_cantons (code, province_code, name) VALUES ${cantonValues}`);
};

exports.down = (pgm) => {
  pgm.dropTable('place_cantons');
  pgm.dropTable('place_provinces');
};
