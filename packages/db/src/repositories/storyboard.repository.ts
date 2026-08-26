import sql from '../client';
import { StoryboardVersion, StoryboardSpec } from '../types';

export class StoryboardRepository {
  async create(data: {
    projectId: string;
    versionNumber: number;
    specJson: StoryboardSpec;
  }): Promise<StoryboardVersion> {
    const [version] = await sql<StoryboardVersion[]>`
      INSERT INTO storyboard_versions (
        project_id,
        version_number,
        spec_json
      ) VALUES (
        ${data.projectId},
        ${data.versionNumber},
        ${sql.json(data.specJson as any)}
      )
      RETURNING *
    `;
    if (!version) throw new Error('Failed to create storyboard version');
    return version;
  }

  async findByProjectIdAndVersion(projectId: string, versionNumber: number): Promise<StoryboardVersion | null> {
    const [version] = await sql<StoryboardVersion[]>`
      SELECT * FROM storyboard_versions
      WHERE project_id = ${projectId} AND version_number = ${versionNumber}
    `;
    return version || null;
  }

  async findById(id: string): Promise<StoryboardVersion | null> {
    const [version] = await sql<StoryboardVersion[]>`
      SELECT * FROM storyboard_versions WHERE id = ${id}
    `;
    return version || null;
  }

  async findLatestByProjectId(projectId: string): Promise<StoryboardVersion | null> {
    const [version] = await sql<StoryboardVersion[]>`
      SELECT * FROM storyboard_versions
      WHERE project_id = ${projectId}
      ORDER BY version_number DESC
      LIMIT 1
    `;
    return version || null;
  }

  async findAllByProjectId(projectId: string): Promise<StoryboardVersion[]> {
    return sql<StoryboardVersion[]>`
      SELECT * FROM storyboard_versions
      WHERE project_id = ${projectId}
      ORDER BY version_number DESC
    `;
  }

  async getNextVersionNumber(projectId: string): Promise<number> {
    const [result] = await sql<[{ max_version: number | null }]>`
      SELECT MAX(version_number) as max_version
      FROM storyboard_versions
      WHERE project_id = ${projectId}
    `;
    return (result?.max_version || 0) + 1;
  }
}

export const storyboardRepository = new StoryboardRepository();
