import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

// Resolve secret dynamically per request so Cloudflare Worker secrets populated at runtime are used
function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET?.replace(/^['"]|['"]$/g, '').trim() ||
    'local-development-secret-for-jwt-signing';
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Enforce protection on dashboard routes
  if (pathname.startsWith('/admin/dashboard')) {
    const token = request.cookies.get('admin_token')?.value;

    if (!token) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      // Verify the JWT with jose
      await jwtVerify(token, getJwtSecret());
      return NextResponse.next();
    } catch (error) {
      console.error('Admin middleware authentication failed:', error);
      // Remove invalid cookie and redirect to admin login
      const response = NextResponse.redirect(new URL('/admin/login', request.url));
      response.cookies.delete('admin_token');
      return response;
    }
  }

  return NextResponse.next();
}

// Config to specify path matching
export const config = {
  matcher: ['/admin/dashboard/:path*'],
};
