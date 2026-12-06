// Central tool registry: the single source of truth for all 110 planned tools.
// Navigation, category pages, search index, sitemap and tool pages are generated from it.
// Statuses live in tool-status.js so that progress can be updated without touching descriptions.
import { toolStatus } from './tool-status.js';
import { categoryById } from './categories.js';

// [number, name, slug, category, lucide icon, description, keywords, related slugs]
const rows = [
  // ---- Image tools (30)
  [1, 'Image Background Remover', 'image-background-remover', 'image', 'eraser', 'Remove the background from a photo and download a transparent PNG.', 'remove bg transparent cutout png background eraser', ['image-background-color-changer', 'image-cropper', 'png-to-jpg']],
  [2, 'Image Compressor', 'image-compressor', 'image', 'minimize-2', 'Reduce JPG, PNG and WebP file size right in your browser.', 'compress reduce shrink optimize photo size kb mb', ['compress-image-to-100kb', 'image-resizer', 'jpg-to-webp', 'image-cropper']],
  [3, 'Compress Image to 20KB', 'compress-image-to-20kb', 'image', 'minimize-2', 'Shrink an image to 20 KB or less for forms and uploads.', 'compress 20kb small upload form signature photo', ['image-compressor', 'compress-image-to-50kb', 'image-resizer']],
  [4, 'Compress Image to 50KB', 'compress-image-to-50kb', 'image', 'minimize-2', 'Shrink an image to 50 KB or less for forms and uploads.', 'compress 50kb small upload form photo', ['image-compressor', 'compress-image-to-20kb', 'compress-image-to-100kb']],
  [5, 'Compress Image to 100KB', 'compress-image-to-100kb', 'image', 'minimize-2', 'Shrink an image to 100 KB or less for forms and uploads.', 'compress 100kb upload form photo', ['image-compressor', 'compress-image-to-50kb', 'compress-image-to-200kb']],
  [6, 'Compress Image to 200KB', 'compress-image-to-200kb', 'image', 'minimize-2', 'Shrink an image to 200 KB or less for forms and uploads.', 'compress 200kb upload form photo', ['image-compressor', 'compress-image-to-100kb', 'compress-image-to-500kb']],
  [7, 'Compress Image to 500KB', 'compress-image-to-500kb', 'image', 'minimize-2', 'Shrink an image to 500 KB or less for forms and email.', 'compress 500kb email upload photo', ['image-compressor', 'compress-image-to-200kb', 'compress-image-to-1mb']],
  [8, 'Compress Image to 1MB', 'compress-image-to-1mb', 'image', 'minimize-2', 'Shrink an image to 1 MB or less for email and uploads.', 'compress 1mb email upload photo', ['image-compressor', 'compress-image-to-500kb', 'image-resizer']],
  [9, 'Image Resizer', 'image-resizer', 'image', 'move-diagonal', 'Change image width and height by pixels or percentage.', 'resize scale dimensions width height pixels', ['bulk-image-resizer', 'image-compressor', 'image-cropper']],
  [10, 'Bulk Image Resizer', 'bulk-image-resizer', 'image', 'images', 'Resize many images at once and download them as a ZIP.', 'batch resize multiple images zip', ['image-resizer', 'image-compressor']],
  [11, 'Passport Photo Resizer', 'passport-photo-resizer', 'image', 'id-card', 'Crop and resize a photo to custom passport or ID photo dimensions.', 'passport visa id photo size crop 35x45 2x2', ['image-cropper', 'compress-image-to-100kb', 'image-resizer']],
  [12, 'Image Cropper', 'image-cropper', 'image', 'crop', 'Crop an image to a free or fixed aspect ratio.', 'crop cut trim aspect ratio', ['circle-image-cropper', 'image-resizer', 'image-rotator']],
  [13, 'Circle Image Cropper', 'circle-image-cropper', 'image', 'circle', 'Crop a photo into a circle with a transparent background.', 'circle round avatar profile picture crop', ['image-cropper', 'image-resizer']],
  [14, 'Image Rotator', 'image-rotator', 'image', 'rotate-cw', 'Rotate or flip an image and save it.', 'rotate flip mirror turn image', ['image-cropper', 'image-resizer']],
  [15, 'JPG to PNG', 'jpg-to-png', 'image', 'file-image', 'Convert JPG images to PNG.', 'jpg jpeg to png convert', ['png-to-jpg', 'webp-to-png', 'image-compressor']],
  [16, 'PNG to JPG', 'png-to-jpg', 'image', 'file-image', 'Convert PNG images to JPG with a background color for transparency.', 'png to jpg jpeg convert', ['jpg-to-png', 'image-compressor', 'png-to-webp']],
  [17, 'WebP to JPG', 'webp-to-jpg', 'image', 'file-image', 'Convert WebP images to JPG.', 'webp to jpg jpeg convert', ['webp-to-png', 'jpg-to-webp', 'image-compressor']],
  [18, 'JPG to WebP', 'jpg-to-webp', 'image', 'file-image', 'Convert JPG images to smaller WebP files.', 'jpg to webp convert', ['png-to-webp', 'webp-to-jpg', 'image-compressor']],
  [19, 'PNG to WebP', 'png-to-webp', 'image', 'file-image', 'Convert PNG images to WebP, keeping transparency.', 'png to webp convert', ['jpg-to-webp', 'webp-to-png', 'image-compressor']],
  [20, 'WebP to PNG', 'webp-to-png', 'image', 'file-image', 'Convert WebP images to PNG.', 'webp to png convert', ['webp-to-jpg', 'png-to-webp']],
  [21, 'SVG to PNG', 'svg-to-png', 'image', 'file-image', 'Render an SVG file as a PNG at the size you choose.', 'svg vector to png raster convert', ['png-to-ico', 'image-resizer']],
  [22, 'HEIC to JPG', 'heic-to-jpg', 'image', 'smartphone', 'Convert iPhone HEIC photos to JPG.', 'heic heif iphone photo to jpg convert', ['heic-to-png', 'image-compressor', 'image-resizer']],
  [23, 'HEIC to PNG', 'heic-to-png', 'image', 'smartphone', 'Convert iPhone HEIC photos to PNG.', 'heic heif iphone photo to png convert', ['heic-to-jpg', 'image-compressor']],
  [24, 'Image to Text (OCR)', 'image-to-text', 'image', 'scan-text', 'Extract editable text from images using OCR.', 'ocr extract text from image picture scan', ['pdf-to-text', 'word-counter', 'image-compressor']],
  [25, 'Image Upscaler', 'image-upscaler', 'image', 'maximize-2', 'Enlarge an image 2x, 3x or 4x using high-quality interpolation.', 'upscale enlarge bigger resolution increase size', ['image-resizer', 'image-compressor']],
  [26, 'Image Blur Tool', 'image-blur-tool', 'image', 'droplets', 'Blur a whole image or selected areas to hide details.', 'blur pixelate hide face censor', ['image-cropper', 'image-metadata-remover']],
  [27, 'Image Background Color Changer', 'image-background-color-changer', 'image', 'paint-bucket', 'Fill transparent areas of an image with a solid color.', 'background color transparent fill change white', ['image-background-remover', 'png-to-jpg']],
  [28, 'Image Metadata Remover', 'image-metadata-remover', 'image', 'shield-off', 'Strip EXIF and location data by re-encoding the image.', 'exif metadata gps location remove privacy strip', ['image-dpi-checker', 'image-compressor']],
  [29, 'PNG to ICO', 'png-to-ico', 'image', 'app-window', 'Convert a PNG into a multi-size Windows ICO icon.', 'png to ico icon favicon convert', ['favicon-generator', 'svg-to-png']],
  [30, 'Image DPI Checker', 'image-dpi-checker', 'image', 'ruler', 'Read the DPI metadata and pixel size stored in an image.', 'dpi ppi resolution print size metadata', ['image-metadata-remover', 'image-resizer']],
  // ---- PDF tools (17)
  [31, 'PDF Compressor', 'pdf-compressor', 'pdf', 'file-down', 'Reduce PDF size by recompressing pages as images.', 'compress reduce pdf size smaller shrink', ['merge-pdf', 'split-pdf', 'pdf-to-jpg']],
  [32, 'PDF to Word', 'pdf-to-word', 'pdf', 'file-type', 'Convert a text-based PDF into an editable DOCX file.', 'pdf to word docx doc convert editable', ['pdf-to-text', 'word-to-pdf', 'pdf-compressor']],
  [33, 'Word to PDF', 'word-to-pdf', 'pdf', 'file-output', 'Convert a DOCX document into a PDF.', 'word docx to pdf convert', ['pdf-to-word', 'text-to-pdf', 'merge-pdf']],
  [34, 'Merge PDF', 'merge-pdf', 'pdf', 'combine', 'Combine several PDF files into one document.', 'merge combine join pdf files', ['split-pdf', 'pdf-compressor', 'rotate-pdf']],
  [35, 'Split PDF', 'split-pdf', 'pdf', 'split', 'Split a PDF into separate pages or page ranges.', 'split separate divide pdf pages ranges', ['merge-pdf', 'extract-pdf-pages', 'remove-pdf-pages']],
  [36, 'PDF to JPG', 'pdf-to-jpg', 'pdf', 'file-image', 'Convert PDF pages into JPG images.', 'pdf to jpg jpeg image convert pages', ['pdf-to-png', 'jpg-to-pdf', 'pdf-compressor']],
  [37, 'JPG to PDF', 'jpg-to-pdf', 'pdf', 'file-plus', 'Turn JPG images into a single PDF.', 'jpg jpeg to pdf convert photos', ['png-to-pdf', 'image-to-pdf', 'merge-pdf']],
  [38, 'PNG to PDF', 'png-to-pdf', 'pdf', 'file-plus', 'Turn PNG images into a single PDF.', 'png to pdf convert', ['jpg-to-pdf', 'image-to-pdf', 'merge-pdf']],
  [39, 'PDF to PNG', 'pdf-to-png', 'pdf', 'file-image', 'Convert PDF pages into PNG images.', 'pdf to png image convert pages', ['pdf-to-jpg', 'png-to-pdf']],
  [40, 'Image to PDF', 'image-to-pdf', 'pdf', 'file-plus', 'Combine JPG, PNG and WebP images into one PDF.', 'image to pdf convert photos combine', ['jpg-to-pdf', 'png-to-pdf', 'merge-pdf']],
  [41, 'PDF to Text', 'pdf-to-text', 'pdf', 'file-text', 'Extract selectable text from a PDF.', 'pdf to text extract txt', ['pdf-to-word', 'image-to-text', 'word-counter']],
  [42, 'Text to PDF', 'text-to-pdf', 'pdf', 'file-pen', 'Create a PDF from plain text.', 'text to pdf create convert', ['word-to-pdf', 'word-counter']],
  [43, 'Rotate PDF', 'rotate-pdf', 'pdf', 'rotate-cw', 'Rotate all or selected PDF pages.', 'rotate pdf pages turn', ['merge-pdf', 'split-pdf', 'remove-pdf-pages']],
  [44, 'Remove PDF Pages', 'remove-pdf-pages', 'pdf', 'file-minus', 'Delete unwanted pages from a PDF.', 'remove delete pdf pages', ['extract-pdf-pages', 'split-pdf', 'merge-pdf']],
  [45, 'Extract PDF Pages', 'extract-pdf-pages', 'pdf', 'file-output', 'Pull selected pages out into a new PDF.', 'extract select pdf pages', ['split-pdf', 'remove-pdf-pages', 'merge-pdf']],
  [46, 'Add PDF Page Numbers', 'add-pdf-page-numbers', 'pdf', 'hash', 'Stamp page numbers on every page of a PDF.', 'page numbers pdf add number pages', ['merge-pdf', 'rotate-pdf', 'sign-pdf']],
  [47, 'Sign PDF', 'sign-pdf', 'pdf', 'signature', 'Draw, type or upload a visual signature and place it on a PDF.', 'sign pdf signature visual draw', ['add-pdf-page-numbers', 'merge-pdf', 'pdf-compressor']],
  // ---- Calculators (13)
  [48, 'Scientific Calculator', 'scientific-calculator', 'calculators', 'calculator', 'Evaluate expressions with trig, logarithms, powers and constants.', 'scientific calculator sin cos tan log sqrt', ['percentage-calculator', 'fraction-calculator', 'unit-converter']],
  [49, 'Age Calculator', 'age-calculator', 'calculators', 'cake', 'Find exact age in years, months and days from a birth date.', 'age calculator birthday date of birth years months days', ['date-difference-calculator', 'bmi-calculator']],
  [50, 'Percentage Calculator', 'percentage-calculator', 'calculators', 'percent', 'Work out percentages, increases, decreases and ratios.', 'percent percentage calculate increase decrease of', ['discount-calculator', 'profit-margin-calculator', 'scientific-calculator']],
  [51, 'Discount Calculator', 'discount-calculator', 'calculators', 'tag', 'Calculate sale prices, savings and final cost after tax.', 'discount sale price off savings coupon', ['percentage-calculator', 'profit-margin-calculator']],
  [52, 'BMI Calculator', 'bmi-calculator', 'calculators', 'activity', 'Calculate body mass index in metric or imperial units.', 'bmi body mass index weight height', ['calorie-calculator', 'age-calculator']],
  [53, 'Calorie Calculator', 'calorie-calculator', 'calculators', 'flame', 'Estimate daily calorie needs using the Mifflin-St Jeor equation.', 'calorie tdee bmr daily energy needs', ['bmi-calculator', 'age-calculator']],
  [54, 'Loan Calculator', 'loan-calculator', 'calculators', 'landmark', 'Estimate monthly payments and total interest for a loan.', 'loan payment emi monthly interest amortization', ['mortgage-calculator', 'interest-calculator']],
  [55, 'Mortgage Calculator', 'mortgage-calculator', 'calculators', 'house', 'Estimate a monthly mortgage payment with down payment and costs.', 'mortgage home payment down payment property tax', ['loan-calculator', 'interest-calculator']],
  [56, 'Interest Calculator', 'interest-calculator', 'calculators', 'trending-up', 'Calculate simple or compound interest and future value.', 'interest compound simple savings investment future value', ['loan-calculator', 'percentage-calculator']],
  [57, 'GPA Calculator', 'gpa-calculator', 'calculators', 'graduation-cap', 'Calculate grade point average from courses, grades and credits.', 'gpa grade point average college school credits', ['percentage-calculator', 'scientific-calculator']],
  [58, 'Fraction Calculator', 'fraction-calculator', 'calculators', 'divide', 'Add, subtract, multiply and divide fractions with simplified answers.', 'fraction add subtract multiply divide simplify mixed', ['scientific-calculator', 'percentage-calculator']],
  [59, 'Date Difference Calculator', 'date-difference-calculator', 'calculators', 'calendar-range', 'Count days, weeks, months and years between two dates.', 'date difference days between dates duration', ['age-calculator', 'time-zone-converter']],
  [60, 'Square Footage Calculator', 'square-footage-calculator', 'calculators', 'ruler', 'Calculate area of rooms and shapes in square feet or meters.', 'square footage area room floor rectangle circle triangle', ['unit-converter', 'scientific-calculator']],
  // ---- Text tools (12)
  [61, 'Word Counter', 'word-counter', 'text', 'whole-word', 'Count words, characters, sentences and paragraphs as you type.', 'word count counter characters sentences paragraphs', ['character-counter', 'reading-time-calculator', 'keyword-density-checker']],
  [62, 'Character Counter', 'character-counter', 'text', 'text-cursor-input', 'Count characters with and without spaces.', 'character count letters length limit', ['word-counter', 'reading-time-calculator']],
  [63, 'Case Converter', 'case-converter', 'text', 'case-sensitive', 'Convert text to upper, lower, title, sentence and other cases.', 'case converter uppercase lowercase title sentence camel snake', ['text-reverser', 'fancy-text-generator']],
  [64, 'Remove Duplicate Lines', 'remove-duplicate-lines', 'text', 'list-x', 'Delete repeated lines from a list and keep the order.', 'remove duplicate lines unique dedupe list', ['case-converter', 'word-counter']],
  [65, 'Reading Time Calculator', 'reading-time-calculator', 'text', 'timer', 'Estimate how long a text takes to read or speak.', 'reading time estimate minutes words per minute', ['word-counter', 'text-to-speech']],
  [66, 'Lorem Ipsum Generator', 'lorem-ipsum-generator', 'text', 'pilcrow', 'Generate placeholder paragraphs, sentences or words.', 'lorem ipsum placeholder dummy text generator', ['word-counter', 'case-converter']],
  [67, 'Fancy Text Generator', 'fancy-text-generator', 'text', 'sparkles', 'Turn plain text into stylish Unicode fonts to copy and paste.', 'fancy text fonts unicode stylish bold italic bubble', ['cursive-text-generator', 'case-converter', 'text-reverser']],
  [68, 'Cursive Text Generator', 'cursive-text-generator', 'text', 'pen-line', 'Create cursive and script-style Unicode text to copy.', 'cursive script handwriting font generator', ['fancy-text-generator', 'text-reverser']],
  [69, 'Text Reverser', 'text-reverser', 'text', 'arrow-left-right', 'Reverse text, words or lines.', 'reverse text backwards flip words lines', ['fancy-text-generator', 'case-converter']],
  [70, 'Number to Words Converter', 'number-to-words', 'text', 'spell-check', 'Write numbers and currency amounts in English words.', 'number to words spell cheque check amount', ['invoice-generator', 'percentage-calculator']],
  [71, 'Text to Speech', 'text-to-speech', 'text', 'volume-2', 'Hear text read aloud using voices built into your browser.', 'text to speech tts read aloud voice', ['speech-to-text', 'reading-time-calculator', 'word-counter']],
  [72, 'Speech to Text', 'speech-to-text', 'text', 'mic', 'Dictate text using your browser’s speech recognition.', 'speech to text dictation voice typing transcribe', ['text-to-speech', 'word-counter']],
  // ---- SEO tools (5)
  [73, 'Meta Tag Generator', 'meta-tag-generator', 'seo', 'tags', 'Generate title, description, Open Graph and Twitter meta tags.', 'meta tags generator title description open graph twitter', ['google-snippet-preview', 'robots-txt-generator', 'xml-sitemap-generator']],
  [74, 'Keyword Density Checker', 'keyword-density-checker', 'seo', 'bar-chart-3', 'Analyze how often words and phrases appear in your text.', 'keyword density frequency analyzer words phrases', ['word-counter', 'meta-tag-generator']],
  [75, 'XML Sitemap Generator', 'xml-sitemap-generator', 'seo', 'network', 'Create a valid sitemap.xml from a list of URLs.', 'xml sitemap generator sitemap.xml urls', ['robots-txt-generator', 'meta-tag-generator']],
  [76, 'Robots.txt Generator', 'robots-txt-generator', 'seo', 'bot', 'Build a robots.txt file with allow, disallow and sitemap rules.', 'robots.txt generator crawler allow disallow', ['xml-sitemap-generator', 'meta-tag-generator']],
  [77, 'Google Search Snippet Preview', 'google-snippet-preview', 'seo', 'search-check', 'Preview an approximate Google result for your title and description.', 'google snippet preview serp title description length', ['meta-tag-generator', 'keyword-density-checker']],
  // ---- Design tools (9)
  [78, 'Image Watermark Maker', 'image-watermark-maker', 'design', 'stamp', 'Add a text or logo watermark with adjustable position and opacity.', 'watermark text logo photo protect', ['image-compressor', 'image-resizer']],
  [79, 'Photo Collage Maker', 'photo-collage-maker', 'design', 'layout-grid', 'Combine photos into a grid collage and download it.', 'photo collage grid layout maker', ['image-resizer', 'image-compressor']],
  [80, 'HEX to RGB Converter', 'hex-to-rgb', 'design', 'pipette', 'Convert HEX color codes to RGB and HSL.', 'hex to rgb color code converter hsl', ['rgb-to-hex', 'color-picker']],
  [81, 'RGB to HEX Converter', 'rgb-to-hex', 'design', 'pipette', 'Convert RGB values to HEX and HSL.', 'rgb to hex color code converter', ['hex-to-rgb', 'color-picker']],
  [82, 'Gradient Generator', 'gradient-generator', 'design', 'blend', 'Design CSS linear and radial gradients with live preview.', 'css gradient generator linear radial background', ['color-palette-generator', 'color-picker']],
  [83, 'Color Picker', 'color-picker', 'design', 'palette', 'Pick a color or sample one from an image and copy its codes.', 'color picker eyedropper image sample hex rgb hsl', ['hex-to-rgb', 'color-palette-generator']],
  [84, 'Color Palette Generator', 'color-palette-generator', 'design', 'swatch-book', 'Generate harmonious palettes or extract colors from a photo.', 'color palette generator scheme harmony extract', ['color-picker', 'gradient-generator']],
  [85, 'Favicon Generator', 'favicon-generator', 'design', 'app-window', 'Create favicon PNG sizes and an ICO file from an image.', 'favicon generator ico png sizes icon', ['png-to-ico', 'svg-to-png']],
  [86, 'Meme Generator', 'meme-generator', 'design', 'smile', 'Add top and bottom captions to your own image.', 'meme generator caption image text impact', ['image-watermark-maker', 'image-cropper']],
  // ---- Business tools (6)
  [87, 'Simple Invoice Generator', 'invoice-generator', 'business', 'receipt-text', 'Create a printable invoice with tax and discounts and save it as PDF.', 'invoice generator bill pdf freelancer', ['receipt-generator', 'profit-margin-calculator', 'number-to-words']],
  [88, 'Receipt Generator', 'receipt-generator', 'business', 'receipt', 'Create a simple sales receipt and save it as PDF.', 'receipt generator sales pdf', ['invoice-generator', 'profit-margin-calculator']],
  [89, 'Email Signature Generator', 'email-signature-generator', 'business', 'mail', 'Build an HTML email signature you can copy into your mail app.', 'email signature generator html professional', ['qr-code-generator', 'utm-link-generator']],
  [90, 'Profit Margin Calculator', 'profit-margin-calculator', 'business', 'piggy-bank', 'Calculate margin, markup and profit from cost and price.', 'profit margin markup cost price revenue', ['discount-calculator', 'percentage-calculator', 'invoice-generator']],
  [91, 'Website Ad Revenue Calculator', 'ad-revenue-calculator', 'business', 'circle-dollar-sign', 'Estimate ad revenue from traffic, CTR and CPC or RPM.', 'adsense revenue calculator rpm cpc ctr traffic estimate', ['profit-margin-calculator', 'utm-link-generator']],
  [92, 'UTM Link Generator', 'utm-link-generator', 'business', 'link', 'Add UTM campaign parameters to a URL.', 'utm link builder campaign source medium tracking', ['qr-code-generator', 'meta-tag-generator']],
  // ---- Utility tools (12)
  [93, 'QR Code Generator', 'qr-code-generator', 'utility', 'qr-code', 'Create QR codes for links, text, email, phone and more.', 'qr code generator url text vcard png svg', ['wifi-qr-code-generator', 'qr-code-scanner', 'barcode-generator']],
  [94, 'QR Code Scanner', 'qr-code-scanner', 'utility', 'scan-line', 'Scan a QR code from a camera or an uploaded image.', 'qr code scanner reader camera decode', ['qr-code-generator', 'barcode-generator']],
  [95, 'WiFi QR Code Generator', 'wifi-qr-code-generator', 'utility', 'wifi', 'Make a QR code that lets guests join your WiFi.', 'wifi qr code network password share', ['qr-code-generator', 'qr-code-scanner', 'password-generator']],
  [96, 'Barcode Generator', 'barcode-generator', 'utility', 'barcode', 'Generate Code 128, EAN, UPC and other barcodes.', 'barcode generator code128 ean upc code39', ['qr-code-generator', 'qr-code-scanner']],
  [97, 'Password Generator', 'password-generator', 'utility', 'key-round', 'Create strong random passwords with a secure generator.', 'password generator strong random secure', ['uuid-generator', 'wifi-qr-code-generator', 'random-number-generator']],
  [98, 'Unit Converter', 'unit-converter', 'utility', 'scale', 'Convert length, weight, temperature, volume and more.', 'unit converter length weight temperature volume area speed', ['scientific-calculator', 'square-footage-calculator']],
  [99, 'Time Zone Converter', 'time-zone-converter', 'utility', 'globe', 'Convert a date and time between time zones.', 'time zone converter world clock utc meeting', ['date-difference-calculator', 'online-timer']],
  [100, 'Random Number Generator', 'random-number-generator', 'utility', 'dices', 'Generate random numbers in a range, with or without repeats.', 'random number generator range dice lottery', ['random-name-picker', 'password-generator']],
  [101, 'Random Name Picker', 'random-name-picker', 'utility', 'users', 'Pick a random name or item from a list.', 'random name picker raffle giveaway draw wheel', ['random-number-generator']],
  [102, 'Typing Speed Test', 'typing-speed-test', 'utility', 'keyboard', 'Measure your typing speed in words per minute and accuracy.', 'typing speed test wpm accuracy keyboard', ['word-counter', 'online-timer']],
  [103, 'Online Timer', 'online-timer', 'utility', 'timer', 'A countdown timer with presets, pause and an alarm.', 'online timer countdown alarm minutes', ['online-stopwatch', 'typing-speed-test']],
  [104, 'Online Stopwatch', 'online-stopwatch', 'utility', 'stopwatch', 'A precise stopwatch with lap times.', 'online stopwatch laps timing', ['online-timer', 'typing-speed-test']],
  // ---- Developer tools (6)
  [105, 'JSON Formatter', 'json-formatter', 'developer', 'braces', 'Format, indent and minify JSON.', 'json formatter beautify pretty print minify', ['json-validator', 'base64-encoder', 'regex-tester']],
  [106, 'JSON Validator', 'json-validator', 'developer', 'badge-check', 'Check JSON syntax and see the line and column of errors.', 'json validator lint syntax error check', ['json-formatter', 'regex-tester']],
  [107, 'Base64 Encoder', 'base64-encoder', 'developer', 'lock', 'Encode text (including Unicode) to Base64.', 'base64 encode text utf-8 url-safe', ['base64-decoder', 'json-formatter']],
  [108, 'Base64 Decoder', 'base64-decoder', 'developer', 'unlock', 'Decode Base64 back to readable text.', 'base64 decode text utf-8', ['base64-encoder', 'json-formatter']],
  [109, 'Regex Tester', 'regex-tester', 'developer', 'regex', 'Test regular expressions with live match highlighting.', 'regex tester regular expression match highlight javascript', ['json-formatter', 'uuid-generator']],
  [110, 'UUID Generator', 'uuid-generator', 'developer', 'fingerprint', 'Generate random version 4 UUIDs in bulk.', 'uuid guid generator v4 random unique id', ['password-generator', 'json-formatter']],
];

export const tools = rows.map(([n, name, slug, cat, icon, desc, kw, related]) => ({
  n, name, slug, category: cat, icon, description: desc,
  keywords: kw.split(' '), related,
  url: `/${slug}/`,
  impl: 'Pending', test: 'Pending', deps: [], limits: '', browser: 'Any modern browser',
  ...(toolStatus[slug] || {}),
}));
export const toolBySlug = Object.fromEntries(tools.map((t) => [t.slug, t]));
// A tool is published only when implemented AND its tests passed.
// INCLUDE_UNTESTED=1 is for local test builds only (never for production).
const allowUntested = () => typeof process !== 'undefined' && process.env?.INCLUDE_UNTESTED === '1';
export const isPublished = (t) => t.impl === 'Implemented' && (t.test === 'Passed' || allowUntested());
export const publishedTools = () => tools.filter(isPublished);
export const publishedInCategory = (id) => publishedTools().filter((t) => t.category === id);
export const toolCategory = (t) => categoryById[t.category];
