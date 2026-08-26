import { staticFile } from 'remotion';

/**
 * Resolves media URLs for both in-browser Player and headless Remotion renderer.
 */
export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed === '' || trimmed === '/' || trimmed === '#') return '';

  // If already proxied, data URL, or presigned S3 URL (has AWS signature/algorithm), return as is
  if (
    trimmed.startsWith('/api/media') ||
    trimmed.startsWith('data:') ||
    trimmed.includes('X-Amz-Signature') ||
    trimmed.includes('X-Amz-Algorithm')
  ) {
    return trimmed;
  }

  // If running inside Remotion headless renderer / bundler server, use direct URL
  const isRemotionRenderer =
    typeof window !== 'undefined' &&
    ((window as any).remotion_isRendering ||
      (window as any).__remotion_rendered_on_server__ ||
      (window.location &&
        (window.location.pathname.includes('remotion') ||
          window.location.pathname.includes('bundle'))));

  if (isRemotionRenderer) {
    return trimmed;
  }

  // If running in browser on Next.js web application, proxy unsigned local MinIO S3 media through the authenticated Next.js endpoint
  const isBrowser = typeof window !== 'undefined' && window.location;

  if (
    isBrowser &&
    (trimmed.includes(':9000') ||
      trimmed.includes('ai-video-gen-assets') ||
      trimmed.startsWith('http://localhost:9000') ||
      trimmed.startsWith('http://127.0.0.1:9000'))
  ) {
    return `/api/media?url=${encodeURIComponent(trimmed)}`;
  }

  // In Remotion headless renderer (Node.js/Puppeteer) or direct external URLs
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  return staticFile(trimmed);
}
