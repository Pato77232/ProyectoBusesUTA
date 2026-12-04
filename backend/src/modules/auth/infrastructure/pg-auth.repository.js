const AuthError = require('../domain/auth-error');
class PgAuthRepository {
  constructor(pool) {
    this.pool = pool;
  }
  async findByEmail(email) {
    const { rows } = await this.pool.query(
      `SELECT u.id,u.email,u.password_hash,u.role,u.cooperative_id,c.status AS cooperative_status
       FROM users u LEFT JOIN cooperatives c ON c.id=u.cooperative_id WHERE u.email=$1`,
      [email],
    );
    return rows[0];
  }
  async createSession({ id, userId, expiresAt }) {
    await this.pool.query('INSERT INTO auth_sessions (id,user_id,expires_at) VALUES ($1,$2,$3)', [
      id,
      userId,
      expiresAt,
    ]);
  }
  async findSession(sid, userId) {
    const { rows } = await this.pool.query(
      `SELECT u.id,u.email,u.role,u.cooperative_id,c.status AS cooperative_status,
       s.expires_at,s.revoked_at
       FROM auth_sessions s JOIN users u ON u.id=s.user_id
       LEFT JOIN cooperatives c ON c.id=u.cooperative_id WHERE s.id=$1 AND s.user_id=$2`,
      [sid, userId],
    );
    return rows[0];
  }
  async revokeSession(sid, userId) {
    await this.pool.query(
      "UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP,revoke_reason='logout' WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL",
      [sid, userId],
    );
  }
  // TENANTS-02: el alta conjunta inserta con el cliente de su transacción.
  async insertCooperativeAdmin(executor, { cooperativeId, email, passwordHash }) {
    try {
      const { rows } = await executor.query(
        `INSERT INTO users(email,password_hash,role,cooperative_id)
         SELECT $1,$2,'COOPERATIVE_ADMIN',id FROM cooperatives
         WHERE id=$3 AND status='ACTIVE' RETURNING id,email,role,cooperative_id`,
        [email, passwordHash, cooperativeId],
      );
      if (!rows.length) await this.assertActiveCooperative(executor, cooperativeId);
      return rows[0];
    } catch (error) {
      if (error.code === '23505') throw new AuthError('ADMIN_ALREADY_EXISTS');
      throw error;
    }
  }
  async createCooperativeAdmin({ cooperativeId, email, passwordHash }) {
    try {
      const { rows } = await this.pool.query(
        `INSERT INTO users(email,password_hash,role,cooperative_id)
         SELECT $1,$2,'COOPERATIVE_ADMIN',id FROM cooperatives
         WHERE id=$3 AND status='ACTIVE' RETURNING id,email,role,cooperative_id`,
        [email, passwordHash, cooperativeId],
      );
      if (!rows.length) await this.assertActiveCooperative(this.pool, cooperativeId);
      return rows[0];
    } catch (error) {
      if (error.code === 'COOPERATIVE_INACTIVE' || error.code === 'COOPERATIVE_NOT_FOUND')
        throw new AuthError(error.code);
      if (error.code === '23505') throw new AuthError('REGISTRATION_CONFLICT');
      if (error.code === '23503' && error.constraint === 'users_cooperative_id_fk')
        throw new AuthError('COOPERATIVE_NOT_FOUND');
      throw error;
    }
  }
  createClerk(account) {
    return this.createCooperativeStaff({ ...account, role: 'CLERK' });
  }

  // CRF-000030: el chofer se crea con las mismas garantías que el oficinista.
  createDriver(account) {
    return this.createCooperativeStaff({ ...account, role: 'DRIVER' });
  }

  async createCooperativeStaff({ cooperativeId, email, passwordHash, role }) {
    try {
      const { rows } = await this.pool.query(
        `INSERT INTO users(email,password_hash,role,cooperative_id)
         SELECT $1,$2,$4::text,id FROM cooperatives
         WHERE id=$3 AND status='ACTIVE' RETURNING id,email,role,cooperative_id`,
        [email, passwordHash, cooperativeId, role],
      );
      if (!rows.length) await this.assertActiveCooperative(this.pool, cooperativeId);
      return rows[0];
    } catch (error) {
      if (error.code === 'COOPERATIVE_INACTIVE' || error.code === 'COOPERATIVE_NOT_FOUND')
        throw new AuthError(error.code);
      if (error.code === '23505') throw new AuthError('REGISTRATION_CONFLICT');
      if (error.code === '23503' && error.constraint === 'users_cooperative_id_fk')
        throw new AuthError('COOPERATIVE_NOT_FOUND');
      throw error;
    }
  }

  async assertActiveCooperative(executor, cooperativeId) {
    const { rows } = await executor.query('SELECT status FROM cooperatives WHERE id=$1', [
      cooperativeId,
    ]);
    const error = new Error(rows[0] ? 'COOPERATIVE_INACTIVE' : 'COOPERATIVE_NOT_FOUND');
    error.code = rows[0] ? 'COOPERATIVE_INACTIVE' : 'COOPERATIVE_NOT_FOUND';
    throw error;
  }
  // CRF-000023: la cuenta y su perfil se crean juntos o no se crea ninguno. Un correo o una
  // cédula ya registrados responden el mismo conflicto genérico.
  async createCustomer({ email, passwordHash, profile = null }) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        "INSERT INTO users (email,password_hash,role,cooperative_id) VALUES ($1,$2,'CUSTOMER',NULL) RETURNING id",
        [email, passwordHash],
      );
      if (profile) await insertProfile(client, rows[0].id, profile);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      if (error.code === '23505') throw new AuthError('REGISTRATION_CONFLICT');
      throw error;
    } finally {
      client.release();
    }
  }
  async findCustomerProfile(userId) {
    const { rows } = await this.pool.query(
      `SELECT identification_number,full_name,to_char(birth_date,'YYYY-MM-DD') AS birth_date,
        billing_identification,billing_name,billing_address,billing_phone,billing_email
       FROM customer_profiles WHERE user_id=$1`,
      [userId],
    );
    return rows[0] ? profileOf(rows[0]) : null;
  }
  // La cédula se fija al crear el perfil; las actualizaciones no la modifican (spec D2).
  async saveCustomerProfile(userId, profile) {
    const billing = billingValues(profile.billing);
    try {
      await this.pool.query(
        `INSERT INTO customer_profiles(user_id,identification_number,full_name,birth_date,
           billing_identification,billing_name,billing_address,billing_phone,billing_email)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (user_id) DO UPDATE SET full_name=EXCLUDED.full_name,
           birth_date=EXCLUDED.birth_date,
           billing_identification=EXCLUDED.billing_identification,
           billing_name=EXCLUDED.billing_name,billing_address=EXCLUDED.billing_address,
           billing_phone=EXCLUDED.billing_phone,billing_email=EXCLUDED.billing_email,
           updated_at=CURRENT_TIMESTAMP`,
        [userId, profile.identificationNumber, profile.fullName, profile.birthDate, ...billing],
      );
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'customer_profiles_identification_unique')
        throw new AuthError('PROFILE_IDENTIFICATION_TAKEN', 'identificationNumber');
      throw error;
    }
  }
}
function billingValues(billing) {
  return billing
    ? [billing.identification, billing.name, billing.address, billing.phone, billing.email]
    : [null, null, null, null, null];
}
async function insertProfile(executor, userId, profile) {
  await executor.query(
    `INSERT INTO customer_profiles(user_id,identification_number,full_name,birth_date,
       billing_identification,billing_name,billing_address,billing_phone,billing_email)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      userId,
      profile.identificationNumber,
      profile.fullName,
      profile.birthDate,
      ...billingValues(profile.billing),
    ],
  );
}
function profileOf(row) {
  return Object.freeze({
    identificationNumber: row.identification_number,
    fullName: row.full_name,
    birthDate: row.birth_date,
    billing: row.billing_identification
      ? Object.freeze({
          identification: row.billing_identification,
          name: row.billing_name,
          address: row.billing_address,
          phone: row.billing_phone,
          email: row.billing_email,
        })
      : null,
  });
}
module.exports = PgAuthRepository;
