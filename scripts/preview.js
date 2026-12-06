import path from 'node:path';
import { serve } from './serve.js';
const port = Number(process.env.PORT || 4173);
await serve(path.resolve(import.meta.dirname, '../dist'), port);
console.log(`Preview: http://localhost:${port}/  (serving dist/, run "npm run build" first)`);
