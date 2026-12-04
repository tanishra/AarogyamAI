import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { AddressInfo } from 'net';
import app from '../index';
import { getDatabasePool } from '../config/database';

/**
 * SSE e2e — real app on an ephemeral port, real Redis pub/sub, real PG.
 * Verifies: stream authenticates, a queue mutation through the HTTP API
 * produces a `data:` frame on the open stream, unauthenticated is 401.
 */
describe('GET /api/events/stream', () => {
  const pool = getDatabasePool();
  const suffix = Date.now().toString(36);
  const password = 'sse-password-12345';

  let server: ReturnType<typeof app.listen>;
  let port = 0;
  let nurseToken = '';
  let patientId = '';
  let sessionId = '';

  const signup = async (role: string, mail: string) => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'SSE', email: mail, password, role });
    expect(res.status).toBe(201);
    return res.body.data;
  };

  beforeAll(async () => {
    server = app.listen(0);
    port = (server.address() as AddressInfo).port;

    const nurse = await signup('Nurse', `sse-nurse-${suffix}@test.local`);
    const patient = await signup('Patient', `sse-patient-${suffix}@test.local`);
    nurseToken = nurse.accessToken;
    patientId = patient.user.id;

    const s = await pool.query(
      `INSERT INTO chat_sessions (patient_id, status) VALUES ($1, 'completed') RETURNING id`,
      [patientId]
    );
    sessionId = s.rows[0].id;
    await pool.query(
      `INSERT INTO patient_queue (patient_id, session_id, status, priority)
       VALUES ($1, $2, 'vitals_added', 'routine')`,
      [patientId, sessionId]
    );
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM patient_queue WHERE patient_id = $1`, [patientId]).catch(() => {});
    await pool.query(`DELETE FROM chat_sessions WHERE id = $1`, [sessionId]).catch(() => {});
    await pool.query(`DELETE FROM users WHERE id = $1`, [patientId]).catch(() => {});
    server?.close();
  });

  it('rejects unauthenticated stream requests', async () => {
    const res = await fetch(`http://localhost:${port}/api/events/stream`);
    expect(res.status).toBe(401);
  });

  it('streams a queue_changed frame when the queue mutates', async () => {
    const controller = new AbortController();
    const res = await fetch(`http://localhost:${port}/api/events/stream`, {
      headers: { Authorization: `Bearer ${nurseToken}` },
      signal: controller.signal,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/event-stream');

    const frame = new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('no SSE frame within 5s')), 5000);
      void (async () => {
        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const marker = buf.indexOf('data:');
          if (marker >= 0) {
            clearTimeout(timeout);
            resolve(buf.slice(marker));
            return;
          }
        }
        clearTimeout(timeout);
        reject(new Error('stream closed before data frame'));
      })().catch(reject);
    });

    // Trigger a queue mutation through the real API path.
    const mark = await request(app)
      .post(`/api/nurse/patient/${patientId}/ready`)
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({ sessionId });
    expect(mark.status).toBeLessThan(400);

    const data = await frame;
    controller.abort();
    expect(data).toContain('queue_changed');
  });
});
