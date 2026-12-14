import { handleAuth } from '../../../src/cms/passauth.js';
export const onRequest = ({ request, env }) => handleAuth(request, env);
