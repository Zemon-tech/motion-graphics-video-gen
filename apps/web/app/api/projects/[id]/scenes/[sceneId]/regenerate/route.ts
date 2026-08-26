import { NextRequest, NextResponse } from 'next/server';
import { sceneRepository, jobRepository } from '@workspace/db';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    const { id: projectId, sceneId } = await params;
    const body = await req.json().catch(() => ({}));
    const { feedback } = body;

    const scene = await sceneRepository.findById(sceneId);
    if (!scene) {
      return NextResponse.json(
        { success: false, error: 'Scene not found' },
        { status: 404 }
      );
    }

    // Enqueue generation job for this single scene
    const job = await jobRepository.create({
      projectId,
      jobType: 'generate_scene',
      payload: { sceneId, projectId, feedback },
    });

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: 'Scene regeneration queued',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to regenerate scene' },
      { status: 500 }
    );
  }
}
