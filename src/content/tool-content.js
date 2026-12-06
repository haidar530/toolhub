// Per-tool supporting content. A published tool MUST have an entry here (enforced at build time).
// Content is split by category in ./tool-content/*.js and merged here.
import image from './tool-content/image.js';
import pdf from './tool-content/pdf.js';
import calculators from './tool-content/calculators.js';
import text from './tool-content/text.js';
import seo from './tool-content/seo.js';
import design from './tool-content/design.js';
import business from './tool-content/business.js';
import utility from './tool-content/utility.js';
import developer from './tool-content/developer.js';
export const toolContent = { ...image, ...pdf, ...calculators, ...text, ...seo, ...design, ...business, ...utility, ...developer };
