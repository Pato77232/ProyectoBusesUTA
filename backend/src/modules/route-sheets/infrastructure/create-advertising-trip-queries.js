// API pública: solo viajes completos publicados y comercializables del tenant.
module.exports = ({ pool, tripQueries }) => ({
  async list(cooperativeId, tripId = null) {
    const { rows } = await pool.query(
      `SELECT t.id AS "tripId", t.departure_at AS "boardingAt",
      f.origin_canton_code AS "originCode", f.destination_canton_code AS "destinationCode",
      op.name AS "originProvince", oc.name AS "originCanton", dp.name AS "destinationProvince", dc.name AS "destinationCanton",
      jsonb_array_length(t.route_points)-1 AS last_position
      FROM route_sheet_trips t JOIN route_sheets s ON s.id=t.route_sheet_id AND s.cooperative_id=t.cooperative_id
      JOIN frequencies f ON f.id=t.frequency_id AND f.cooperative_id=t.cooperative_id
      JOIN place_cantons oc ON oc.code=f.origin_canton_code JOIN place_provinces op ON op.code=oc.province_code
      JOIN place_cantons dc ON dc.code=f.destination_canton_code JOIN place_provinces dp ON dp.code=dc.province_code
      WHERE t.cooperative_id=$1 AND ($2::uuid IS NULL OR t.id=$2) AND s.status='PUBLISHED' AND t.departure_at>clock_timestamp()
      ORDER BY t.departure_at,t.id`,
      [cooperativeId, tripId],
    );
    const eligible = [];
    for (const row of rows) {
      const trip = await tripQueries.findBookableForSegment({
        tripId: row.tripId,
        fromPosition: 0,
        toPosition: row.last_position,
      });
      if (trip && trip.cooperativeId === cooperativeId) {
        const { last_position, ...option } = row;
        eligible.push({
          ...option,
          origin: trip.routePoints[0].locationKey,
          destination: trip.routePoints[last_position].locationKey,
        });
      }
    }
    return eligible;
  },
});
