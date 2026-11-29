import app from './app.js';
import { config } from './config/env.js';
import { testDbConnection } from './config/db.js';

const startServer = async () => {
  console.log(`[Server] Starting in ${config.nodeEnv} mode...`);

  // Verify connection to Neon PostgreSQL
  if (config.databaseUrl) {
    await testDbConnection();
  } else {
    console.warn('[Server Warning] DATABASE_URL is not set. Please configure your Neon DB connection string in .env');
  }

  const server = app.listen(config.port, () => {
    console.log(`[Server] Atom Backend running on http://localhost:${config.port}`);
    console.log(`[Server] Health check available at http://localhost:${config.port}/api/v1/health`);
  });

  // Graceful shutdown handling
  const handleShutdown = (signal) => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      console.log('[Server] HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
};

startServer().catch((err) => {
  console.error('[Server Startup Error]:', err);
  process.exit(1);
});
