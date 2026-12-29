/**
 * Creates the database, the students table, and the application MySQL user.
 * Run with: npm run db:setup
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { Client } = require('pg');

const {
  DB_HOST = '127.0.0.1',
  DB_PORT = 3306,
  DB_NAME = 'student_management',
  DB_USER = 'student_app',
  DB_PASSWORD = 'student_app_password',
  DB_ADMIN_USER = 'root',
  DB_ADMIN_PASSWORD = '',
  DB_SOCKET,
  DB_SSL,
} = process.env;

const IDENTIFIER = /^[A-Za-z0-9_]+$/;

function assertIdentifier(value, label) {
  if (!IDENTIFIER.test(value)) {
    throw new Error(`${label} must contain only letters, numbers and underscores`);
  }
  return value;
}

async function setupPostgres(databaseUrl) {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    console.log('Connected to hosted PostgreSQL database');
    const schema = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema-postgres.sql'), 'utf8');
    await client.query(schema);
    console.log('Table "students" and updated_at trigger are ready');
  } finally {
    await client.end();
  }
}

async function setupMysql() {
  assertIdentifier(DB_NAME, 'DB_NAME');
  assertIdentifier(DB_USER, 'DB_USER');

  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: Number(DB_PORT),
    ...(DB_SOCKET ? { socketPath: DB_SOCKET } : {}),
    ...(DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
    user: DB_ADMIN_USER,
    password: DB_ADMIN_PASSWORD,
    multipleStatements: true,
  });

  try {
    await connection.ping();
    console.log(`Connected to MySQL/MariaDB at ${DB_SOCKET || `${DB_HOST}:${DB_PORT}`} as ${DB_ADMIN_USER}`);

    const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8').replaceAll('student_management', DB_NAME);
    await connection.query(schema);
    console.log(`Database "${DB_NAME}" and table "students" are ready`);

    if (process.env.DB_SKIP_USER_SETUP === 'true') {
      console.log('Skipping user creation (DB_SKIP_USER_SETUP=true)');
    } else {
      // mysql2's escape() produces a properly quoted SQL string literal.
      await connection.query(
        `CREATE USER IF NOT EXISTS ?@'%' IDENTIFIED BY ?`,
        [DB_USER, DB_PASSWORD]
      );
      // MariaDB/MySQL accept IDENTIFIED BY only in CREATE USER; ALTER USER keeps the password in sync.
      await connection.query(`ALTER USER ?@'%' IDENTIFIED BY ?`, [DB_USER, DB_PASSWORD]);
      await connection.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ??.* TO ?@'%'`,
        [DB_NAME, DB_USER]
      );
      await connection.query('FLUSH PRIVILEGES');
      console.log(`User "${DB_USER}" granted CRUD privileges on "${DB_NAME}"`);
    }
  } finally {
    await connection.end();
  }
}

async function main() {
  if (process.env.DATABASE_URL) {
    await setupPostgres(process.env.DATABASE_URL);
    return;
  }
  await setupMysql();
}

main().catch((error) => {
  console.error('Database setup failed:', error.message);
  process.exitCode = 1;
});
