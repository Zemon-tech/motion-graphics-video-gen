import { NextRequest, NextResponse } from 'next/server';
import { sceneRepository } from '@workspace/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
  try {
    const { sceneId } = await params;
    const body = await req.json();
    const { approved = true } = body;

    const latestRender = await sceneRepository.findLatestRenderBySceneId(sceneId);
    if (!latestRender) {
      return NextResponse.json(
        { success: false, error: 'No render found for this scene' },
        { status: 404 }
      );
    }

    const updated = await sceneRepository.updateRender(latestRender.id, {
      approved,
    });

    return NextResponse.json({
      success: true,
      render: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to approve scene' },
      { status: 500 }
    );
  }
}
