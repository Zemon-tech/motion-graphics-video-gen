import { sql, loadEnv } from '@workspace/db';

loadEnv();

async function inspectAndCleanup() {
  const cancelled = await sql`
    UPDATE jobs
    SET status = 'failed', error = 'Cancelled manually'
    WHERE status IN ('pending', 'processing')
    RETURNING id
  `;
  console.log(`Cleared ${cancelled.length} pending/processing job(s).`);

  process.exit(0);
}

inspectAndCleanup().catch((err) => {
  console.error(err);
  process.exit(1);
});
