import { h, button, field, selectEl, statusBox, copyButton, download } from '../ui.js';
const LANGS = [['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['en-IN', 'English (India)'], ['en-AU', 'English (Australia)'], ['es-ES', 'Spanish (Spain)'], ['es-MX', 'Spanish (Mexico)'], ['fr-FR', 'French'], ['de-DE', 'German'], ['it-IT', 'Italian'], ['pt-BR', 'Portuguese (Brazil)'], ['hi-IN', 'Hindi'], ['ar-SA', 'Arabic'], ['ja-JP', 'Japanese'], ['ko-KR', 'Korean'], ['zh-CN', 'Chinese (Mandarin)'], ['ru-RU', 'Russian'], ['tr-TR', 'Turkish'], ['nl-NL', 'Dutch']];
export default (root) => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const msg = statusBox();
  if (!SR) { root.append(h('div', { class: 'status err', role: 'alert' }, h('span', {}, h('strong', {}, 'Not supported: '), 'Your browser does not support speech recognition. Speech to text works in recent Chrome and Edge, and in some versions of Safari. Firefox does not currently support it.'))); return; }
  const lang = selectEl(LANGS, navigator.language && LANGS.some(([c]) => c === navigator.language) ? navigator.language : 'en-US');
  const ta = h('textarea', { style: { minHeight: '220px' }, 'aria-label': 'Transcript (editable)', placeholder: 'Your transcript appears here. You can also type and edit.' }); const interim = h('p', { class: 'hint', 'aria-live': 'off' });
  let rec = null, listening = false, base = '';
  const toggle = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => (listening ? stop() : start()) }, 'Start listening');
  function start() {
    msg.clear(); rec = new SR(); rec.lang = lang.value; rec.continuous = true; rec.interimResults = true; base = ta.value + (ta.value && !/\s$/.test(ta.value) ? ' ' : '');
    rec.onresult = (e) => { let fin = '', tmp = ''; for (let i = 0; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (tmp += e.results[i][0].transcript)); ta.value = base + fin; interim.textContent = tmp ? `…${tmp}` : ''; };
    rec.onerror = (e) => { const m = { 'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser’s site settings and try again.', 'service-not-allowed': 'Speech recognition is not allowed in this browser or context.', 'no-speech': 'No speech was detected. Check your microphone and try again.', 'audio-capture': 'No microphone was found.', network: 'The speech recognition service could not be reached (a network connection is required in this browser).', 'language-not-supported': 'This language is not supported by your browser.' }; msg.set('err', m[e.error] || `Recognition error: ${e.error}`); };
    rec.onend = () => { listening = false; toggle.textContent = 'Start listening'; interim.textContent = ''; };
    try { rec.start(); listening = true; toggle.textContent = 'Stop listening'; } catch (e) { msg.set('err', 'Could not start: ' + e.message); }
  }
  function stop() { try { rec?.stop(); } catch {} }
  root.append(h('div', { class: 'status warn' }, h('span', {}, h('strong', {}, 'Privacy note: '), 'This tool uses your browser’s speech recognition. In Chrome and Edge, audio is sent to an online speech service operated by the browser vendor to produce the text. This site never receives your audio. The microphone is only requested when you press Start.')), h('div', { style: { height: '1rem' } }),
    field('Language', lang), h('div', { class: 'actions' }, toggle, button('Clear', () => { ta.value = ''; interim.textContent = ''; }), copyButton(() => ta.value, 'Copy text'), button('Download .txt', () => download(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), 'transcript.txt'))), msg, ta, interim);
  window.addEventListener('pagehide', stop);
};
