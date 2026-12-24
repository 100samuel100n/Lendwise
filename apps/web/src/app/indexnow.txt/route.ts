// Rendered on every request so the domain (PUBLIC_WEB_URL) and the list of live countries are always current — never frozen at build time.
export const dynamic = 'force-dynamic';
/** IndexNow ownership file. Set INDEXNOW_KEY (8-128 letters/digits/dashes) and run `node apps/web/scripts/indexnow.mjs` after each deploy to ping Bing, Yandex, Seznam, Naver. */
export async function GET() {
  const key = process.env.INDEXNOW_KEY;
  if (!key) return new Response('Not configured', { status: 404 });
  return new Response(key, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}