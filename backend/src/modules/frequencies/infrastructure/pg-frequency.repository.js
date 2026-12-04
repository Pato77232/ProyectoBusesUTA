const FrequencyRepository = require('../domain/frequency.repository');
const cantonColumns = require('../../places/canton-query');
const {
  FrequencyError,
  FrequencyAlreadyExistsError,
  FrequencyNotFoundError,
} = require('../domain/frequency-error');

// `departure_time` se lee como `HH:mm` (contrato de la API) y no como el `HH:mm:ss` de PostgreSQL.
const FREQUENCY_COLUMNS = `id, cooperative_id, bus_group_id, origin, destination,
  to_char(departure_time, 'HH24:MI') AS departure_time,
  ant_resolution_number, status, created_at, updated_at, schedule, origin_canton_code, destination_canton_code`;
const ROUTE_UNIQUE_CONSTRAINT = 'frequencies_cooperative_route_unique';
const UNIQUE_VIOLATION = '23505';
// Un id con formato inválido no puede existir: se trata como no encontrado (FREQ-01 §8).
const INVALID_TEXT_REPRESENTATION = '22P02';

const INSERT_FREQUENCY = `INSERT INTO frequencies(
    cooperative_id, bus_group_id, origin, destination, departure_time, ant_resolution_number, status,
    origin_canton_code, destination_canton_code)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  RETURNING ${FREQUENCY_COLUMNS}`;
// Las paradas se guardan desde la posición 1: las posiciones 0 y N+1 son el origen y el destino.
const INSERT_STOPS = `INSERT INTO frequency_stops(frequency_id, position, place, canton_code)
  SELECT $1, ordinality::integer, place, canton_code
  FROM unnest($2::text[], $3::text[]) WITH ORDINALITY AS stops(place, canton_code, ordinality)`;
// El tramo `n` une los puntos `n` y `n+1` de [origen, ...paradas, destino].
const INSERT_SEGMENT_PRICES = `INSERT INTO frequency_segment_prices(
    frequency_id, from_position, to_position, amount)
  SELECT $1, (ordinality - 1)::integer, ordinality::integer, amount
  FROM unnest($2::numeric[]) WITH ORDINALITY AS prices(amount, ordinality)`;

function groupValues(rows, toValue) {
  const grouped = new Map();
  for (const row of rows) {
    const values = grouped.get(row.frequency_id) ?? [];
    values.push(toValue(row));
    grouped.set(row.frequency_id, values);
  }
  return grouped;
}

async function stopsByFrequency(executor, frequencyIds) {
  const { rows } = await executor.query(
    `SELECT frequency_id, place, canton_code FROM frequency_stops
     WHERE frequency_id = ANY($1::uuid[]) ORDER BY frequency_id, position`,
    [frequencyIds],
  );
  return groupValues(rows, (row) => row);
}

async function segmentPricesByFrequency(executor, frequencyIds) {
  const { rows } = await executor.query(
    `SELECT frequency_id, amount FROM frequency_segment_prices
     WHERE frequency_id = ANY($1::uuid[]) ORDER BY frequency_id, from_position`,
    [frequencyIds],
  );
  // Los montos se devuelven como números para mantener el contrato JSON de la API.
  return groupValues(rows, (row) => Number(row.amount));
}

async function hydrate(executor, frequencies) {
  if (frequencies.length === 0) return [];
  const ids = frequencies.map((frequency) => frequency.id);
  const stops = await stopsByFrequency(executor, ids);
  const segmentPrices = await segmentPricesByFrequency(executor, ids);
  return frequencies.map(({ origin_canton_code, destination_canton_code, ...frequency }) => {
    const routeStops = stops.get(frequency.id) ?? [];
    const stopCodes = routeStops.map(({ canton_code }) => canton_code ?? null);
    return {
      ...(origin_canton_code && { origin_canton_code }),
      ...(destination_canton_code && { destination_canton_code }),
      ...frequency,
      stops: routeStops.map(({ place }) => place),
      ...(stopCodes.some(Boolean) && { stop_canton_codes: stopCodes }),
      segment_prices: segmentPrices.get(frequency.id) ?? [],
    };
  });
}

function notFoundOnInvalidId(error) {
  if (error.code === INVALID_TEXT_REPRESENTATION) throw new FrequencyNotFoundError();
  throw error;
}

/** Implementación PostgreSQL del puerto `FrequencyRepository`; toda consulta filtra por `cooperative_id` (RN-02). */
class PgFrequencyRepository extends FrequencyRepository {
  constructor(pool, { commitmentQueries } = {}) {
    super();
    this.pool = pool;
    this.commitmentQueries = commitmentQueries;
  }

  async withDeactivation(cooperativeId, id, decide) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      const session = this.commitmentQueries?.forTransaction?.(client);
      if (!session?.lock || !session?.find) {
        throw new FrequencyError('FREQUENCY_COMMITMENTS_UNAVAILABLE');
      }
      await session.lock();
      const { rows } = await client.query(
        `SELECT id FROM frequencies WHERE cooperative_id=$1 AND id=$2 FOR UPDATE`,
        [cooperativeId, id],
      );
      if (!rows.length) throw new FrequencyNotFoundError();
      const commitments = await session.find({ frequencyId: id, cooperativeId });
      await decide(commitments);
      const scoped = new PgFrequencyRepository(client);
      const result = await scoped.updateStatus(cooperativeId, id, 'INACTIVE');
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      notFoundOnInvalidId(error);
    } finally {
      client.release();
    }
  }

  async lockForRead(id, cooperativeId) {
    await this.pool.query(
      'SELECT id FROM frequencies WHERE id = $1 AND cooperative_id = $2 FOR SHARE',
      [id, cooperativeId],
    );
  }

  async findCantons(codes) {
    const { rows } = await this.pool.query(
      `SELECT ${cantonColumns} WHERE c.code = ANY($1::text[])`,
      [codes],
    );
    return new Map(rows.map(({ code, route_name }) => [code, route_name]));
  }

  async create(cooperativeId, data) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(INSERT_FREQUENCY, [
        cooperativeId,
        data.bus_group_id,
        data.origin,
        data.destination,
        data.departure_time,
        data.ant_resolution_number,
        data.status,
        data.origin_canton_code ?? null,
        data.destination_canton_code ?? null,
      ]);
      const frequencyId = rows[0].id;
      if (data.schedule) {
        await client.query('UPDATE frequencies SET schedule=$2::jsonb WHERE id=$1', [
          frequencyId,
          JSON.stringify(data.schedule),
        ]);
        rows[0].schedule = data.schedule;
      }
      if (data.stops?.length) {
        await client.query(INSERT_STOPS, [frequencyId, data.stops, data.stop_canton_codes ?? []]);
      }
      await client.query(INSERT_SEGMENT_PRICES, [frequencyId, data.segment_prices]);
      const [created] = await hydrate(client, rows);
      await client.query('COMMIT');
      return created;
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === UNIQUE_VIOLATION && error.constraint === ROUTE_UNIQUE_CONSTRAINT) {
        throw new FrequencyAlreadyExistsError();
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async findById(cooperativeId, id) {
    let rows;
    try {
      ({ rows } = await this.pool.query(
        `SELECT ${FREQUENCY_COLUMNS} FROM frequencies WHERE cooperative_id = $1 AND id = $2`,
        [cooperativeId, id],
      ));
    } catch (error) {
      notFoundOnInvalidId(error);
    }
    if (rows.length === 0) throw new FrequencyNotFoundError();
    const [frequency] = await hydrate(this.pool, rows);
    return frequency;
  }

  async setSchedule(cooperativeId, id, schedule) {
    const { rows } = await this.pool.query(
      `UPDATE frequencies SET schedule=$3::jsonb, updated_at=CURRENT_TIMESTAMP WHERE cooperative_id=$1 AND id=$2 AND schedule IS NULL RETURNING id`,
      [cooperativeId, id, JSON.stringify(schedule)],
    );
    if (!rows.length)
      throw new FrequencyError(
        'FREQUENCY_SCHEDULE_CONFLICT',
        'La frecuencia ya tiene horarios; consulta la versión actual.',
      );
    return this.findById(cooperativeId, id);
  }

  async list(cooperativeId, filters = {}) {
    const conditions = ['cooperative_id = $1'];
    const values = [cooperativeId];
    if (filters.status) {
      values.push(filters.status);
      conditions.push(`status = $${values.length}`);
    }
    if (filters.bus_group_id) {
      values.push(filters.bus_group_id);
      conditions.push(`bus_group_id = $${values.length}`);
    }
    // Coincidencia exacta normalizada: sin distinguir mayúsculas ni espacios exteriores (FREQ-01 §6).
    for (const [column, value] of [
      ['origin', filters.origin],
      ['destination', filters.destination],
    ]) {
      if (value) {
        values.push(value.trim().toLowerCase());
        conditions.push(`lower(btrim(${column})) = $${values.length}`);
      }
    }
    const { rows } = await this.pool.query(
      `SELECT ${FREQUENCY_COLUMNS} FROM frequencies WHERE ${conditions.join(' AND ')}
       ORDER BY origin, destination, departure_time`,
      values,
    );
    return hydrate(this.pool, rows);
  }

  async updateStatus(cooperativeId, id, status) {
    let rows;
    try {
      ({ rows } = await this.pool.query(
        `UPDATE frequencies SET status = $3, updated_at = CURRENT_TIMESTAMP
         WHERE cooperative_id = $1 AND id = $2
         RETURNING ${FREQUENCY_COLUMNS}`,
        [cooperativeId, id, status],
      ));
    } catch (error) {
      notFoundOnInvalidId(error);
    }
    if (rows.length === 0) throw new FrequencyNotFoundError();
    const [frequency] = await hydrate(this.pool, rows);
    return frequency;
  }

  async listAllActiveByRoute(origin, destination) {
    const { rows } = await this.pool.query(
      `SELECT ${FREQUENCY_COLUMNS} FROM frequencies WHERE status = 'ACTIVE'
       AND lower(btrim(origin)) = lower(btrim($1)) AND lower(btrim(destination)) = lower(btrim($2))
       ORDER BY origin, destination, departure_time`,
      [origin, destination],
    );
    return hydrate(this.pool, rows);
  }
}

module.exports = PgFrequencyRepository;
