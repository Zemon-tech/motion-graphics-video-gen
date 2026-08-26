import { NextRequest, NextResponse } from 'next/server';
import { projectRepository, jobRepository } from '@workspace/db';

export async function GET(req: NextRequest) {
  try {
    const projects = await projectRepository.findAll(50, 0);
    return NextResponse.json({ success: true, projects });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch projects' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompt, title, aspectRatio = '16:9', targetDurationSeconds = 180 } = body;

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Prompt is required' },
        { status: 400 }
      );
    }

    const projectTitle = title || prompt.slice(0, 40) + '...';

    const project = await projectRepository.create({
      title: projectTitle,
      prompt,
      aspect_ratio: aspectRatio,
      target_duration_seconds: targetDurationSeconds,
    });

    // Enqueue storyboard planning job
    const job = await jobRepository.create({
      projectId: project.id,
      jobType: 'plan_storyboard',
      payload: { projectId: project.id },
    });

    return NextResponse.json({
      success: true,
      project,
      jobId: job.id,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create project' },
      { status: 500 }
    );
  }
}
