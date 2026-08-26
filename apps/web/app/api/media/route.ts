import { NextRequest, NextResponse } from 'next/server';
import { s3Client, storage } from '@workspace/db';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { Readable } from 'stream';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mediaUrl = searchParams.get('url');

  if (!mediaUrl) {
    return new NextResponse('Missing url query parameter', { status: 400 });
  }

  const rangeHeader = req.headers.get('range');

  // If URL or key is from local MinIO S3 storage, stream directly via authenticated S3 SDK
  const isMinio =
    mediaUrl.includes(':9000') ||
    mediaUrl.includes('ai-video-gen-assets') ||
    !mediaUrl.startsWith('http');

  if (isMinio) {
    try {
      let bucket = storage.bucket;
      let key = mediaUrl;

      if (mediaUrl.startsWith('http')) {
        const parsed = new URL(mediaUrl);
        const pathParts = parsed.pathname.replace(/^\/+/, '').split('/');
        if (pathParts.length >= 2 && pathParts[0]) {
          bucket = pathParts[0];
          key = pathParts.slice(1).join('/');
        } else if (pathParts.length === 1 && pathParts[0]) {
          key = pathParts[0];
        }
      }

      const command = new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        Range: rangeHeader || undefined,
      });

      const s3Res = await s3Client.send(command);

      const contentType =
        s3Res.ContentType ||
        (key.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4');

      const headers: Record<string, string> = {
        'Content-Type': contentType,
        'Accept-Ranges': s3Res.AcceptRanges || 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=3600',
      };

      if (s3Res.ContentLength !== undefined) {
        headers['Content-Length'] = String(s3Res.ContentLength);
      }
      if (s3Res.ContentRange) {
        headers['Content-Range'] = s3Res.ContentRange;
      }

      // Convert Node stream / Web stream to response body
      const stream = s3Res.Body as any;
      
      // In Node environment, convert Node.js Readable to Web ReadableStream if necessary
      let responseBody: BodyInit = stream;
      if (stream && typeof stream.transformToWebStream === 'function') {
        responseBody = stream.transformToWebStream();
      } else if (stream instanceof Readable) {
        responseBody = Readable.toWeb(stream) as any;
      }

      return new NextResponse(responseBody, {
        status: rangeHeader && s3Res.ContentRange ? 206 : 200,
        headers,
      });
    } catch (s3Err: any) {
      console.warn(`S3 direct streaming fallback to HTTP fetch for ${mediaUrl}:`, s3Err.message);
    }
  }

  // Fallback for external URLs
  try {
    const fetchHeaders: HeadersInit = {};
    if (rangeHeader) fetchHeaders['Range'] = rangeHeader;

    const response = await fetch(mediaUrl, { headers: fetchHeaders });

    if (!response.ok && response.status !== 206) {
      return new NextResponse(`Media upstream error (${response.status}): ${response.statusText}`, {
        status: response.status,
      });
    }

    const contentType =
      response.headers.get('content-type') ||
      (mediaUrl.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4');
    const contentLength = response.headers.get('content-length');
    const contentRange = response.headers.get('content-range');
    const acceptRanges = response.headers.get('accept-ranges') || 'bytes';

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Accept-Ranges': acceptRanges,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    };

    if (contentLength) headers['Content-Length'] = contentLength;
    if (contentRange) headers['Content-Range'] = contentRange;

    return new NextResponse(response.body, {
      status: response.status === 206 ? 206 : 200,
      headers,
    });
  } catch (err: any) {
    return new NextResponse(`Proxy error: ${err?.message || 'Unknown error'}`, {
      status: 500,
    });
  }
}
