module.exports = `
  c.code, c.name, c.province_code,
  CASE WHEN EXISTS (
    SELECT 1 FROM place_cantons AS other
    WHERE lower(other.name) = lower(c.name) AND other.code <> c.code
  ) THEN c.name || ' (' || p.name || ')' ELSE c.name END AS route_name
  FROM place_cantons AS c
  JOIN place_provinces AS p ON p.code = c.province_code
`;
