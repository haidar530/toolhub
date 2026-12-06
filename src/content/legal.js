// Legal pages are DRAFTS prepared for owner review. They describe how the site is actually built.
import { site } from '../config/site.config.js';
export const legalPages = {
  'privacy-policy': {
    title: 'Privacy Policy', draft: true,
    description: `How ${site.name} handles files, text, cookies, local storage, browser permissions, analytics and advertising.`,
    sections: [
      { h: 'Summary', p: [`${site.name} is designed so that most tools work entirely inside your browser. Files you open in a local tool and text you type into it are processed on your device and are not sent to our servers.`] },
      { h: 'How files and text are processed', p: ['Tools that handle files (images, PDFs, documents) use browser features such as the File API, Canvas and WebAssembly to process data on your device. We do not operate a server that receives your files for these tools.', 'Each tool page describes how that tool works. If a tool ever relies on an external service, that tool page will say so before you use it.'] },
      { h: 'Local storage and cookies', p: ['We store your light/dark theme choice in your browser’s local storage under the key “theme”. Some tools may keep simple preferences (for example your last-used settings) in local storage on your device. This information is not sent to us.', 'The site does not set tracking cookies of its own.'] },
      { h: 'Browser permissions', p: ['Some tools can ask your browser for permission, for example camera access (QR code scanner) or microphone access (speech to text). Permission is requested only when you start that feature and you can decline or revoke it in your browser settings.', 'Speech recognition features are provided by your browser. Depending on the browser, audio may be sent to the browser vendor’s speech service for recognition. Check your browser’s privacy information if this matters to you.'] },
      { h: 'Analytics', p: ['No analytics service is enabled in this version of the site. If analytics are added later, this policy will be updated before they are enabled.'] },
      { h: 'Advertising', p: ['Advertising is currently disabled. If Google AdSense or another ad network is enabled in the future, third parties may use cookies or similar technologies to show and measure ads. This policy will be updated, and a consent mechanism will be added where required, before ads are enabled.'] },
      { h: 'Hosting and server logs', p: ['The site is delivered as static files by a hosting provider (planned: Cloudflare Pages). Hosting providers typically keep standard access logs (such as IP address and requested URL) for security and operations. We do not control those logs.'] },
      { h: 'Your choices', p: ['You can clear locally stored data at any time using your browser’s site-data settings. You can decline browser permission prompts.'] },
      { h: 'Contact', p: [`Questions about this policy can be sent to ${site.contactEmail}.`] },
    ],
  },
  'terms-of-use': {
    title: 'Terms of Use', draft: true,
    description: `The terms for using ${site.name}, including acceptable use, limitations of the tools and your responsibilities.`,
    sections: [
      { h: 'Acceptance', p: [`By using ${site.name} you agree to these terms. If you do not agree, please do not use the site.`] },
      { h: 'Use of the tools', p: ['The tools are provided free of charge for lawful personal and business use. You are responsible for the files and information you process and for having the right to use them.'] },
      { h: 'Acceptable use', ul: ['Do not use the tools to process content you have no right to use, or that is illegal.', 'Do not attempt to disrupt, overload or reverse engineer the website in a way that harms other users.', 'Do not use automated means to place excessive load on the site.'], p: [] },
      { h: 'No warranty', p: ['The tools are provided “as is” and “as available”. Results are produced by software that may contain errors. Always check important output, such as converted documents, generated files and calculation results, before relying on it.'] },
      { h: 'Limitation of liability', p: ['To the extent permitted by law, the site owner is not liable for losses arising from the use of, or inability to use, the tools. This clause is a draft and should be reviewed for your jurisdiction.'] },
      { h: 'Changes', p: ['Tools and these terms may change over time. Continued use after a change means you accept the updated terms.'] },
      { h: 'Contact', p: [`Questions about these terms can be sent to ${site.contactEmail}.`] },
    ],
  },
  disclaimer: {
    title: 'Disclaimer', draft: true,
    description: `Important limitations of ${site.name} tools: calculator estimates, financial, health and legal information, and conversion accuracy.`,
    sections: [
      { h: 'General information only', p: ['Content and tool results on this site are provided for general information. They are not professional, financial, medical or legal advice.'] },
      { h: 'Calculators', p: ['Calculators produce estimates based on the formulas and assumptions shown on each page. Real-world results can differ because of fees, taxes, rounding rules, lender policies and other factors. Financial results are not an offer or quote.', 'BMI and calorie calculators use general population formulas and do not diagnose conditions or replace advice from a healthcare professional.'] },
      { h: 'File conversion and editing', p: ['Conversions between formats (for example PDF to Word) may not preserve every aspect of the original layout. Compression reduces quality and may remove information. Keep your original files.'] },
      { h: 'Generated documents', p: ['Invoices, receipts and other generated documents are templates. You are responsible for their accuracy and for meeting tax and legal requirements in your country.'] },
      { h: 'SEO and previews', p: ['SEO tools produce files and previews that are approximations. Search engines decide how pages are indexed and displayed, and no tool can guarantee rankings.'] },
      { h: 'Third-party trademarks', p: ['Product and company names mentioned on this site belong to their owners. Their use does not imply affiliation or endorsement.'] },
    ],
  },
  about: {
    title: 'About Us', draft: false,
    description: `What ${site.name} is, who the tools are for and how they are built.`,
    sections: [
      { h: 'What this site is', p: [`${site.name} is a collection of free online tools for everyday tasks: working with images and PDFs, counting and transforming text, calculating, designing, generating SEO files and developer utilities.`] },
      { h: 'Who it is for', p: ['Students, office workers, freelancers, small-business owners, developers and anyone who needs a quick tool without installing software or creating an account.'] },
      { h: 'How the tools work', p: ['Most tools run inside your web browser, so your files and text stay on your device. Each tool page explains what the tool does, how to use it, its limits and how it handles your data.'] },
      { h: 'Our approach', p: ['A tool is published only after it has been implemented and tested. We would rather offer fewer tools that work than many that do not. If you find a problem, please tell us through the contact page.'] },
    ],
  },
  contact: {
    title: 'Contact Us', draft: false,
    description: `How to contact ${site.name} with questions, bug reports or suggestions.`,
    sections: [
      { h: 'Get in touch', p: [`Email us at ${site.contactEmail} with questions, bug reports or suggestions for new tools.`, 'There is no contact form on this site, because a form would need a server to receive messages. Email is the only supported way to reach us right now.'] },
      { h: 'Reporting a problem', p: ['Please include the tool name, your browser and version, and what you expected to happen. Do not send private files or documents.'] },
    ],
  },
};
