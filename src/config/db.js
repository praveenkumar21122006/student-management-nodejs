const mysql = require('mysql2/promise');
const { Pool: PgPool } = require('pg');

const {
  DATABASE_URL,
  DB_HOST = '127.0.0.1',
  DB_PORT = 3306,
  DB_NAME = 'student_management',
  DB_USER = 'student_app',
  DB_PASSWORD = 'student_app_password',
  DB_CONNECTION_LIMIT = 10,
  DB_SOCKET,
  DB_SSL,
} = process.env;

const ssl = DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined;
const isPostgres = Boolean(DATABASE_URL);

/**
 * Thin mysql2-compatible wrapper for Postgres (used by hosted Vercel / Neon deployments).
 * Converts `?` placeholders to `$1, $2, ...` and returns `[rows, meta]`.
 */
function createPostgresPool() {
  const pgPool = new PgPool({
    connectionString: DATABASE_URL,
    max: Number(DB_CONNECTION_LIMIT) || 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });

  const normalizeRows = (rows) => rows.map((row) => {
    const out = { ...row };
    if (out.id !== undefined && out.id !== null) out.id = Number(out.id);
    if (out.total !== undefined && out.total !== null) out.total = Number(out.total);
    return out;
  });

  return {
    async query(sql, params = []) {
      let index = 0;
      let text = sql.replace(/\?/g, () => `$${++index}`);
      if (/^\s*INSERT\b/i.test(text)) text += ' RETURNING id';
      const result = await pgPool.query(text, params);
      const rows = normalizeRows(result.rows);
      const meta = {
        affectedRows: result.rowCount,
        insertId: rows[0] && rows[0].id,
      };
      // Match mysql2's [rows, fields] for SELECT and [OkPacket, fields] for writes.
      return /^\s*(INSERT|UPDATE|DELETE)\b/i.test(text) ? [meta, rows] : [rows, meta];
    },
    end: () => pgPool.end(),
  };
}

const pool = isPostgres
  ? createPostgresPool()
  : mysql.createPool({
      ...(DB_SOCKET ? { socketPath: DB_SOCKET } : { host: DB_HOST, port: Number(DB_PORT) }),
      ...(ssl ? { ssl } : {}),
      database: DB_NAME,
      user: DB_USER,
      password: DB_PASSWORD,
      waitForConnections: true,
      connectionLimit: Number(DB_CONNECTION_LIMIT),
      queueLimit: 0,
      charset: 'utf8mb4',
    });

/**
 * Verifies that the API can reach the database and that the students table exists.
 * Throws on failure so the server never starts in a broken state.
 */
async function verifyDatabaseConnection() {
  if (isPostgres) {
    const [rows] = await pool.query(
      'SELECT current_database() AS database, VERSION() AS version, 1 AS reachable'
    );
    const [tables] = await pool.query("SELECT to_regclass('public.students') AS name");
    if (!tables[0] || !tables[0].name) {
      throw new Error('Table "students" not found. Run "npm run db:setup" first.');
    }
    return {
      database: rows[0].database,
      version: rows[0].version,
      reachable: Boolean(rows[0].reachable),
      driver: 'postgres',
    };
  }

  const [rows] = await pool.query(
    'SELECT DATABASE() AS database, VERSION() AS version, 1 AS reachable'
  );
  const [tables] = await pool.query('SHOW TABLES LIKE ?', ['students']);

  if (tables.length === 0) {
    throw new Error(`Table "students" not found in database "${rows[0].database}". Run "npm run db:setup" first.`);
  }

  return {
    database: rows[0].database,
    version: rows[0].version,
    reachable: Boolean(rows[0].reachable),
    driver: 'mysql',
  };
}

module.exports = { pool, verifyDatabaseConnection, isPostgres };
