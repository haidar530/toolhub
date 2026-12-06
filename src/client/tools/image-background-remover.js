import { h, field } from '../ui.js';
import { imageTool, drawTo, canvasBlob, makeCanvas } from './_img.js';
const SIZE = 320; // u2netp input resolution
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let sessionP = null;
/** Load onnxruntime-web (MIT) and the U²-Net-P model (Apache-2.0), both self-hosted. */
function getSession(onStatus) {
  return (sessionP ??= (async () => {
    onStatus?.('Loading the background-removal model (about 5 MB, first use only)…');
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = '/assets/vendor/ort/'; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
    const buf = await (await fetch('/models/u2netp.onnx')).arrayBuffer();
    return { ort, sess: await ort.InferenceSession.create(new Uint8Array(buf), { executionProviders: ['wasm'] }) };
  })().catch((e) => { sessionP = null; throw e; }));
}
/** Pure helper (exported for tests): min-max normalise a model output to 0..255 alpha. */
export function normaliseMask(data) {
  let lo = Infinity, hi = -Infinity; for (const v of data) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const r = hi - lo || 1, out = new Uint8ClampedArray(data.length); for (let i = 0; i < data.length; i++) out[i] = Math.round(((data[i] - lo) / r) * 255); return out;
}
export default (root) => imageTool(root, {
  multiple: true, maxFiles: 10, zipName: 'background-removed', showSaving: false, title: 'Drop photos here or click to choose',
  hint: 'JPG, PNG, WebP · works best with a clear main subject · processed on your device',
  setup(api) {
    const edge = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Edge threshold' }), ev = h('output', {}, '50');
    const soft = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Soft edges' });
    edge.addEventListener('input', () => { ev.textContent = edge.value; api.rerun(); }); soft.addEventListener('input', api.rerun);
    return {
      nodes: [h('div', { class: 'row' }, field('Cut-out strength', h('div', { class: 'row', style: { alignItems: 'center' } }, edge, ev), 'Higher values cut more aggressively; lower values keep more of the soft edge (hair, fur).'), h('label', { class: 'check' }, soft, 'Soft edges')),
        h('p', { class: 'hint' }, 'The AI model runs in your browser. The first image downloads a model of about 5 MB from this site; after that it is cached by your browser.')],
      async run(ctx) {
        api.msg.set('info', 'Removing background…');
        const { ort, sess } = await getSession((t) => api.msg.set('info', t));
        const sm = drawTo(ctx.bitmap, SIZE, SIZE, { smooth: 'high', bg: '#ffffff' }), px = sm.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, SIZE, SIZE).data;
        const t = new Float32Array(3 * SIZE * SIZE), n = SIZE * SIZE; let max = 1; for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
        for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) t[c * n + i] = (px[i * 4 + c] / max - MEAN[c]) / STD[c];
        const res = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, SIZE, SIZE]) });
        const mask = normaliseMask(res[sess.outputNames[0]].data);
        // Mask canvas -> scale up to the photo size with smoothing.
        const mc = makeCanvas(SIZE, SIZE), mctx = mc.getContext('2d'), mi = mctx.createImageData(SIZE, SIZE);
        for (let i = 0; i < n; i++) { mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = 255; mi.data[i * 4 + 3] = mask[i]; } mctx.putImageData(mi, 0, 0);
        const W = ctx.width, H = ctx.height, big = drawTo(mc, W, H, { smooth: 'high' }), ma = big.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
        const out = drawTo(ctx.bitmap, W, H, { smooth: false }), octx = out.getContext('2d', { willReadFrequently: true }), od = octx.getImageData(0, 0, W, H), d = od.data;
        const th = Number(edge.value) / 100 * 255, lo = soft.checked ? Math.max(0, th - 40) : th, hi = soft.checked ? Math.min(255, th + 40) : th + 1e-6;
        for (let i = 0; i < W * H; i++) { const a = ma[i * 4 + 3], k = a <= lo ? 0 : a >= hi ? 1 : (a - lo) / (hi - lo); d[i * 4 + 3] = Math.round(d[i * 4 + 3] * k); }
        octx.putImageData(od, 0, 0); api.msg.clear();
        return { blob: await canvasBlob(out, 'image/png'), name: `${ctx.base}-no-background.png`, width: W, height: H, note: 'Automatic cut-outs can miss fine details such as hair or glass. Check the edges before using the result.' };
      },
    };
  },
});
