import { NextRequest, NextResponse } from 'next/server';
import {
  projectRepository,
  storyboardRepository,
  exportRepository,
  jobRepository,
} from '@workspace/db';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const project = await projectRepository.findById(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const storyboard = await storyboardRepository.findLatestByProjectId(projectId);
    if (!storyboard) {
      return NextResponse.json({ error: 'Active storyboard not found' }, { status: 400 });
    }

    // Create an export record with status 'rendering'
    const exportRecord = await exportRepository.create({
      projectId,
      storyboardVersionId: storyboard.id,
      outputAssetRef: '',
      resolution: '1080p',
      aspectRatio: project.aspect_ratio,
      status: 'rendering',
    });

    // Enqueue compose_master job
    const job = await jobRepository.create({
      projectId,
      jobType: 'compose_master',
      payload: {
        projectId,
        exportId: exportRecord.id,
        aspectRatio: project.aspect_ratio,
      },
    });

    return NextResponse.json({
      success: true,
      exportId: exportRecord.id,
      jobId: job.id,
      status: 'rendering',
      message: 'Master video export enqueued successfully.',
    });
  } catch (error: any) {
    console.error('Error triggering video export:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to trigger video export' },
      { status: 500 }
    );
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const latestExport = await exportRepository.findLatestByProjectId(projectId);
    return NextResponse.json({ export: latestExport });
  } catch (error: any) {
    console.error('Error fetching export status:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch export status' },
      { status: 500 }
    );
  }
}
