// Advertising configuration. Everything is DISABLED by default: no ad script is loaded and no empty boxes are rendered.
// Enable only after (1) owner approval, (2) AdSense account approval for the final domain, (3) a consent solution is in place.
export const ads = {
  enabled: false,
  publisherId: '', // e.g. "ca-pub-XXXXXXXXXXXXXXXX" - never invent one
  requireConsent: true, // load ad script only after consent (consent manager integration is a launch task)
  slots: {
    homeBelowHero: '',
    homeBetweenSections: '',
    toolBelowResults: '',
    toolContent: '',
    articleInline: '',
    sidebar: '',
  },
  adsTxt: '', // e.g. "google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0" (written to dist/ads.txt when set)
};
export const adsActive = () => ads.enabled && !!ads.publisherId;
