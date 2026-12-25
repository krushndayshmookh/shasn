import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { GameManager } from './game/GameManager';
import { registerHandlers } from './socket/handlers';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: CLIENT_URL, methods: ['GET', 'POST'] },
});

const gm = new GameManager();

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', rooms: 'active' }));

// Production: serve the built client from the same origin (single container).
// In dev the directory does not exist and Vite serves the client instead.
const CLIENT_DIST = process.env.CLIENT_DIST ?? path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  app.use(express.static(CLIENT_DIST));
  // SPA fallback for client-side routes
  app.get('*', (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  console.log(`[SERVER] Serving client from ${CLIENT_DIST}`);
}

io.on('connection', (socket) => {
  console.log(`[SOCKET] Connected: ${socket.id}`);
  registerHandlers(io, socket, gm);
});

httpServer.listen(PORT, HOST, () => {
  console.log(`[SERVER] SHASN server running on http://${HOST}:${PORT}`);
});
