const { randomUUID } = require('node:crypto');
const { route, canActivate } = require('../domain/sponsorship-policy');

// Todas las escrituras de una cooperativa se serializan con el mismo bloqueo.
class PgAdvertisingRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async locked(cooperativeId, work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const owner = await client.query('SELECT id FROM cooperatives WHERE id=$1 FOR UPDATE', [
        cooperativeId,
      ]);
      if (!owner.rowCount) {
        await client.query('ROLLBACK');
        return { status: 'NOT_FOUND' };
      }
      // El mes se obtiene después del bloqueo para no usar un mes caducado al esperar.
      const clock = await client.query(
        "SELECT date_trunc('month', clock_timestamp() AT TIME ZONE 'America/Guayaquil')::date::text AS month",
      );
      const result = await work(client, clock.rows[0].month);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async setContract({ cooperativeId, actorId, quota, reference }) {
    return this.locked(cooperativeId, async (client, month) => {
      const count = await client.query(
        'SELECT count(*)::int AS total FROM advertising_routes WHERE cooperative_id=$1 AND month=$2 AND active',
        [cooperativeId, month],
      );
      const excess = count.rows[0].total - quota;
      if (excess > 0) return { status: 'QUOTA_TOO_LOW', excess };
      const result = await client.query(
        `INSERT INTO advertising_contracts(cooperative_id,monthly_quota,recorded_by,agreement_reference)
        VALUES($1,$2,$3,$4) ON CONFLICT (cooperative_id) DO UPDATE SET monthly_quota=EXCLUDED.monthly_quota,
        recorded_by=EXCLUDED.recorded_by, agreement_reference=EXCLUDED.agreement_reference, updated_at=clock_timestamp() RETURNING *`,
        [cooperativeId, quota, actorId, reference],
      );
      return { status: 'OK', contract: result.rows[0] };
    });
  }

  async activate({
    cooperativeId,
    actorId,
    origin,
    destination,
    originCode,
    destinationCode,
    originProvince,
    originCanton,
    destinationProvince,
    destinationCanton,
  }) {
    const key = route(
      originProvince ? `${originProvince} / ${originCanton}` : origin,
      destinationProvince ? `${destinationProvince} / ${destinationCanton}` : destination,
    );
    return this.locked(cooperativeId, async (client, month) => {
      const contract = await client.query(
        'SELECT monthly_quota FROM advertising_contracts WHERE cooperative_id=$1',
        [cooperativeId],
      );
      if (!contract.rows.length) return { status: 'NO_CONTRACT' };
      const existing = await client.query(
        'SELECT origin_canton_code AS origin,destination_canton_code AS destination FROM advertising_routes WHERE cooperative_id=$1 AND month=$2 AND active',
        [cooperativeId, month],
      );
      const status = canActivate({
        quota: contract.rows[0].monthly_quota,
        activeRoutes: existing.rows,
        origin: originCode,
        destination: destinationCode,
      });
      if (status !== 'AVAILABLE') return { status };
      const result = await client.query(
        'INSERT INTO advertising_routes(id,cooperative_id,month,origin,destination,created_by,origin_canton_code,destination_canton_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [
          randomUUID(),
          cooperativeId,
          month,
          key.origin,
          key.destination,
          actorId,
          originCode,
          destinationCode,
        ],
      );
      return { status: 'CREATED', advertisement: result.rows[0] };
    });
  }

  async deactivate({ cooperativeId, id }) {
    return this.locked(cooperativeId, async (client, month) => {
      const result = await client.query(
        'UPDATE advertising_routes SET active=false,deactivated_at=clock_timestamp() WHERE id=$1 AND cooperative_id=$2 AND month=$3 AND active RETURNING id',
        [id, cooperativeId, month],
      );
      return { status: result.rowCount ? 'OK' : 'NOT_FOUND' };
    });
  }

  async list(cooperativeId) {
    const contract = await this.pool.query(
      'SELECT * FROM advertising_contracts WHERE cooperative_id=$1',
      [cooperativeId],
    );
    const routes = await this.pool.query(
      "SELECT ad.id, op.name || ' / ' || oc.name AS origin, dp.name || ' / ' || dc.name AS destination, ad.created_at FROM advertising_routes ad JOIN place_cantons oc ON oc.code=ad.origin_canton_code JOIN place_provinces op ON op.code=oc.province_code JOIN place_cantons dc ON dc.code=ad.destination_canton_code JOIN place_provinces dp ON dp.code=dc.province_code WHERE ad.cooperative_id=$1 AND ad.active AND ad.month=date_trunc('month',clock_timestamp() AT TIME ZONE 'America/Guayaquil')::date ORDER BY ad.created_at,ad.id",
      [cooperativeId],
    );
    return { contract: contract.rows[0] || null, routes: routes.rows };
  }

  async sponsoredTripIds(origin, destination) {
    const key = route(origin, destination);
    const result = await this.pool.query(
      `SELECT t.id AS trip_id FROM advertising_routes ad
       JOIN frequencies f ON f.cooperative_id=ad.cooperative_id AND f.origin_canton_code=ad.origin_canton_code AND f.destination_canton_code=ad.destination_canton_code
       JOIN route_sheet_trips t ON t.frequency_id=f.id AND t.cooperative_id=ad.cooperative_id
       WHERE ad.active AND ad.month=date_trunc('month',clock_timestamp() AT TIME ZONE 'America/Guayaquil')::date
       AND lower(btrim(t.route_points->0->>'locationKey'))=$1 AND lower(btrim(t.route_points->-1->>'locationKey'))=$2`,
      [key.origin, key.destination],
    );
    return result.rows.map((row) => row.trip_id);
  }
}
module.exports = PgAdvertisingRepository;
