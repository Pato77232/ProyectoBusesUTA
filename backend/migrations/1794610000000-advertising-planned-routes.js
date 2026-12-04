exports.up = (pgm) => {
  pgm.sql(`ALTER TABLE advertising_routes ADD COLUMN origin_canton_code text REFERENCES place_cantons(code),
    ADD COLUMN destination_canton_code text REFERENCES place_cantons(code);
    UPDATE advertising_routes SET active=false,deactivated_at=clock_timestamp() WHERE active;
    DROP INDEX advertising_routes_active_unique;
    CREATE UNIQUE INDEX advertising_routes_geographic_unique ON advertising_routes(cooperative_id,month,origin_canton_code,destination_canton_code) WHERE active;
    ALTER TABLE advertising_routes ADD CONSTRAINT advertising_active_geographic CHECK (NOT active OR (origin_canton_code IS NOT NULL AND destination_canton_code IS NOT NULL));`);
};
exports.down = (pgm) => {
  pgm.sql(
    `DO $$ BEGIN IF EXISTS(SELECT 1 FROM advertising_routes WHERE origin_canton_code IS NOT NULL) THEN RAISE EXCEPTION 'Existen anuncios geográficos registrados'; END IF; END $$`,
  );
  pgm.sql(
    'CREATE UNIQUE INDEX advertising_routes_active_unique ON advertising_routes(cooperative_id,month,origin,destination) WHERE active',
  );
  pgm.dropConstraint('advertising_routes', 'advertising_active_geographic');
  pgm.dropIndex('advertising_routes', [], { name: 'advertising_routes_geographic_unique' });
  pgm.dropColumns('advertising_routes', ['origin_canton_code', 'destination_canton_code']);
};
