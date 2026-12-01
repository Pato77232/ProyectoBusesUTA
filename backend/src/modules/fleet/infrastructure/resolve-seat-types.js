const { SeatTypeError } = require('../domain/seat-type');
async function hasSeatTypes(client) {
  const { rows } = await client.query(
    "SELECT to_regclass('bus_seat_type_assignments') IS NOT NULL AS available",
  );
  return rows[0].available;
}
async function resolveSeatTypes(client, cooperativeId, data, seats) {
  const { rows } = await client.query(
    `SELECT id,name,color,pricing_category AS "pricingCategory",status,system_code AS "systemCode"
    FROM seat_types WHERE cooperative_id=$1 ORDER BY id FOR SHARE`,
    [cooperativeId],
  );
  const explicit = new Map(
    (data.seatTypeAssignments || []).map((entry) => [entry.layoutSeatKey, entry.seatTypeId]),
  );
  const byId = new Map(rows.map((row) => [row.id, row]));
  const byCode = new Map(rows.filter((row) => row.systemCode).map((row) => [row.systemCode, row]));
  const result = new Map();
  for (const seat of seats) {
    if (seat.category === 'ACCESSIBLE') continue;
    const type =
      data.seatTypeAssignments !== undefined
        ? byId.get(explicit.get(seat.layoutSeatKey))
        : byCode.get(seat.category);
    if (!type) throw new SeatTypeError('SEAT_TYPE_NOT_FOUND');
    if (type.status !== 'ACTIVE') throw new SeatTypeError('SEAT_TYPE_INACTIVE');
    result.set(
      seat.layoutSeatKey,
      Object.freeze({
        id: type.id,
        name: type.name,
        color: type.color,
        pricingCategory: type.pricingCategory,
      }),
    );
  }
  return result;
}
function descriptorSql(alias = 's') {
  return `(SELECT jsonb_build_object('id',a.seat_type_id,'name',a.name,'color',a.color,'pricingCategory',a.pricing_category)
    FROM bus_seat_type_assignments a WHERE a.seat_id=${alias}.id AND a.cooperative_id=${alias}.cooperative_id) AS seat_type`;
}
module.exports = { hasSeatTypes, resolveSeatTypes, descriptorSql };
