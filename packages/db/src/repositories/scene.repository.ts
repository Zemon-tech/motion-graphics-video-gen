import sql from '../client';
import { Scene, SceneRender, SceneType, RenderStatus, WordTimestamp } from '../types';

export class SceneRepository {
  async createMany(
    scenes: Array<{
      storyboardVersionId: string;
      sceneKey: string;
      orderIndex: number;
      sceneType: SceneType;
      visualDescription: string;
      narrationText: string;
      estimatedDurationSeconds: number;
      data?: Record<string, any>;
    }>
  ): Promise<Scene[]> {
    if (scenes.length === 0) return [];

    const rows = scenes.map((s) => ({
      storyboard_version_id: s.storyboardVersionId,
      scene_key: s.sceneKey,
      order_index: s.orderIndex,
      scene_type: s.sceneType,
      visual_description: s.visualDescription,
      narration_text: s.narrationText,
      estimated_duration_seconds: s.estimatedDurationSeconds,
      data: sql.json(s.data || {}),
    }));

    return sql<Scene[]>`
      INSERT INTO scenes ${sql(rows)}
      RETURNING *
    `;
  }

  async findByStoryboardVersionId(storyboardVersionId: string): Promise<Scene[]> {
    return sql<Scene[]>`
      SELECT * FROM scenes
      WHERE storyboard_version_id = ${storyboardVersionId}
      ORDER BY order_index ASC
    `;
  }

  async findById(id: string): Promise<Scene | null> {
    const [scene] = await sql<Scene[]>`
      SELECT * FROM scenes WHERE id = ${id}
    `;
    return scene || null;
  }

  async createRender(data: {
    sceneId: string;
    projectId: string;
    versionNumber: number;
    sceneType: SceneType;
    recipeOrComponent?: string;
    generatedCodeOrParams?: Record<string, any>;
    status?: RenderStatus;
  }): Promise<SceneRender> {
    const [render] = await sql<SceneRender[]>`
      INSERT INTO scene_renders (
        scene_id,
        project_id,
        version_number,
        scene_type,
        recipe_or_component,
        generated_code_or_params,
        status
      ) VALUES (
        ${data.sceneId},
        ${data.projectId},
        ${data.versionNumber},
        ${data.sceneType},
        ${data.recipeOrComponent || null},
        ${sql.json((data.generatedCodeOrParams || {}) as any)},
        ${data.status || 'pending'}
      )
      RETURNING *
    `;
    if (!render) throw new Error('Failed to create scene render');
    return render;
  }

  async findLatestRenderBySceneId(sceneId: string): Promise<SceneRender | null> {
    const [render] = await sql<SceneRender[]>`
      SELECT * FROM scene_renders
      WHERE scene_id = ${sceneId}
      ORDER BY version_number DESC
      LIMIT 1
    `;
    return render || null;
  }

  async findRendersByProjectId(projectId: string): Promise<SceneRender[]> {
    return sql<SceneRender[]>`
      SELECT sr.* FROM scene_renders sr
      JOIN (
        SELECT scene_id, MAX(version_number) as max_version
        FROM scene_renders
        WHERE project_id = ${projectId}
        GROUP BY scene_id
      ) latest ON sr.scene_id = latest.scene_id AND sr.version_number = latest.max_version
      WHERE sr.project_id = ${projectId}
    `;
  }

  async updateRender(
    id: string,
    updates: {
      recipeOrComponent?: string;
      generatedCodeOrParams?: Record<string, any>;
      audioAssetRef?: string;
      audioDurationSeconds?: number;
      wordTimestamps?: WordTimestamp[];
      previewAssetRef?: string;
      status?: RenderStatus;
      approved?: boolean;
      errorDetail?: string | null;
    }
  ): Promise<SceneRender | null> {
    const fields: any = { updated_at: sql`NOW()` };
    if (updates.recipeOrComponent !== undefined) fields.recipe_or_component = updates.recipeOrComponent;
    if (updates.generatedCodeOrParams !== undefined)
      fields.generated_code_or_params = sql.json(updates.generatedCodeOrParams as any);
    if (updates.audioAssetRef !== undefined) fields.audio_asset_ref = updates.audioAssetRef;
    if (updates.audioDurationSeconds !== undefined) fields.audio_duration_seconds = updates.audioDurationSeconds;
    if (updates.wordTimestamps !== undefined) fields.word_timestamps = sql.json(updates.wordTimestamps as any);
    if (updates.previewAssetRef !== undefined) fields.preview_asset_ref = updates.previewAssetRef;
    if (updates.status !== undefined) fields.status = updates.status;
    if (updates.approved !== undefined) fields.approved = updates.approved;
    if (updates.errorDetail !== undefined) fields.error_detail = updates.errorDetail;

    const [render] = await sql<SceneRender[]>`
      UPDATE scene_renders
      SET ${sql(fields)}
      WHERE id = ${id}
      RETURNING *
    `;
    return render || null;
  }

  async getNextRenderVersionNumber(sceneId: string): Promise<number> {
    const [result] = await sql<[{ max_version: number | null }]>`
      SELECT MAX(version_number) as max_version
      FROM scene_renders
      WHERE scene_id = ${sceneId}
    `;
    return (result?.max_version || 0) + 1;
  }
}

export const sceneRepository = new SceneRepository();
