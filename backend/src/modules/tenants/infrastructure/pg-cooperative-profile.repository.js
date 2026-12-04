const CooperativeProfileRepository = require('../domain/cooperative-profile.repository');

const COLUMNS = {
  name: 'name',
  phone: 'phone',
  address: 'address',
  description: 'description',
  primaryColor: 'primary_color',
  secondaryColor: 'secondary_color',
};
const SELECT_PROFILE = `SELECT c.name, c.phone, c.address, c.description,
    c.primary_color, c.secondary_color, l.updated_at AS logo_updated_at
  FROM cooperatives c LEFT JOIN cooperative_logos l ON l.cooperative_id = c.id
  WHERE c.id = $1`;
// CRF-000066: el logo vigente pasa a ser el anterior (uno solo por cooperativa).
const KEEP_AS_PREVIOUS = `INSERT INTO cooperative_previous_logos(cooperative_id, content_type, size, bytes)
  VALUES($1, $2, $3, $4)
  ON CONFLICT (cooperative_id) DO UPDATE
  SET content_type = EXCLUDED.content_type, size = EXCLUDED.size,
      bytes = EXCLUDED.bytes, replaced_at = clock_timestamp()`;
const SET_CURRENT = `INSERT INTO cooperative_logos(cooperative_id, content_type, size, bytes)
  VALUES($1, $2, $3, $4)
  ON CONFLICT (cooperative_id) DO UPDATE
  SET content_type = EXCLUDED.content_type, size = EXCLUDED.size,
      bytes = EXCLUDED.bytes, updated_at = clock_timestamp()`;

const versionOf = (timestamp) => (timestamp ? new Date(timestamp).getTime() : null);
const logoRow = (row) => (row ? { contentType: row.content_type, bytes: row.bytes } : null);

function toProfile(row) {
  if (!row) return null;
  return {
    name: row.name,
    phone: row.phone,
    address: row.address,
    description: row.description,
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color,
    hasLogo: Boolean(row.logo_updated_at),
    logoVersion: versionOf(row.logo_updated_at),
  };
}

class PgCooperativeProfileRepository extends CooperativeProfileRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }

  async findProfile(cooperativeId) {
    const { rows } = await this.pool.query(SELECT_PROFILE, [cooperativeId]);
    return toProfile(rows[0]);
  }

  async updateProfile(cooperativeId, changes) {
    const entries = Object.entries(changes);
    const assignments = entries.map(([field], index) => `${COLUMNS[field]}=$${index + 2}`);
    const { rowCount } = await this.pool.query(
      `UPDATE cooperatives SET ${assignments.join(', ')}, updated_at=CURRENT_TIMESTAMP
       WHERE id=$1`,
      [cooperativeId, ...entries.map(([, value]) => value)],
    );
    return rowCount ? this.findProfile(cooperativeId) : null;
  }

  /** Transacción con la fila de la cooperativa bloqueada: evita carreras entre reemplazos. */
  async withLockedCooperative(cooperativeId, work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rowCount } = await client.query('SELECT 1 FROM cooperatives WHERE id=$1 FOR UPDATE', [
        cooperativeId,
      ]);
      const result = rowCount ? await work(client) : null;
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async saveLogo(cooperativeId, { contentType, bytes }) {
    const saved = await this.withLockedCooperative(cooperativeId, async (client) => {
      const { rows } = await client.query(
        'SELECT content_type, size, bytes FROM cooperative_logos WHERE cooperative_id=$1',
        [cooperativeId],
      );
      if (rows[0])
        await client.query(KEEP_AS_PREVIOUS, [
          cooperativeId,
          rows[0].content_type,
          rows[0].size,
          rows[0].bytes,
        ]);
      await client.query(SET_CURRENT, [cooperativeId, contentType, bytes.length, bytes]);
      return true;
    });
    return saved ? this.findProfile(cooperativeId) : null;
  }

  /** CRF-000066: intercambia el logo vigente y el anterior; null si no hay anterior. */
  async restorePreviousLogo(cooperativeId) {
    const restored = await this.withLockedCooperative(cooperativeId, async (client) => {
      const previous = (
        await client.query(
          'SELECT content_type, size, bytes FROM cooperative_previous_logos WHERE cooperative_id=$1',
          [cooperativeId],
        )
      ).rows[0];
      if (!previous) return false;
      const current = (
        await client.query(
          'SELECT content_type, size, bytes FROM cooperative_logos WHERE cooperative_id=$1',
          [cooperativeId],
        )
      ).rows[0];
      if (current)
        await client.query(KEEP_AS_PREVIOUS, [
          cooperativeId,
          current.content_type,
          current.size,
          current.bytes,
        ]);
      else
        await client.query('DELETE FROM cooperative_previous_logos WHERE cooperative_id=$1', [
          cooperativeId,
        ]);
      await client.query(SET_CURRENT, [
        cooperativeId,
        previous.content_type,
        previous.size,
        previous.bytes,
      ]);
      return true;
    });
    return restored ? this.findProfile(cooperativeId) : null;
  }

  async findLogo(cooperativeId) {
    const { rows } = await this.pool.query(
      'SELECT content_type, bytes FROM cooperative_logos WHERE cooperative_id=$1',
      [cooperativeId],
    );
    return logoRow(rows[0]);
  }

  async findPreviousLogo(cooperativeId) {
    const { rows } = await this.pool.query(
      'SELECT content_type, bytes FROM cooperative_previous_logos WHERE cooperative_id=$1',
      [cooperativeId],
    );
    return logoRow(rows[0]);
  }
}

module.exports = PgCooperativeProfileRepository;
