const { CommercialTripSourceError } = require('../../domain/errors/commercial-trip-errors');

const iso = (value) => new Date(value).toISOString();
// Último reemplazo de cada viaje; sin reemplazo rige el bus y el inventario publicados.
const EFFECTIVE_TRIPS = `
  SELECT t.id,t.route_sheet_id,COALESCE(r.to_bus_id,t.bus_id) AS bus_id,t.departure_at,t.arrival_at,
    COALESCE(a.preparation_minutes,0)::int AS preparation_minutes,COALESCE(r.snapshot,i.snapshot) AS snapshot
  FROM route_sheet_trips t
  JOIN route_sheets s ON s.id=t.route_sheet_id AND s.cooperative_id=t.cooperative_id
  JOIN route_sheet_assignments a ON a.id=t.assignment_id AND a.cooperative_id=t.cooperative_id
  JOIN route_sheet_commercial_inventories i ON i.id=t.inventory_snapshot_id AND i.cooperative_id=t.cooperative_id
  LEFT JOIN LATERAL (
    SELECT x.to_bus_id,x.snapshot FROM route_sheet_trip_bus_replacements x
    WHERE x.trip_id=t.id AND x.cooperative_id=t.cooperative_id ORDER BY x.sequence DESC LIMIT 1
  ) r ON true`;

function toTrip(row) {
  return {
    id: row.id,
    busId: row.bus_id,
    departureAt: iso(row.departure_at),
    arrivalAt: iso(row.arrival_at),
    preparationMinutes: Number(row.preparation_minutes),
    snapshot: row.snapshot,
  };
}

function createSession(client, context, sheet, occupancyQueries) {
  const { routeSheetId, cooperativeId, modifiedBy } = context;
  return {
    sheet,
    async listEffectiveTrips() {
      const { rows } = await client.query(
        `${EFFECTIVE_TRIPS} WHERE t.route_sheet_id=$1 AND t.cooperative_id=$2 ORDER BY t.departure_at,t.id`,
        [routeSheetId, cooperativeId],
      );
      return rows.map(toTrip);
    },
    async lockOccupiedSeatIds(tripIds) {
      const occupations = occupancyQueries?.forTransaction?.(client);
      if (typeof occupations?.lockActiveSeatIds !== 'function')
        throw new CommercialTripSourceError();
      return occupations.lockActiveSeatIds({ tripIds, cooperativeId });
    },
    async listBusCommitments(busId) {
      const published = await client.query(
        `${EFFECTIVE_TRIPS} WHERE t.cooperative_id=$1 AND s.status='PUBLISHED' AND COALESCE(r.to_bus_id,t.bus_id)=$2`,
        [cooperativeId, busId],
      );
      const drafts = await client.query(
        `SELECT a.departure_at,a.arrival_at,COALESCE(a.preparation_minutes,0)::int AS preparation_minutes
        FROM route_sheet_assignments a JOIN route_sheets s ON s.id=a.route_sheet_id AND s.cooperative_id=a.cooperative_id
        WHERE a.cooperative_id=$1 AND a.bus_id=$2 AND s.status='DRAFT'
          AND a.departure_at IS NOT NULL AND a.arrival_at IS NOT NULL`,
        [cooperativeId, busId],
      );
      return [...published.rows, ...drafts.rows].map((row) => ({
        departureAt: iso(row.departure_at),
        arrivalAt: iso(row.arrival_at),
        preparationMinutes: Number(row.preparation_minutes),
      }));
    },
    async save({ request, planned }) {
      const replacement = (
        await client.query(
          `INSERT INTO route_sheet_bus_replacements(cooperative_id,route_sheet_id,from_bus_id,to_bus_id,effective_from,reason,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [
            cooperativeId,
            routeSheetId,
            request.fromBusId,
            request.toBusId,
            iso(request.effectiveFromMs),
            request.reason,
            modifiedBy,
          ],
        )
      ).rows[0];
      for (const trip of planned) {
        await client.query(
          `INSERT INTO route_sheet_trip_bus_replacements(replacement_id,cooperative_id,route_sheet_id,trip_id,from_bus_id,to_bus_id,snapshot)
          VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)`,
          [
            replacement.id,
            cooperativeId,
            routeSheetId,
            trip.tripId,
            trip.fromBusId,
            request.toBusId,
            JSON.stringify(trip.snapshot),
          ],
        );
        await client.query(
          `INSERT INTO route_sheet_modification_logs(route_sheet_id,cooperative_id,bus_group_id,modified_by,reason,action,affected_entity,entity_id,old_value,new_value)
          VALUES($1,$2,$3,$4,$5,'BUS_REPLACEMENT','TRIP',$6,$7::jsonb,$8::jsonb)`,
          [
            routeSheetId,
            cooperativeId,
            sheet.busGroupId,
            modifiedBy,
            request.reason,
            trip.tripId,
            JSON.stringify({ busId: trip.fromBusId }),
            JSON.stringify({ busId: request.toBusId, replacementId: replacement.id }),
          ],
        );
      }
      return { id: replacement.id };
    },
  };
}

class PgRouteSheetBusReplacementRepository {
  constructor(pool, { occupancyQueries } = {}) {
    this.pool = pool;
    this.occupancyQueries = occupancyQueries;
  }

  async withLockedSheet(context, operation) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      // Serializa los reemplazos de la cooperativa: dos buses no pueden tomar el mismo hueco.
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtext('route-sheet-bus-replacement:' || $1))",
        [context.cooperativeId],
      );
      const row = (
        await client.query(
          'SELECT id,status,bus_group_id FROM route_sheets WHERE id=$1 AND cooperative_id=$2 FOR UPDATE',
          [context.routeSheetId, context.cooperativeId],
        )
      ).rows[0];
      const sheet = row ? { id: row.id, status: row.status, busGroupId: row.bus_group_id } : null;
      const result = await operation(createSession(client, context, sheet, this.occupancyQueries));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* Conservar la causa original. */
      }
      throw error;
    } finally {
      client.release();
    }
  }
}

module.exports = PgRouteSheetBusReplacementRepository;
