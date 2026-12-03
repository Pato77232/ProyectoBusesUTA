// Both callers hold the parent sheet row lock until the transaction commits.
async function recordVersion(client, { routeSheetId, cooperativeId, modifiedBy }, action) {
  await client.query(
    `INSERT INTO route_sheet_versions
       (route_sheet_id, cooperative_id, version_number, author_id, action, assignments, rest_days)
     SELECT $1, $2,
       COALESCE((SELECT MAX(version_number) FROM route_sheet_versions
                 WHERE route_sheet_id = $1 AND cooperative_id = $2), 0) + 1,
       $3, $4,
       COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.departure_at, a.id)
                 FROM route_sheet_assignments a
                 WHERE a.route_sheet_id = $1 AND a.cooperative_id = $2), '[]'::jsonb),
       COALESCE((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id)
                 FROM route_sheet_rest_days r
                 WHERE r.route_sheet_id = $1 AND r.cooperative_id = $2), '[]'::jsonb)
       || COALESCE((SELECT jsonb_agg(to_jsonb(b) ORDER BY b.start_at, b.id)
                    FROM route_sheet_programming_blocks b
                    WHERE b.route_sheet_id = $1 AND b.cooperative_id = $2
                      AND b.kind = 'REST'), '[]'::jsonb)`,
    [routeSheetId, cooperativeId, modifiedBy, action],
  );
}

module.exports = recordVersion;
