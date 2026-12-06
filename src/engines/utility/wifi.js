const esc = (s) => String(s).replace(/([\;,:"])/g, '\\$1');
export function wifiString({ ssid, password = '', security = 'WPA', hidden = false }) {
  if (!ssid) throw new Error('Enter the network name (SSID)');
  if (ssid.length > 32) throw new Error('SSID can be at most 32 characters');
  if (security !== 'nopass' && !password) throw new Error('Enter the WiFi password, or choose “No password”');
  if (security === 'WPA' && (password.length < 8 || password.length > 63)) throw new Error('WPA passwords must be 8–63 characters');
  return `WIFI:T:${security === 'nopass' ? 'nopass' : security};S:${esc(ssid)};${security === 'nopass' ? '' : `P:${esc(password)};`}${hidden ? 'H:true;' : ''};`;
}
