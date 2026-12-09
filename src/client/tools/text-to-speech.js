import { h, button, field, selectEl, statusBox } from '../ui.js';
export default (root) => {
  const synth = window.speechSynthesis;
  const msg = statusBox();
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') { root.append(h('div', { class: 'status err', role: 'alert' }, h('span', {}, h('strong', {}, 'Not supported: '), 'Your browser does not provide the Web Speech synthesis feature. Try a current version of Chrome, Edge, Safari or Firefox.'))); return; }
  const ta = h('textarea', { style: { minHeight: '180px' }, 'aria-label': 'Text to read aloud', placeholder: 'Type or paste text to hear it read aloud…', value: 'Hello! Type or paste any text here and press Play to hear it read aloud.' });
  const lang = selectEl([['', 'All languages']]); const voice = selectEl([['', 'Default voice']]);
  const rate = h('input', { type: 'range', min: 0.5, max: 2, step: 0.1, value: 1, 'aria-label': 'Speed', 'data-unit': '×' }), pitch = h('input', { type: 'range', min: 0, max: 2, step: 0.1, value: 1, 'aria-label': 'Pitch', 'data-unit': '' }), vol = h('input', { type: 'range', min: 0, max: 1, step: 0.1, value: 1, 'aria-label': 'Volume', 'data-unit': '' });
  const rv = h('span', {}, '1.0×'), pv = h('span', {}, '1.0');
  let voices = [];
  function loadVoices() {
    voices = synth.getVoices(); if (!voices.length) return;
    const langs = [...new Set(voices.map((v) => v.lang))].sort(); const cur = lang.value;
    lang.replaceChildren(h('option', { value: '' }, 'All languages'), ...langs.map((l) => h('option', { value: l }, l))); lang.value = langs.includes(cur) ? cur : '';
    fillVoices();
  }
  function fillVoices() { const list = voices.filter((v) => !lang.value || v.lang === lang.value); voice.replaceChildren(h('option', { value: '' }, 'Default voice'), ...list.map((v) => h('option', { value: v.name }, `${v.name} (${v.lang})${v.localService ? '' : ' – online'}`))); }
  lang.addEventListener('change', fillVoices); loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices);
  rate.addEventListener('input', () => (rv.textContent = Number(rate.value).toFixed(1) + '×')); pitch.addEventListener('input', () => (pv.textContent = Number(pitch.value).toFixed(1)));
  // Long text is split into sentence chunks: some browsers stop speaking long utterances.
  const chunks = (t) => (t.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [t]).reduce((a, s) => { const l = a[a.length - 1]; if (l && (l + s).length < 180) a[a.length - 1] = l + s; else a.push(s); return a; }, []).filter((s) => s.trim());
  let token = 0;
  function play() {
    msg.clear(); const text = ta.value.trim(); if (!text) { msg.set('warn', 'Enter some text first.'); return; }
    synth.cancel(); const my = ++token; const parts = chunks(text); let i = 0;
    const next = () => { if (my !== token || i >= parts.length) { if (my === token) setState('Finished'); return; } const u = new SpeechSynthesisUtterance(parts[i++]); const v = voices.find((x) => x.name === voice.value); if (v) { u.voice = v; u.lang = v.lang; } else if (lang.value) u.lang = lang.value; u.rate = Number(rate.value); u.pitch = Number(pitch.value); u.volume = Number(vol.value); u.onend = next; u.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') msg.set('err', `Speech failed: ${e.error}`); }; synth.speak(u); };
    setState('Speaking…'); next();
  }
  const state = h('p', { class: 'hint', 'aria-live': 'polite' }, ''); const setState = (s) => (state.textContent = s);
  root.append(ta, h('div', { class: 'row', style: { marginTop: '1rem' } }, field('Language', lang), field('Voice', voice)), h('div', { class: 'row' }, field('Speed', h('div', {}, rate, rv)), field('Pitch', h('div', {}, pitch, pv)), field('Volume', vol)),
    h('div', { class: 'actions' }, button('Play', play, 'btn-primary'), button('Pause', () => { synth.pause(); setState('Paused'); }), button('Resume', () => { synth.resume(); setState('Speaking…'); }), button('Stop', () => { token++; synth.cancel(); setState('Stopped'); }, 'btn-danger')), state, msg,
    h('p', { class: 'hint' }, 'Voices come from your device or browser. Some “online” voices may send text to the browser vendor’s speech service. Audio export is not offered because browsers do not expose the generated audio.'));
  window.addEventListener('pagehide', () => synth.cancel());
};
