const { randomUUID } = require('node:crypto');
const {
  createBaseSeatLayouts,
} = require('../../src/modules/fleet/infrastructure/seat-layout-bases');
const {
  createBusSeatConfiguration,
} = require('../../src/modules/fleet/domain/bus-seat-configuration');

function busRequest({
  cooperativeId,
  busGroupId,
  chassisOptionId,
  data = {},
  photos,
  layout = createBaseSeatLayouts()[0],
}) {
  const metadata = {
    ...(chassisOptionId && { chassisOptionId }),
    plate: ' tbm-0013 ',
    vin: ' vin0013 ',
    unitNumber: '01',
    bodyworkBrand: 'Marca de prueba',
    color: 'Azul',
    busGroupId,
    seatLayoutId: layout.id,
    seatLayoutVersion: layout.version,
    ...data,
  };
  return {
    id: randomUUID(),
    cooperativeId,
    data: metadata,
    configuration: createBusSeatConfiguration(metadata, layout),
    photos: photos || [{ fileKey: randomUUID(), contentType: 'image/jpeg', size: 100 }],
  };
}

async function fleetFixtures(pool, { catalogs = false } = {}) {
  const cooperatives = (
    await pool.query(
      "INSERT INTO cooperatives(name,ruc) VALUES ('Flota A','0011111111111'),('Flota B','0022222222222') RETURNING id",
    )
  ).rows;
  const groups = [];
  for (const cooperative of cooperatives) {
    groups.push(
      (
        await pool.query(
          "INSERT INTO bus_groups(cooperative_id,name,category) VALUES($1,'Rutas largas','LONG_ROUTE') RETURNING id",
          [cooperative.id],
        )
      ).rows[0],
    );
  }
  // CRF-000053: las altas HTTP requieren referencias activas. Los escenarios de
  // migraciones antiguas conservan sus fixtures sin catálogo.
  let chassisOptionId;
  if (
    catalogs &&
    (await pool.query("SELECT to_regclass('bus_catalog_entries') AS catalog")).rows[0].catalog
  ) {
    await pool.query(
      "INSERT INTO bus_catalog_entries(kind,name,name_key) VALUES('BRAND','Marca de prueba','marca de prueba') ON CONFLICT(kind,name_key) DO UPDATE SET status='ACTIVE',name='Marca de prueba'",
    );
    chassisOptionId = (
      await pool.query(
        "INSERT INTO bus_catalog_entries(kind,name,name_key) VALUES('CHASSIS','Modelo de prueba','modelo de prueba') ON CONFLICT(kind,name_key) DO UPDATE SET status='ACTIVE',name='Modelo de prueba' RETURNING id",
      )
    ).rows[0].id;
  }
  return {
    first: {
      cooperativeId: cooperatives[0].id,
      busGroupId: groups[0].id,
      ...(chassisOptionId && { chassisOptionId }),
    },
    second: {
      cooperativeId: cooperatives[1].id,
      busGroupId: groups[1].id,
      ...(chassisOptionId && { chassisOptionId }),
    },
  };
}

module.exports = { busRequest, fleetFixtures };
