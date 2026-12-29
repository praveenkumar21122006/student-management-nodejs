const mysql = require('mysql2/promise');

const {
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

const pool = mysql.createPool({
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
 * Verifies that the API can reach MySQL and that the students table exists.
 * Throws on failure so the server never starts in a broken state.
 */
async function verifyDatabaseConnection() {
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
  };
}

module.exports = { pool, verifyDatabaseConnection };
