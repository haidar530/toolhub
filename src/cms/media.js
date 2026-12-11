import { getMediaData } from './store.js';
const KEY = /^\d{4}\/[a-f0-9]{24}-[a-z0-9-]{1,50}\.(png|jpg|gif|webp|avif)$/;
const TYPES = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif' };
export async function serveMedia(request, env, key) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  if (!KEY.test(key)) return new Response('Not found', { status: 404 });
  let body = null;
  if (env.MEDIA) { const obj = await env.MEDIA.get(key); if (obj) body = obj.body; }
  if (!body && env.DB) body = await getMediaData(env.DB, key).catch(() => null);
  if (!body) return new Response('Not found', { status: 404 });
  const ext = key.split('.').pop();
  return new Response(request.method === 'HEAD' ? null : body, { headers: { 'Content-Type': TYPES[ext], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin' } });
}
