import { handleSiteSettings } from '../../src/cms/settings.js';
export const onRequest = ({ request, env }) => handleSiteSettings(request, env);
