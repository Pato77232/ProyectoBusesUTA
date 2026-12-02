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
    logoVersion: row.logo_updated_at ? new Date(row.logo_updated_at).getTime() : null,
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

  async saveLogo(cooperativeId, { contentType, bytes }) {
    await this.pool.query(
      `INSERT INTO cooperative_logos(cooperative_id, content_type, size, bytes)
       VALUES($1, $2, $3, $4)
       ON CONFLICT (cooperative_id) DO UPDATE
       SET content_type = EXCLUDED.content_type, size = EXCLUDED.size,
           bytes = EXCLUDED.bytes, updated_at = CURRENT_TIMESTAMP`,
      [cooperativeId, contentType, bytes.length, bytes],
    );
    return this.findProfile(cooperativeId);
  }

  async findLogo(cooperativeId) {
    const { rows } = await this.pool.query(
      'SELECT content_type, bytes FROM cooperative_logos WHERE cooperative_id=$1',
      [cooperativeId],
    );
    return rows[0] ? { contentType: rows[0].content_type, bytes: rows[0].bytes } : null;
  }
}

module.exports = PgCooperativeProfileRepository;
