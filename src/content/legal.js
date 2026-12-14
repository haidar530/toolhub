// Essential pages. `draft: true` shows the yellow "Draft for owner review" notice; `draft: false` hides it (set in the final-publication PR, pending owner approval);
// removing it does not mean a lawyer has reviewed the text (see TEST-REPORT.md). Text supports [label](/internal-path/) and [label](mailto:...) links.
// Statements about the site's behaviour were checked against the code (see PRIVACY-AUDIT notes in the pull request).
import { site } from '../config/site.config.js';

const mail = (subject, body) => `mailto:${site.contactEmail}?subject=${encodeURIComponent(`${site.name}: ${subject}`)}${body ? `&body=${encodeURIComponent(body.join('\r\n')).replace(/\(/g, '%28').replace(/\)/g, '%29')}` : ''}`;
const GOOGLE_PRIVACY = 'https://policies.google.com/privacy', GOOGLE_ADS = 'https://policies.google.com/technologies/ads', GOOGLE_ADSETTINGS = 'https://adssettings.google.com', CLOUDFLARE_PRIVACY = 'https://www.cloudflare.com/privacypolicy/';
const UPDATED = '2026-12-10';
const OWNER = 'Fraz Haidar';
const OPERATOR = `${site.name} is personally owned and operated by ${OWNER}, an individual based in Pakistan. It is an independent website and is not operated by a registered company.`;
const BUG_BODY = ['Tool name or page address (URL):', '', 'What I did:', '', 'What I expected to happen:', '', 'What happened instead (include any error message):', '', 'Browser and version:', 'Device and operating system:', 'File type and approximate size (for example “PDF, 12 pages, 3 MB”):', '', 'Please do not attach confidential or private files.'];
const SUGGEST_BODY = ['Tool or improvement I would like:', '', 'What I would use it for:', '', 'Similar tools I have seen (optional):', '', 'Please do not include confidential information.'];

export const legalPages = {
  'privacy-policy': {
    title: 'Privacy Policy', draft: false, updated: UPDATED,
    description: `How ${site.name} handles your files and text, local storage, cookies, browser permissions, hosting data, advertising and contact emails.`,
    intro: `${site.name} is built so that its tools work on your own device. This policy explains, in plain language, what that means for your privacy and what information is handled when you visit the site or contact us.`,
    sections: [
      { h: 'Summary', ul: [
        'Files you open in a tool and text you type into it are processed in your browser and are not uploaded to our servers. The exceptions are the speech features, which rely on your browser and may involve its vendor’s services (see “Speech recognition and speech output”).',
        'We do not require an account, and we do not ask for your name or email address to use the tools.',
        'We do not use analytics, advertising or tracking services on the site at the moment.',
        'The only information we store in your browser is your light/dark theme choice.',
        'If you email us, we receive the information you put in that email (see “Contacting us by email”).',
      ], p: [] },
      { h: 'Who we are', p: [`${site.name} is a free website of online tools. ${OPERATOR} ${OWNER} is the person responsible for the site and for the personal information described in this policy. You can contact ${OWNER} at ${site.contactEmail} or through the [Contact Us](/contact/) page.`] },
      { h: 'How files and text are processed', p: [
        'Tools that handle images, PDFs, documents or text use features built into your browser, such as the File API, Canvas and WebAssembly, to work on your device. The tool pages and the site’s security settings (a content security policy that only allows the site to connect to its own address) are set up so that the tool code does not send your files or text to other servers.',
        'To run, some tools download their own supporting files from this website the first time you use them, for example the fonts used by Word to PDF, the model used by the background remover or the language data used for text recognition. Those are static files served by ' + site.name + '. They do not contain your data and your data is not sent in those requests.',
        'The speech tools are the exception to this. Speech to text uses your browser’s own speech recognition, and your browser may send your audio to its vendor’s online service, outside ' + site.name + '’s control. Text to speech uses voices from your browser or operating system, some of which are online voices that may send the text to the vendor’s service. See “Speech recognition and speech output” below.',
        'Because processing happens on your device, closing the page ends the processing. We cannot recover a file or result for you afterwards, and we cannot see what you processed.',
      ] },
      { h: 'Local storage and cookies', p: [
        'The site stores one item in your browser’s local storage: your theme choice (light or dark), under the key “theme”. It stays on your device until you clear your browser’s site data and is not sent to us.',
        'The site’s own code does not set cookies. Our hosting provider may use technical or security cookies or similar mechanisms for delivering and protecting the service; we do not use them to identify or follow you.',
      ] },
      { h: 'Browser permissions', p: [
        'Some tools can ask your browser for permission to use a device feature: the QR code scanner asks for camera access, and speech to text asks for microphone access. The request appears only when you start that feature. You can decline it or withdraw it at any time in your browser’s site settings.',
        'Copy buttons use your browser’s clipboard feature only when you press them. Colour pickers may use your browser’s eyedropper feature if it has one.',
      ] },
      { h: 'Speech recognition and speech output', p: [
        'Speech to text uses the speech recognition feature built into your browser; ' + site.name + ' does not run its own speech service and does not receive your audio. In some browsers (for example Chrome and Edge) the recognition is performed by the browser vendor’s online service, so your audio may be sent to and processed by that vendor. That processing is governed by the browser vendor’s privacy policy, not this one, and it is not covered by the statement that files stay on your device. If this matters to you, do not use the feature, or check your browser’s documentation.',
        'Text to speech uses voices provided by your browser or operating system. Some voices are installed on your device; others are online voices, and with those the text you want read aloud may be sent to the voice provider. ' + site.name + ' does not receive the text. Choose a local voice, where your browser lists one, if you want to avoid this.',
      ] },
      { h: 'Analytics and tracking', p: [
        'The site’s code does not include analytics, tracking pixels, session recording, advertising scripts or social media widgets, and Cloudflare Web Analytics is not enabled for this site. The site’s security settings do not permit connections to third-party servers. If we ever add analytics, we will update this policy first and, where the law requires it, ask for your consent before enabling it.',
        'Our hosting provider may collect aggregate technical and security statistics about requests to the site as part of operating its service (see “Hosting and server logs”).',
      ] },
      { h: 'Advertising', p: [
        'There are no advertisements on the site at the moment, and no advertising code is loaded. We may consider showing ads, for example through Google AdSense, in the future to help cover running costs. This is only a possibility: no decision has been made, and nothing in this section means that ads are currently enabled.',
        `If we do, third-party vendors, including Google, may use cookies or similar technologies to serve and measure ads, and may show ads based on your previous visits to this or other websites. Where the law requires it, we will ask for your consent before loading any advertising or measurement technology, and we will update this policy before ads are switched on. You will be able to manage Google’s ad personalisation through [Google’s ad settings](${GOOGLE_ADSETTINGS}). For more information, see [Google’s Privacy Policy](${GOOGLE_PRIVACY}) and [how Google uses data from sites that use its advertising services](${GOOGLE_ADS}).`,
      ] },
      { h: 'Hosting and server logs', p: [
        `The site is delivered as static files by Cloudflare Pages. When you visit, your browser connects to Cloudflare’s network, which receives technical information such as your IP address, the page requested, date and time, and browser type. Cloudflare processes this to deliver the site, keep it secure and prevent abuse, under its own privacy policy (see [Cloudflare’s Privacy Policy](${CLOUDFLARE_PRIVACY})). We do not receive your files from this, and we do not use this information to identify visitors.`,
      ] },
      { h: 'Links to other websites', p: ['Some pages may link to other websites, such as the Google and Cloudflare privacy policies linked in this policy. Following a link takes you to a site we do not control, and its own privacy policy applies from that point.'] },
      { h: 'Contacting us by email', p: [
        `If you email ${site.contactEmail}, we receive your email address, your name if it appears in the message, the content of your message, any attachments, and the date and time it was sent. We use this information only to read and reply to your message, to look into and fix problems you report, to improve the site, and to keep a record of any privacy request so we can show that it was handled. We do not sell it, use it for advertising or add you to a mailing list. We share it only with our email service provider, which handles it for us, and where the law requires it.`,
        'Emails sent to us are received and stored by Google LLC through its Gmail service, which processes them under its own privacy policy and terms. Your email may be processed on servers in countries other than your own.',
        'Please do not send confidential or sensitive files or personal information. You do not need to send files to get help with a tool.',
      ] },
      { h: 'Data retention', p: [
        'We do not store the files or text you process in the tools; they stay on your device. Your theme choice stays in your browser until you clear it. Hosting logs are kept by our hosting provider, Cloudflare, according to its own policies.',
        'We keep email correspondence only for as long as is reasonably necessary to respond to enquiries, resolve issues and meet applicable legal obligations, and then delete it. We may keep a record of a privacy request for as long as we need it to show that the request was handled, or longer where the law requires it.',
      ] },
      { h: 'Your choices and rights', p: [
        'You can use the site without giving us any personal information. You can clear stored data at any time through your browser’s site-data settings, and you can decline or revoke browser permission requests.',
        `Depending on where you live (for example in the European Economic Area, the United Kingdom or some US states), you may have rights over personal data held about you, such as the right to ask for access, correction or deletion, to object to or restrict processing, and to complain to your local data protection authority. The only personal information we are likely to hold is what you send us by email. You can ask us to give you access to, correct or delete the emails we hold from you. To do so, or to ask any privacy question, [email us](${mail('Privacy enquiry')}) or use the [Contact Us](/contact/) page, and we will respond to the extent the law requires.`,
      ] },
      { h: 'Children’s privacy', p: [`${site.name} is a general-purpose site and is not directed at children under 13 (or the higher minimum age that applies where you live). We do not knowingly collect personal information from children. If you believe a child has sent us personal information, please contact us so we can delete it.`] },
      { h: 'Security', p: ['The site is served over HTTPS and sets browser security headers. Keeping files on your own device reduces the amount of data that travels over the internet, but no system is completely secure, and the security of your device and browser remains important.'] },
      { h: 'Changes to this policy', p: ['We may update this policy, for example if we add a feature, analytics or advertising. The “Last updated” date at the top shows when it last changed. Material changes will be reflected here before they take effect.'] },
      { h: 'Contact', p: [`Questions about this policy can be sent to ${OWNER} at ${site.contactEmail} or through the [Contact Us](/contact/) page. See also our [Terms of Use](/terms-of-use/) and [Disclaimer](/disclaimer/).`] },
    ],
  },

  'terms-of-use': {
    title: 'Terms of Use', draft: false, updated: UPDATED,
    description: `The terms for using ${site.name}: acceptable use, your files and rights, availability, limitations and responsibilities.`,
    intro: `These terms explain the rules for using ${site.name}. They are written to be clear and fair. Please read them together with our [Privacy Policy](/privacy-policy/) and [Disclaimer](/disclaimer/).`,
    sections: [
      { h: 'Who operates this site', p: [`${OPERATOR} In these terms, “we”, “us” and “the site owner” mean ${OWNER}. You can contact ${OWNER} at ${site.contactEmail} or through the [Contact Us](/contact/) page.`] },
      { h: 'Acceptance of these terms', p: [`By accessing or using ${site.name} you agree to these terms. If you do not agree, please do not use the site. If you use the site on behalf of a business or other organisation, you confirm that you are allowed to accept these terms for it.`] },
      { h: 'Use of the tools', p: ['The tools are provided free of charge for lawful personal and business use. No account is needed. You are responsible for the files and information you process, for having the right to use them, and for how you use the results.'] },
      { h: 'Your files and content', p: [
        'You keep all rights you already have in your files, text and other content. We do not claim ownership of them or any licence to use them. Tools that run in your browser process your content on your device; we do not receive it (see the [Privacy Policy](/privacy-policy/)).',
        'Content you create with a tool, such as a converted file, a generated image or a document, is yours to use, subject to the rights of any third party in the material you started with and to the licences of any assets you add.',
      ] },
      { h: 'Lawful and acceptable use', ul: [
        'Use the tools only for lawful purposes and in line with the laws that apply to you.',
        'Do not process content you have no right to use, or content that is illegal, or that infringes someone else’s rights.',
        'Do not use the tools to create misleading, fraudulent or harmful documents, for example false invoices or forged signatures.',
        'Do not attempt to disrupt, overload, scrape at high volume or reverse engineer the site in a way that harms it or other users, and do not use automated means to place excessive load on it.',
        'Do not try to gain unauthorised access to the site or its hosting.',
      ], p: [] },
      { h: 'Checking results', p: ['The tools are software and can make mistakes. Converted documents may look different from the original, calculators give estimates, and generated files and previews are approximations. You are responsible for checking important results before you rely on, submit, publish or send them, and for keeping a copy of your original files. See the [Disclaimer](/disclaimer/) for more detail.'] },
      { h: 'Availability, updates and interruptions', p: [
        'We aim to keep the site working, but we do not promise that it will be available at all times or free of errors. The site or individual tools may be changed, improved, limited, temporarily unavailable or removed at any time, for example for maintenance, because of a problem with a browser or hosting service, or for reasons outside our control.',
        'Some tools depend on features of your browser and device, such as available memory, and may not work, or may work more slowly, on some browsers, devices or with very large files.',
      ] },
      { h: 'Intellectual property', p: [
        `The ${site.name} name and logo, the design and layout of the site, its original text and its own code are owned by the site owner or its licensors and may not be copied or reused in a way that misleads people or breaks the law, without permission. You may link to the site.`,
        'The site uses third-party open-source software and fonts, which remain the property of their authors and are used under their own licences. Nothing in these terms limits your rights under those licences. Product and company names belong to their owners, and their mention does not imply affiliation or endorsement.',
      ] },
      { h: 'Third-party websites and services', p: ['The site may link to other websites or rely on features of your browser provided by third parties. We do not control them and are not responsible for their content, availability or practices.'] },
      { h: 'No warranty', p: ['To the extent permitted by law, the site and tools are provided “as is” and “as available”, without warranties of any kind, whether express or implied, including fitness for a particular purpose, accuracy, reliability and non-infringement.'] },
      { h: 'Limitation of liability', p: [
        'To the extent permitted by law, the site owner is not liable for any indirect, incidental, special or consequential loss, or for loss of data, profit, business or goodwill, arising from the use of, or inability to use, the site or tools, including losses caused by errors in a result or by a lost or damaged file. The tools are provided free of charge.',
        'Nothing in these terms excludes or limits liability that cannot be excluded or limited by law, including liability for fraud or fraudulent misrepresentation, or for death or personal injury caused by negligence, or any rights you have as a consumer that cannot be waived. If the law where you live gives you rights that conflict with these terms, those rights prevail.',
      ] },
      { h: 'Governing law', p: ['These terms, and any dispute arising out of or in connection with them or your use of the site, are governed by the laws of Pakistan, without regard to its conflict-of-law rules. Nothing in this section removes any mandatory consumer-protection rights you have under the law of the country where you live, or any right you have to bring a claim in the courts of that country.'] },
      { h: 'Suspension', p: ['We may restrict or block access to the site for anyone who breaks these terms or misuses the site.'] },
      { h: 'Changes to these terms', p: ['We may update these terms from time to time, for example when tools or features change. The “Last updated” date at the top shows when they last changed. If you continue to use the site after an update, you accept the updated terms.'] },
      { h: 'Contact', p: [`Questions about these terms can be sent to ${OWNER} at ${site.contactEmail} or through the [Contact Us](/contact/) page. See also our [Privacy Policy](/privacy-policy/).`] },
    ],
  },

  disclaimer: {
    title: 'Disclaimer', draft: false, updated: UPDATED,
    description: `Important limitations of ${site.name} tools: calculator estimates, financial, medical, health and legal information, and file conversion accuracy.`,
    intro: `${site.name} offers free tools and general information. Please read the points below before relying on a result. This page should be read with our [Terms of Use](/terms-of-use/) and [Privacy Policy](/privacy-policy/).`,
    sections: [
      { h: 'General information only', p: ['Content and tool results on this site are provided for general information only. They are not professional, financial, medical or legal advice, and they do not create any professional relationship.'] },
      { h: 'Financial information', p: ['Financial calculators, such as the loan, discount, margin and similar calculators, are for illustration. Real-world amounts depend on fees, taxes, rounding rules, lender and provider policies and your personal circumstances. Results are not an offer, quote, tax advice or investment advice. Speak to a qualified professional before making financial decisions.'] },
      { h: 'Medical and health information', p: ['BMI, calorie and similar health-related calculators use general formulas based on the information you enter and do not take your full medical history into account. They cannot diagnose, treat or prevent any condition and do not replace advice from a doctor, dietitian or other healthcare professional. In an emergency, contact your local emergency services.'] },
      { h: 'Legal information', p: ['Generated documents, templates and information on the site are not legal advice and may not meet the requirements of your country or situation. Laws differ and change. Ask a qualified lawyer if you need advice on a legal matter.'] },
      { h: 'Calculator results are estimates', p: ['Calculators produce estimates based on the formulas and assumptions shown on each page and the values you enter. Results can differ from other tools, from official figures and from real-world outcomes because of rounding, assumptions and missing factors. Check the inputs and the result before using it.'] },
      { h: 'File conversion and editing', p: [
        'Conversions and edits between formats, for example Word to PDF or PDF to Word, may not preserve every aspect of the original, such as fonts, layout, page breaks, tables, images, colours or special objects. The tools try to be faithful, but they are not the original application, and results can differ from what Microsoft Word, Adobe software or other programs would produce. Some scanned PDFs already contain a hidden, searchable text layer, and tools can use that text; scans that are only images contain no text unless text recognition (OCR) is used, and recognised text can contain mistakes.',
        'Cropping, resizing, merging, splitting, rotating, signing and similar edits change the file you produce; always check the result.',
      ] },
      { h: 'Compression and quality', p: [
        'Compression can reduce quality. Depending on the method, a tool may re-encode images, lower their resolution or remove information such as embedded metadata, so the output can look worse than the original and some details cannot be restored. Image and PDF size targets are approximate, and a file may not reach the size you ask for.',
      ] },
      { h: 'Keep your originals and verify important files', p: ['Always keep a copy of your original files. Check converted, compressed or edited files, and any figures, before you submit, publish, print, sign or rely on them, especially for work, school, legal, medical, tax or financial use.'] },
      { h: 'Generated documents', p: ['Invoices, receipts and other generated documents are templates. You are responsible for their accuracy and for meeting tax, accounting and legal requirements in your country.',
        'The Sign PDF tool places an image of a signature on the pages you choose. The image is drawn, typed or uploaded by you. It is not a certificate-based digital signature: it does not verify who signed, does not detect later changes to the document and may not be accepted as a legally binding signature in every country or situation. Check whether the person or organisation you are sending a document to accepts this kind of signature. The Email Signature Generator only creates contact-details text or HTML for the end of an email and is not a legal signature.'] },
      { h: 'SEO and previews', p: ['SEO tools produce files, tags and previews that are approximations. Search engines decide how pages are crawled, indexed and displayed, and no tool can guarantee rankings or traffic.'] },
      { h: 'Accuracy and availability', p: ['We work to keep the tools and text accurate and up to date, but we do not guarantee that they are complete, error-free or always available. Browser and device differences can affect how a tool behaves.'] },
      { h: 'Third-party trademarks', p: ['Product and company names mentioned on this site, such as Microsoft Word, Adobe, Google and Pinterest, belong to their owners. Their use does not imply affiliation, sponsorship or endorsement.'] },
      { h: 'Limitation of liability', p: [`To the extent permitted by law, ${site.name} and its owner, ${OWNER}, are not liable for indirect, incidental, special or consequential loss, or for loss of data, profit, business or goodwill, that results from relying on the tools or information on this site. The tools are provided free of charge. Nothing in this disclaimer excludes or limits liability that cannot be excluded or limited by law, including liability for fraud or fraudulent misrepresentation, or for death or personal injury caused by negligence, or any consumer right that cannot be waived. See the [Terms of Use](/terms-of-use/) for the full terms.`] },
      { h: 'Contact', p: [`${site.name} is personally owned and operated by ${OWNER}. If you notice something wrong or unclear, please tell us through the [Contact Us](/contact/) page or at ${site.contactEmail}.`] },
    ],
  },

  about: {
    title: 'About Us', draft: false,
    description: `What ${site.name} is, who the tools are for, how they work in your browser and how they are tested and maintained.`,
    intro: `${site.name} is a collection of free online tools for everyday jobs: shrinking a photo, merging a PDF, counting words, working out a percentage or creating a QR code. The aim is simple: tools that are quick to use, work without sign-up and respect your privacy.`,
    sections: [
      { h: 'Who runs ' + site.name, p: [`${OPERATOR} You can reach ${OWNER} by email at ${site.contactEmail} or through the [Contact Us](/contact/) page.`] },
      { h: 'Our purpose', p: ['Many small tasks need a tool, but finding one often means installing software, creating an account or uploading a private file to an unknown server. We want to offer a clear, fast and honest alternative: open the page, do the task and leave.', 'We try to describe each tool plainly, including what it cannot do, so you know what to expect before you start.'] },
      { h: 'What you will find', p: ['The tools are grouped into categories. You can browse them all on the [All Tools](/tools/) page.'], ul: [
        '[Image Tools](/image-tools/): compress, resize, crop, convert and edit images.',
        '[PDF Tools](/pdf-tools/): merge, split, rotate, compress, sign, number and convert PDF files, including Word to PDF and PDF to Word.',
        '[Calculators](/calculators/): math, finance, health, date and everyday calculators.',
        '[Text Tools](/text-tools/): count, convert, generate and transform text.',
        '[SEO Tools](/seo-tools/): meta tags, sitemaps, robots.txt and snippet previews.',
        '[Design Tools](/design-tools/): colours, gradients, favicons, collages and memes.',
        '[Business and Marketing Tools](/business-tools/): invoices, receipts, signatures, margins and UTM links.',
        '[Utility Tools](/utility-tools/): QR codes, passwords, converters, timers and more.',
        '[Developer Tools](/developer-tools/): JSON, Base64, regex and UUID tools.',
      ] },
      { h: 'Who it is for', p: ['Students, office workers, freelancers, small-business owners, developers, bloggers and anyone who needs a quick tool without installing software. You do not need technical knowledge to use it.'] },
      { h: 'Free, with no registration', p: ['Using the tools is free and you do not need to create an account or give an email address. There are no ads on the site at the moment. If that ever changes, we will say so on the [Privacy Policy](/privacy-policy/) page first.'] },
      { h: 'How the browser-based approach works', p: [
        'Most tools run inside your web browser. When you open a file in one of them, it is processed on your own device, so the file is not uploaded to our servers. This keeps your documents and photos private and makes many tools fast, because nothing has to travel over the internet.',
        'Working in the browser also has limits. Very large files or heavy tasks can be slow or fail on devices with little memory. Results depend on your browser, and a browser-based converter is not a copy of desktop software such as Microsoft Word, so complex documents may look different after conversion. A few features rely on your browser’s own services, such as speech recognition, which may be handled by the browser’s vendor. The [Privacy Policy](/privacy-policy/) and the [Disclaimer](/disclaimer/) explain these points in more detail.',
      ] },
      { h: 'Testing and maintenance', p: [
        'A tool is published only after it has been built and has passed our automated tests; tools that are not ready are held back rather than shown half-working. Before changes are released we run automated unit tests, automated browser tests that open each tool and check the output it produces, and automated accessibility and link checks. We fix problems as they are found. These tests cover only the files and browsers we test with, so mistakes can still happen and we do not guarantee that every tool works with every file, browser or device. That is why we recommend checking important results.',
        'The site is updated from time to time: tools are improved, fixed or added, and text is revised.',
      ] },
      { h: 'Your feedback', p: ['Feedback helps us improve. If you find a bug, have a tool idea or notice something confusing, please tell us on the [Contact Us](/contact/) page. We cannot promise to reply or to act on every suggestion.'] },
      { h: 'Learn more', p: ['Read our [Privacy Policy](/privacy-policy/), [Terms of Use](/terms-of-use/) and [Disclaimer](/disclaimer/), or go straight to the [All Tools](/tools/) page.'] },
    ],
  },

  contact: {
    title: 'Contact Us', draft: false,
    description: `Contact ${site.name} by email for questions, bug reports, tool suggestions, feedback or privacy enquiries.`,
    intro: `We would like to hear from you. Whether you have a question, found a bug or have an idea for a tool, send us an email at ${site.contactEmail}.`,
    sections: [
      { h: 'How to reach us', p: [`The best way to contact us is by email: ${site.contactEmail}. Choose the option below that fits your message to open a pre-filled email, or write to us in your own words.`], ul: [
        `[General enquiry](${mail('General enquiry', ['Your question:', '', 'Please do not include confidential information or attach private files.'])}): questions about the site or its tools.`,
        `[Report a bug](${mail('Bug report', BUG_BODY)}): something does not work as expected.`,
        `[Suggest a tool](${mail('Tool suggestion', SUGGEST_BODY)}): an idea for a new tool or an improvement.`,
        `[Send feedback](${mail('Feedback', ['Which tool or page is this about?', '', 'What works well:', '', 'What could be better:', '', 'Please do not include confidential information or attach private files.'])}): what works well and what could be better.`,
        `[Privacy enquiry](${mail('Privacy enquiry', ['Your question or request (for example access, correction or deletion of emails you have sent us):', '', 'Please do not include confidential information or attach private files.'])}): questions about your data or this site’s [Privacy Policy](/privacy-policy/).`,
      ] },
      { h: 'Reporting a problem', p: ['The more detail you give, the faster we can find the cause. Please include:'], ul: [
        'The name of the tool, or the address (URL) of the page.',
        'What you did, what you expected to happen and what happened instead, including any error message.',
        'Your browser and its version, your device (computer, phone or tablet) and operating system.',
        'The type and approximate size of the file you used, for example “PDF, 12 pages, 3 MB”.',
        'A screenshot, if it helps.',
      ] },
      { h: 'Please do not send confidential information', p: ['Do not attach private, confidential or sensitive files, or include passwords, identity numbers, financial details or other personal information in your message. Describe the problem instead; if we need an example file, we will say so, and you can send a harmless sample made for the purpose.'] },
      { h: 'Good to know', p: [`${OPERATOR} Because the site is run by one person, replies can take time.`, 'We use the messages we receive to improve the site. We are a small project and cannot promise a reply time or that every suggestion will be added. We can only help with ${site.name}’s own tools and pages. For problems with your own documents or software, the tool’s page may help, but we cannot support other software.', 'How we handle emails you send is explained in the [Privacy Policy](/privacy-policy/). You can also browse all [tools](/tools/).'] },
    ],
  },
};
