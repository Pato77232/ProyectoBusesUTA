const SELECT_TICKETS = `SELECT id, cooperative_id AS "cooperativeId", booking_id AS "bookingId",
    seat_id AS "seatId", code, issued_at AS "issuedAt"
  FROM tickets WHERE booking_id=$1 AND cooperative_id=$2 ORDER BY seat_id`;
const SELECT_BOARDING = `SELECT id, cooperative_id AS "cooperativeId", booking_id AS "bookingId",
    seat_id AS "seatId", code, boarded_at AS "boardedAt"
  FROM tickets`;

class PgTicketRepository {
  constructor({ pool }) {
    if (typeof pool?.query !== 'function')
      throw new TypeError('Se requiere una conexión de Boletos.');
    this.pool = pool;
  }

  /**
   * Inserta los boletos que falten (uno por reserva y asiento) y devuelve todos los guardados.
   * ON CONFLICT conserva el boleto existente, así que emisiones repetidas o simultáneas no
   * cambian códigos ya entregados.
   */
  async issueMissing({ cooperativeId, bookingId, issuedAt, tickets }) {
    await this.pool.query(
      `INSERT INTO tickets (id, cooperative_id, booking_id, seat_id, code, issued_at)
       SELECT t.id, $1, $2, t.seat_id, t.code, $3
       FROM unnest($4::uuid[], $5::text[], $6::text[]) AS t(id, seat_id, code)
       ON CONFLICT (booking_id, seat_id) DO NOTHING`,
      [
        cooperativeId,
        bookingId,
        issuedAt,
        tickets.map(({ id }) => id),
        tickets.map(({ seatId }) => seatId),
        tickets.map(({ code }) => code),
      ],
    );
    const { rows } = await this.pool.query(SELECT_TICKETS, [bookingId, cooperativeId]);
    return rows;
  }

  /** CRF-000069: boleto por código, solo si es de la cooperativa indicada. */
  async findByCodeForCooperative({ code, cooperativeId }) {
    const { rows } = await this.pool.query(
      `${SELECT_BOARDING} WHERE code=$1 AND lower(cooperative_id)=lower($2)`,
      [code, cooperativeId],
    );
    return rows[0] ?? null;
  }

  /**
   * CRF-000069 (C2): marca el abordaje solo si aún no ocurrió. El UPDATE condicionado es atómico:
   * de dos validaciones simultáneas solo una cambia la fila. Devuelve null si ya estaba abordado.
   */
  async markBoarded({ ticketId, boardedAt, boardedBy }) {
    const { rows } = await this.pool.query(
      `UPDATE tickets SET boarded_at=$2, boarded_by=$3
       WHERE id=$1 AND boarded_at IS NULL
       RETURNING boarded_at AS "boardedAt"`,
      [ticketId, boardedAt, boardedBy],
    );
    return rows[0] ?? null;
  }

  async findBoardedAt(ticketId) {
    const { rows } = await this.pool.query(
      'SELECT boarded_at AS "boardedAt" FROM tickets WHERE id=$1',
      [ticketId],
    );
    return rows[0]?.boardedAt ?? null;
  }

  /** CRF-000030 T6: solo metadatos del abordaje de boletos vendidos en este viaje. */
  async findBoardingStatesForTrip({ tripId, cooperativeId }) {
    const { rows } = await this.pool.query(
      `SELECT t.booking_id AS "bookingId", t.seat_id AS "seatId", t.boarded_at AS "boardedAt"
         FROM tickets t
         JOIN bookings b ON b.id=t.booking_id AND b.cooperative_id=t.cooperative_id
        WHERE b.trip_id=$1 AND b.cooperative_id=$2 AND b.status='SOLD'
        ORDER BY t.booking_id,t.seat_id`,
      [tripId, cooperativeId],
    );
    return rows;
  }
}

module.exports = PgTicketRepository;
