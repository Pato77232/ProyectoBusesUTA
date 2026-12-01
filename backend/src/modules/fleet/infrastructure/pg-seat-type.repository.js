const SeatTypeRepository = require('../domain/seat-type.repository');
const { SeatTypeError } = require('../domain/seat-type');
const { randomUUID } = require('node:crypto');
const COLUMNS =
  'id, name, color, pricing_category AS "pricingCategory", status, system_code AS "systemCode"';
function translate(error) {
  if (error.code === '23505' && error.constraint === 'seat_types_name_unique')
    throw new SeatTypeError('SEAT_TYPE_NAME_CONFLICT');
  if (error.code === '23514' && error.constraint === 'seat_types_normal_active')
    throw new SeatTypeError('DEFAULT_SEAT_TYPE_REQUIRED');
  throw error;
}
async function initialize({ cooperativeId, client }) {
  await client.query(
    `INSERT INTO seat_types(cooperative_id,name,name_key,color,pricing_category,system_code)
    VALUES($1,'Normal','normal','#2563EB','NORMAL','NORMAL'),($1,'VIP','vip','#7C3AED','VIP','VIP')
    ON CONFLICT (cooperative_id,system_code) DO NOTHING`,
    [cooperativeId],
  );
}
class PgSeatTypeRepository extends SeatTypeRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }
  async list(cooperativeId, status) {
    const { rows } = await this.pool.query(
      `SELECT ${COLUMNS} FROM seat_types WHERE cooperative_id=$1
      AND ($2::text IS NULL OR status=$2) ORDER BY name_key,id`,
      [cooperativeId, status || null],
    );
    return rows;
  }
  async create(cooperativeId, data) {
    try {
      const { rows } = await this.pool.query(
        `INSERT INTO seat_types(id,cooperative_id,name,name_key,color,pricing_category)
      VALUES($1,$2,$3,$4,$5,$6) RETURNING ${COLUMNS}`,
        [randomUUID(), cooperativeId, data.name, data.nameKey, data.color, data.pricingCategory],
      );
      return rows[0];
    } catch (error) {
      translate(error);
    }
  }
  async update(cooperativeId, id, data) {
    try {
      const { rows } = await this.pool.query(
        `UPDATE seat_types SET name=COALESCE($3,name),name_key=COALESCE($4,name_key),
      color=COALESCE($5,color),updated_at=CURRENT_TIMESTAMP WHERE id=$1 AND cooperative_id=$2 RETURNING ${COLUMNS}`,
        [id, cooperativeId, data.name ?? null, data.nameKey ?? null, data.color ?? null],
      );
      if (!rows[0]) throw new SeatTypeError('SEAT_TYPE_NOT_FOUND');
      return rows[0];
    } catch (error) {
      translate(error);
    }
  }
  async setStatus(cooperativeId, id, status) {
    try {
      const { rows } = await this.pool.query(
        `UPDATE seat_types SET status=$3,updated_at=CURRENT_TIMESTAMP
      WHERE id=$1 AND cooperative_id=$2 RETURNING ${COLUMNS}`,
        [id, cooperativeId, status],
      );
      if (!rows[0]) throw new SeatTypeError('SEAT_TYPE_NOT_FOUND');
      return rows[0];
    } catch (error) {
      translate(error);
    }
  }
}
module.exports = { PgSeatTypeRepository, initialize };
