import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { GameManager } from './game/GameManager';
import { registerHandlers } from './socket/handlers';
const PORT = process.env.PORT ?? 3001;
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
io.on('connection', (socket) => {
    console.log(`[SOCKET] Connected: ${socket.id}`);
    registerHandlers(io, socket, gm);
});
httpServer.listen(PORT, () => {
    console.log(`[SERVER] SHASN server running on http://localhost:${PORT}`);
});
//# sourceMappingURL=index.js.map