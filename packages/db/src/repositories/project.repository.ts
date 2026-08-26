import sql from '../client';
import { Project, ProjectStatus, AspectRatio } from '../types';

export class ProjectRepository {
  async create(data: {
    title: string;
    prompt: string;
    aspect_ratio?: AspectRatio;
    target_duration_seconds?: number;
  }): Promise<Project> {
    const [project] = await sql<Project[]>`
      INSERT INTO projects (
        title,
        prompt,
        aspect_ratio,
        target_duration_seconds,
        status
      ) VALUES (
        ${data.title},
        ${data.prompt},
        ${data.aspect_ratio || '16:9'},
        ${data.target_duration_seconds || 300},
        'draft'
      )
      RETURNING *
    `;
    if (!project) throw new Error('Failed to create project');
    return project;
  }

  async findById(id: string): Promise<Project | null> {
    const [project] = await sql<Project[]>`
      SELECT * FROM projects WHERE id = ${id}
    `;
    return project || null;
  }

  async findAll(limit = 50, offset = 0): Promise<Project[]> {
    return sql<Project[]>`
      SELECT * FROM projects
      ORDER BY updated_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
  }

  async updateStatus(id: string, status: ProjectStatus): Promise<Project | null> {
    const [project] = await sql<Project[]>`
      UPDATE projects
      SET status = ${status}, updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return project || null;
  }

  async updateCurrentStoryboardVersion(id: string, versionId: string): Promise<Project | null> {
    const [project] = await sql<Project[]>`
      UPDATE projects
      SET current_storyboard_version_id = ${versionId}, updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return project || null;
  }

  async setExportedAssetRef(id: string, assetRef: string): Promise<Project | null> {
    const [project] = await sql<Project[]>`
      UPDATE projects
      SET exported_asset_ref = ${assetRef}, status = 'completed', updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return project || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await sql`
      DELETE FROM projects WHERE id = ${id}
    `;
    return result.count > 0;
  }
}

export const projectRepository = new ProjectRepository();
