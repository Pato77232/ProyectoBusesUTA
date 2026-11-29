const CooperativeRepository = require('../domain/cooperative.repository');
const CooperativeError = require('../domain/cooperative-error');
class PgCooperativeRepository extends CooperativeRepository {
  constructor(pool, { initializeSeatTypes } = {}) {
    super();
    this.pool = pool;
    this.initializeSeatTypes = initializeSeatTypes;
  }
  async create(data) {
    const client = this.initializeSeatTypes ? await this.pool.connect() : this.pool;
    try {
      if (this.initializeSeatTypes) await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO cooperatives(name,ruc,email,phone,address)
        VALUES($1,$2,$3,$4,$5) RETURNING id,name,ruc,email,phone,address,created_at,updated_at`,
        [data.name, data.ruc, data.email, data.phone, data.address],
      );
      if (this.initializeSeatTypes) {
        await this.initializeSeatTypes({ cooperativeId: rows[0].id, client });
        await client.query('COMMIT');
      }
      return rows[0];
    } catch (error) {
      if (this.initializeSeatTypes) await client.query('ROLLBACK');
      if (error.code === '23505' && error.constraint === 'cooperatives_ruc_unique')
        throw new CooperativeError('COOPERATIVE_ALREADY_EXISTS');
      throw error;
    } finally {
      if (this.initializeSeatTypes) client.release();
    }
  }

  async listSummary() {
    const { rows } = await this.pool.query(
      'SELECT id, name, ruc FROM cooperatives ORDER BY name, id',
    );
    return rows;
  }
}
module.exports = PgCooperativeRepository;
