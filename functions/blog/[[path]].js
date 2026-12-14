import { blogResponse } from '../../src/cms/blog.js';
// Public blog: rendered on the server from D1. Successful public pages are cached at the edge for 60 s to keep D1 reads low.
export async function onRequest(context) {
  const { request, env, waitUntil } = context;
  const cacheable = request.method === 'GET' && !new URL(request.url).search && typeof caches !== 'undefined';
  if (cacheable) { const hit = await caches.default.match(request); if (hit) return hit; }
  const res = await blogResponse(request, env);
  if (cacheable && res.status === 200 && res.headers.get('Cache-Control')?.includes('s-maxage')) waitUntil(caches.default.put(request, res.clone()));
  return res;
}
