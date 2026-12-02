const { BookingValidationError } = require('../domain/booking-error');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertScope(tripIds, cooperativeId) {
  if (
    typeof cooperativeId !== 'string' ||
    !UUID.test(cooperativeId) ||
    !Array.isArray(tripIds) ||
    tripIds.some((id) => typeof id !== 'string' || !UUID.test(id))
  ) {
    throw new BookingValidationError();
  }
}

function createBookingOccupancyQueries({ pool }) {
  return Object.freeze({
    forTransaction(executor) {
      return createBookingOccupancyQueries({ pool: executor });
    },
    // CRF-000049: bloquea el inventario de los viajes (mismo candado que la reserva) y
    // devuelve los asientos ocupados de cada uno. Debe usarse dentro de una transacción.
    async lockActiveSeatIds({ tripIds, cooperativeId } = {}) {
      assertScope(tripIds, cooperativeId);
      const scope = cooperativeId.toLowerCase();
      const ids = [...new Set(tripIds.map((id) => id.toLowerCase()))].sort();
      const result = new Map(ids.map((id) => [id, []]));
      if (ids.length === 0) return result;
      await pool.query(
        `INSERT INTO booking_trip_locks (cooperative_id, trip_id)
         SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING`,
        [scope, ids],
      );
      await pool.query(
        `SELECT trip_id FROM booking_trip_locks
         WHERE cooperative_id = $1 AND trip_id = ANY($2::text[]) ORDER BY trip_id FOR UPDATE`,
        [scope, ids],
      );
      const { rows } = await pool.query(
        `SELECT trip_id, seat_id FROM booking_seat_allocations
         WHERE cooperative_id = $1 AND trip_id = ANY($2::text[])
           AND active AND status IN ('RESERVED', 'SOLD')`,
        [scope, ids],
      );
      for (const row of rows) result.get(row.trip_id)?.push(row.seat_id);
      return result;
    },
    async hasActiveOccupations({ tripIds, cooperativeId } = {}) {
      assertScope(tripIds, cooperativeId);
      if (tripIds.length === 0) return false;
      const { rows } = await pool.query(
        `SELECT EXISTS (
          SELECT 1 FROM booking_seat_allocations
          WHERE cooperative_id = $1 AND trip_id = ANY($2::text[])
            AND active AND status IN ('RESERVED', 'SOLD')
        ) AS occupied`,
        [cooperativeId.toLowerCase(), [...new Set(tripIds.map((id) => id.toLowerCase()))]],
      );
      if (typeof rows[0]?.occupied !== 'boolean') {
        throw new TypeError('La consulta de ocupaciones debe devolver un booleano.');
      }
      return rows[0].occupied;
    },
  });
}

module.exports = createBookingOccupancyQueries;
