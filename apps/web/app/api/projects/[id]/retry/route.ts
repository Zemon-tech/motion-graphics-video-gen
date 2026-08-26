import { NextRequest, NextResponse } from 'next/server';
import { projectRepository, jobRepository } from '@workspace/db';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const project = await projectRepository.findById(projectId);

    if (!project) {
      return NextResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 }
      );
    }

    await projectRepository.updateStatus(projectId, 'draft');

    // Enqueue plan_storyboard job again
    const job = await jobRepository.create({
      projectId,
      jobType: 'plan_storyboard',
      payload: { projectId },
    });

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: 'Project retry queued successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to retry project' },
      { status: 500 }
    );
  }
}
