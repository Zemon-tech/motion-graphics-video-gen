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

  async findById(id: string): Promise<Export | null> {
    const [exp] = await sql<Export[]>`
      SELECT * FROM exports WHERE id = ${id}
    `;
    return exp || null;
  }

  async findByProjectId(projectId: string): Promise<Export[]> {
    return sql<Export[]>`
      SELECT * FROM exports
      WHERE project_id = ${projectId}
      ORDER BY created_at DESC
    `;
  }
}

export const exportRepository = new ExportRepository();
