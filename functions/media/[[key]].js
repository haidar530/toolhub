import { serveMedia } from '../../src/cms/media.js';
export const onRequest = ({ request, env, params }) => serveMedia(request, env, [].concat(params.key || []).join('/'));
