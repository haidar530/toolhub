export const LOCAL = 'This tool runs entirely in your browser. What you type is not sent to our servers and is discarded when you close or reload the page.';
export const LOCAL_FILE = 'Your file is processed in your browser using built-in browser features. It is not uploaded to a server, and it is released from memory when you reset the tool or close the page.';
/** c(meta, intro, what, how, examples, features, limits, faq, extra) */
export const c = (o) => ({ privacy: LOCAL, ...o });
