import { Router, Request, Response } from 'express';
import { authenticate } from '../auth/authMiddleware';
import { subscribeQueueEvents } from '../lib/eventBus';

const router = Router();

/**
 * GET /api/events/stream
 * Server-sent events stream for realtime UI updates. Events are opaque
 * signals (queue_changed) — clients re-fetch the affected query.
 */
router.get('/stream', authenticate({}), (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    // Bypass proxy response buffering (nginx X-Accel-Buffering).
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');

  const unsubscribe = subscribeQueueEvents((message) => {
    res.write(`data: ${message}\n\n`);
  });

  // Heartbeat keeps intermediaries (and clients) from treating the idle
  // connection as dead.
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
    res.end();
  });
});

export default router;
