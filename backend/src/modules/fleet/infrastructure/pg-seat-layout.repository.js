const SeatLayoutRepository = require('../domain/seat-layout.repository');
const { createSeatLayout } = require('../domain/seat-layout');
class PgSeatLayoutRepository extends SeatLayoutRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }
  async list(cooperativeId) {
    const { rows } = await this.pool.query(
      `SELECT v.layout FROM seat_layouts s JOIN seat_layout_versions v
      ON v.layout_id=s.id AND v.cooperative_id=s.cooperative_id AND v.version=s.current_version
      WHERE s.cooperative_id=$1 ORDER BY s.created_at,s.id`,
      [cooperativeId],
    );
    return rows.map((row) => createSeatLayout(row.layout));
  }
  async find(id, cooperativeId, version) {
    const { rows } = await this.pool.query(
      `SELECT v.layout FROM seat_layouts s JOIN seat_layout_versions v
      ON v.layout_id=s.id AND v.cooperative_id=s.cooperative_id AND v.version=COALESCE($3,s.current_version)
      WHERE s.id=$1 AND s.cooperative_id=$2`,
      [id, cooperativeId, version ?? null],
    );
    return rows[0] ? createSeatLayout(rows[0].layout) : null;
  }
  async save(layout, cooperativeId, expectedVersion) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (expectedVersion === 0) {
        await client.query(
          'INSERT INTO seat_layouts(id,cooperative_id,current_version) VALUES($1,$2,1)',
          [layout.id, cooperativeId],
        );
      } else {
        const updated = await client.query(
          `UPDATE seat_layouts SET current_version=current_version+1
          WHERE id=$1 AND cooperative_id=$2 AND current_version=$3 RETURNING id`,
          [layout.id, cooperativeId, expectedVersion],
        );
        if (!updated.rowCount) {
          await client.query('ROLLBACK');
          return null;
        }
      }
      await client.query(
        'INSERT INTO seat_layout_versions(layout_id,cooperative_id,version,layout) VALUES($1,$2,$3,$4::jsonb)',
        [layout.id, cooperativeId, layout.version, JSON.stringify(layout)],
      );
      await client.query('COMMIT');
      return layout;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
module.exports = PgSeatLayoutRepository;
