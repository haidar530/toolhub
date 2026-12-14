import { handleAdminApi } from '../../../src/cms/adminApi.js';
export const onRequest = ({ request, env }) => handleAdminApi(request, env);
