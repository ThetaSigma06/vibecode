import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import express from 'express';
import cors from 'cors';
import { connectDatabase, isMongoConnected } from './config/db.js';
import articlesRouter from './routes/articles.js';
import userStateRouter from './routes/userState.js';
import aiRouter from './routes/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createApp({ clientDistDir = DEFAULT_CLIENT_DIST } = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      storage: isMongoConnected() ? 'mongodb' : 'local-json-fallback',
      liveApis: {
        newsapi: Boolean(process.env.NEWSAPI_KEY),
        gnews: Boolean(process.env.GNEWS_API_KEY),
      },
    });
  });

  app.use('/api/articles', articlesRouter);
  app.use('/api/user-state', userStateRouter);
  app.use('/api/ai', aiRouter);

  if (clientDistDir && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}

export async function startServer({
  port = process.env.PORT || 5000,
  host,
  clientDistDir = DEFAULT_CLIENT_DIST,
  dataDir,
} = {}) {
  if (dataDir) {
    process.env.PULSEFEED_DATA_DIR = dataDir;
  }

  await connectDatabase();
  const app = createApp({ clientDistDir });

  return new Promise((resolve, reject) => {
    const server = host ? app.listen(port, host) : app.listen(port);
    server.once('listening', () => {
      const address = server.address();
      const boundPort = typeof address === 'object' && address ? address.port : port;
      console.log(`[Server] PulseFeed listening on http://${host || 'localhost'}:${boundPort}`);
      resolve({ server, port: boundPort, app });
    });
    server.once('error', reject);
  });
}

const isMainEntry =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainEntry) {
  startServer();
}
