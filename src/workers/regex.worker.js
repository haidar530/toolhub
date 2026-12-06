import { runRegex } from '../engines/developer/regex.js';
self.onmessage = (e) => { self.postMessage(runRegex(e.data)); };
