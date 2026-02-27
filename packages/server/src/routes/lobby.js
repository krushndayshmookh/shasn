import { Router } from 'express';
const router = Router();
// REST endpoints (supplemental to Socket.IO for health/status)
router.get('/rooms', (_req, res) => {
    res.json({ message: 'Use Socket.IO to interact with rooms' });
});
export default router;
//# sourceMappingURL=lobby.js.map