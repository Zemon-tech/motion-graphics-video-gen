import sql from '../client';
import { Export, AspectRatio } from '../types';

export class ExportRepository {
  async create(data: {
    projectId: string;
    storyboardVersionId?: string | null;
    outputAssetRef: string;
    resolution?: string;
    aspectRatio?: AspectRatio;
    fileSizeBytes?: number | null;
    durationSeconds?: number | null;
    status?: 'rendering' | 'ready' | 'failed';
  }): Promise<Export> {
    const [exp] = await sql<Export[]>`
      INSERT INTO exports (
        project_id,
        storyboard_version_id,
        output_asset_ref,
        resolution,
        aspect_ratio,
        file_size_bytes,
        duration_seconds,
        status
      ) VALUES (
        ${data.projectId},
        ${data.storyboardVersionId || null},
        ${data.outputAssetRef},
        ${data.resolution || '1080p'},
        ${data.aspectRatio || '16:9'},
        ${data.fileSizeBytes || null},
        ${data.durationSeconds || null},
        ${data.status || 'ready'}
      )
      RETURNING *
    `;
    if (!exp) throw new Error('Failed to create export record');
    return exp;
  }

  async updateStatus(
    id: string,
    data: {
      status: 'rendering' | 'ready' | 'failed';
      outputAssetRef?: string;
      fileSizeBytes?: number | null;
      durationSeconds?: number | null;
      errorDetail?: string | null;
    }
  ): Promise<Export | null> {
    const [exp] = await sql<Export[]>`
      UPDATE exports
      SET 
        status = ${data.status},
        output_asset_ref = COALESCE(${data.outputAssetRef || null}, output_asset_ref),
        file_size_bytes = COALESCE(${data.fileSizeBytes || null}, file_size_bytes),
        duration_seconds = COALESCE(${data.durationSeconds || null}, duration_seconds),
        error_detail = ${data.errorDetail || null}
      WHERE id = ${id}
      RETURNING *
    `;
    return exp || null;
  }

  async findLatestByProjectId(projectId: string): Promise<Export | null> {
    const [exp] = await sql<Export[]>`
      SELECT * FROM exports
      WHERE project_id = ${projectId}
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return exp || null;
  }
}

export const exportRepository = new ExportRepository();
