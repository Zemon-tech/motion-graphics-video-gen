import { NextRequest, NextResponse } from 'next/server';
import {
  projectRepository,
  storyboardRepository,
  sceneRepository,
  jobRepository,
  StoryboardSpec,
} from '@workspace/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { spec }: { spec: StoryboardSpec } = body;

    const project = await projectRepository.findById(id);
    if (!project) {
      return NextResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 }
      );
    }

    const nextVersionNumber = await storyboardRepository.getNextVersionNumber(id);
    const newVersion = await storyboardRepository.create({
      projectId: id,
      versionNumber: nextVersionNumber,
      specJson: spec,
    });

    // Create updated scenes
    const scenesToCreate = spec.scenes.map((s, index) => ({
      storyboardVersionId: newVersion.id,
      sceneKey: s.id || `scene_${String(index + 1).padStart(2, '0')}`,
      orderIndex: s.order || index + 1,
      sceneType: s.scene_type,
      visualDescription: s.visual_description,
      narrationText: s.narration,
      estimatedDurationSeconds: s.estimated_duration_seconds || 6.0,
      data: s.data || {},
    }));

    const createdScenes = await sceneRepository.createMany(scenesToCreate);
    await projectRepository.updateCurrentStoryboardVersion(id, newVersion.id);

    // Enqueue generation for scenes
    for (const scene of createdScenes) {
      await jobRepository.create({
        projectId: id,
        jobType: 'generate_scene',
        payload: { sceneId: scene.id, projectId: id },
      });
    }

    return NextResponse.json({
      success: true,
      storyboardVersion: newVersion,
      scenes: createdScenes,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update storyboard' },
      { status: 500 }
    );
  }
}
