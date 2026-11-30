import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { getDatabasePool } from '../config/database';

/**
 * node-postgres returns NUMERIC as string by default — repositories declare
 * these fields `number`. The NUMERIC type parser in config/database.ts must
 * keep them numeric end to end or arithmetic/serialisation lies.
 */
describe('NUMERIC type parser', () => {
  const pool = getDatabasePool();
  let patientId: string;
  let vitalsId: string;

  beforeAll(async () => {
    const u = await pool.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, 'x', 'Numeric Probe', 'Patient') RETURNING id`,
      [`numeric-probe-${Date.now()}@test.local`]
    );
    patientId = u.rows[0].id;
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM vital_signs WHERE patient_id = $1`, [patientId]).catch(() => {});
    await pool.query(`DELETE FROM users WHERE id = $1`, [patientId]).catch(() => {});
  });

  it('DECIMAL columns read back as numbers, not strings', async () => {
    const ins = await pool.query(
      `INSERT INTO vital_signs (
         patient_id, encounter_id, recorded_by,
         temperature, weight, height, bmi
       ) VALUES ($1, $2, $3, 98.6, 70.25, 170.5, 24.2)
       RETURNING id`,
      [patientId, patientId, patientId]
    );
    vitalsId = ins.rows[0].id;

    const res = await pool.query(`SELECT temperature, weight, height, bmi FROM vital_signs WHERE id = $1`, [vitalsId]);
    const row = res.rows[0];
    expect(typeof row.temperature).toBe('number');
    expect(typeof row.weight).toBe('number');
    expect(typeof row.height).toBe('number');
    expect(typeof row.bmi).toBe('number');
    expect(row.temperature).toBe(98.6);
    expect(row.weight).toBe(70.25);
    expect(row.height).toBe(170.5);
    expect(row.bmi).toBe(24.2);
  });

  it('numeric arithmetic in SQL still returns numbers for aggregates', async () => {
    const res = await pool.query(`SELECT AVG(temperature) AS avg_temp FROM vital_signs WHERE id = $1`, [vitalsId]);
    expect(typeof res.rows[0].avg_temp).toBe('number');
  });
});
