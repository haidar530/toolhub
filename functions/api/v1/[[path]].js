import { handlePublicApi } from '../../../src/cms/publicApi.js';
export const onRequest = ({ request, env }) => handlePublicApi(request, env);
