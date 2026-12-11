import { adminGate } from '../../src/cms/adminApi.js';
// Everything under /admin/ requires a verified administrator; the static dashboard files are only served after the check.
export async function onRequest({ request, env, next }) {
  const denied = await adminGate(request, env);
  if (denied) return denied;
  const res = await next();
  const out = new Response(res.body, res); out.headers.set('Cache-Control', 'no-store'); out.headers.set('X-Robots-Tag', 'noindex, nofollow'); return out;
}
