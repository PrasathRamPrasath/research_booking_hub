import http from 'http';
import app from './src/app.js';
import connectDB from './src/config/database.js';
import envConfig from './src/config/envConfig.js';
import { initSocket } from './src/config/socket.js';

connectDB();

const httpServer = http.createServer(app);
initSocket(httpServer);

const server = httpServer.listen(envConfig.port, () => {
  console.log(`Server running in ${envConfig.nodeEnv} mode on port ${envConfig.port}`);
});

process.on('unhandledRejection', (err) => {
  console.log(`Error: ${err.message}`);
  server.close(() => process.exit(1));
});
