import { query } from '../db/pool.js';

let intervalHandle: NodeJS.Timeout | null = null;

/**
 * Purges expired requests across all endpoints based on their expires_at timestamp.
 * Returns the number of deleted requests.
 */
export async function purgeExpiredRequests(): Promise<number> {
  try {
    const result = await query(
      `DELETE FROM requests 
       WHERE expires_at IS NOT NULL AND expires_at < now() 
       RETURNING id`
    );
    const count = result.rowCount || 0;
    if (count > 0) {
      console.log(`[TTL Worker] Purged ${count} expired request(s)`);
    }
    return count;
  } catch (error) {
    console.error('[TTL Worker] Error purging expired requests:', error);
    return 0;
  }
}

/**
 * Starts the background TTL cleanup worker.
 */
export function startTtlWorker(intervalMs: number = 30000): void {
  if (intervalHandle) return;

  // Run initial cleanup
  purgeExpiredRequests();

  intervalHandle = setInterval(async () => {
    await purgeExpiredRequests();
  }, intervalMs);

  // Allow process to exit cleanly without waiting on interval
  if (intervalHandle.unref) {
    intervalHandle.unref();
  }
  console.log(`[TTL Worker] Started with interval ${intervalMs}ms`);
}

/**
 * Stops the background TTL cleanup worker.
 */
export function stopTtlWorker(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    console.log('[TTL Worker] Stopped');
  }
}
