const CooperativeRepository = require('../domain/cooperative.repository');
const CooperativeError = require('../domain/cooperative-error');
class PgCooperativeRepository extends CooperativeRepository {
  constructor(pool, { initializeSeatTypes } = {}) {
    super();
    this.pool = pool;
    this.initializeSeatTypes = initializeSeatTypes;
  }
  async create(data, executor = this.pool) {
    const ownsTransaction = Boolean(this.initializeSeatTypes) && executor === this.pool;
    const client = ownsTransaction ? await this.pool.connect() : executor;
    try {
      if (ownsTransaction) await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO cooperatives(name,ruc,email,phone,address)
        VALUES($1,$2,$3,$4,$5)
        RETURNING id,name,ruc,email,phone,address,status,created_at,updated_at`,
        [data.name, data.ruc, data.email, data.phone, data.address],
      );
      if (this.initializeSeatTypes) {
        await this.initializeSeatTypes({ cooperativeId: rows[0].id, client });
      }
      if (ownsTransaction) {
        await client.query('COMMIT');
      }
      return rows[0];
    } catch (error) {
      if (ownsTransaction) await client.query('ROLLBACK');
      if (error.code === '23505' && error.constraint === 'cooperatives_ruc_unique')
        throw new CooperativeError('COOPERATIVE_ALREADY_EXISTS');
      throw error;
    } finally {
      if (ownsTransaction) client.release();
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
      'SELECT id, name, ruc, status FROM cooperatives ORDER BY name, id',
    );
    return rows;
  }

  async findById(id) {
    const { rows } = await this.pool.query(
      `SELECT id,name,ruc,email,phone,address,status,created_at,updated_at
       FROM cooperatives WHERE id=$1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async update(id, data) {
    const columns = {
      name: 'name',
      ruc: 'ruc',
      email: 'email',
      phone: 'phone',
      address: 'address',
    };
    const entries = Object.entries(data);
    const assignments = entries.map(([field], index) => `${columns[field]}=$${index + 2}`);
    assignments.push('updated_at=CURRENT_TIMESTAMP');
    try {
      const { rows } = await this.pool.query(
        `UPDATE cooperatives SET ${assignments.join(', ')} WHERE id=$1
         RETURNING id,name,ruc,email,phone,address,status,created_at,updated_at`,
        [id, ...entries.map(([, value]) => value)],
      );
      return rows[0] ?? null;
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'cooperatives_ruc_unique')
        throw new CooperativeError('COOPERATIVE_ALREADY_EXISTS');
      throw error;
    }
  }

  async setStatus(id, status) {
    const { rows } = await this.pool.query(
      `UPDATE cooperatives SET status=$2,
       updated_at=CASE WHEN status <> $2 THEN CURRENT_TIMESTAMP ELSE updated_at END
       WHERE id=$1 RETURNING id,status`,
      [id, status],
    );
    return rows[0] ?? null;
  }

  async listForExport() {
    const { rows } = await this.pool.query(
      `SELECT name, ruc, email, phone, address, created_at
      FROM cooperatives ORDER BY name, id`,
    );
    return rows;
  }
}
module.exports = PgCooperativeRepository;
