const CooperativeRepository = require('../domain/cooperative.repository');
const CooperativeError = require('../domain/cooperative-error');
class PgCooperativeRepository extends CooperativeRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }
  async create(data, executor = this.pool) {
    try {
      const { rows } = await executor.query(
        `INSERT INTO cooperatives(name,ruc,email,phone,address)
        VALUES($1,$2,$3,$4,$5) RETURNING id,name,ruc,email,phone,address,created_at,updated_at`,
        [data.name, data.ruc, data.email, data.phone, data.address],
      );
      return rows[0];
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'cooperatives_ruc_unique')
        throw new CooperativeError('COOPERATIVE_ALREADY_EXISTS');
      throw error;
    }
  }

  // TENANTS-02: la cooperativa y su administrador se confirman o se revierten juntos.
  async createWithAdmin(data, createAdmin) {
    const client = await this.pool.connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      const cooperative = await this.create(data, client);
      const admin = await createAdmin(client, cooperative.id);
      await client.query('COMMIT');
      return { cooperative, admin };
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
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
