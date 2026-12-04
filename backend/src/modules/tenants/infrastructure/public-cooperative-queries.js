const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
module.exports = ({ pool }) =>
  Object.freeze({
    async findByIds(ids) {
      if (
        !Array.isArray(ids) ||
        ids.length > 100 ||
        ids.some((id) => typeof id !== 'string' || !UUID.test(id))
      )
        throw new TypeError('Identificadores de cooperativas inválidos.');
      if (!ids.length) return [];
      // CRF-000059: status filtra cooperativas inactivas en la búsqueda.
      // CRF-000062: has_logo permite a la búsqueda pública ofrecer el logo (C-14).
      const { rows } = await pool.query(
        `SELECT c.id, c.name, c.status, c.primary_color, c.secondary_color, (l.cooperative_id IS NOT NULL) AS has_logo
         FROM cooperatives c LEFT JOIN cooperative_logos l ON l.cooperative_id = c.id
         WHERE c.id = ANY($1::uuid[])`,
        [ids],
      );
      return rows;
    },

    // CRF-000062: logo público de una cooperativa; la búsqueda solo lo pide para viajes vendibles.
    async findLogo(id) {
      if (typeof id !== 'string' || !UUID.test(id)) return null;
      const { rows } = await pool.query(
        'SELECT content_type, bytes FROM cooperative_logos WHERE cooperative_id = $1',
        [id],
      );
      return rows[0] ? { contentType: rows[0].content_type, bytes: rows[0].bytes } : null;
    },
  });
