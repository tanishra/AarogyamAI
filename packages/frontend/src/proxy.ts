import { NextRequest, NextResponse } from 'next/server';

/**
 * Security headers proxy (Next 16 middleware convention).
 *
 * Sets Content-Security-Policy on every frontend response. Baseline
 * (non-nonce) CSP is deliberate: nonce CSP requires dynamic rendering,
 * and this app serves statically-prerendered page shells whose inline
 * bootstrap scripts would break under 'nonce-…'. 'unsafe-inline' in
 * script-src is the standard Next.js baseline tradeoff — the restrictive
 * directives that matter for this app (object/frame-ancestors/base-uri/
 * form-action/connect-src) are fully enforced.
 *
 * /api responses are excluded — the backend sets its own CSP via helmet
 * (avoiding dual/merged policy headers).
 */
export function proxy(_request: NextRequest) {
  const isDev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'self'",
    // strict baseline for a non-dynamic-rendered Next app; 'unsafe-eval'
    // only in dev (React dev tooling)
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    // 'unsafe-inline' required for React style attributes
    `style-src 'self' 'unsafe-inline'`,
    "img-src 'self' blob: data: https://images.unsplash.com https://images.pexels.com",
    "font-src 'self' data:",
    // /api is same-origin; Sentry ingest only when browser DSN configured
    `connect-src 'self'${isDev ? ' ws:' : ''} https://*.ingest.sentry.io https://*.ingest.de.sentry.io`,
    "object-src 'none'",
    "media-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');

  const response = NextResponse.next();
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  return response;
}

export const config = {
  // Skip API routes (backend helmet owns those), static assets, images.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
