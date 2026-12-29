require('dotenv').config();
const app = require('./app');
const { pool, verifyDatabaseConnection } = require('./config/db');

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  try {
    const db = await verifyDatabaseConnection();
    console.log(`${db.driver === 'postgres' ? 'Database' : 'MySQL'} connected: ${db.database} (${db.version})`);

    const server = app.listen(PORT, () => {
      console.log(`Student Management API listening on http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });

    const shutdown = async (signal) => {
      console.log(`\nReceived ${signal}, shutting down...`);
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    await pool.end().catch(() => {});
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

// Vercel / serverless entry point: export the Express app without calling listen().
module.exports = app;
