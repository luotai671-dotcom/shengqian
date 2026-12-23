const BLOCKED_PREFIXES = ['/src/', '/server/', '/scripts/', '/docs/', '/dist/', '/functions/'];
const BLOCKED_EXACT = new Set(['/package.json', '/package-lock.json', '/.gitignore']);

export async function onRequest(context) {
  const { pathname } = new URL(context.request.url);
  if (
    BLOCKED_EXACT.has(pathname) ||
    BLOCKED_PREFIXES.some((prefix) => pathname === prefix.slice(0, -1) || pathname.startsWith(prefix)) ||
    pathname.includes('offline-go-map') ||
    pathname.includes('go-redirects') ||
    pathname.includes('services.json')
  ) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow'
      }
    });
  }
  return context.next();
}
