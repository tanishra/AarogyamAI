import { Pool, PoolClient, PoolConfig, types } from 'pg';
import { config } from './index';
import { logger } from '../lib/logger';

/**
 * PostgreSQL Connection Pool Configuration
 * 
 * Provides connection pooling for PostgreSQL database with health checks
 */

types.setTypeParser(types.builtins.NUMERIC, parseFloat);

let pool: Pool | null = null;

/**
 * Create PostgreSQL connection pool
 */
export function createDatabasePool(): Pool {
  const poolConfig: PoolConfig = {
    connectionString: config.database.url,
    min: config.database.poolMin,
    max: config.database.poolMax,
    idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT_MS || '30000'),
    connectionTimeoutMillis: parseInt(process.env.DB_POOL_CONN_TIMEOUT_MS || '10000'),
  };

  // Enable SSL for RDS/production databases
  if (config.database.url.includes('rds.amazonaws.com') || config.database.ssl) {
    poolConfig.ssl = {
      rejectUnauthorized: false
    };
  }

  logger.debug('Connecting to database');
  const newPool = new Pool(poolConfig);

  // Handle pool errors
  newPool.on('error', (err) => {
    logger.error('Unexpected database pool error:', err);
  });

  return newPool;
}

/**
 * Get or create database pool instance (singleton)
 */
export function getDatabasePool(): Pool {
  if (!pool) {
    pool = createDatabasePool();
  }
  return pool;
}

/**
 * Close database pool
 */
export async function closeDatabasePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Check database connection health
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const dbPool = getDatabasePool();
    const result = await dbPool.query('SELECT 1 as health');
    return result.rows[0].health === 1;
  } catch (error) {
    logger.error('Database health check failed:', error);
    return false;
  }
}

/**
 * Execute a query with automatic connection management
 */
export async function query<T = unknown>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const dbPool = getDatabasePool();
  const result = await dbPool.query(text, params);
  return result.rows;
}

/**
 * Execute a transaction with automatic rollback on error
 */
export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const dbPool = getDatabasePool();
  const client = await dbPool.connect();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
