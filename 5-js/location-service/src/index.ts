import { createClient } from 'redis';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
const client = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379/0',
  disableOfflineQueue: true,
  socket: { reconnectStrategy: false },
});
client.on('error', (error) => console.error('Redis error:', error.message));

try {
  await client.connect();
  const server = createApp(client).listen(port, '0.0.0.0', () => {
    console.log(`Location Service listening on port ${port}`);
  });
  server.on('error', (error) => {
    console.error(error);
    if (client.isOpen) client.destroy();
    process.exitCode = 1;
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      server.close(() => { if (client.isOpen) client.destroy(); });
    });
  }
} catch {
  console.error('Unable to connect to Redis');
  process.exitCode = 1;
}
