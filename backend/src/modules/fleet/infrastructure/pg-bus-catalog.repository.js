const { BusCatalogError } = require('../domain/bus-catalog');
const present = (row) => ({ id: row.id, name: row.name, status: row.status });
class PgBusCatalogRepository {
  constructor(pool) {
    this.pool = pool;
  }
  async list(kind, activeOnly) {
    const { rows } = await this.pool.query(
      "SELECT id,name,status FROM bus_catalog_entries WHERE kind=$1 AND ($2::boolean=false OR status='ACTIVE') ORDER BY name_key,id",
      [kind, activeOnly],
    );
    return rows.map(present);
  }
  async mutate(sql, values) {
    try {
      const { rows } = await this.pool.query(sql, values);
      if (!rows.length) throw new BusCatalogError('BUS_CATALOG_NOT_FOUND');
      return present(rows[0]);
    } catch (error) {
      if (error.code === '23505') throw new BusCatalogError('BUS_CATALOG_CONFLICT');
      throw error;
    }
  }
  create(kind, data) {
    return this.mutate(
      'INSERT INTO bus_catalog_entries(kind,name,name_key) VALUES($1,$2,$3) RETURNING *',
      [kind, data.name, data.nameKey],
    );
  }
  update(kind, id, data) {
    return this.mutate(
      'UPDATE bus_catalog_entries SET name=COALESCE($3,name),name_key=COALESCE($4,name_key),status=COALESCE($5,status) WHERE kind=$1 AND id=$2 RETURNING *',
      [kind, id, data.name ?? null, data.nameKey ?? null, data.status ?? null],
    );
  }
  async resolve(data) {
    return resolveBusCatalogs(this.pool, data);
  }
}
async function resolveBusCatalogs(client, data) {
  if (!data.chassisOptionId) throw new BusCatalogError('BUS_CATALOG_UNAVAILABLE');
  const { rows } = await client.query(
    "SELECT id,kind,name FROM bus_catalog_entries WHERE status='ACTIVE' AND ((kind='BRAND' AND name_key=$1) OR (kind='CHASSIS' AND id=$2)) ORDER BY id FOR SHARE",
    [data.bodyworkBrand.trim().normalize('NFC').toLowerCase(), data.chassisOptionId],
  );
  const brand = rows.find((row) => row.kind === 'BRAND');
  const chassis = rows.find((row) => row.kind === 'CHASSIS');
  if (!brand || !chassis) throw new BusCatalogError('BUS_CATALOG_UNAVAILABLE');
  return { ...data, bodyworkBrand: brand.name, chassisOption: chassis.name };
}
module.exports = { PgBusCatalogRepository, resolveBusCatalogs };
