import { EventEmitter } from 'events';
import Redis from 'ioredis';
import { config } from '../config';
import { getRedisClient } from '../config/redis';
import { logger } from './logger';

/**
 * Cross-instance event bus over Redis pub/sub.
 * Publishers and subscribers live in different processes/containers —
 * a dedicated subscribe-mode connection is required (a connection in
 * subscribe mode cannot issue other commands).
 */

const CHANNEL = 'queue:events';

const bus = new EventEmitter();
bus.setMaxListeners(0); // one listener per open SSE connection

let subscriber: Redis | null = null;

function getSubscriber(): Redis {
  if (!subscriber) {
    subscriber = new Redis(config.redis.url);
    subscriber.on('error', (err) => logger.error('Event bus subscriber error:', err));
    subscriber.on('message', (_channel: string, message: string) => {
      bus.emit('queue', message);
    });
    void subscriber.subscribe(CHANNEL).catch((err) => {
      logger.error('Event bus subscribe failed:', err);
    });
  }
  return subscriber;
}

export function publishQueueEvent(payload: Record<string, unknown> = {}): void {
  const message = JSON.stringify({ type: 'queue_changed', ts: Date.now(), ...payload });
  getRedisClient()
    .publish(CHANNEL, message)
    .catch((err) => {
      logger.error('Event bus publish failed:', err);
    });
}

export function subscribeQueueEvents(listener: (message: string) => void): () => void {
  getSubscriber();
  bus.on('queue', listener);
  return () => {
    bus.off('queue', listener);
  };
}
