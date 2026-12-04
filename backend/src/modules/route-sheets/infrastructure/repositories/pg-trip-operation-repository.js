// CRF-000030 T1c/T2/T3: chofer asignado a cada viaje publicado y su inicio y fin.
// Las tablas no tienen FK (route_sheet_trips es inmutable); la pertenencia a la cooperativa
// y el rol DRIVER se comprueban en cada INSERT ... SELECT.
const iso = (value) => (value ? new Date(value).toISOString() : null);

// Bus vigente: el último reemplazo del viaje, si existe; si no, el bus publicado.
const TRIPS = `
  SELECT t.id,t.route_sheet_id,t.departure_at,t.arrival_at,f.origin,f.destination,b.plate,
    d.driver_id,u.email AS driver_email,o.started_at,o.finished_at
  FROM route_sheet_trips t
  JOIN frequencies f ON f.id=t.frequency_id AND f.cooperative_id=t.cooperative_id
  LEFT JOIN LATERAL (
    SELECT x.to_bus_id FROM route_sheet_trip_bus_replacements x
    WHERE x.trip_id=t.id AND x.cooperative_id=t.cooperative_id ORDER BY x.sequence DESC LIMIT 1
  ) r ON true
  LEFT JOIN buses b ON b.id=COALESCE(r.to_bus_id,t.bus_id) AND b.cooperative_id=t.cooperative_id
  LEFT JOIN route_sheet_trip_drivers d ON d.trip_id=t.id AND d.cooperative_id=t.cooperative_id
  LEFT JOIN users u ON u.id=d.driver_id AND u.cooperative_id=d.cooperative_id
  LEFT JOIN route_sheet_trip_operations o ON o.trip_id=t.id AND o.cooperative_id=t.cooperative_id`;

function toTrip(row) {
  return {
    id: row.id,
    routeSheetId: row.route_sheet_id,
    origin: row.origin,
    destination: row.destination,
    plate: row.plate ?? null,
    departureAt: iso(row.departure_at),
    arrivalAt: iso(row.arrival_at),
    driverId: row.driver_id ?? null,
    driverEmail: row.driver_email ?? null,
    operation: row.started_at
      ? { startedAt: iso(row.started_at), finishedAt: iso(row.finished_at) }
      : null,
  };
}

class PgTripOperationRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async listRouteSheetTrips({ routeSheetId, cooperativeId }) {
    const { rows } = await this.pool.query(
      `${TRIPS} WHERE t.route_sheet_id=$1 AND t.cooperative_id=$2 ORDER BY t.departure_at,t.id`,
      [routeSheetId, cooperativeId],
    );
    return rows.map(toTrip);
  }

  async listDrivers(cooperativeId) {
    const { rows } = await this.pool.query(
      "SELECT id,email FROM users WHERE cooperative_id=$1 AND role='DRIVER' ORDER BY email",
      [cooperativeId],
    );
    return rows.map(({ id, email }) => ({ id, email }));
  }

  async findTrip({ tripId, cooperativeId }) {
    const { rows } = await this.pool.query(`${TRIPS} WHERE t.id=$1 AND t.cooperative_id=$2`, [
      tripId,
      cooperativeId,
    ]);
    return rows[0] ? toTrip(rows[0]) : null;
  }

  async listDriverTrips({ cooperativeId, driverId, since }) {
    const { rows } = await this.pool.query(
      `${TRIPS} WHERE t.cooperative_id=$1 AND d.driver_id=$2
         AND (t.arrival_at>=$3 OR (o.started_at IS NOT NULL AND o.finished_at IS NULL))
       ORDER BY t.departure_at,t.id`,
      [cooperativeId, driverId, since],
    );
    return rows.map(toTrip);
  }

  /** Devuelve false si el chofer no es DRIVER de la cooperativa o el viaje ya se inició. */
  async assignDriver({ tripId, cooperativeId, driverId, assignedBy }) {
    const { rowCount } = await this.pool.query(
      `INSERT INTO route_sheet_trip_drivers(trip_id,cooperative_id,driver_id,assigned_by)
       SELECT t.id,t.cooperative_id,u.id,$4 FROM route_sheet_trips t
       JOIN users u ON u.id=$3 AND u.cooperative_id=t.cooperative_id AND u.role='DRIVER'
       WHERE t.id=$1 AND t.cooperative_id=$2
         AND NOT EXISTS (SELECT 1 FROM route_sheet_trip_operations o WHERE o.trip_id=t.id)
       ON CONFLICT (trip_id) DO UPDATE
         SET driver_id=EXCLUDED.driver_id,assigned_by=EXCLUDED.assigned_by,
           assigned_at=CURRENT_TIMESTAMP`,
      [tripId, cooperativeId, driverId, assignedBy],
    );
    return rowCount === 1;
  }

  async unassignDriver({ tripId, cooperativeId }) {
    await this.pool.query(
      `DELETE FROM route_sheet_trip_drivers d WHERE d.trip_id=$1 AND d.cooperative_id=$2
       AND NOT EXISTS (SELECT 1 FROM route_sheet_trip_operations o WHERE o.trip_id=d.trip_id)`,
      [tripId, cooperativeId],
    );
  }

  /** Devuelve false si el viaje ya tenía inicio (carrera entre dos solicitudes). */
  async startTrip({ tripId, cooperativeId, driverId, startedAt }) {
    const { rowCount } = await this.pool.query(
      `INSERT INTO route_sheet_trip_operations(trip_id,cooperative_id,driver_id,started_at)
       SELECT d.trip_id,d.cooperative_id,d.driver_id,$4 FROM route_sheet_trip_drivers d
       WHERE d.trip_id=$1 AND d.cooperative_id=$2 AND d.driver_id=$3
       ON CONFLICT (trip_id) DO NOTHING`,
      [tripId, cooperativeId, driverId, startedAt],
    );
    return rowCount === 1;
  }

  async finishTrip({ tripId, cooperativeId, driverId, finishedAt }) {
    const { rowCount } = await this.pool.query(
      `UPDATE route_sheet_trip_operations SET finished_at=$4
       WHERE trip_id=$1 AND cooperative_id=$2 AND driver_id=$3 AND finished_at IS NULL`,
      [tripId, cooperativeId, driverId, finishedAt],
    );
    return rowCount === 1;
  }
}

module.exports = PgTripOperationRepository;
