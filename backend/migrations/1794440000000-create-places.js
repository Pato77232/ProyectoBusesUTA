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

  for (const { code, name } of provinces) {
    pgm.sql('INSERT INTO place_provinces (code, name) VALUES ($(code), $(name))', { code, name });
  }
  for (const { code, provinceCode, name } of cantons) {
    pgm.sql(
      'INSERT INTO place_cantons (code, province_code, name) VALUES ($(code), $(provinceCode), $(name))',
      { code, provinceCode, name },
    );
  }
};

exports.down = (pgm) => {
  pgm.dropTable('place_cantons');
  pgm.dropTable('place_provinces');
};
