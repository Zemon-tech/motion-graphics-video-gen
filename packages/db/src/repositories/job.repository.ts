import sql from '../client';
import { Job, JobType, JobStatus } from '../types';

export class JobRepository {
  async create(data: {
    projectId?: string | null;
    jobType: JobType;
    payload: Record<string, any>;
    maxAttempts?: number;
  }): Promise<Job> {
    const [job] = await sql<Job[]>`
      INSERT INTO jobs (
        project_id,
        job_type,
        status,
        payload,
        max_attempts
      ) VALUES (
        ${data.projectId || null},
        ${data.jobType},
        'pending',
        ${sql.json(data.payload as any)},
        ${data.maxAttempts || 3}
      )
      RETURNING *
    `;
    if (!job) throw new Error('Failed to create job');
    return job;
  }

  async findById(id: string): Promise<Job | null> {
    const [job] = await sql<Job[]>`
      SELECT * FROM jobs WHERE id = ${id}
    `;
    return job || null;
  }

  async findByProjectId(projectId: string): Promise<Job[]> {
    return sql<Job[]>`
      SELECT * FROM jobs
      WHERE project_id = ${projectId}
      ORDER BY created_at DESC
    `;
  }

  /**
   * Concurrently-safe job acquisition:
   * Selects and locks the next pending job skipping any locked rows.
   */
  async acquireNextPendingJob(): Promise<Job | null> {
    const result = await sql.begin(async (trx) => {
      const [job] = await trx<Job[]>`
        SELECT * FROM jobs
        WHERE status = 'pending' AND attempts < max_attempts
        ORDER BY created_at ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      `;

      if (!job) return null;

      const [updatedJob] = await trx<Job[]>`
        UPDATE jobs
        SET status = 'processing', attempts = attempts + 1, updated_at = NOW()
        WHERE id = ${job.id}
        RETURNING *
      `;

      return updatedJob;
    });

    return result || null;
  }

  async completeJob(id: string, resultRef?: string): Promise<Job | null> {
    const [job] = await sql<Job[]>`
      UPDATE jobs
      SET status = 'completed', result_ref = ${resultRef || null}, error = NULL, updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return job || null;
  }

  async failJob(id: string, error: string): Promise<Job | null> {
    const [job] = await sql<Job[]>`
      UPDATE jobs
      SET status = 'failed', error = ${error}, updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return job || null;
  }

  async retryJob(id: string): Promise<Job | null> {
    const [job] = await sql<Job[]>`
      UPDATE jobs
      SET status = 'pending', updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return job || null;
  }
}

export const jobRepository = new JobRepository();
