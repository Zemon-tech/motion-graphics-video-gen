import { NextRequest, NextResponse } from 'next/server';
import {
  projectRepository,
  storyboardRepository,
  sceneRepository,
  jobRepository,
} from '@workspace/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = await projectRepository.findById(id);

    if (!project) {
      return NextResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 }
      );
    }

    const latestStoryboard = await storyboardRepository.findLatestByProjectId(id);
    const scenes = latestStoryboard
      ? await sceneRepository.findByStoryboardVersionId(latestStoryboard.id)
      : [];
    const renders = await sceneRepository.findRendersByProjectId(id);
    const jobs = await jobRepository.findByProjectId(id);

    return NextResponse.json({
      success: true,
      project,
      storyboard: latestStoryboard,
      scenes,
      renders,
      jobs,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch project' },
      { status: 500 }
    );
  }
}
